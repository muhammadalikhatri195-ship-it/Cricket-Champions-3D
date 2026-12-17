import type { DailyChallenge, StoreItem } from '../types/game';

export const STORE_ITEMS: StoreItem[] = [
  {
    id: 'bat_english_willow',
    name: 'Classic English Willow',
    category: 'Bat',
    description: 'Hand-pressed Grade-A willow blade with balanced sweet spot.',
    price: 0,
    colorHex: '#e6c58b',
    statBonusText: 'Standard Balance',
  },
  {
    id: 'bat_royal_gold',
    name: 'Sovereign Gold Edition',
    category: 'Bat',
    description: 'Championship-forged bat with gilded spine and extended sweet spot.',
    price: 350,
    colorHex: '#eab308',
    statBonusText: '+4 Timing Window',
  },
  {
    id: 'bat_carbon_storm',
    name: 'Carbon Storm Pro',
    category: 'Bat',
    description: 'Ultra-light composite spine engineered for maximum lofted power.',
    price: 550,
    colorHex: '#38bdf8',
    statBonusText: '+6 Shot Power',
  },
  {
    id: 'bat_crimson_flame',
    name: 'Crimson Power Blade',
    category: 'Bat',
    description: 'Heavy-toe boundary hitter built for death-overs carnage.',
    price: 750,
    colorHex: '#ef4444',
    statBonusText: '+8 Lofted Power',
  },
  {
    id: 'helmet_pro_titanium',
    name: 'Titanium Pro Grille',
    category: 'Helmet',
    description: 'Lightweight aerospace-grade helmet with unobstructed sightline.',
    price: 250,
    colorHex: '#0f172a',
    statBonusText: '+5 Bouncer Reflex',
  },
  {
    id: 'helmet_gold_skipper',
    name: 'Skipper Gold Visor',
    category: 'Helmet',
    description: 'Signature captain helmet trimmed in metallic gold.',
    price: 450,
    colorHex: '#d4af37',
    statBonusText: '+5 Confidence',
  },
  {
    id: 'boost_xp_pack',
    name: 'Academy Training Camp',
    category: 'Boost',
    description: 'Instant +250 XP & +2 Career Skill Points to accelerate your rise.',
    price: 200,
    statBonusText: '+250 XP & +2 SP',
  },
];

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_match', title: 'Opening Day', description: 'Complete your first full cricket match.', rewardCoins: 100 },
  { id: 'first_six', title: 'Into the Stands', description: 'Launch a clean maximum 6 over the ropes.', rewardCoins: 75 },
  { id: 'fifty_run', title: 'Half-Century Hero', description: 'Score 50+ runs with a single batter.', rewardCoins: 150 },
  { id: 'hat_trick_or_3w', title: 'Strike Bowler', description: 'Take 3 or more wickets in a match.', rewardCoins: 150 },
  { id: 'world_cup_winner', title: 'World Champion', description: 'Lift the World Cup trophy.', rewardCoins: 500 },
  { id: 'career_intl', title: 'International Call-Up', description: 'Reach the International Squad tier in Career Mode.', rewardCoins: 300 },
];

export function createDailyChallenges(): DailyChallenge[] {
  return [
    {
      id: 'dc_runs_30',
      title: 'Boundary Blitz',
      description: 'Score 30 runs across any match mode today.',
      target: 30,
      progress: 0,
      rewardCoins: 120,
      rewardXp: 80,
      claimed: false,
    },
    {
      id: 'dc_wickets_2',
      title: 'Timber Shatterer',
      description: 'Claim 2 wickets while bowling.',
      target: 2,
      progress: 0,
      rewardCoins: 140,
      rewardXp: 90,
      claimed: false,
    },
    {
      id: 'dc_sixes_2',
      title: 'Maximum Mayhem',
      description: 'Smash 2 sixes into the crowd.',
      target: 2,
      progress: 0,
      rewardCoins: 150,
      rewardXp: 100,
      claimed: false,
    },
  ];
}
