import React from 'react';
import type { Team } from '../types/game';

interface TeamFlagProps {
  team: Team;
  size?: 'sm' | 'md' | 'lg';
}

export const TeamFlag: React.FC<TeamFlagProps> = ({ team, size = 'md' }) => {
  const dims =
    size === 'sm' ? 'w-7 h-5' : size === 'lg' ? 'w-14 h-10' : 'w-10 h-7';
  const c = team.flagColors;

  return (
    <div
      className={`${dims} relative rounded-sm overflow-hidden border border-white/20 shrink-0 shadow-sm bg-slate-900`}
      title={team.name}
    >
      <svg viewBox="0 0 60 40" className="w-full h-full block">
        {team.flagStyle === 'crescent' && (
          <>
            <rect width="60" height="40" fill={c[0]} />
            <rect width="15" height="40" fill={c[1]} />
            <circle cx="38" cy="20" r="10" fill={c[1]} />
            <circle cx="41" cy="18" r="8.2" fill={c[0]} />
            <polygon points="43,12 44.5,16 48.5,16 45.2,18.4 46.5,22.2 43,19.8 39.5,22.2 40.8,18.4 37.5,16 41.5,16" fill={c[1]} />
          </>
        )}
        {team.flagStyle === 'horizontal' && (
          <>
            <rect y="0" width="60" height="13.3" fill={c[0]} />
            <rect y="13.3" width="60" height="13.4" fill={c[1]} />
            <rect y="26.7" width="60" height="13.3" fill={c[2] ?? c[0]} />
            <circle cx="30" cy="20" r="4.8" fill="none" stroke="#1e3a8a" strokeWidth="1.4" />
          </>
        )}
        {team.flagStyle === 'vertical' && (
          <>
            <rect x="0" width="20" height="40" fill={c[0]} />
            <rect x="20" width="20" height="40" fill={c[1]} />
            <rect x="40" width="20" height="40" fill={c[2] ?? c[0]} />
          </>
        )}
        {team.flagStyle === 'canton' && (
          <>
            <rect width="60" height="40" fill={c[0]} />
            <rect width="26" height="20" fill="#1e3a8a" />
            <line x1="0" y1="10" x2="26" y2="10" stroke={c[1]} strokeWidth="4" />
            <line x1="13" y1="0" x2="13" y2="20" stroke={c[1]} strokeWidth="4" />
            <line x1="0" y1="10" x2="26" y2="10" stroke={c[2] ?? '#ef4444'} strokeWidth="2" />
            <line x1="13" y1="0" x2="13" y2="20" stroke={c[2] ?? '#ef4444'} strokeWidth="2" />
            <circle cx="43" cy="14" r="2.3" fill="#ffffff" />
            <circle cx="49" cy="22" r="2.1" fill="#ffffff" />
            <circle cx="41" cy="28" r="2.3" fill="#ffffff" />
            <circle cx="13" cy="30" r="3" fill="#ffffff" />
          </>
        )}
        {team.flagStyle === 'cross' && (
          <>
            <rect width="60" height="40" fill={c[0]} />
            <rect x="25" width="10" height="40" fill={c[1]} />
            <rect y="15" width="60" height="10" fill={c[1]} />
          </>
        )}
        {team.flagStyle === 'trident' && (
          <>
            <rect width="60" height="13" fill={c[2]} />
            <rect y="13" width="60" height="14" fill="#ffffff" />
            <rect y="27" width="60" height="13" fill={c[3] ?? '#1e3a8a'} />
            <polygon points="0,0 28,20 0,40" fill={c[1]} />
            <polygon points="0,4 22,20 0,36" fill="#111827" />
            <polyline points="0,15 30,15 60,15 60,25 30,25 0,25" fill={c[0]} />
          </>
        )}
        {team.flagStyle === 'circle' && (
          <>
            <rect width="60" height="40" fill={c[0]} />
            <circle cx="27" cy="20" r="10.5" fill={c[1]} />
          </>
        )}
        {team.flagStyle !== 'crescent' &&
          team.flagStyle !== 'horizontal' &&
          team.flagStyle !== 'vertical' &&
          team.flagStyle !== 'canton' &&
          team.flagStyle !== 'cross' &&
          team.flagStyle !== 'trident' &&
          team.flagStyle !== 'circle' && (
            <>
              <rect width="60" height="40" fill={c[0]} />
              <circle cx="30" cy="20" r="11" fill={c[1]} opacity="0.9" />
              <polygon points="30,12 35,24 25,24" fill={c[2] ?? '#ffffff'} />
            </>
          )}
      </svg>
    </div>
  );
};
