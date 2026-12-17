import React, { useState } from 'react';
import { ArrowLeft, FastForward, Play, RotateCcw, Trophy } from 'lucide-react';
import { audioEngine } from '../audio/soundEngine';
import { STADIUMS } from '../data/stadiums';
import { TEAMS, getTeamById } from '../data/teams';
import type {
  CustomTournamentState,
  MatchConfig,
  MatchFormat,
  UserSaveData,
  WorldCupFixture,
  WorldCupState,
  WorldCupTableEntry,
} from '../types/game';
import { TeamFlag } from './TeamFlag';

interface WorldCupProps {
  saveData: UserSaveData;
  onUpdateWorldCup: (wc: WorldCupState) => void;
  onPlayMatch: (config: MatchConfig) => void;
  onBack: () => void;
}

export function generateWorldCupBracket(userTeamId: string, format: MatchFormat, stadiumId: string): WorldCupState {
  const allIds = TEAMS.map((t) => t.id);
  const groupAIds = allIds.slice(0, 5);
  const groupBIds = allIds.slice(5, 10);

  const standings: WorldCupTableEntry[] = [
    ...groupAIds.map((id) => ({ teamId: id, group: 'A' as const, played: 0, won: 0, lost: 0, points: 0, nrr: 0 })),
    ...groupBIds.map((id) => ({ teamId: id, group: 'B' as const, played: 0, won: 0, lost: 0, points: 0, nrr: 0 })),
  ];

  const fixtures: WorldCupFixture[] = [];
  const makeGroupFixtures = (ids: string[], group: 'A' | 'B') => {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        fixtures.push({
          id: `wc_${group}_${ids[i]}_${ids[j]}`,
          stage: 'Group',
          group,
          teamA: ids[i],
          teamB: ids[j],
          played: false,
        });
      }
    }
  };
  makeGroupFixtures(groupAIds, 'A');
  makeGroupFixtures(groupBIds, 'B');

  return {
    active: true,
    userTeamId,
    format,
    stadiumId,
    standings,
    fixtures,
    championTeamId: null,
  };
}

