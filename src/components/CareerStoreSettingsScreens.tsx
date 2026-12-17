import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Coins,
  Play,
  Plus,
  ShoppingBag,
  Trash2,
  Trophy,
  User,
} from 'lucide-react';
import { audioEngine } from '../audio/soundEngine';
import { ACHIEVEMENTS, STORE_ITEMS } from '../data/storeAndRewards';
import { TEAMS, getTeamById } from '../data/teams';
import type {
  CameraMode,
  CareerState,
  MatchConfig,
  PlayerRole,
  UserSaveData,
} from '../types/game';
import { TeamFlag } from './TeamFlag';

interface CareerScreenProps {
  saveData: UserSaveData;
  onUpdateCareer: (career: CareerState) => void;
  onPlayCareerMatch: (config: MatchConfig) => void;
  onBack: () => void;
}

const CAREER_TIERS: CareerState['tier'][] = [
  'Club Academy',
  'Domestic First-Class',
  'National T20 League',
  'International Squad',
  'World Champion Captain',
];

export const CareerScreen: React.FC<CareerScreenProps> = ({
  saveData,
  onUpdateCareer,
  onPlayCareerMatch,
  onBack,
}) => {
  const c = saveData.career;
  const [playerName, setPlayerName] = useState(c.playerName || saveData.customPlayer.name);
  const [teamId, setTeamId] = useState(c.nationalityTeamId || 'pakistan');
  const [role, setRole] = useState<PlayerRole>(c.role || 'All-Rounder');

  const upgradeSkill = (field: 'battingSkill' | 'bowlingSkill' | 'fieldingSkill' | 'powerSkill') => {
    if (c.skillPoints <= 0 || c[field] >= 99) return;
    audioEngine.playMenuClick(760);
    onUpdateCareer({
      ...c,
      skillPoints: c.skillPoints - 1,
      [field]: Math.min(99, c[field] + 2),
    });
  };

  const tierIdx = CAREER_TIERS.indexOf(c.tier);
  const oppIds = TEAMS.filter((t) => t.id !== c.nationalityTeamId).map((t) => t.id);
  const nextOppId = oppIds[c.matchesPlayed % oppIds.length] ?? 'australia';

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
          <h2 className="font-display text-3xl font-bold text-white uppercase tracking-wide flex items-center gap-2">
            <Award className="w-7 h-7 text-amber-400" />
            Career Mode
          </h2>
          <div className="w-20" />
        </div>

        {!c.started ? (
          <div className="max-w-xl mx-auto p-6 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-5">
            <h3 className="font-display text-2xl font-bold text-white uppercase">Begin Your Cricket Career</h3>
            <p className="text-sm text-slate-400">
              Start in the Club Academy and earn Skill Points, match milestones, and international selection to captain your nation.
            </p>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Player Name</label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">National Side</label>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              >
                {TEAMS.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Primary Role</label>
              <div className="grid grid-cols-3 gap-2">
                {(['Batsman', 'All-Rounder', 'Fast Bowler'] as PlayerRole[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRole(r)}
                    className={`py-2 px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      role === r ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => {
                audioEngine.playMenuClick(800);
                onUpdateCareer({
                  ...c,
                  started: true,
                  playerName: playerName.trim() || 'Zayd Malik',
                  nationalityTeamId: teamId,
                  role,
                });
              }}
              className="w-full py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm uppercase cursor-pointer"
            >
              Sign Academy Contract
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Career Header Card */}
            <div className="p-6 rounded-2xl bg-[#0b1529] border border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <TeamFlag team={getTeamById(c.nationalityTeamId)} size="lg" />
                <div>
                  <div className="text-xs text-sky-400 font-semibold uppercase">{c.tier}</div>
                  <h3 className="font-display text-3xl font-bold text-white uppercase">{c.playerName}</h3>
                  <div className="text-xs text-slate-400">
                    {c.role} · {getTeamById(c.nationalityTeamId).name}
                  </div>
                </div>
              </div>

              <button
                onClick={() =>
                  onPlayCareerMatch({
                    mode: 'career',
                    format: c.matchesPlayed < 2 ? 'CUSTOM' : 'T20',
                    overs: c.matchesPlayed < 2 ? 5 : 10,
                    userTeamId: c.nationalityTeamId,
                    aiTeamId: nextOppId,
                    stadiumId: tierIdx >= 3 ? 'melbourne' : 'karachi',
                    difficulty: tierIdx >= 3 ? 'Legend' : 'Pro',
                  })
                }
                className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm uppercase flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Play Career Match (vs {getTeamById(nextOppId).shortCode})
              </button>
            </div>

            {/* Progression Roadmap */}
            <div className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800">
              <h4 className="text-xs font-semibold text-slate-400 uppercase mb-3">Career Pathway</h4>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {CAREER_TIERS.map((tier, idx) => (
                  <div
                    key={tier}
                    className={`p-3 rounded-xl border text-xs ${
                      idx <= tierIdx
                        ? 'bg-sky-500/15 border-sky-400/60 text-white font-semibold'
                        : 'bg-slate-900/50 border-slate-800 text-slate-500'
                    }`}
                  >
                    <div className="font-mono-tabular text-[11px] text-amber-400 mb-0.5">Stage {idx + 1}</div>
                    {tier}
                  </div>
                ))}
              </div>
            </div>

            {/* Stats & Skill Upgrades */}
            <div className="grid md:grid-cols-2 gap-6">
              <div className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-xl font-bold text-white uppercase">Player Attributes</h4>
                  <span className="font-mono-tabular text-xs font-bold text-amber-400">
                    {c.skillPoints} Skill Points Available
                  </span>
                </div>
                {(
                  [
                    ['battingSkill', 'Batting Technique'],
                    ['powerSkill', 'Boundary Power'],
                    ['bowlingSkill', 'Bowling Accuracy'],
                    ['fieldingSkill', 'Fielding & Reflex'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between gap-3 py-1.5">
                    <div className="flex-1">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-300">{label}</span>
                        <span className="font-mono-tabular font-bold text-white">{c[key]} / 99</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className="h-full bg-sky-400"
                          style={{ width: `${c[key]}%` }}
                        />
                      </div>
                    </div>
                    <button
                      disabled={c.skillPoints <= 0 || c[key] >= 99}
                      onClick={() => upgradeSkill(key)}
                      className="p-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-30 text-slate-950 cursor-pointer"
                      title="Upgrade +2"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-3">
                <h4 className="font-display text-xl font-bold text-white uppercase">Career Statistics</h4>
                <div className="grid grid-cols-2 gap-3 font-mono-tabular">
                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[11px] font-sans text-slate-400">Matches Played</div>
                    <div className="text-2xl font-bold text-white">{c.matchesPlayed}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[11px] font-sans text-slate-400">Total Runs</div>
                    <div className="text-2xl font-bold text-amber-400">{c.totalRuns}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[11px] font-sans text-slate-400">High Score</div>
                    <div className="text-2xl font-bold text-white">{c.highScore}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[11px] font-sans text-slate-400">Total Wickets</div>
                    <div className="text-2xl font-bold text-sky-400">{c.totalWickets}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface StoreScreenProps {
  saveData: UserSaveData;
  onBuyItem: (itemId: string) => void;
  onEquipItem: (category: 'Bat' | 'Helmet', itemId: string) => void;
  onBack: () => void;
}

export const StoreScreen: React.FC<StoreScreenProps> = ({
  saveData,
  onBuyItem,
  onEquipItem,
  onBack,
}) => {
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
          <h2 className="font-display text-3xl font-bold text-white uppercase tracking-wide flex items-center gap-2">
            <ShoppingBag className="w-7 h-7 text-amber-400" />
            Champions Store
          </h2>
          <div className="font-mono-tabular text-sm font-bold text-amber-400 flex items-center gap-1.5">
            <Coins className="w-4 h-4" />
            {saveData.coins.toLocaleString()}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {STORE_ITEMS.map((item) => {
            const owned = saveData.ownedStoreItems.includes(item.id);
            const equipped =
              (item.category === 'Bat' && saveData.equippedBatId === item.id) ||
              (item.category === 'Helmet' && saveData.equippedHelmetId === item.id);

            return (
              <div
                key={item.id}
                className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 ${
                  equipped ? 'bg-sky-500/12 border-sky-400' : 'bg-[#0b1529] border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-sky-400 font-semibold">{item.category}</span>
                    <span className="text-amber-300 font-semibold">{item.statBonusText}</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white uppercase mb-1">{item.name}</h3>
                  <p className="text-xs text-slate-400">{item.description}</p>
                </div>

                {item.category === 'Boost' ? (
                  <button
                    disabled={saveData.coins < item.price}
                    onClick={() => {
                      audioEngine.playMenuClick(840);
                      onBuyItem(item.id);
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Buy Pack ({item.price} Coins)
                  </button>
                ) : !owned ? (
                  <button
                    disabled={saveData.coins < item.price}
                    onClick={() => {
                      audioEngine.playMenuClick(840);
                      onBuyItem(item.id);
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Purchase ({item.price} Coins)
                  </button>
                ) : equipped ? (
                  <div className="w-full py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    Equipped
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      audioEngine.playMenuClick(700);
                      onEquipItem(item.category as 'Bat' | 'Helmet', item.id);
                    }}
                    className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Equip Gear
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

interface SettingsScreenProps {
  saveData: UserSaveData;
  onUpdateSettings: (patch: Partial<UserSaveData['settings']>) => void;
  onResetSave: () => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  saveData,
  onUpdateSettings,
  onResetSave,
  onBack,
}) => {
  const s = saveData.settings;
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="w-full h-full overflow-y-auto bg-[#070d1a] p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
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
            Settings & Controls
          </h2>
          <div className="w-20" />
        </div>

        <div className="p-6 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-5">
          <h3 className="font-display text-xl font-bold text-amber-400 uppercase">Audio & Commentary</h3>
          {(
            [
              ['masterVolume', 'Master Volume'],
              ['sfxVolume', 'Bat, Stump & Umpire SFX'],
              ['crowdVolume', 'Stadium Crowd Ambience'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-4">
              <span className="text-sm text-slate-200">{label}</span>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={s[key]}
                  onChange={(e) => onUpdateSettings({ [key]: Number(e.target.value) })}
                  className="w-44 accent-sky-400"
                />
                <span className="font-mono-tabular text-xs text-slate-400 w-10 text-right">
                  {Math.round(s[key] * 100)}%
                </span>
              </div>
            </div>
          ))}

          <div className="flex items-center justify-between pt-2">
            <span className="text-sm text-slate-200">Menu Background Music</span>
            <button
              onClick={() => onUpdateSettings({ musicEnabled: !s.musicEnabled })}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                s.musicEnabled ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {s.musicEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-200">Spoken Match Commentary</span>
            <button
              onClick={() => onUpdateSettings({ commentaryEnabled: !s.commentaryEnabled })}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                s.commentaryEnabled ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {s.commentaryEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-4">
          <h3 className="font-display text-xl font-bold text-sky-400 uppercase">Gameplay, Camera & Display</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Default Camera Angle</label>
              <select
                value={s.defaultCamera}
                onChange={(e) => onUpdateSettings({ defaultCamera: e.target.value as CameraMode })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              >
                <option value="broadcast">Broadcast Camera</option>
                <option value="behind_batsman">Behind-the-Batsman</option>
                <option value="bowling">Bowling Camera</option>
                <option value="closeup_batting">Close-Up Batting</option>
                <option value="boundary">Boundary Camera</option>
                <option value="six_tracking">Six-Hit Tracking</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">On-Screen Touch Controls</label>
              <select
                value={s.mobileControls}
                onChange={(e) =>
                  onUpdateSettings({ mobileControls: e.target.value as 'auto' | 'always' | 'off' })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              >
                <option value="auto">Auto (Mobile/Tablet)</option>
                <option value="always">Always Show</option>
                <option value="off">Off (Keyboard/Mouse)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-[#0b1529] border border-red-900/40 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-white">Reset Career & Profile Progress</div>
            <div className="text-xs text-slate-400">Clears local match history, coins, and career stats.</div>
          </div>
          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="px-4 py-2 rounded-xl bg-red-600/20 border border-red-500/50 text-red-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reset Save
            </button>
          ) : (
            <button
              onClick={() => {
                onResetSave();
                setConfirmReset(false);
              }}
              className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
            >
              Confirm Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface ProfileScreenProps {
  saveData: UserSaveData;
  onUpdateProfileName: (name: string) => void;
  onClaimChallenge: (challengeId: string) => void;
  onBack: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  saveData,
  onUpdateProfileName,
  onClaimChallenge,
  onBack,
}) => {
  const [nameInput, setNameInput] = useState(saveData.profileName);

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
          <h2 className="font-display text-3xl font-bold text-white uppercase tracking-wide flex items-center gap-2">
            <User className="w-7 h-7 text-sky-400" />
            Player Profile & Rewards
          </h2>
          <div className="font-mono-tabular text-sm font-bold text-amber-400 flex items-center gap-1.5">
            <Coins className="w-4 h-4" />
            {saveData.coins.toLocaleString()}
          </div>
        </div>

        {/* Profile Overview */}
        <div className="p-6 rounded-2xl bg-[#0b1529] border border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={nameInput}
              maxLength={20}
              onChange={(e) => setNameInput(e.target.value)}
              onBlur={() => onUpdateProfileName(nameInput.trim() || 'Captain Apex')}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 font-display text-2xl font-bold text-white uppercase w-56"
            />
            <div className="text-xs text-slate-400">
              Level <strong className="text-sky-400">{saveData.level}</strong> · {saveData.xp} XP ·{' '}
              <strong className="text-amber-400">{saveData.trophies}</strong> Trophies · Streak {saveData.dailyStreak}d
            </div>
          </div>
        </div>

        {/* Daily Challenges & Achievements */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-3">
            <h3 className="font-display text-xl font-bold text-amber-400 uppercase">Daily Challenges</h3>
            {saveData.dailyChallenges.map((dc) => {
              const ready = dc.progress >= dc.target && !dc.claimed;
              return (
                <div key={dc.id} className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="text-sm font-bold text-white">{dc.title}</div>
                    <div className="text-xs text-slate-400">{dc.description}</div>
                    <div className="font-mono-tabular text-xs text-sky-400 mt-1">
                      Progress: {Math.min(dc.progress, dc.target)} / {dc.target} · +{dc.rewardCoins} Coins
                    </div>
                  </div>
                  {dc.claimed ? (
                    <span className="text-xs text-emerald-400 font-semibold">Claimed</span>
                  ) : ready ? (
                    <button
                      onClick={() => onClaimChallenge(dc.id)}
                      className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Claim
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">In Progress</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-3">
            <h3 className="font-display text-xl font-bold text-sky-400 uppercase">Achievements</h3>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = saveData.achievementsUnlocked.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`p-3 rounded-xl border flex items-center justify-between ${
                      unlocked ? 'bg-sky-500/12 border-sky-400/60' : 'bg-slate-900/50 border-slate-800 opacity-60'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5 text-amber-400" />
                        {ach.title}
                      </div>
                      <div className="text-[11px] text-slate-400">{ach.description}</div>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-amber-400">
                      {unlocked ? 'Unlocked' : `+${ach.rewardCoins}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Match History */}
        <div className="p-5 rounded-2xl bg-[#0b1529] border border-slate-800">
          <h3 className="font-display text-xl font-bold text-white uppercase mb-3">Match History</h3>
          {saveData.matchHistory.length === 0 ? (
            <p className="text-sm text-slate-400">No matches completed yet. Step onto the pitch to record your first result!</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {saveData.matchHistory.map((m) => (
                <div key={m.id} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-white">
                      {getTeamById(m.userTeamId).name} ({m.userScoreText}) vs {getTeamById(m.aiTeamId).name} ({m.aiScoreText})
                    </div>
                    <div className="text-slate-400">
                      {m.format} · {m.resultText} · POTM: {m.playerOfTheMatch}
                    </div>
                  </div>
                  <div className={`font-bold ${m.won ? 'text-emerald-400' : 'text-red-400'}`}>
                    {m.won ? 'WIN' : 'LOSS'} · +{m.coinsEarned} Coins
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
