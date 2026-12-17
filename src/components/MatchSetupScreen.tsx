import React, { useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { audioEngine } from '../audio/soundEngine';
import { STADIUMS } from '../data/stadiums';
import { TEAMS } from '../data/teams';
import type { MatchConfig, MatchFormat, UserSaveData } from '../types/game';
import { TeamFlag } from './TeamFlag';

interface MatchSetupScreenProps {
  saveData: UserSaveData;
  initialUserTeamId: string;
  initialStadiumId: string;
  onBack: () => void;
  onStartMatch: (config: MatchConfig) => void;
}

const FORMATS: { id: MatchFormat; label: string; defaultOvers: number; desc: string }[] = [
  { id: 'T10', label: 'T10 Blitz', defaultOvers: 10, desc: 'Fast 10-over format' },
  { id: 'T20', label: 'T20 International', defaultOvers: 20, desc: 'Standard 20-over shootout' },
  { id: 'ODI', label: 'ODI 50 Overs', defaultOvers: 50, desc: 'Classic 50-over battle' },
  { id: 'TEST', label: 'Test Cricket', defaultOvers: 90, desc: 'Red-ball multi-session test' },
  { id: 'CUSTOM', label: 'Custom Overs', defaultOvers: 5, desc: 'Choose 2 to 50 overs' },
];

export const MatchSetupScreen: React.FC<MatchSetupScreenProps> = ({
  saveData,
  initialUserTeamId,
  initialStadiumId,
  onBack,
  onStartMatch,
}) => {
  const [format, setFormat] = useState<MatchFormat>('T20');
  const [customOvers, setCustomOvers] = useState(5);
  const [userTeamId, setUserTeamId] = useState(initialUserTeamId);
  const [aiTeamId, setAiTeamId] = useState(initialUserTeamId === 'pakistan' ? 'india' : 'pakistan');
  const [stadiumId, setStadiumId] = useState(initialStadiumId);
  const [difficulty, setDifficulty] = useState<'Rookie' | 'Pro' | 'Legend'>(saveData.settings.difficulty);

  const selectedOvers =
    format === 'CUSTOM'
      ? customOvers
      : FORMATS.find((f) => f.id === format)?.defaultOvers ?? 20;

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
            Match Setup
          </h2>
          <div className="w-20" />
        </div>

        {/* Format Selection */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-300">Select Match Format</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                onClick={() => {
                  audioEngine.playMenuClick();
                  setFormat(f.id);
                }}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  format === f.id
                    ? 'bg-sky-500/15 border-sky-400 text-white'
                    : 'bg-[#0b1529] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="font-display text-lg font-bold uppercase">{f.label}</div>
                <div className="text-xs text-slate-400">{f.desc}</div>
              </button>
            ))}
          </div>

          {format === 'CUSTOM' && (
            <div className="p-4 rounded-xl bg-[#0b1529] border border-slate-800 flex items-center justify-between gap-4">
              <span className="text-sm text-slate-200 font-medium">Custom Overs per Innings</span>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={2}
                  max={50}
                  value={customOvers}
                  onChange={(e) => setCustomOvers(Number(e.target.value))}
                  className="w-48 accent-amber-400"
                />
                <span className="font-mono-tabular text-lg font-bold text-amber-400 w-16 text-right">
                  {customOvers} ov
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Teams Split */}
        <div className="grid md:grid-cols-2 gap-6">
          <section className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-3">
            <h3 className="font-display text-xl font-bold text-amber-400 uppercase">Your Team</h3>
            <div className="grid grid-cols-2 gap-2">
              {TEAMS.map((t) => {
                const unlocked = saveData.unlockedTeams.includes(t.id);
                return (
                  <button
                    key={t.id}
                    disabled={!unlocked}
                    onClick={() => {
                      audioEngine.playMenuClick();
                      setUserTeamId(t.id);
                    }}
                    className={`p-2.5 rounded-xl border flex items-center gap-2.5 text-left transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      userTeamId === t.id
                        ? 'bg-amber-400/15 border-amber-400 text-white'
                        : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <TeamFlag team={t} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{t.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {unlocked ? `OVR ${t.ratings.overall}` : 'Locked (Store/Teams)'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-3">
            <h3 className="font-display text-xl font-bold text-sky-400 uppercase">Opponent Team</h3>
            <div className="grid grid-cols-2 gap-2">
              {TEAMS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    audioEngine.playMenuClick();
                    setAiTeamId(t.id);
                  }}
                  className={`p-2.5 rounded-xl border flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                    aiTeamId === t.id
                      ? 'bg-sky-500/15 border-sky-400 text-white'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <TeamFlag team={t} size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{t.name}</div>
                    <div className="text-[11px] text-slate-400">OVR {t.ratings.overall}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Stadium & Difficulty */}
        <div className="grid md:grid-cols-3 gap-6">
          <section className="md:col-span-2 p-5 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-3">
            <h3 className="text-sm font-semibold text-slate-300">Select Stadium</h3>
            <div className="grid sm:grid-cols-2 gap-2">
              {STADIUMS.map((s) => {
                const unlocked = saveData.unlockedStadiums.includes(s.id);
                return (
                  <button
                    key={s.id}
                    disabled={!unlocked}
                    onClick={() => {
                      audioEngine.playMenuClick();
                      setStadiumId(s.id);
                    }}
                    className={`p-3 rounded-xl border text-left cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      stadiumId === s.id
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold">{s.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {unlocked ? `${s.city} · ${s.lightingMode.toUpperCase()}` : `Locked (${s.unlockCost} coins)`}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-300">AI Difficulty</h3>
              {(['Rookie', 'Pro', 'Legend'] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setDifficulty(d)}
                  className={`w-full py-2 px-3 rounded-xl border text-xs font-semibold text-left cursor-pointer ${
                    difficulty === d
                      ? 'bg-amber-400/15 border-amber-400 text-amber-300'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                audioEngine.playMenuClick(800);
                onStartMatch({
                  mode: 'quick',
                  format,
                  overs: selectedOvers,
                  userTeamId,
                  aiTeamId,
                  stadiumId,
                  difficulty,
                });
              }}
              className="w-full py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer mt-4"
            >
              <Play className="w-4 h-4" />
              Start Match
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