export const WorldCupScreen: React.FC<WorldCupProps> = ({
  saveData,
  onUpdateWorldCup,
  onPlayMatch,
  onBack,
}) => {
  const wc = saveData.worldCup;
  const [setupTeam, setSetupTeam] = useState(wc.userTeamId || 'pakistan');
  const [setupFormat, setSetupFormat] = useState<MatchFormat>('T20');

  const simulateFixture = (fix: WorldCupFixture, standings: WorldCupTableEntry[]) => {
    const tA = getTeamById(fix.teamA);
    const tB = getTeamById(fix.teamB);
    const probA = 0.5 + (tA.ratings.overall - tB.ratings.overall) * 0.025;
    const winnerId = Math.random() < probA ? tA.id : tB.id;
    const loserId = winnerId === tA.id ? tB.id : tA.id;
    const marginRuns = 6 + Math.floor(Math.random() * 38);

    const nextStandings = standings.map((s) => {
      if (s.teamId === winnerId && fix.stage === 'Group') {
        return {
          ...s,
          played: s.played + 1,
          won: s.won + 1,
          points: s.points + 2,
          nrr: Number((s.nrr + marginRuns / 40).toFixed(2)),
        };
      }
      if (s.teamId === loserId && fix.stage === 'Group') {
        return {
          ...s,
          played: s.played + 1,
          lost: s.lost + 1,
          nrr: Number((s.nrr - marginRuns / 40).toFixed(2)),
        };
      }
      return s;
    });

    return {
      updatedFixture: {
        ...fix,
        played: true,
        winnerId,
        summaryText: `${getTeamById(winnerId).shortCode} won by ${marginRuns} runs`,
      },
      nextStandings,
    };
  };

  const handleSimulateAiRound = () => {
    audioEngine.playMenuClick(700);
    let standings = [...wc.standings];
    let fixtures = wc.fixtures.map((f) => ({ ...f }));
    let simulatedCount = 0;

    for (let i = 0; i < fixtures.length; i++) {
      const f = fixtures[i];
      if (!f.played && f.teamA !== wc.userTeamId && f.teamB !== wc.userTeamId) {
        const res = simulateFixture(f, standings);
        fixtures[i] = res.updatedFixture;
        standings = res.nextStandings;
        simulatedCount++;
        if (simulatedCount >= 4) break;
      }
    }

    // Generate Semi-Finals if all group matches played
    const groupDone = fixtures.filter((f) => f.stage === 'Group').every((f) => f.played);
    const hasSemis = fixtures.some((f) => f.stage === 'Semi-Final');
    if (groupDone && !hasSemis) {
      const topA = [...standings].filter((s) => s.group === 'A').sort((a, b) => b.points - a.points || b.nrr - a.nrr);
      const topB = [...standings].filter((s) => s.group === 'B').sort((a, b) => b.points - a.points || b.nrr - a.nrr);
      fixtures.push(
        { id: 'wc_sf1', stage: 'Semi-Final', teamA: topA[0].teamId, teamB: topB[1].teamId, played: false },
        { id: 'wc_sf2', stage: 'Semi-Final', teamA: topB[0].teamId, teamB: topA[1].teamId, played: false },
      );
    }

    // Generate Final if Semis done
    const semis = fixtures.filter((f) => f.stage === 'Semi-Final');
    const hasFinal = fixtures.some((f) => f.stage === 'Final');
    if (semis.length === 2 && semis.every((s) => s.played) && !hasFinal) {
      fixtures.push({
        id: 'wc_final',
        stage: 'Final',
        teamA: semis[0].winnerId!,
        teamB: semis[1].winnerId!,
        played: false,
      });
    }

    const finalMatch = fixtures.find((f) => f.stage === 'Final' && f.played);
    onUpdateWorldCup({
      ...wc,
      standings,
      fixtures,
      championTeamId: finalMatch?.winnerId ?? wc.championTeamId,
    });
  };

  const nextUserFixture = wc.fixtures.find(
    (f) => !f.played && (f.teamA === wc.userTeamId || f.teamB === wc.userTeamId),
  );

  const launchFixtureMatch = (fix: WorldCupFixture) => {
    const oppId = fix.teamA === wc.userTeamId ? fix.teamB : fix.teamA;
    onPlayMatch({
      mode: 'world_cup',
      format: wc.format,
      overs: wc.format === 'T10' ? 10 : wc.format === 'ODI' ? 50 : 20,
      userTeamId: wc.userTeamId,
      aiTeamId: oppId,
      stadiumId: wc.stadiumId,
      difficulty: saveData.settings.difficulty,
      tournamentMatchId: fix.id,
    });
  };

  return (
    <div className="w-full h-full overflow-y-auto bg-[#070d1a] p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <button
            onClick={() => {
              audioEngine.playMenuClick();
              onBack();
            }}
            className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-sky-400 text-sm font-medium text-white flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <h2 className="font-display text-3xl font-bold text-white uppercase tracking-wide flex items-center gap-2">
            <Trophy className="w-7 h-7 text-amber-400" />
            Cricket World Cup
          </h2>
          {wc.active ? (
            <button
              onClick={() => onUpdateWorldCup({ ...wc, active: false, championTeamId: null })}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New World Cup
            </button>
          ) : (
            <div className="w-24" />
          )}
        </div>

        {!wc.active ? (
          <div className="max-w-2xl mx-auto p-6 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-5">
            <h3 className="font-display text-2xl font-bold text-white uppercase">Enter the World Cup</h3>
            <p className="text-sm text-slate-400">
              10 nations divided into two groups. Finish top 2 in your group to reach the Semi-Finals and lift the World Cup trophy.
            </p>

            <div>
              <label className="block text-xs text-slate-400 mb-2">Select Format</label>
              <div className="grid grid-cols-3 gap-2">
                {(['T10', 'T20', 'ODI'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => setSetupFormat(fmt)}
                    className={`py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                      setupFormat === fmt ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-2">Choose Your Nation</label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {TEAMS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setSetupTeam(t.id)}
                    className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer ${
                      setupTeam === t.id ? 'bg-sky-500/20 border-sky-400 text-white' : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <TeamFlag team={t} size="sm" />
                    <span className="text-xs font-bold">{t.shortCode}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                audioEngine.playMenuClick(800);
                onUpdateWorldCup(generateWorldCupBracket(setupTeam, setupFormat, 'melbourne'));
              }}
              className="w-full py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm uppercase cursor-pointer"
            >
              Launch World Cup Tournament
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {wc.championTeamId && (
              <div className="p-5 rounded-2xl bg-amber-400/15 border border-amber-400/60 text-center">
                <div className="font-display text-3xl font-extrabold text-amber-300 uppercase">
                  {getTeamById(wc.championTeamId).name} Are World Champions!
                </div>
              </div>
            )}

            {/* Action Bar */}
            <div className="p-4 rounded-2xl bg-[#0b1529] border border-slate-800 flex flex-wrap items-center justify-between gap-4">
              {nextUserFixture ? (
                <div className="flex items-center gap-3">
                  <TeamFlag team={getTeamById(nextUserFixture.teamA)} size="md" />
                  <span className="font-display text-lg font-bold text-white uppercase">
                    {getTeamById(nextUserFixture.teamA).shortCode} vs {getTeamById(nextUserFixture.teamB).shortCode}
                  </span>
                  <TeamFlag team={getTeamById(nextUserFixture.teamB)} size="md" />
                  <span className="text-xs text-amber-400 font-semibold ml-2">{nextUserFixture.stage}</span>
                </div>
              ) : (
                <div className="text-sm text-slate-300">
                  Simulate AI fixtures to advance to the knockout rounds.
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSimulateAiRound}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <FastForward className="w-4 h-4 text-sky-400" />
                  Simulate AI Matches
                </button>
                {nextUserFixture && (
                  <button
                    onClick={() => launchFixtureMatch(nextUserFixture)}
                    className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    Play Match
                  </button>
                )}
              </div>
            </div>

            {/* Group A & Group B Points Tables */}
            <div className="grid md:grid-cols-2 gap-6">
              {(['A', 'B'] as const).map((grp) => {
                const rows = wc.standings
                  .filter((s) => s.group === grp)
                  .sort((a, b) => b.points - a.points || b.nrr - a.nrr);
                return (
                  <div key={grp} className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800">
                    <h3 className="font-display text-xl font-bold text-white uppercase mb-3">
                      Group {grp} Standings
                    </h3>
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="text-slate-400 border-b border-slate-800">
                          <th className="py-2">Team</th>
                          <th className="py-2 text-right">P</th>
                          <th className="py-2 text-right">W</th>
                          <th className="py-2 text-right">L</th>
                          <th className="py-2 text-right">NRR</th>
                          <th className="py-2 text-right">PTS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono-tabular">
                        {rows.map((r, idx) => {
                          const t = getTeamById(r.teamId);
                          return (
                            <tr key={r.teamId} className={r.teamId === wc.userTeamId ? 'bg-sky-500/10' : ''}>
                              <td className="py-2.5 font-sans font-semibold text-white flex items-center gap-2">
                                <span className="text-slate-500 w-3">{idx + 1}</span>
                                <TeamFlag team={t} size="sm" />
                                <span>{t.name}</span>
                              </td>
                              <td className="py-2.5 text-right text-slate-300">{r.played}</td>
                              <td className="py-2.5 text-right text-slate-300">{r.won}</td>
                              <td className="py-2.5 text-right text-slate-300">{r.lost}</td>
                              <td className="py-2.5 text-right text-slate-400">{r.nrr.toFixed(2)}</td>
                              <td className="py-2.5 text-right font-bold text-amber-400">{r.points}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>

            {/* Fixtures List */}
            <div className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800">
              <h3 className="font-display text-xl font-bold text-white uppercase mb-3">
                Tournament Fixtures
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto">
                {wc.fixtures.map((f) => (
                  <div
                    key={f.id}
                    className={`p-3 rounded-xl border text-xs ${
                      f.played ? 'bg-slate-900/50 border-slate-800 text-slate-400' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-sky-400 mb-1">
                      <span>{f.stage} {f.group ? `· Group ${f.group}` : ''}</span>
                      <span>{f.played ? 'Final' : 'Upcoming'}</span>
                    </div>
                    <div className="font-bold">
                      {getTeamById(f.teamA).name} vs {getTeamById(f.teamB).name}
                    </div>
                    {f.summaryText && <div className="text-[11px] text-amber-300 mt-1">{f.summaryText}</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface CustomTournamentProps {
  saveData: UserSaveData;
  onUpdateTournament: (t: CustomTournamentState) => void;
  onPlayMatch: (config: MatchConfig) => void;
  onBack: () => void;
}

export const CustomTournamentScreen: React.FC<CustomTournamentProps> = ({
  saveData,
  onUpdateTournament,
  onPlayMatch,
  onBack,
}) => {
  const ct = saveData.customTournament;
  const [name, setName] = useState(ct.name || 'Champions Cup');
  const [overs, setOvers] = useState(ct.overs || 10);
  const [selectedTeams, setSelectedTeams] = useState<string[]>(ct.teamIds.length >= 3 ? ct.teamIds : ['pakistan', 'india', 'australia', 'england']);
  const [userTeamId, setUserTeamId] = useState(ct.userTeamId || 'pakistan');
  const [stadiumId, setStadiumId] = useState(ct.stadiumId || 'lahore');

  const toggleTeam = (id: string) => {
    if (selectedTeams.includes(id)) {
      if (selectedTeams.length > 3) setSelectedTeams(selectedTeams.filter((t) => t !== id));
    } else if (selectedTeams.length < 6) {
      setSelectedTeams([...selectedTeams, id]);
    }
  };

  const createTournament = () => {
    audioEngine.playMenuClick(780);
    const teams = selectedTeams.includes(userTeamId) ? selectedTeams : [userTeamId, ...selectedTeams.slice(0, 3)];
    const fixtures: CustomTournamentState['fixtures'] = [];
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        fixtures.push({
          id: `ct_${teams[i]}_${teams[j]}`,
          teamA: teams[i],
          teamB: teams[j],
          played: false,
        });
      }
    }
    const standings = teams.map((id) => ({
      teamId: id,
      played: 0,
      won: 0,
      lost: 0,
      points: 0,
      nrr: 0,
    }));
    onUpdateTournament({
      active: true,
      name,
      format: 'CUSTOM',
      overs,
      teamIds: teams,
      userTeamId,
      stadiumId,
      fixtures,
      standings,
      championTeamId: null,
    });
  };

  const simAiMatches = () => {
    let standings = [...ct.standings];
    const fixtures = ct.fixtures.map((f) => {
      if (!f.played && f.teamA !== ct.userTeamId && f.teamB !== ct.userTeamId) {
        const winId = Math.random() < 0.5 ? f.teamA : f.teamB;
        const loseId = winId === f.teamA ? f.teamB : f.teamA;
        standings = standings.map((s) =>
          s.teamId === winId
            ? { ...s, played: s.played + 1, won: s.won + 1, points: s.points + 2, nrr: Number((s.nrr + 0.4).toFixed(2)) }
            : s.teamId === loseId
              ? { ...s, played: s.played + 1, lost: s.lost + 1, nrr: Number((s.nrr - 0.4).toFixed(2)) }
              : s,
        );
        return { ...f, played: true, winnerId: winId, summaryText: `${getTeamById(winId).shortCode} won` };
      }
      return f;
    });
    const allDone = fixtures.every((f) => f.played);
    const sorted = [...standings].sort((a, b) => b.points - a.points || b.nrr - a.nrr);
    onUpdateTournament({
      ...ct,
      standings,
      fixtures,
      championTeamId: allDone ? sorted[0]?.teamId ?? null : null,
    });
  };

  const nextUserFix = ct.fixtures.find(
    (f) => !f.played && (f.teamA === ct.userTeamId || f.teamB === ct.userTeamId),
  );

  return (
    <div className="w-full h-full overflow-y-auto bg-[#070d1a] p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <button
            onClick={() => {
              audioEngine.playMenuClick();
              onBack();
            }}
            className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-sky-400 text-sm font-medium text-white flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <h2 className="font-display text-3xl font-bold text-white uppercase tracking-wide">
            {ct.active ? ct.name : 'Custom Tournament Creator'}
          </h2>
          {ct.active ? (
            <button
              onClick={() => onUpdateTournament({ ...ct, active: false, championTeamId: null })}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-300 cursor-pointer"
            >
              Reset
            </button>
          ) : (
            <div className="w-20" />
          )}
        </div>

        {!ct.active ? (
          <div className="p-6 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Tournament Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Overs Per Match ({overs})</label>
                <input
                  type="range"
                  min={2}
                  max={50}
                  value={overs}
                  onChange={(e) => setOvers(Number(e.target.value))}
                  className="w-full accent-amber-400 mt-2"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Your Team</label>
                <select
                  value={userTeamId}
                  onChange={(e) => setUserTeamId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                >
                  {TEAMS.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Host Stadium</label>
                <select
                  value={stadiumId}
                  onChange={(e) => setStadiumId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                >
                  {STADIUMS.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-2">
                Select 3–6 Participating Teams ({selectedTeams.length} selected)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {TEAMS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => toggleTeam(t.id)}
                    className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-semibold cursor-pointer ${
                      selectedTeams.includes(t.id)
                        ? 'bg-sky-500/20 border-sky-400 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <TeamFlag team={t} size="sm" />
                    <span className="truncate">{t.shortCode}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={createTournament}
              className="w-full py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm uppercase cursor-pointer"
            >
              Create & Start Tournament
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {ct.championTeamId && (
              <div className="p-5 rounded-2xl bg-amber-400/15 border border-amber-400/60 text-center font-display text-2xl font-bold text-amber-300 uppercase">
                Tournament Champion: {getTeamById(ct.championTeamId).name}!
              </div>
            )}

            <div className="p-4 rounded-2xl bg-[#0b1529] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-white font-semibold">
                {nextUserFix
                  ? `Next Match: ${getTeamById(nextUserFix.teamA).name} vs ${getTeamById(nextUserFix.teamB).name}`
                  : 'All your league matches completed!'}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={simAiMatches}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                >
                  Simulate AI Matches
                </button>
                {nextUserFix && (
                  <button
                    onClick={() =>
                      onPlayMatch({
                        mode: 'tournament',
                        format: 'CUSTOM',
                        overs: ct.overs,
                        userTeamId: ct.userTeamId,
                        aiTeamId: nextUserFix.teamA === ct.userTeamId ? nextUserFix.teamB : nextUserFix.teamA,
                        stadiumId: ct.stadiumId,
                        difficulty: saveData.settings.difficulty,
                        tournamentMatchId: nextUserFix.id,
                      })
                    }
                    className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    Play Match
                  </button>
                )}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800">
              <h3 className="font-display text-xl font-bold text-white uppercase mb-3">Points Table</h3>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800">
                    <th className="py-2">Team</th>
                    <th className="py-2 text-right">P</th>
                    <th className="py-2 text-right">W</th>
                    <th className="py-2 text-right">L</th>
                    <th className="py-2 text-right">PTS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono-tabular">
                  {[...ct.standings]
                    .sort((a, b) => b.points - a.points || b.nrr - a.nrr)
                    .map((s) => (
                      <tr key={s.teamId}>
                        <td className="py-2.5 font-sans font-semibold text-white flex items-center gap-2">
                          <TeamFlag team={getTeamById(s.teamId)} size="sm" />
                          <span>{getTeamById(s.teamId).name}</span>
                        </td>
                        <td className="py-2.5 text-right">{s.played}</td>
                        <td className="py-2.5 text-right">{s.won}</td>
                        <td className="py-2.5 text-right">{s.lost}</td>
                        <td className="py-2.5 text-right font-bold text-amber-400">{s.points}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
