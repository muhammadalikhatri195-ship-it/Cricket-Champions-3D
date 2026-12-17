import React, { useEffect, useState } from 'react';
import { audioEngine } from './audio/soundEngine';
import {
  CareerScreen,
  ProfileScreen,
  SettingsScreen,
  StoreScreen,
} from './components/CareerStoreSettingsScreens';
import { MainMenu } from './components/MainMenu';
import { MatchScreen } from './components/MatchScreen';
import { MatchSetupScreen } from './components/MatchSetupScreen';
import { MultiplayerScreen } from './components/MultiplayerScreen';
import {
  PlayerCustomizationScreen,
  StadiumSelectionScreen,
  TeamSelectionScreen,
} from './components/TeamsAndStadiumsScreens';
import {
  CustomTournamentScreen,
  WorldCupScreen,
} from './components/TournamentsScreens';
import { ACHIEVEMENTS, STORE_ITEMS } from './data/storeAndRewards';
import { getTeamById } from './data/teams';
import type {
  MatchConfig,
  MatchSummaryRecord,
  ScreenId,
  UserSaveData,
} from './types/game';
import {
  calculateLevelFromXp,
  getDefaultSaveData,
  loadSaveData,
  persistSaveData,
} from './utils/storage';

export default function App() {
  const [saveData, setSaveData] = useState<UserSaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenId>('menu');
  const [activeTeamId, setActiveTeamId] = useState<string>('pakistan');
  const [activeStadiumId, setActiveStadiumId] = useState<string>('karachi');
  const [activeMatchConfig, setActiveMatchConfig] = useState<MatchConfig | null>(null);

  useEffect(() => {
    persistSaveData(saveData);
    audioEngine.applySettings(saveData.settings);
  }, [saveData]);

  useEffect(() => {
    if (screen === 'gameplay') {
      audioEngine.stopMenuMusic();
    }
  }, [screen]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const canClaimDaily = saveData.lastDailyLoginDate !== todayStr;

  const handleClaimDaily = () => {
    if (!canClaimDaily) return;
    setSaveData((prev) => ({
      ...prev,
      coins: prev.coins + 150,
      xp: prev.xp + 50,
      level: calculateLevelFromXp(prev.xp + 50),
      lastDailyLoginDate: todayStr,
      dailyStreak: prev.dailyStreak + 1,
    }));
  };

  const handleUpdateSettings = (patch: Partial<UserSaveData['settings']>) => {
    setSaveData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleStartMatch = (config: MatchConfig) => {
    setActiveMatchConfig(config);
    setScreen('gameplay');
  };

  const handleQuickMatch = () => {
    const oppId = activeTeamId === 'india' ? 'pakistan' : 'india';
    handleStartMatch({
      mode: 'quick',
      format: 'CUSTOM',
      overs: 5,
      userTeamId: activeTeamId,
      aiTeamId: oppId,
      stadiumId: activeStadiumId,
      difficulty: saveData.settings.difficulty,
    });
  };

  const handleMatchComplete = (
    summary: MatchSummaryRecord,
    userBattingRuns: number,
    userWicketsTaken: number,
    userSixes: number,
  ) => {
    setSaveData((prev) => {
      let bonusCoins = 0;
      const unlockedAch = [...prev.achievementsUnlocked];
      const grantAch = (id: string) => {
        if (!unlockedAch.includes(id)) {
          unlockedAch.push(id);
          const def = ACHIEVEMENTS.find((a) => a.id === id);
          if (def) bonusCoins += def.rewardCoins;
        }
      };

      grantAch('first_match');
      if (userSixes > 0) grantAch('first_six');
      if (userBattingRuns >= 50) grantAch('fifty_run');
      if (userWicketsTaken >= 3) grantAch('hat_trick_or_3w');

      // Update Daily Challenges
      const dailyChallenges = prev.dailyChallenges.map((dc) => {
        if (dc.id === 'dc_runs_30') return { ...dc, progress: dc.progress + userBattingRuns };
        if (dc.id === 'dc_wickets_2') return { ...dc, progress: dc.progress + userWicketsTaken };
        if (dc.id === 'dc_sixes_2') return { ...dc, progress: dc.progress + userSixes };
        return dc;
      });

      // Update Career Mode if match was career
      let career = { ...prev.career };
      if (activeMatchConfig?.mode === 'career' && career.started) {
        const matchesPlayed = career.matchesPlayed + 1;
        const totalRuns = career.totalRuns + userBattingRuns;
        const totalWickets = career.totalWickets + userWicketsTaken;
        const highScore = Math.max(career.highScore, userBattingRuns);
        const tier =
          matchesPlayed >= 8
            ? 'World Champion Captain'
            : matchesPlayed >= 5
              ? 'International Squad'
              : matchesPlayed >= 3
                ? 'National T20 League'
                : matchesPlayed >= 1
                  ? 'Domestic First-Class'
                  : 'Club Academy';
        if (tier === 'International Squad' || tier === 'World Champion Captain') {
          grantAch('career_intl');
        }
        career = {
          ...career,
          matchesPlayed,
          inningsPlayed: career.inningsPlayed + 1,
          totalRuns,
          highScore,
          fifties: career.fifties + (userBattingRuns >= 50 && userBattingRuns < 100 ? 1 : 0),
          hundreds: career.hundreds + (userBattingRuns >= 100 ? 1 : 0),
          totalWickets,
          skillPoints: career.skillPoints + (summary.won ? 2 : 1),
          tier,
        };
      }

      // Update World Cup if match was World Cup
      let worldCup = prev.worldCup;
      let trophiesAdded = 0;
      if (activeMatchConfig?.mode === 'world_cup' && activeMatchConfig.tournamentMatchId && worldCup.active) {
        const winId = summary.won ? summary.userTeamId : summary.aiTeamId;
        const loseId = summary.won ? summary.aiTeamId : summary.userTeamId;
        const playedFix = worldCup.fixtures.find((f) => f.id === activeMatchConfig.tournamentMatchId);
        const fixtures = worldCup.fixtures.map((f) =>
          f.id === activeMatchConfig.tournamentMatchId
            ? { ...f, played: true, winnerId: winId, summaryText: summary.resultText }
            : f,
        );
        const standings =
          playedFix?.stage === 'Group'
            ? worldCup.standings.map((s) =>
                s.teamId === winId
                  ? { ...s, played: s.played + 1, won: s.won + 1, points: s.points + 2, nrr: Number((s.nrr + 0.5).toFixed(2)) }
                  : s.teamId === loseId
                    ? { ...s, played: s.played + 1, lost: s.lost + 1, nrr: Number((s.nrr - 0.5).toFixed(2)) }
                    : s,
              )
            : worldCup.standings;

        let championTeamId = worldCup.championTeamId;
        if (playedFix?.stage === 'Final') {
          championTeamId = winId;
          if (winId === worldCup.userTeamId) {
            trophiesAdded = 1;
            grantAch('world_cup_winner');
          }
        }
        worldCup = { ...worldCup, fixtures, standings, championTeamId };
      }

      // Update Custom Tournament if match was Tournament
      let customTournament = prev.customTournament;
      if (activeMatchConfig?.mode === 'tournament' && activeMatchConfig.tournamentMatchId && customTournament.active) {
        const winId = summary.won ? summary.userTeamId : summary.aiTeamId;
        const loseId = summary.won ? summary.aiTeamId : summary.userTeamId;
        const fixtures = customTournament.fixtures.map((f) =>
          f.id === activeMatchConfig.tournamentMatchId
            ? { ...f, played: true, winnerId: winId, summaryText: summary.resultText }
            : f,
        );
        const standings = customTournament.standings.map((s) =>
          s.teamId === winId
            ? { ...s, played: s.played + 1, won: s.won + 1, points: s.points + 2, nrr: Number((s.nrr + 0.45).toFixed(2)) }
            : s.teamId === loseId
              ? { ...s, played: s.played + 1, lost: s.lost + 1, nrr: Number((s.nrr - 0.45).toFixed(2)) }
              : s,
        );
        const allDone = fixtures.every((f) => f.played);
        const topTeam = [...standings].sort((a, b) => b.points - a.points || b.nrr - a.nrr)[0]?.teamId ?? null;
        if (allDone && topTeam === customTournament.userTeamId) {
          trophiesAdded += 1;
        }
        customTournament = {
          ...customTournament,
          fixtures,
          standings,
          championTeamId: allDone ? topTeam : null,
        };
      }

      const nextXp = prev.xp + summary.xpEarned;
      return {
        ...prev,
        xp: nextXp,
        level: calculateLevelFromXp(nextXp),
        coins: prev.coins + summary.coinsEarned + bonusCoins,
        trophies: prev.trophies + trophiesAdded,
        achievementsUnlocked: unlockedAch,
        dailyChallenges,
        career,
        worldCup,
        customTournament,
        matchHistory: [summary, ...prev.matchHistory].slice(0, 30),
      };
    });
  };

  if (screen === 'gameplay' && activeMatchConfig) {
    return (
      <MatchScreen
        config={activeMatchConfig}
        saveData={saveData}
        onUpdateSettings={handleUpdateSettings}
        onMatchComplete={handleMatchComplete}
        onExitMatch={() => {
          setActiveMatchConfig(null);
          setScreen(
            activeMatchConfig.mode === 'world_cup'
              ? 'world_cup'
              : activeMatchConfig.mode === 'tournament'
                ? 'tournament'
                : activeMatchConfig.mode === 'career'
                  ? 'career'
                  : 'menu',
          );
        }}
      />
    );
  }

  if (screen === 'match_setup') {
    return (
      <MatchSetupScreen
        saveData={saveData}
        initialUserTeamId={activeTeamId}
        initialStadiumId={activeStadiumId}
        onBack={() => setScreen('menu')}
        onStartMatch={handleStartMatch}
      />
    );
  }

  if (screen === 'team_selection') {
    return (
      <TeamSelectionScreen
        saveData={saveData}
        activeTeamId={activeTeamId}
        onSelectActiveTeam={(id) => setActiveTeamId(id)}
        onUnlockTeam={(teamId, cost) =>
          setSaveData((prev) =>
            prev.coins >= cost && !prev.unlockedTeams.includes(teamId)
              ? {
                  ...prev,
                  coins: prev.coins - cost,
                  unlockedTeams: [...prev.unlockedTeams, teamId],
                }
              : prev,
          )
        }
        onUpdatePlayingXI={(teamId, playerIds) =>
          setSaveData((prev) => ({
            ...prev,
            playingXIs: {
              ...prev.playingXIs,
              [teamId]: playerIds.length === 11 ? playerIds : getTeamById(teamId).squad.slice(0, 11).map((p) => p.id),
            },
          }))
        }
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'stadium_selection') {
    return (
      <StadiumSelectionScreen
        saveData={saveData}
        activeStadiumId={activeStadiumId}
        onSelectStadium={(id) => setActiveStadiumId(id)}
        onUnlockStadium={(stadiumId, cost) =>
          setSaveData((prev) =>
            prev.coins >= cost && !prev.unlockedStadiums.includes(stadiumId)
              ? {
                  ...prev,
                  coins: prev.coins - cost,
                  unlockedStadiums: [...prev.unlockedStadiums, stadiumId],
                }
              : prev,
          )
        }
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'player_customization') {
    return (
      <PlayerCustomizationScreen
        saveData={saveData}
        onSaveCustomPlayer={(cp) =>
          setSaveData((prev) => ({
            ...prev,
            customPlayer: cp,
            career: { ...prev.career, playerName: cp.name, battingHand: cp.battingHand },
          }))
        }
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'world_cup') {
    return (
      <WorldCupScreen
        saveData={saveData}
        onUpdateWorldCup={(wc) => setSaveData((prev) => ({ ...prev, worldCup: wc }))}
        onPlayMatch={handleStartMatch}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'tournament') {
    return (
      <CustomTournamentScreen
        saveData={saveData}
        onUpdateTournament={(ct) => setSaveData((prev) => ({ ...prev, customTournament: ct }))}
        onPlayMatch={handleStartMatch}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'career') {
    return (
      <CareerScreen
        saveData={saveData}
        onUpdateCareer={(career) => setSaveData((prev) => ({ ...prev, career }))}
        onPlayCareerMatch={handleStartMatch}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'multiplayer') {
    return (
      <MultiplayerScreen
        saveData={saveData}
        activeTeamId={activeTeamId}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'store') {
    return (
      <StoreScreen
        saveData={saveData}
        onBuyItem={(itemId) => {
          const item = STORE_ITEMS.find((i) => i.id === itemId);
          if (!item) return;
          setSaveData((prev) => {
            if (prev.coins < item.price) return prev;
            if (item.category === 'Boost') {
              const nextXp = prev.xp + 250;
              return {
                ...prev,
                coins: prev.coins - item.price,
                xp: nextXp,
                level: calculateLevelFromXp(nextXp),
                career: { ...prev.career, skillPoints: prev.career.skillPoints + 2 },
              };
            }
            if (prev.ownedStoreItems.includes(item.id)) return prev;
            return {
              ...prev,
              coins: prev.coins - item.price,
              ownedStoreItems: [...prev.ownedStoreItems, item.id],
              equippedBatId: item.category === 'Bat' ? item.id : prev.equippedBatId,
              equippedHelmetId: item.category === 'Helmet' ? item.id : prev.equippedHelmetId,
            };
          });
        }}
        onEquipItem={(category, itemId) =>
          setSaveData((prev) => ({
            ...prev,
            equippedBatId: category === 'Bat' ? itemId : prev.equippedBatId,
            equippedHelmetId: category === 'Helmet' ? itemId : prev.equippedHelmetId,
          }))
        }
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'settings') {
    return (
      <SettingsScreen
        saveData={saveData}
        onUpdateSettings={handleUpdateSettings}
        onResetSave={() => setSaveData(getDefaultSaveData())}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'profile') {
    return (
      <ProfileScreen
        saveData={saveData}
        onUpdateProfileName={(profileName) => setSaveData((prev) => ({ ...prev, profileName }))}
        onClaimChallenge={(challengeId) =>
          setSaveData((prev) => {
            const dc = prev.dailyChallenges.find((c) => c.id === challengeId);
            if (!dc || dc.claimed || dc.progress < dc.target) return prev;
            const nextXp = prev.xp + dc.rewardXp;
            return {
              ...prev,
              coins: prev.coins + dc.rewardCoins,
              xp: nextXp,
              level: calculateLevelFromXp(nextXp),
              dailyChallenges: prev.dailyChallenges.map((c) =>
                c.id === challengeId ? { ...c, claimed: true } : c,
              ),
            };
          })
        }
        onBack={() => setScreen('menu')}
      />
    );
  }

  return (
    <MainMenu
      saveData={saveData}
      activeTeamId={activeTeamId}
      activeStadiumId={activeStadiumId}
      canClaimDaily={canClaimDaily}
      onClaimDaily={handleClaimDaily}
      onNavigate={setScreen}
      onQuickMatch={handleQuickMatch}
    />
  );
}
