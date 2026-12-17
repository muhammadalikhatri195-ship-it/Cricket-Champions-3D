import React from 'react';
import {
  Award,
  Coins,
  Globe,
  MapPin,
  Play,
  Settings,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  User,
  UserCog,
  Users,
  Zap,
} from 'lucide-react';
import { audioEngine } from '../audio/soundEngine';
import { CricketViewport } from '../engine/CricketViewport';
import type { ScreenId, UserSaveData } from '../types/game';

interface MainMenuProps {
  saveData: UserSaveData;
  activeTeamId: string;
  activeStadiumId: string;
  canClaimDaily: boolean;
  onClaimDaily: () => void;
  onNavigate: (screen: ScreenId) => void;
  onQuickMatch: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  activeTeamId,
  activeStadiumId,
  canClaimDaily,
  onClaimDaily,
  onNavigate,
  onQuickMatch,
}) => {
  const nav = (screen: ScreenId) => {
    audioEngine.playMenuClick(640);
    onNavigate(screen);
  };

  const menuActions: {
    id: string;
    label: string;
    sub: string;
    icon: React.ReactNode;
    primary?: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'play_match',
      label: 'Play Match',
      sub: 'T10 · T20 · ODI · Test · Custom',
      icon: <Play className="w-5 h-5" />,
      primary: true,
      onClick: () => nav('match_setup'),
    },
    {
      id: 'quick_match',
      label: 'Quick Match',
      sub: 'Instant 5-over international clash',
      icon: <Zap className="w-5 h-5" />,
      onClick: () => {
        audioEngine.playMenuClick(760);
        onQuickMatch();
      },
    },
    {
      id: 'world_cup',
      label: 'World Cup',
      sub: 'Groups, Semi-Finals & Trophy',
      icon: <Trophy className="w-5 h-5" />,
      onClick: () => nav('world_cup'),
    },
    {
      id: 'tournament',
      label: 'Tournament',
      sub: 'Custom league & knockouts',
      icon: <Swords className="w-5 h-5" />,
      onClick: () => nav('tournament'),
    },
    {
      id: 'career',
      label: 'Career Mode',
      sub: `${saveData.career.tier}`,
      icon: <Award className="w-5 h-5" />,
      onClick: () => nav('career'),
    },
    {
      id: 'multiplayer',
      label: 'Multiplayer',
      sub: 'Live online matchmaking & rooms',
      icon: <Globe className="w-5 h-5" />,
      onClick: () => nav('multiplayer'),
    },
    {
      id: 'team_selection',
      label: 'Team Selection',
      sub: '10 Nations & Playing XI',
      icon: <Users className="w-5 h-5" />,
      onClick: () => nav('team_selection'),
    },
    {
      id: 'player_customization',
      label: 'Player Customization',
      sub: 'Kit, Bat, Helmet & Style',
      icon: <UserCog className="w-5 h-5" />,
      onClick: () => nav('player_customization'),
    },
    {
      id: 'stadium_selection',
      label: 'Stadium Selection',
      sub: '7 International Venues',
      icon: <MapPin className="w-5 h-5" />,
      onClick: () => nav('stadium_selection'),
    },
    {
      id: 'store',
      label: 'Store',
      sub: 'Bats, Helmets & Boosts',
      icon: <ShoppingBag className="w-5 h-5" />,
      onClick: () => nav('store'),
    },
    {
      id: 'settings',
      label: 'Settings',
      sub: 'Audio, Controls & Camera',
      icon: <Settings className="w-5 h-5" />,
      onClick: () => nav('settings'),
    },
  ];

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#070d1a]"
      onClick={() => audioEngine.startMenuMusic()}
    >
      {/* Live 3D Cinematic Stadium Backdrop */}
      <div className="absolute inset-0 z-0">
        <CricketViewport
          mode="menu"
          stadiumId={activeStadiumId}
          battingTeamId={activeTeamId}
          bowlingTeamId={activeTeamId === 'pakistan' ? 'australia' : 'pakistan'}
          batColor={saveData.customPlayer.batColor}
          helmetColor={saveData.customPlayer.helmetColor}
        />
      </div>

      {/* Subtle Top & Bottom Gradient Scrim for 4.5:1 Contrast */}
      <div
        className="absolute inset-0 z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(7,13,26,0.78) 0%, rgba(7,13,26,0.18) 38%, rgba(7,13,26,0.28) 62%, rgba(7,13,26,0.92) 100%)',
        }}
      />

      {/* TOP BAR (3-Zone Contract: Brand · Quick Info · Profile CTA) */}
      <header className="relative z-20 flex items-center justify-between gap-6 px-6 py-4">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg border border-amber-200/40">
            <Trophy className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold tracking-wider text-white uppercase leading-none">
              Cricket Champions <span className="text-amber-400">3D</span>
            </h1>
            <p className="text-[11px] text-slate-300 tracking-wide">
              International Stadium Edition
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {canClaimDaily && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                audioEngine.playMenuClick(820);
                onClaimDaily();
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Claim Daily +150
            </button>
          )}

          <div
            className="hidden sm:flex items-center gap-4 px-4 py-2 rounded-xl border border-slate-700/80 text-xs"
            style={{ backgroundColor: 'rgba(11, 21, 41, 0.9)' }}
          >
            <span className="font-mono-tabular font-bold text-amber-400 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5" />
              {saveData.coins.toLocaleString()}
            </span>
            <span className="text-slate-600">|</span>
            <span className="font-mono-tabular text-sky-300 font-semibold">
              LVL {saveData.level} · {saveData.xp} XP
            </span>
            <span className="text-slate-600">|</span>
            <span className="font-mono-tabular text-slate-200">
              {saveData.trophies} Trophies
            </span>
          </div>

          <button
            onClick={() => nav('profile')}
            className="px-4 py-2 rounded-xl border border-slate-600/80 hover:border-sky-400 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            style={{ backgroundColor: 'rgba(11, 21, 41, 0.92)' }}
          >
            <User className="w-4 h-4 text-sky-400" />
            <span>{saveData.profileName}</span>
          </button>
        </div>
      </header>

      {/* BOTTOM NAVIGATION DECK — Keeps Center 3D Stadium & Players Open */}
      <main className="absolute inset-x-0 bottom-0 z-20 p-4 md:p-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {menuActions.map((item) => (
              <button
                key={item.id}
                onClick={item.onClick}
                className={`group text-left p-3.5 rounded-xl border transition-all duration-150 cursor-pointer flex flex-col justify-between min-h-[82px] ${
                  item.primary
                    ? 'bg-gradient-to-br from-amber-400 to-amber-500 border-amber-300 text-slate-950 shadow-xl hover:from-amber-300 hover:to-amber-400 col-span-2 sm:col-span-1'
                    : 'border-slate-700/80 hover:border-sky-400/80 text-white hover:-translate-y-0.5'
                }`}
                style={
                  item.primary
                    ? undefined
                    : { backgroundColor: 'rgba(10, 19, 38, 0.90)' }
                }
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`p-1.5 rounded-lg ${
                      item.primary
                        ? 'bg-slate-950/15 text-slate-950'
                        : 'bg-sky-500/15 text-sky-400 group-hover:text-amber-300'
                    }`}
                  >
                    {item.icon}
                  </span>
                </div>
                <div>
                  <div
                    className={`font-display text-lg font-bold tracking-wide uppercase leading-tight ${
                      item.primary ? 'text-slate-950' : 'text-white'
                    }`}
                  >
                    {item.label}
                  </div>
                  <div
                    className={`text-[11px] truncate ${
                      item.primary ? 'text-slate-900/85 font-medium' : 'text-slate-400'
                    }`}
                  >
                    {item.sub}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};
