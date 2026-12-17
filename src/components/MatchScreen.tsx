import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioEngine } from '../audio/soundEngine';
import { getStadiumById } from '../data/stadiums';
import { STORE_ITEMS } from '../data/storeAndRewards';
import { getTeamById } from '../data/teams';
import {
  CricketViewport,
  type BallResolutionEvent,
  type CricketViewportHandle,
} from '../engine/CricketViewport';
import { getDeliveryDefaults } from '../engine/physics';
import type {
  BattingShotType,
  CameraMode,
  DeliveryType,
  InningsState,
  MatchConfig,
  MatchSummaryRecord,
  UserSaveData,
} from '../types/game';
import { TeamFlag } from './TeamFlag';

interface MatchScreenProps {
  config: MatchConfig;
  saveData: UserSaveData;
  onUpdateSettings: (patch: Partial<UserSaveData['settings']>) => void;
  onMatchComplete: (summary: MatchSummaryRecord, userBattingRuns: number, userWicketsTaken: number, userSixes: number) => void;
  onExitMatch: () => void;
}

const SHOT_OPTIONS: { id: BattingShotType; keyNum: string; label: string }[] = [
  { id: 'defensive', keyNum: '1', label: 'Defense' },
  { id: 'drive', keyNum: '2', label: 'Drive' },
  { id: 'pull_hook', keyNum: '3', label: 'Pull/Hook' },
  { id: 'sweep', keyNum: '4', label: 'Sweep' },
  { id: 'lofted', keyNum: '5', label: 'Lofted' },
];

const DELIVERY_OPTIONS: { id: DeliveryType; label: string }[] = [
  { id: 'fast_straight', label: 'Fast' },
  { id: 'outswing', label: 'Outswing' },
  { id: 'inswing', label: 'Inswing' },
  { id: 'yorker', label: 'Yorker' },
  { id: 'bouncer', label: 'Bouncer' },
  { id: 'slower_ball', label: 'Slower' },
  { id: 'good_length', label: 'Good Len' },
  { id: 'leg_spin', label: 'Leg Spin' },
  { id: 'off_spin', label: 'Off Spin' },
];

const CAMERA_OPTIONS: { id: CameraMode; label: string }[] = [
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'behind_batsman', label: 'Batsman Cam' },
  { id: 'bowling', label: 'Bowler Cam' },
  { id: 'closeup_batting', label: 'Close-Up' },
  { id: 'boundary', label: 'Boundary' },
  { id: 'six_tracking', label: 'Six Track' },
  { id: 'replay', label: 'Replay Cam' },
];

function createInitialInnings(
  battingTeamId: string,
  bowlingTeamId: string,
  playingXIs: Record<string, string[]>,
): InningsState {
  const batTeam = getTeamById(battingTeamId);
  const bowlTeam = getTeamById(bowlingTeamId);
  const batIds = playingXIs[battingTeamId] ?? batTeam.squad.slice(0, 11).map((p) => p.id);
  const bowlIds = playingXIs[bowlingTeamId] ?? bowlTeam.squad.slice(0, 11).map((p) => p.id);

  const batPlayers = batIds.map((id) => batTeam.squad.find((p) => p.id === id) ?? batTeam.squad[0]);
  const bowlPlayers = bowlIds.map((id) => bowlTeam.squad.find((p) => p.id === id) ?? bowlTeam.squad[0]);

  return {
    battingTeamId,
    bowlingTeamId,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, legByes: 0, byes: 0 },
    battingStats: batPlayers.map((p) => ({
      playerId: p.id,
      name: p.name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      out: false,
      dismissalText: 'not out',
    })),
    bowlingStats: bowlPlayers.slice(6, 11).map((p) => ({
      playerId: p.id,
      name: p.name,
      balls: 0,
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
    })),
    strikerIdx: 0,
    nonStrikerIdx: 1,
    currentBowlerIdx: 0,
    currentPartnershipRuns: 0,
    currentPartnershipBalls: 0,
    fallOfWickets: [],
    thisOverEvents: [],
  };
}

