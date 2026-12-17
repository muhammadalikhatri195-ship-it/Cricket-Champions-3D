import { createDailyChallenges } from '../data/storeAndRewards';
import { STADIUMS } from '../data/stadiums';
import { TEAMS } from '../data/teams';
import type { UserSaveData } from '../types/game';

const STORAGE_KEY = 'cricket_champions_3d_save_v1';

export function getDefaultSaveData(): UserSaveData {
  const playingXIs: Record<string, string[]> = {};
  for (const t of TEAMS) {
    playingXIs[t.id] = t.squad.slice(0, 11).map((p) => p.id);
  }

  return {
    profileName: 'Captain Apex',
    xp: 120,
    level: 1,
    coins: 650,
    trophies: 0,
    unlockedTeams: TEAMS.filter((t) => t.unlockedByDefault).map((t) => t.id),
    unlockedStadiums: STADIUMS.filter((s) => s.unlockedByDefault).map((s) => s.id),
    ownedStoreItems: ['bat_english_willow'],
    equippedBatId: 'bat_english_willow',
    equippedHelmetId: 'helmet_default',
    customPlayer: {
      name: 'Zayd Malik',
      jerseyNumber: 7,
      battingHand: 'right',
      bowlingStyle: 'fast',
      skinTone: '#d99e73',
      hairColor: '#18181b',
      batColor: '#e6c58b',
      helmetColor: '#0f6d3f',
      padColor: '#0f6d3f',
    },
    playingXIs,
    matchHistory: [],
    achievementsUnlocked: [],
    dailyChallenges: createDailyChallenges(),
    lastDailyLoginDate: '',
    dailyStreak: 0,
    career: {
      started: false,
      playerName: 'Zayd Malik',
      nationalityTeamId: 'pakistan',
      role: 'All-Rounder',
      battingHand: 'right',
      tier: 'Club Academy',
      matchesPlayed: 0,
      inningsPlayed: 0,
      totalRuns: 0,
      highScore: 0,
      fifties: 0,
      hundreds: 0,
      totalWickets: 0,
      bestBowlingWickets: 0,
      bestBowlingRuns: 0,
      skillPoints: 3,
      battingSkill: 66,
      bowlingSkill: 64,
      fieldingSkill: 68,
      powerSkill: 65,
      milestonesUnlocked: [],
    },
    worldCup: {
      active: false,
      userTeamId: 'pakistan',
      format: 'T20',
      stadiumId: 'karachi',
      standings: [],
      fixtures: [],
      championTeamId: null,
    },
    customTournament: {
      active: false,
      name: 'Champions Tri-Nation Cup',
      format: 'T10',
      overs: 10,
      teamIds: ['pakistan', 'india', 'australia', 'england'],
      userTeamId: 'pakistan',
      stadiumId: 'lahore',
      fixtures: [],
      standings: [],
      championTeamId: null,
    },
    settings: {
      masterVolume: 0.75,
      sfxVolume: 0.85,
      crowdVolume: 0.55,
      musicEnabled: true,
      commentaryEnabled: true,
      graphicsQuality: 'High',
      defaultCamera: 'broadcast',
      mobileControls: 'auto',
      difficulty: 'Pro',
    },
  };
}

export function loadSaveData(): UserSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultSaveData();
    const parsed = JSON.parse(raw) as Partial<UserSaveData>;
    const defaults = getDefaultSaveData();
    return {
      ...defaults,
      ...parsed,
      customPlayer: { ...defaults.customPlayer, ...(parsed.customPlayer ?? {}) },
      career: { ...defaults.career, ...(parsed.career ?? {}) },
      worldCup: { ...defaults.worldCup, ...(parsed.worldCup ?? {}) },
      customTournament: { ...defaults.customTournament, ...(parsed.customTournament ?? {}) },
      settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
      playingXIs: { ...defaults.playingXIs, ...(parsed.playingXIs ?? {}) },
    };
  } catch {
    return getDefaultSaveData();
  }
}

export function persistSaveData(data: UserSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues
  }
}

export function calculateLevelFromXp(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(xp / 100)) + 1);
}
