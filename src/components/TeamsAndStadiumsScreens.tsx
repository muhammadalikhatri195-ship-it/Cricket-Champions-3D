import React, { useState } from 'react';
import { ArrowLeft, Check, Coins, Lock, MapPin, Shield, UserCheck } from 'lucide-react';
import { audioEngine } from '../audio/soundEngine';
import { STADIUMS } from '../data/stadiums';
import { TEAMS, getTeamById } from '../data/teams';
import type { UserSaveData } from '../types/game';
import { TeamFlag } from './TeamFlag';

interface TeamSelectionProps {
  saveData: UserSaveData;
  activeTeamId: string;
  onSelectActiveTeam: (teamId: string) => void;
  onUnlockTeam: (teamId: string, cost: number) => void;
  onUpdatePlayingXI: (teamId: string, playerIds: string[]) => void;
  onBack: () => void;
}

export const TeamSelectionScreen: React.FC<TeamSelectionProps> = ({
  saveData,
  activeTeamId,
  onSelectActiveTeam,
  onUnlockTeam,
  onUpdatePlayingXI,
  onBack,
}) => {
  const [inspectTeamId, setInspectTeamId] = useState(activeTeamId);
  const inspectTeam = getTeamById(inspectTeamId);
  const isUnlocked = saveData.unlockedTeams.includes(inspectTeam.id);
  const selectedXI = saveData.playingXIs[inspectTeam.id] ?? inspectTeam.squad.slice(0, 11).map((p) => p.id);

  const togglePlayerInXI = (playerId: string) => {
    audioEngine.playMenuClick();
    if (selectedXI.includes(playerId)) {
      if (selectedXI.length <= 11) {
        // Need 11 players, swap or allow deselect then pick
        onUpdatePlayingXI(inspectTeam.id, selectedXI.filter((id) => id !== playerId));
      } else {
        onUpdatePlayingXI(inspectTeam.id, selectedXI.filter((id) => id !== playerId));
      }
    } else {
      if (selectedXI.length < 11) {
        onUpdatePlayingXI(inspectTeam.id, [...selectedXI, playerId]);
      } else {
        // Replace last slot
        onUpdatePlayingXI(inspectTeam.id, [...selectedXI.slice(0, 10), playerId]);
      }
    }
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
          <h2 className="font-display text-3xl font-bold text-white uppercase tracking-wide">
            International Teams & Playing XI
          </h2>
          <div className="font-mono-tabular text-sm font-bold text-amber-400 flex items-center gap-1.5">
            <Coins className="w-4 h-4" />
            {saveData.coins.toLocaleString()}
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* 10 Nations Grid */}
          <div className="lg:col-span-5 grid sm:grid-cols-2 gap-3 content-start">
            {TEAMS.map((team) => {
              const unlocked = saveData.unlockedTeams.includes(team.id);
              const isInspect = inspectTeamId === team.id;
              const isActive = activeTeamId === team.id;
              return (
                <button
                  key={team.id}
                  onClick={() => {
                    audioEngine.playMenuClick();
                    setInspectTeamId(team.id);
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    isInspect
                      ? 'bg-sky-500/15 border-sky-400'
                      : 'bg-[#0b1529] border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <TeamFlag team={team} size="md" />
                    <span className="font-mono-tabular text-xs font-bold text-amber-400">
                      OVR {team.ratings.overall}
                    </span>
                  </div>
                  <div className="font-display text-lg font-bold text-white uppercase flex items-center gap-1.5">
                    {team.name}
                    {!unlocked && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center justify-between mt-1">
                    <span>BAT {team.ratings.batting} · BWL {team.ratings.bowling}</span>
                    {isActive && <span className="text-emerald-400 font-semibold">Active</span>}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Squad & Uniform Inspector */}
          <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3.5">
                <TeamFlag team={inspectTeam} size="lg" />
                <div>
                  <h3 className="font-display text-2xl font-bold text-white uppercase">
                    {inspectTeam.name} ({inspectTeam.shortCode})
                  </h3>
                  <div className="text-xs text-slate-400 flex items-center gap-3 mt-0.5">
                    <span>Batting {inspectTeam.ratings.batting}</span>
                    <span>·</span>
                    <span>Bowling {inspectTeam.ratings.bowling}</span>
                    <span>·</span>
                    <span>Fielding {inspectTeam.ratings.fielding}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Uniform Color Swatches */}
                <div className="flex items-center gap-1.5 mr-2">
                  <span
                    className="w-5 h-5 rounded-full border border-white/25"
                    style={{ backgroundColor: inspectTeam.colors.primary }}
                    title="Primary Kit"
                  />
                  <span
                    className="w-5 h-5 rounded-full border border-white/25"
                    style={{ backgroundColor: inspectTeam.colors.secondary }}
                    title="Secondary Kit"
                  />
                  <span
                    className="w-5 h-5 rounded-full border border-white/25"
                    style={{ backgroundColor: inspectTeam.colors.accent }}
                    title="Accent"
                  />
                </div>

                {!isUnlocked ? (
                  <button
                    disabled={saveData.coins < inspectTeam.unlockCost}
                    onClick={() => {
                      audioEngine.playMenuClick(820);
                      onUnlockTeam(inspectTeam.id, inspectTeam.unlockCost);
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Unlock ({inspectTeam.unlockCost} Coins)
                  </button>
                ) : activeTeamId === inspectTeam.id ? (
                  <span className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    Active Team
                  </span>
                ) : (
                  <button
                    onClick={() => {
                      audioEngine.playMenuClick(740);
                      onSelectActiveTeam(inspectTeam.id);
                    }}
                    className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Set Active Team
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-300">
                Select Playing XI ({selectedXI.length}/11 Selected)
              </div>
              <button
                onClick={() =>
                  onUpdatePlayingXI(
                    inspectTeam.id,
                    inspectTeam.squad.slice(0, 11).map((p) => p.id),
                  )
                }
                className="text-xs text-sky-400 hover:underline cursor-pointer"
              >
                Reset Best XI
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-2 max-h-[420px] overflow-y-auto pr-1">
              {inspectTeam.squad.map((player) => {
                const inXI = selectedXI.includes(player.id);
                return (
                  <button
                    key={player.id}
                    onClick={() => togglePlayerInXI(player.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      inXI
                        ? 'bg-sky-500/12 border-sky-400/70 text-white'
                        : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate flex items-center gap-1.5">
                        <span className="font-mono-tabular text-amber-400">#{player.jerseyNumber}</span>
                        <span>{player.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {player.role} · BAT {player.battingRating} · BWL {player.bowlingRating}
                      </div>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                        inXI ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {inXI ? <UserCheck className="w-3.5 h-3.5" /> : <span className="text-[10px]">+</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface StadiumSelectionProps {
  saveData: UserSaveData;
  activeStadiumId: string;
  onSelectStadium: (stadiumId: string) => void;
  onUnlockStadium: (stadiumId: string, cost: number) => void;
  onBack: () => void;
}

export const StadiumSelectionScreen: React.FC<StadiumSelectionProps> = ({
  saveData,
  activeStadiumId,
  onSelectStadium,
  onUnlockStadium,
  onBack,
}) => {
  return (
    <div className="w-full h-full overflow-y-auto bg-[#070d1a] p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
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
            International Stadiums
          </h2>
          <div className="font-mono-tabular text-sm font-bold text-amber-400 flex items-center gap-1.5">
            <Coins className="w-4 h-4" />
            {saveData.coins.toLocaleString()}
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {STADIUMS.map((stadium) => {
            const unlocked = saveData.unlockedStadiums.includes(stadium.id);
            const active = activeStadiumId === stadium.id;
            return (
              <div
                key={stadium.id}
                className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 ${
                  active
                    ? 'bg-sky-500/12 border-sky-400'
                    : 'bg-[#0b1529] border-slate-800'
                }`}
              >
                <div>
                  <div
                    className="h-24 rounded-xl mb-4 p-3 flex flex-col justify-between border border-white/10"
                    style={{
                      background: `linear-gradient(135deg, ${stadium.skyTopColor} 0%, ${stadium.skyHorizonColor} 100%)`,
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-white/90">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-amber-400" />
                        {stadium.city}, {stadium.country}
                      </span>
                      <span className="uppercase text-sky-300">{stadium.lightingMode}</span>
                    </div>
                    <div className="font-mono-tabular text-xs text-slate-200">
                      Capacity: {stadium.capacity.toLocaleString()}
                    </div>
                  </div>

                  <h3 className="font-display text-xl font-bold text-white uppercase mb-1">
                    {stadium.name}
                  </h3>
                  <p className="text-xs text-slate-400 mb-3">{stadium.pitchProfile.description}</p>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px] bg-slate-900/70 p-2 rounded-xl border border-slate-800">
                    <div>
                      <div className="text-slate-400">Pace</div>
                      <div className="font-mono-tabular font-bold text-white">
                        {Math.round(stadium.pitchProfile.pace * 85)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Bounce</div>
                      <div className="font-mono-tabular font-bold text-amber-300">
                        {Math.round(stadium.pitchProfile.bounce * 85)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Spin</div>
                      <div className="font-mono-tabular font-bold text-sky-300">
                        {Math.round(stadium.pitchProfile.spin * 85)}
                      </div>
                    </div>
                  </div>
                </div>

                {!unlocked ? (
                  <button
                    disabled={saveData.coins < stadium.unlockCost}
                    onClick={() => {
                      audioEngine.playMenuClick(820);
                      onUnlockStadium(stadium.id, stadium.unlockCost);
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Unlock Venue ({stadium.unlockCost} Coins)
                  </button>
                ) : active ? (
                  <div className="w-full py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-bold text-center">
                    Active Home Stadium
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      audioEngine.playMenuClick(720);
                      onSelectStadium(stadium.id);
                    }}
                    className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Select Stadium
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface PlayerCustomizationProps {
  saveData: UserSaveData;
  onSaveCustomPlayer: (cp: UserSaveData['customPlayer']) => void;
  onBack: () => void;
}

export const PlayerCustomizationScreen: React.FC<PlayerCustomizationProps> = ({
  saveData,
  onSaveCustomPlayer,
  onBack,
}) => {
  const [form, setForm] = useState(saveData.customPlayer);
  const [savedNotice, setSavedNotice] = useState(false);

  const skinPalette = ['#f2c9ac', '#d99e73', '#b8764d', '#8c5230', '#5e341c'];
  const batPalette = ['#e6c58b', '#eab308', '#38bdf8', '#ef4444', '#10b981'];
  const kitPalette = ['#0f6d3f', '#1456b8', '#eab308', '#7f1d1d', '#18181b', '#0f172a'];

  return (
    <div className="w-full h-full overflow-y-auto bg-[#070d1a] p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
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
            Player Customization
          </h2>
          <div className="w-20" />
        </div>

        <div className="grid md:grid-cols-12 gap-6">
          {/* Player Visual Card Preview */}
          <div className="md:col-span-5 p-6 rounded-2xl bg-[#0b1529] border border-slate-800 flex flex-col items-center justify-center text-center space-y-4">
            <div className="relative w-44 h-56 rounded-2xl bg-slate-900/90 border border-slate-700 flex flex-col items-center justify-center p-4">
              {/* Stylized Vector Cricketer Preview */}
              <div
                className="w-16 h-16 rounded-full border-4 flex items-center justify-center mb-2 shadow-md"
                style={{ backgroundColor: form.skinTone, borderColor: form.helmetColor }}
              >
                <Shield className="w-6 h-6 text-slate-950/30" />
              </div>
              <div
                className="w-24 h-24 rounded-t-2xl flex flex-col items-center justify-center border border-white/20"
                style={{ backgroundColor: form.padColor }}
              >
                <span className="font-display text-3xl font-extrabold text-white">
                  #{form.jerseyNumber}
                </span>
              </div>
              <div
                className="mt-2 w-28 h-3 rounded-full border border-white/20"
                style={{ backgroundColor: form.batColor }}
                title="Bat Finish"
              />
            </div>

            <div>
              <h3 className="font-display text-2xl font-bold text-white uppercase">{form.name}</h3>
              <p className="text-xs text-slate-400">
                {form.battingHand === 'left' ? 'Left-Handed' : 'Right-Handed'} · {form.bowlingStyle.replace('_', ' ')}
              </p>
            </div>
          </div>

          {/* Customization Controls */}
          <div className="md:col-span-7 p-6 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Player Name</label>
                <input
                  type="text"
                  maxLength={24}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Jersey Number</label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={form.jerseyNumber}
                  onChange={(e) => setForm({ ...form, jerseyNumber: Math.max(1, Math.min(99, Number(e.target.value))) })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white font-mono-tabular"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Batting Hand</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['right', 'left'] as const).map((hand) => (
                    <button
                      key={hand}
                      onClick={() => setForm({ ...form, battingHand: hand })}
                      className={`py-2 rounded-xl border text-xs font-semibold capitalize cursor-pointer ${
                        form.battingHand === hand
                          ? 'bg-sky-500 text-slate-950 border-sky-400 font-bold'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      {hand} Hand
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Bowling Style</label>
                <select
                  value={form.bowlingStyle}
                  onChange={(e) =>
                    setForm({ ...form, bowlingStyle: e.target.value as UserSaveData['customPlayer']['bowlingStyle'] })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                >
                  <option value="fast">Right/Left Arm Fast</option>
                  <option value="medium">Medium Pace</option>
                  <option value="off_spin">Off Spin</option>
                  <option value="leg_spin">Leg Spin</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Skin Tone</label>
              <div className="flex items-center gap-2.5">
                {skinPalette.map((col) => (
                  <button
                    key={col}
                    onClick={() => setForm({ ...form, skinTone: col })}
                    className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                      form.skinTone === col ? 'border-amber-400 scale-110' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Bat Willow Finish</label>
              <div className="flex items-center gap-2.5">
                {batPalette.map((col) => (
                  <button
                    key={col}
                    onClick={() => setForm({ ...form, batColor: col })}
                    className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                      form.batColor === col ? 'border-amber-400 scale-110' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Helmet & Pads Accent</label>
              <div className="flex items-center gap-2.5">
                {kitPalette.map((col) => (
                  <button
                    key={col}
                    onClick={() => setForm({ ...form, helmetColor: col, padColor: col })}
                    className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                      form.helmetColor === col ? 'border-amber-400 scale-110' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                audioEngine.playMenuClick(780);
                onSaveCustomPlayer(form);
                setSavedNotice(true);
                setTimeout(() => setSavedNotice(false), 1800);
              }}
              className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer"
            >
              {savedNotice ? 'Saved Player Profile!' : 'Save Player Appearance'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