function formatOvers(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

export const MatchScreen: React.FC<MatchScreenProps> = ({
  config,
  saveData,
  onUpdateSettings,
  onMatchComplete,
  onExitMatch,
}) => {
  const viewportRef = useRef<CricketViewportHandle | null>(null);

  const userTeam = getTeamById(config.userTeamId);
  const aiTeam = getTeamById(config.aiTeamId);
  const stadium = getStadiumById(config.stadiumId);
  const equippedBat = STORE_ITEMS.find((i) => i.id === saveData.equippedBatId);
  const equippedHelmet = STORE_ITEMS.find((i) => i.id === saveData.equippedHelmetId);

  const [matchPhase, setMatchPhase] = useState<'toss' | 'playing' | 'innings_break' | 'finished'>('toss');
  const [tossCall, setTossCall] = useState<'Heads' | 'Tails' | null>(null);
  const [tossWinner, setTossWinner] = useState<'user' | 'ai' | null>(null);
  const [inningsNum, setInningsNum] = useState<1 | 2>(1);
  const [targetScore, setTargetScore] = useState<number | null>(null);
  const [innings1Summary, setInnings1Summary] = useState<InningsState | null>(null);

  const [innings, setInnings] = useState<InningsState>(() =>
    createInitialInnings(config.userTeamId, config.aiTeamId, saveData.playingXIs),
  );

  const [ballPhase, setBallPhase] = useState<'idle' | 'runup' | 'in_flight' | 'hit_in_play' | 'dead'>('idle');
  const [selectedShot, setSelectedShot] = useState<BattingShotType>('drive');
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryType>('good_length');
  const [aimX, setAimX] = useState(0);
  const [aimForward, setAimForward] = useState(0.5);
  const [batsmanCreaseX, setBatsmanCreaseX] = useState(0);
  const [pitchTarget, setPitchTarget] = useState<{ x: number; z: number }>({ x: -0.05, z: 4.5 });
  const [cameraMode, setCameraMode] = useState<CameraMode>(saveData.settings.defaultCamera);

  const [bannerText, setBannerText] = useState<string>('Call the coin toss to start the match');
  const [timingPill, setTimingPill] = useState<{ label: string; shot: string } | null>(null);
  const [drsReviewsLeft, setDrsReviewsLeft] = useState(2);
  const [lastDrsCandidate, setLastDrsCandidate] = useState<BallResolutionEvent | null>(null);
  const [drsModal, setDrsModal] = useState<BallResolutionEvent['drsInfo'] & { overturned: boolean } | null>(null);

  const [showScorecard, setShowScorecard] = useState(false);
  const [showPause, setShowPause] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  // Track user match contributions for XP/Coins/Career
  const userStatsRef = useRef({ runs: 0, wickets: 0, sixes: 0 });
  const matchReportedRef = useRef(false);

  const isUserBatting = innings.battingTeamId === config.userTeamId;
  const maxBalls = config.format === 'TEST' ? 540 : config.overs * 6;
  const powerplayOvers = config.format === 'T10' ? 2 : config.format === 'T20' ? 6 : config.format === 'ODI' ? 10 : Math.max(1, Math.floor(config.overs * 0.3));
  const isPowerplay = Math.floor(innings.legalBalls / 6) < powerplayOvers;

  const isMobileUi =
    saveData.settings.mobileControls === 'always' ||
    (saveData.settings.mobileControls === 'auto' &&
      typeof window !== 'undefined' &&
      window.innerWidth < 900);

  // Keep latest mutable state in ref for keyboard & async handlers
  const stateRef = useRef({
    matchPhase,
    innings,
    inningsNum,
    targetScore,
    ballPhase,
    selectedShot,
    selectedDelivery,
    aimX,
    aimForward,
    batsmanCreaseX,
    pitchTarget,
    isUserBatting,
    showPause,
  });
  stateRef.current = {
    matchPhase,
    innings,
    inningsNum,
    targetScore,
    ballPhase,
    selectedShot,
    selectedDelivery,
    aimX,
    aimForward,
    batsmanCreaseX,
    pitchTarget,
    isUserBatting,
    showPause,
  };

  // Coin Toss Handler
  const handleCoinToss = (choice: 'Heads' | 'Tails') => {
    audioEngine.playMenuClick(720);
    setTossCall(choice);
    const won = Math.random() < 0.5;
    setTossWinner(won ? 'user' : 'ai');
    if (!won) {
      const aiBatsFirst = Math.random() < 0.55;
      const batId = aiBatsFirst ? config.aiTeamId : config.userTeamId;
      const bowlId = aiBatsFirst ? config.userTeamId : config.aiTeamId;
      setInnings(createInitialInnings(batId, bowlId, saveData.playingXIs));
      setBannerText(`${aiTeam.name} won the toss and elected to ${aiBatsFirst ? 'bat' : 'bowl'} first.`);
      setTimeout(() => setMatchPhase('playing'), 950);
    } else {
      setBannerText(`You won the toss! Choose whether to Bat or Bowl.`);
    }
  };

  const handleTossElect = (elect: 'bat' | 'bowl') => {
    audioEngine.playMenuClick(760);
    const batId = elect === 'bat' ? config.userTeamId : config.aiTeamId;
    const bowlId = elect === 'bat' ? config.aiTeamId : config.userTeamId;
    setInnings(createInitialInnings(batId, bowlId, saveData.playingXIs));
    setBannerText(`${userTeam.name} won the toss and elected to ${elect} first.`);
    setMatchPhase('playing');
  };

  // Trigger Delivery
  const bowlDelivery = useCallback(
    (deliveryOverride?: DeliveryType) => {
      const s = stateRef.current;
      if (s.matchPhase !== 'playing' || s.ballPhase !== 'idle' || s.showPause) return;

      const batTeam = getTeamById(s.innings.battingTeamId);
      const bowlTeam = getTeamById(s.innings.bowlingTeamId);
      const strikerStat = s.innings.battingStats[s.innings.strikerIdx];
      const bowlerStat = s.innings.bowlingStats[s.innings.currentBowlerIdx];
      const strikerProfile = batTeam.squad.find((p) => p.id === strikerStat?.playerId) ?? batTeam.squad[0];
      const bowlerProfile = bowlTeam.squad.find((p) => p.id === bowlerStat?.playerId) ?? bowlTeam.squad[8];

      const chosenType: DeliveryType = s.isUserBatting
        ? (['fast_straight', 'outswing', 'inswing', 'good_length', 'yorker', 'bouncer', 'slower_ball', 'leg_spin', 'off_spin'][
            Math.floor(Math.random() * 9)
          ] as DeliveryType)
        : deliveryOverride ?? s.selectedDelivery;

      const defs = getDeliveryDefaults(chosenType);
      const px = s.isUserBatting ? (Math.random() - 0.5) * 0.44 : s.pitchTarget.x;
      const pz = s.isUserBatting ? defs.defaultZ + (Math.random() - 0.5) * 1.1 : s.pitchTarget.z;

      const batPowerBonus = equippedBat?.id === 'bat_crimson_flame' ? 8 : equippedBat?.id === 'bat_carbon_storm' ? 6 : 0;
      const batTimingBonus = equippedBat?.id === 'bat_royal_gold' ? 4 : 0;

      setLastDrsCandidate(null);
      setDrsModal(null);
      setTimingPill(null);
      viewportRef.current?.launchDelivery({
        deliveryType: chosenType,
        pitchX: px,
        pitchZ: pz,
        speedKph: defs.speedKph + (bowlerProfile.bowlingRating - 80) * 0.3,
        swing: defs.swing,
        spin: defs.spin,
        batterRating: strikerProfile.battingRating,
        bowlerRating: bowlerProfile.bowlingRating,
        batPowerBonus,
        batTimingBonus,
        isAiBatting: !s.isUserBatting,
        difficulty: config.difficulty,
        leftHandedBatter: strikerProfile.battingHand === 'left',
      });
      setBannerText(`${bowlerProfile.name} steaming in — ${defs.label}`);
    },
    [config.difficulty, equippedBat],
  );

  // Auto-bowl when AI is bowling after brief pause
  useEffect(() => {
    if (matchPhase !== 'playing' || ballPhase !== 'idle' || showPause) return;
    if (isUserBatting) {
      const t = window.setTimeout(() => bowlDelivery(), 950);
      return () => clearTimeout(t);
    } else {
      viewportRef.current?.setPitchMarker(pitchTarget.x, pitchTarget.z, true);
    }
  }, [matchPhase, ballPhase, isUserBatting, showPause, bowlDelivery, pitchTarget]);

  // Handle Ball Resolution
  const handleBallResolved = useCallback(
    (ev: BallResolutionEvent) => {
      const s = stateRef.current;
      const prev = s.innings;
      const next: InningsState = {
        ...prev,
        extras: { ...prev.extras },
        battingStats: prev.battingStats.map((b) => ({ ...b })),
        bowlingStats: prev.bowlingStats.map((b) => ({ ...b })),
        fallOfWickets: [...prev.fallOfWickets],
        thisOverEvents: [...prev.thisOverEvents],
      };

      const striker = next.battingStats[next.strikerIdx];
      const bowler = next.bowlingStats[next.currentBowlerIdx];

      let legal = true;
      if (ev.isWide) {
        legal = false;
        next.runs += 1;
        next.extras.wides += 1;
        bowler.runsConceded += 1;
        next.thisOverEvents.push('WD');
        setBannerText('Wide ball! 1 extra run.');
      } else {
        next.legalBalls += 1;
        bowler.balls += 1;
        striker.balls += 1;
        next.currentPartnershipBalls += 1;

        if (ev.isWicket) {
          next.wickets += 1;
          bowler.wickets += 1;
          striker.out = true;
          const dismissalDesc =
            ev.dismissalType === 'bowled'
              ? `b ${bowler.name}`
              : ev.dismissalType === 'caught'
                ? `c ${ev.fielderName ?? 'Fielder'} b ${bowler.name}`
                : ev.dismissalType === 'lbw'
                  ? `lbw b ${bowler.name}`
                  : `run out`;
          striker.dismissalText = dismissalDesc;
          next.fallOfWickets.push({
            wicketNumber: next.wickets,
            score: next.runs,
            overBall: formatOvers(next.legalBalls),
            batterName: striker.name,
            dismissal: dismissalDesc,
          });
          next.thisOverEvents.push('W');
          next.currentPartnershipRuns = 0;
          next.currentPartnershipBalls = 0;

          if (!s.isUserBatting) {
            userStatsRef.current.wickets += 1;
          }

          if (ev.dismissalType === 'lbw' || ev.dismissalType === 'caught') {
            setLastDrsCandidate(ev);
          }

          const line =
            ev.dismissalType === 'bowled'
              ? `OUT! Clean bowled! Timber shattered by ${bowler.name}!`
              : ev.dismissalType === 'caught'
                ? `OUT! Caught at ${ev.fielderName ?? 'deep'}! Big wicket!`
                : `OUT! Given LBW! Finger goes up!`;
          setBannerText(line);
          audioEngine.speakCommentary(line);

          // Next batter enters
          const nextBatIdx = next.battingStats.findIndex(
            (b, idx) => !b.out && idx !== next.strikerIdx && idx !== next.nonStrikerIdx,
          );
          if (nextBatIdx !== -1) {
            next.strikerIdx = nextBatIdx;
          }
        } else {
          next.runs += ev.runs;
          striker.runs += ev.runs;
          bowler.runsConceded += ev.runs;
          next.currentPartnershipRuns += ev.runs;

          if (ev.runs === 4) striker.fours += 1;
          if (ev.runs === 6) striker.sixes += 1;

          if (s.isUserBatting) {
            userStatsRef.current.runs += ev.runs;
            if (ev.runs === 6) userStatsRef.current.sixes += 1;
          }

          next.thisOverEvents.push(String(ev.runs));

          // Rotate strike on odd runs
          if (ev.runs % 2 === 1) {
            const tmp = next.strikerIdx;
            next.strikerIdx = next.nonStrikerIdx;
            next.nonStrikerIdx = tmp;
          }

          if (ev.runs === 6) {
            const line = `MAXIMUM SIX! ${ev.specificShot} launched ${ev.ballDistanceMeters || 86} meters into the stands!`;
            setBannerText(line);
            audioEngine.speakCommentary(line);
          } else if (ev.runs === 4) {
            const line = `FOUR! Glorious ${ev.specificShot} racing across the turf!`;
            setBannerText(line);
            audioEngine.speakCommentary(line);
          } else if (ev.runs > 0) {
            setBannerText(`${ev.runs} run${ev.runs > 1 ? 's' : ''} — ${ev.specificShot}`);
          } else {
            setBannerText(ev.timingLabel === 'MISS' ? 'Dot ball — beaten outside off!' : `Dot ball — ${ev.specificShot}`);
          }
        }

        // End of Over check
        if (legal && next.legalBalls % 6 === 0 && next.legalBalls < maxBalls && next.wickets < 10) {
          const tmp = next.strikerIdx;
          next.strikerIdx = next.nonStrikerIdx;
          next.nonStrikerIdx = tmp;
          next.currentBowlerIdx = (next.currentBowlerIdx + 1) % next.bowlingStats.length;
          next.thisOverEvents = [];
        }
      }

      setInnings(next);

      // Check Innings Completion / Target Chased
      const inningsDone = next.wickets >= 10 || next.legalBalls >= maxBalls;
      const chased = s.inningsNum === 2 && s.targetScore !== null && next.runs >= s.targetScore;

      window.setTimeout(() => {
        viewportRef.current?.resetBallState();
        if (s.inningsNum === 1 && inningsDone) {
          setInnings1Summary(next);
          setTargetScore(next.runs + 1);
          setMatchPhase('innings_break');
        } else if (s.inningsNum === 2 && (inningsDone || chased)) {
          setMatchPhase('finished');
        }
      }, 1500);
    },
    [maxBalls],
  );

  // Trigger Match Complete Callback once finished
  useEffect(() => {
    if (matchPhase !== 'finished' || matchReportedRef.current || !innings1Summary) return;
    matchReportedRef.current = true;

    const userInFirst = innings1Summary.battingTeamId === config.userTeamId;
    const userInn = userInFirst ? innings1Summary : innings;
    const aiInn = userInFirst ? innings : innings1Summary;

    let won = false;
    let resultText = 'Match Drawn';
    if (userInn.runs > aiInn.runs) {
      won = true;
      resultText = userInFirst
        ? `${userTeam.name} won by ${userInn.runs - aiInn.runs} runs`
        : `${userTeam.name} won by ${10 - userInn.wickets} wickets`;
    } else if (aiInn.runs > userInn.runs) {
      won = false;
      resultText = !userInFirst
        ? `${aiTeam.name} won by ${aiInn.runs - userInn.runs} runs`
        : `${aiTeam.name} won by ${10 - aiInn.wickets} wickets`;
    }

    // Determine Player of the Match
    const allBat = [...innings1Summary.battingStats, ...innings.battingStats];
    const allBowl = [...innings1Summary.bowlingStats, ...innings.bowlingStats];
    let potmName = allBat[0]?.name ?? 'Captain';
    let bestScore = -1;
    for (const b of allBat) {
      const val = b.runs + (b.sixes * 3);
      if (val > bestScore) {
        bestScore = val;
        potmName = `${b.name} (${b.runs} off ${b.balls})`;
      }
    }
    for (const bw of allBowl) {
      const val = bw.wickets * 24;
      if (val > bestScore) {
        bestScore = val;
        potmName = `${bw.name} (${bw.wickets}/${bw.runsConceded})`;
      }
    }

    const xpEarned = (won ? 180 : 95) + userStatsRef.current.runs * 2 + userStatsRef.current.wickets * 25;
    const coinsEarned = (won ? 150 : 60) + userStatsRef.current.runs + userStatsRef.current.wickets * 20;

    onMatchComplete(
      {
        id: `m_${Date.now()}`,
        dateIso: new Date().toISOString(),
        mode: config.mode,
        format: config.format,
        userTeamId: config.userTeamId,
        aiTeamId: config.aiTeamId,
        stadiumId: config.stadiumId,
        userScoreText: `${userInn.runs}/${userInn.wickets} (${formatOvers(userInn.legalBalls)})`,
        aiScoreText: `${aiInn.runs}/${aiInn.wickets} (${formatOvers(aiInn.legalBalls)})`,
        resultText,
        won,
        playerOfTheMatch: potmName,
        xpEarned,
        coinsEarned,
      },
      userStatsRef.current.runs,
      userStatsRef.current.wickets,
      userStatsRef.current.sixes,
    );
  }, [matchPhase, innings1Summary, innings, config, userTeam.name, aiTeam.name, onMatchComplete]);

  // DRS Review Handler
  const handleRequestDrs = () => {
    if (drsReviewsLeft <= 0 || !lastDrsCandidate) return;
    audioEngine.playUmpireSignalChime();
    viewportRef.current?.toggleDrsOverlay(true);
    setDrsReviewsLeft((r) => Math.max(0, r - 1));
    const drs = lastDrsCandidate.drsInfo;
    const overturned = drs.wickets === 'Missing Stumps' || drs.pitching === 'Outside Leg';

    if (overturned) {
      // Restore batter & cancel wicket!
      setInnings((prev) => {
        const next = {
          ...prev,
          wickets: Math.max(0, prev.wickets - 1),
          battingStats: prev.battingStats.map((b) => ({ ...b })),
          bowlingStats: prev.bowlingStats.map((b) => ({ ...b })),
          fallOfWickets: prev.fallOfWickets.slice(0, -1),
          thisOverEvents: [...prev.thisOverEvents.slice(0, -1), '0*'],
        };
        const outIdx = next.battingStats.findIndex((b) => b.out && b.dismissalText.includes(next.bowlingStats[next.currentBowlerIdx].name));
        if (outIdx !== -1) {
          next.battingStats[outIdx].out = false;
          next.battingStats[outIdx].dismissalText = 'not out';
          next.strikerIdx = outIdx;
        }
        next.bowlingStats[next.currentBowlerIdx].wickets = Math.max(0, next.bowlingStats[next.currentBowlerIdx].wickets - 1);
        return next;
      });
      setBannerText('DRS OVERTURNED! Decision reversed — NOT OUT!');
    } else {
      setBannerText('DRS UPHELD! Three reds — OUT stands!');
    }
    setDrsModal({ ...drs, overturned });
    setLastDrsCandidate(null);
  };

  // Start Second Innings
  const startSecondInnings = () => {
    audioEngine.playMenuClick(740);
    setInningsNum(2);
    setInnings(createInitialInnings(innings.bowlingTeamId, innings.battingTeamId, saveData.playingXIs));
    setMatchPhase('playing');
    setDrsReviewsLeft(2);
    setBannerText(`2nd Innings underway! Target: ${targetScore} runs.`);
  };

  // Keyboard Controls (W/A/S/D, SPACE, 1-5, SHIFT, ESC)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        setShowPause((p) => !p);
        return;
      }
      const s = stateRef.current;
      if (s.showPause || s.matchPhase !== 'playing') return;

      if (e.code === 'Digit1') setSelectedShot('defensive');
      if (e.code === 'Digit2') setSelectedShot('drive');
      if (e.code === 'Digit3') setSelectedShot('pull_hook');
      if (e.code === 'Digit4') setSelectedShot('sweep');
      if (e.code === 'Digit5') setSelectedShot('lofted');

      if (s.isUserBatting) {
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          setAimX(-0.75);
          setBatsmanCreaseX((x) => {
            const nx = Math.max(-0.75, x - 0.16);
            viewportRef.current?.setBatsmanOffset(nx);
            return nx;
          });
        }
        if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          setAimX(0.75);
          setBatsmanCreaseX((x) => {
            const nx = Math.min(0.75, x + 0.16);
            viewportRef.current?.setBatsmanOffset(nx);
            return nx;
          });
        }
        if (e.code === 'KeyW' || e.code === 'ArrowUp') {
          setAimForward(0.85);
          setAimX((ax) => ax * 0.35);
        }
        if (e.code === 'KeyS' || e.code === 'ArrowDown') {
          setAimForward(-0.85);
        }
        if (e.code === 'Space') {
          e.preventDefault();
          viewportRef.current?.triggerBatSwing(s.selectedShot, s.aimX, s.aimForward);
        }
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          viewportRef.current?.requestExtraRun(true);
        }
      } else {
        // User Bowling Aim
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          setPitchTarget((pt) => ({ ...pt, x: Math.max(-0.85, pt.x - 0.12) }));
        }
        if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          setPitchTarget((pt) => ({ ...pt, x: Math.min(0.85, pt.x + 0.12) }));
        }
        if (e.code === 'KeyW' || e.code === 'ArrowUp') {
          setPitchTarget((pt) => ({ ...pt, z: Math.max(-1.0, pt.z - 0.45) }));
        }
        if (e.code === 'KeyS' || e.code === 'ArrowDown') {
          setPitchTarget((pt) => ({ ...pt, z: Math.min(9.0, pt.z + 0.45) }));
        }
        if (e.code === 'Space') {
          e.preventDefault();
          bowlDelivery();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bowlDelivery]);

  const striker = innings.battingStats[innings.strikerIdx];
  const nonStriker = innings.battingStats[innings.nonStrikerIdx];
  const bowler = innings.bowlingStats[innings.currentBowlerIdx];
  const battingTeamObj = getTeamById(innings.battingTeamId);
  const bowlingTeamObj = getTeamById(innings.bowlingTeamId);

  const crr = innings.legalBalls > 0 ? ((innings.runs / innings.legalBalls) * 6).toFixed(2) : '0.00';
  const ballsRemaining = Math.max(0, maxBalls - innings.legalBalls);
  const runsNeeded = targetScore !== null ? Math.max(0, targetScore - innings.runs) : 0;
  const rrr =
    inningsNum === 2 && ballsRemaining > 0 && targetScore !== null
      ? ((runsNeeded / ballsRemaining) * 6).toFixed(2)
      : null;

  const isRedBall = config.format === 'TEST';

  return (
    <div className="relative w-full h-full bg-[#070d1a] overflow-hidden select-none">
      {/* 3D WebGL Stadium & Gameplay Canvas */}
      <CricketViewport
        ref={viewportRef}
        mode="match"
        stadiumId={config.stadiumId}
        battingTeamId={innings.battingTeamId}
        bowlingTeamId={innings.bowlingTeamId}
        isRedBall={isRedBall}
        cameraMode={cameraMode}
        batColor={equippedBat?.colorHex ?? saveData.customPlayer.batColor}
        helmetColor={equippedHelmet?.colorHex}
        onBallPhaseChange={setBallPhase}
        onBallResolved={handleBallResolved}
        onTimingFeedback={(label, shot) => setTimingPill({ label, shot })}
        onPitchClick={(x, z) => {
          if (!isUserBatting && ballPhase === 'idle') {
            setPitchTarget({ x, z });
          }
        }}
      />

      {/* TOP BROADCAST SCOREBOARD BAR */}
      <header className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        {/* Left: Team Score Bug */}
        <div
          className="pointer-events-auto flex items-center gap-4 px-4 py-2.5 rounded-xl border border-slate-700/70 shadow-xl"
          style={{ backgroundColor: 'rgba(7, 13, 26, 0.90)' }}
        >
          <div className="flex items-center gap-2.5">
            <TeamFlag team={battingTeamObj} size="md" />
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-lg font-bold tracking-wide text-white uppercase">
                  {battingTeamObj.shortCode}
                </span>
                <span className="font-mono-tabular text-2xl font-bold text-amber-400">
                  {innings.runs}/{innings.wickets}
                </span>
                <span className="font-mono-tabular text-xs text-slate-300">
                  ({formatOvers(innings.legalBalls)} / {config.format === 'TEST' ? '90' : config.overs})
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>CRR {crr}</span>
                {rrr && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-400 font-semibold">
                      Need {runsNeeded} off {ballsRemaining}b (RRR {rrr})
                    </span>
                  </>
                )}
                {isPowerplay && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 font-semibold">Powerplay</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-4 pl-4 border-l border-slate-700/70 text-xs">
            <div>
              <div className="text-white font-semibold truncate max-w-[130px]">
                {striker?.name}* <span className="font-mono-tabular text-amber-300">{striker?.runs}({striker?.balls})</span>
              </div>
              <div className="text-slate-400 truncate max-w-[130px]">
                {nonStriker?.name} <span className="font-mono-tabular">{nonStriker?.runs}({nonStriker?.balls})</span>
              </div>
            </div>
            <div className="pl-4 border-l border-slate-700/70">
              <div className="text-sky-300 font-semibold truncate max-w-[130px]">
                {bowler?.name} <span className="font-mono-tabular text-white">{bowler?.wickets}-{bowler?.runsConceded}</span>
              </div>
              <div className="flex items-center gap-1 mt-0.5 font-mono-tabular text-[11px] text-slate-300">
                <span>Over:</span>
                {innings.thisOverEvents.length === 0 ? (
                  <span className="text-slate-500">—</span>
                ) : (
                  innings.thisOverEvents.map((ev, i) => (
                    <span
                      key={i}
                      className={`px-1 rounded ${
                        ev === 'W'
                          ? 'bg-red-600/80 text-white'
                          : ev === '6' || ev === '4'
                            ? 'bg-amber-500/80 text-slate-950 font-bold'
                            : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {ev}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Quick Action Buttons */}
        <div
          className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-700/70"
          style={{ backgroundColor: 'rgba(7, 13, 26, 0.90)' }}
        >
          <div className="hidden lg:flex items-center gap-1.5 pr-2 border-r border-slate-700 text-xs text-slate-300">
            <TeamFlag team={bowlingTeamObj} size="sm" />
            <span className="truncate max-w-[160px]">{stadium.name}</span>
          </div>
          {lastDrsCandidate && drsReviewsLeft > 0 && (
            <button
              onClick={handleRequestDrs}
              className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              DRS Review ({drsReviewsLeft})
            </button>
          )}
          <button
            onClick={() => viewportRef.current?.playLastReplay()}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            title="Watch Replay"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Replay
          </button>
          <button
            onClick={() => setShowScorecard((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            Scorecard
          </button>
          <button
            onClick={() => {
              const idx = CAMERA_OPTIONS.findIndex((c) => c.id === cameraMode);
              setCameraMode(CAMERA_OPTIONS[(idx + 1) % CAMERA_OPTIONS.length].id);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            {CAMERA_OPTIONS.find((c) => c.id === cameraMode)?.label}
          </button>
          <button
            onClick={() => setShowPause(true)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            aria-label="Pause Game"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* LIVE COMMENTARY / TIMING BANNER (Subtle top-center below scoreboard) */}
      <div className="absolute top-24 left-1/2 -translate-x-1/2 z-10 pointer-events-none flex flex-col items-center gap-1.5">
        <div
          className="px-4 py-1.5 rounded-lg border border-slate-700/60 text-xs md:text-sm font-medium text-slate-100 text-center max-w-xl"
          style={{ backgroundColor: 'rgba(7, 13, 26, 0.82)' }}
        >
          {bannerText}
        </div>
        {timingPill && (
          <div
            className={`px-3 py-1 rounded-md text-xs font-bold tracking-wider uppercase ${
              timingPill.label === 'PERFECT'
                ? 'bg-amber-400 text-slate-950'
                : timingPill.label === 'GOOD'
                  ? 'bg-sky-500 text-white'
                  : 'bg-red-600 text-white'
            }`}
          >
            {timingPill.label} · {timingPill.shot}
          </div>
        )}
      </div>

      {/* BOTTOM UNIFIED COLLAPSIBLE CONTROL DOCK */}
      {matchPhase === 'playing' && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[95vw]">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="mb-1 px-3 py-1 rounded-t-lg border border-b-0 border-slate-700/70 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
            style={{ backgroundColor: 'rgba(7, 13, 26, 0.90)' }}
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {dockCollapsed ? 'Show Controls' : 'Hide Controls'}
          </button>

          {!dockCollapsed && (
            <div
              className="px-4 py-3 rounded-xl border border-slate-700/80 shadow-2xl flex flex-wrap items-center justify-center gap-3"
              style={{ backgroundColor: 'rgba(7, 13, 26, 0.92)' }}
            >
              {isUserBatting ? (
                <>
                  {/* Shot Type Selector (1-5) */}
                  <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-lg border border-slate-700/60">
                    {SHOT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => setSelectedShot(opt.id)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedShot === opt.id
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        {opt.keyNum}. {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* Aim Direction Pad */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setAimX(-0.75);
                        setBatsmanCreaseX((x) => {
                          const nx = Math.max(-0.75, x - 0.16);
                          viewportRef.current?.setBatsmanOffset(nx);
                          return nx;
                        });
                      }}
                      className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      A · Off
                    </button>
                    <button
                      onClick={() => {
                        setAimX(0);
                        setAimForward(0.85);
                      }}
                      className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      W · Front
                    </button>
                    <button
                      onClick={() => setAimForward(-0.85)}
                      className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      S · Back
                    </button>
                    <button
                      onClick={() => {
                        setAimX(0.75);
                        setBatsmanCreaseX((x) => {
                          const nx = Math.min(0.75, x + 0.16);
                          viewportRef.current?.setBatsmanOffset(nx);
                          return nx;
                        });
                      }}
                      className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      D · Leg
                    </button>
                  </div>

                  {/* Swing & Sprint Buttons */}
                  <button
                    onClick={() => viewportRef.current?.triggerBatSwing(selectedShot, aimX, aimForward)}
                    className="px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs tracking-wide uppercase whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Swing (Space)
                  </button>
                  <button
                    onClick={() => viewportRef.current?.requestExtraRun(true)}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Run (Shift)
                  </button>
                </>
              ) : (
                <>
                  {/* Bowling Delivery Selector */}
                  <div className="flex flex-wrap items-center justify-center gap-1 bg-slate-900/90 p-1 rounded-lg border border-slate-700/60">
                    {DELIVERY_OPTIONS.map((d) => (
                      <button
                        key={d.id}
                        onClick={() => {
                          setSelectedDelivery(d.id);
                          const def = getDeliveryDefaults(d.id);
                          setPitchTarget((pt) => ({ ...pt, z: def.defaultZ }));
                        }}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedDelivery === d.id
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  {/* Mobile Pitch Aim Nudges */}
                  {isMobileUi && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setPitchTarget((pt) => ({ ...pt, x: Math.max(-0.85, pt.x - 0.14) }))}
                        className="px-2.5 py-1.5 rounded bg-slate-800 text-xs text-white"
                      >
                        ◄
                      </button>
                      <button
                        onClick={() => setPitchTarget((pt) => ({ ...pt, z: Math.max(-1, pt.z - 0.5) }))}
                        className="px-2.5 py-1.5 rounded bg-slate-800 text-xs text-white"
                      >
                        ▲
                      </button>
                      <button
                        onClick={() => setPitchTarget((pt) => ({ ...pt, z: Math.min(9, pt.z + 0.5) }))}
                        className="px-2.5 py-1.5 rounded bg-slate-800 text-xs text-white"
                      >
                        ▼
                      </button>
                      <button
                        onClick={() => setPitchTarget((pt) => ({ ...pt, x: Math.min(0.85, pt.x + 0.14) }))}
                        className="px-2.5 py-1.5 rounded bg-slate-800 text-xs text-white"
                      >
                        ►
                      </button>
                    </div>
                  )}

                  <button
                    disabled={ballPhase !== 'idle'}
                    onClick={() => bowlDelivery()}
                    className="px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 font-bold text-xs tracking-wide uppercase whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {ballPhase === 'idle' ? 'Bowl Delivery (Space)' : 'Delivery in Play...'}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* TOSS MODAL */}
      {matchPhase === 'toss' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(7, 13, 26, 0.82)' }}>
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0b1529] p-6 shadow-2xl text-center">
            <div className="text-xs font-semibold tracking-wider uppercase text-sky-400 mb-1">
              {config.format} Match · {stadium.name}
            </div>
            <h2 className="font-display text-3xl font-bold text-white uppercase tracking-wide mb-4">
              The Coin Toss
            </h2>
            <div className="flex items-center justify-center gap-6 mb-6">
              <div className="flex flex-col items-center gap-2">
                <TeamFlag team={userTeam} size="lg" />
                <span className="text-sm font-semibold text-white">{userTeam.name}</span>
              </div>
              <span className="font-display text-xl text-amber-400 font-bold">VS</span>
              <div className="flex flex-col items-center gap-2">
                <TeamFlag team={aiTeam} size="lg" />
                <span className="text-sm font-semibold text-white">{aiTeam.name}</span>
              </div>
            </div>

            {!tossCall ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-300">Call the coin in the air:</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => handleCoinToss('Heads')}
                    className="py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    Heads
                  </button>
                  <button
                    onClick={() => handleCoinToss('Tails')}
                    className="py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    Tails
                  </button>
                </div>
              </div>
            ) : tossWinner === 'user' ? (
              <div className="space-y-3">
                <p className="text-sm text-amber-300 font-semibold">You won the toss! Select your choice:</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => handleTossElect('bat')}
                    className="py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    Bat First
                  </button>
                  <button
                    onClick={() => handleTossElect('bowl')}
                    className="py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    Bowl First
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-200">{bannerText}</p>
            )}
          </div>
        </div>
      )}

      {/* INNINGS BREAK MODAL */}
      {matchPhase === 'innings_break' && innings1Summary && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(7, 13, 26, 0.84)' }}>
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0b1529] p-6 shadow-2xl text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-1">Innings Break</div>
            <h2 className="font-display text-3xl font-bold text-white uppercase mb-3">
              {getTeamById(innings1Summary.battingTeamId).name}: {innings1Summary.runs}/{innings1Summary.wickets}
            </h2>
            <p className="text-sm text-slate-300 mb-6">
              {getTeamById(innings1Summary.bowlingTeamId).name} needs <strong className="text-amber-300">{targetScore} runs</strong> from{' '}
              {config.overs} overs to win.
            </p>
            <button
              onClick={startSecondInnings}
              className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <FastForward className="w-4 h-4" />
              Start 2nd Innings
            </button>
          </div>
        </div>
      )}

      {/* MATCH FINISHED MODAL */}
      {matchPhase === 'finished' && innings1Summary && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(7, 13, 26, 0.88)' }}>
          <div className="w-full max-w-lg rounded-2xl border border-amber-500/40 bg-[#0b1529] p-6 shadow-2xl">
            <div className="flex items-center justify-center gap-2 text-amber-400 mb-2">
              <Trophy className="w-6 h-6" />
              <span className="text-xs font-bold uppercase tracking-wider">Match Result</span>
            </div>
            <h2 className="font-display text-3xl font-bold text-white text-center uppercase mb-4">
              {(() => {
                const userIn1 = innings1Summary.battingTeamId === config.userTeamId;
                const u = userIn1 ? innings1Summary : innings;
                const a = userIn1 ? innings : innings1Summary;
                if (u.runs > a.runs) return `${userTeam.name} Victory!`;
                if (a.runs > u.runs) return `${aiTeam.name} Victory`;
                return 'Match Tied!';
              })()}
            </h2>
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/70">
                <div className="text-xs text-slate-400">{getTeamById(innings1Summary.battingTeamId).name}</div>
                <div className="font-mono-tabular text-xl font-bold text-white">
                  {innings1Summary.runs}/{innings1Summary.wickets} ({formatOvers(innings1Summary.legalBalls)})
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/70">
                <div className="text-xs text-slate-400">{getTeamById(innings.battingTeamId).name}</div>
                <div className="font-mono-tabular text-xl font-bold text-white">
                  {innings.runs}/{innings.wickets} ({formatOvers(innings.legalBalls)})
                </div>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-300 flex items-center justify-between mb-6">
              <span>Your Batting: <strong className="text-amber-300">{userStatsRef.current.runs} runs</strong></span>
              <span>Bowling: <strong className="text-sky-300">{userStatsRef.current.wickets} wkts</strong></span>
              <span>Sixes: <strong className="text-white">{userStatsRef.current.sixes}</strong></span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowScorecard(true)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm cursor-pointer"
              >
                Full Scorecard
              </button>
              <button
                onClick={onExitMatch}
                className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRS BALL-TRACKING MODAL */}
      {drsModal && (
        <div className="absolute top-24 right-4 z-30 w-72 rounded-xl border border-red-500/60 bg-[#0b1529] p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <span className="font-display text-lg font-bold text-white uppercase flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-red-400" />
              DRS Ball Tracking
            </span>
            <button
              onClick={() => {
                setDrsModal(null);
                viewportRef.current?.toggleDrsOverlay(false);
              }}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-800">
              <span className="text-slate-400">Pitching</span>
              <span className="font-semibold text-white">{drsModal.pitching}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-800">
              <span className="text-slate-400">Impact</span>
              <span className="font-semibold text-white">{drsModal.impact}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-800">
              <span className="text-slate-400">Wickets</span>
              <span className="font-semibold text-amber-300">{drsModal.wickets}</span>
            </div>
          </div>
          <div
            className={`mt-3 py-2 text-center rounded-lg font-bold text-xs uppercase ${
              drsModal.overturned ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
            }`}
          >
            {drsModal.overturned ? 'Decision Overturned — Not Out' : 'Decision Upheld — Out'}
          </div>
        </div>
      )}

      {/* FULL SCORECARD MODAL */}
      {showScorecard && (
        <div className="absolute inset-0 z-40 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(7, 13, 26, 0.88)' }}>
          <div className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0b1529] p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
              <div>
                <h3 className="font-display text-2xl font-bold text-white uppercase">
                  {battingTeamObj.name} Innings Scorecard
                </h3>
                <p className="text-xs text-slate-400">
                  Total: {innings.runs}/{innings.wickets} ({formatOvers(innings.legalBalls)} ov) · Extras: {innings.extras.wides + innings.extras.noBalls + innings.extras.byes} (W {innings.extras.wides})
                </p>
              </div>
              <button
                onClick={() => setShowScorecard(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                Close
              </button>
            </div>

            <table className="w-full text-xs text-left mb-6">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800">
                  <th className="py-2">Batter</th>
                  <th className="py-2">Dismissal</th>
                  <th className="py-2 text-right">R</th>
                  <th className="py-2 text-right">B</th>
                  <th className="py-2 text-right">4s</th>
                  <th className="py-2 text-right">6s</th>
                  <th className="py-2 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono-tabular">
                {innings.battingStats.map((b, idx) => (
                  <tr key={b.playerId} className={idx === innings.strikerIdx ? 'bg-sky-500/10' : ''}>
                    <td className="py-2 font-sans font-medium text-white">
                      {b.name} {idx === innings.strikerIdx ? '*' : ''}
                    </td>
                    <td className="py-2 font-sans text-slate-400">{b.dismissalText}</td>
                    <td className="py-2 text-right font-bold text-amber-300">{b.runs}</td>
                    <td className="py-2 text-right text-slate-300">{b.balls}</td>
                    <td className="py-2 text-right text-slate-300">{b.fours}</td>
                    <td className="py-2 text-right text-slate-300">{b.sixes}</td>
                    <td className="py-2 text-right text-slate-400">
                      {b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h4 className="font-display text-lg font-bold text-white uppercase mb-2">Bowling Figures</h4>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800">
                  <th className="py-2">Bowler</th>
                  <th className="py-2 text-right">O</th>
                  <th className="py-2 text-right">R</th>
                  <th className="py-2 text-right">W</th>
                  <th className="py-2 text-right">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono-tabular">
                {innings.bowlingStats.map((bw) => (
                  <tr key={bw.playerId}>
                    <td className="py-2 font-sans font-medium text-white">{bw.name}</td>
                    <td className="py-2 text-right text-slate-300">{formatOvers(bw.balls)}</td>
                    <td className="py-2 text-right text-slate-300">{bw.runsConceded}</td>
                    <td className="py-2 text-right font-bold text-sky-400">{bw.wickets}</td>
                    <td className="py-2 text-right text-slate-400">
                      {bw.balls > 0 ? ((bw.runsConceded / bw.balls) * 6).toFixed(2) : '0.00'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PAUSE MENU MODAL */}
      {showPause && (
        <div className="absolute inset-0 z-40 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(7, 13, 26, 0.85)' }}>
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0b1529] p-6 shadow-2xl space-y-4">
            <h3 className="font-display text-2xl font-bold text-white uppercase text-center">Match Paused</h3>

            <div className="space-y-2">
              <label className="block text-xs text-slate-400">Camera Angle</label>
              <div className="grid grid-cols-2 gap-1.5">
                {CAMERA_OPTIONS.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCameraMode(c.id)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium cursor-pointer ${
                      cameraMode === c.id ? 'bg-sky-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between py-2 border-y border-slate-800">
              <span className="text-xs text-slate-300">Audio Volume</span>
              <button
                onClick={() =>
                  onUpdateSettings({
                    masterVolume: saveData.settings.masterVolume > 0 ? 0 : 0.75,
                  })
                }
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800 text-xs text-white cursor-pointer"
              >
                {saveData.settings.masterVolume > 0 ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {saveData.settings.masterVolume > 0 ? 'Sound On' : 'Muted'}
              </button>
            </div>

            <div className="text-xs text-slate-400 space-y-1 bg-slate-900/70 p-3 rounded-xl">
              <div className="font-semibold text-slate-200 mb-1 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                Controls Guide
              </div>
              <div>W/A/S/D: Move / Shot Aim / Pitch Target</div>
              <div>1–5: Shot Type · Space: Swing / Bowl</div>
              <div>Shift: Sprint Extra Run · Drag: Camera</div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={() => setShowPause(false)}
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Resume Match
              </button>
              <button
                onClick={onExitMatch}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Exit to Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
