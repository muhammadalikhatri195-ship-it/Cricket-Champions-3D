export type ScreenId =
  | 'menu'
  | 'match_setup'
  | 'gameplay'
  | 'world_cup'
  | 'tournament'
  | 'career'
  | 'multiplayer'
  | 'team_selection'
  | 'player_customization'
  | 'stadium_selection'
  | 'settings'
  | 'store'
  | 'profile';

export type MatchFormat = 'T10' | 'T20' | 'ODI' | 'TEST' | 'CUSTOM';

export type BattingShotType =
  | 'defensive'
  | 'drive'
  | 'pull_hook'
  | 'sweep'
  | 'lofted';

export type ShotSpecificName =
  | 'Forward Defense'
  | 'Back-Foot Defense'
  | 'Cover Drive'
  | 'Straight Drive'
  | 'On Drive'
  | 'Pull Shot'
  | 'Hook Shot'
  | 'Sweep Shot'
  | 'Reverse Sweep'
  | 'Lofted Drive'
  | 'Slog Sweep'
  | 'Leave';

export type DeliveryType =
  | 'fast_straight'
  | 'outswing'
  | 'inswing'
  | 'yorker'
  | 'bouncer'
  | 'slower_ball'
  | 'good_length'
  | 'leg_spin'
  | 'off_spin';

export type CameraMode =
  | 'broadcast'
  | 'behind_batsman'
  | 'bowling'
  | 'closeup_batting'
  | 'boundary'
  | 'replay'
  | 'six_tracking';

export type PlayerRole = 'Batsman' | 'All-Rounder' | 'Wicketkeeper' | 'Fast Bowler' | 'Spin Bowler';

export interface PlayerProfile {
  id: string;
  name: string;
  jerseyNumber: number;
  role: PlayerRole;
  battingHand: 'right' | 'left';
  bowlingStyle: 'fast' | 'medium' | 'off_spin' | 'leg_spin';
  battingRating: number; // 50 - 99
  bowlingRating: number; // 50 - 99
  fieldingRating: number; // 50 - 99
  skinTone: string;
  hairColor: string;
  batColor: string;
  padColor: string;
  helmetColor: string;
}

export interface Team {
  id: string;
  name: string;
  shortCode: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    helmet: string;
    pads: string;
  };
  flagColors: string[];
  flagStyle: 'horizontal' | 'vertical' | 'canton' | 'cross' | 'crescent' | 'circle' | 'trident';
  emblemType: 'star' | 'crest' | 'crown' | 'fern' | 'lion' | 'tiger' | 'eagle' | 'trident' | 'palm' | 'proteas';
  ratings: {
    batting: number;
    bowling: number;
    fielding: number;
    overall: number;
  };
  unlockedByDefault: boolean;
  unlockCost: number;
  squad: PlayerProfile[];
}

export interface Stadium {
  id: string;
  name: string;
  city: string;
  country: string;
  capacity: number;
  lightingMode: 'night' | 'twilight' | 'day';
  architecture: 'ring_towers' | 'cantilever_bowl' | 'historic_pavilion' | 'grand_colosseum' | 'desert_crescent' | 'coastal_stands' | 'mountain_oval';
  skyTopColor: string;
  skyHorizonColor: string;
  pitchProfile: {
    pace: number; // 0.7 - 1.2
    bounce: number; // 0.7 - 1.2
    spin: number; // 0.6 - 1.3
    outfieldSpeed: number; // 0.85 - 1.2
    description: string;
  };
  unlockedByDefault: boolean;
  unlockCost: number;
}

export interface BattingStatLine {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  dismissalText: string;
}

export interface BowlingStatLine {
  playerId: string;
  name: string;
  balls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
}

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  overBall: string;
  batterName: string;
  dismissal: string;
}

export interface MatchExtras {
  wides: number;
  noBalls: number;
  legByes: number;
  byes: number;
}

export interface InningsState {
  battingTeamId: string;
  bowlingTeamId: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: MatchExtras;
  battingStats: BattingStatLine[];
  bowlingStats: BowlingStatLine[];
  strikerIdx: number;
  nonStrikerIdx: number;
  currentBowlerIdx: number;
  currentPartnershipRuns: number;
  currentPartnershipBalls: number;
  fallOfWickets: FallOfWicket[];
  thisOverEvents: string[];
}

export interface MatchConfig {
  mode: 'quick' | 'world_cup' | 'tournament' | 'career' | 'multiplayer';
  format: MatchFormat;
  overs: number;
  userTeamId: string;
  aiTeamId: string;
  stadiumId: string;
  difficulty: 'Rookie' | 'Pro' | 'Legend';
  tournamentMatchId?: string;
}

export interface MatchSummaryRecord {
  id: string;
  dateIso: string;
  mode: string;
  format: MatchFormat;
  userTeamId: string;
  aiTeamId: string;
  stadiumId: string;
  userScoreText: string;
  aiScoreText: string;
  resultText: string;
  won: boolean;
  playerOfTheMatch: string;
  xpEarned: number;
  coinsEarned: number;
}

export interface WorldCupFixture {
  id: string;
  stage: 'Group' | 'Semi-Final' | 'Final';
  group?: 'A' | 'B';
  teamA: string;
  teamB: string;
  played: boolean;
  winnerId?: string;
  summaryText?: string;
}

export interface WorldCupTableEntry {
  teamId: string;
  group: 'A' | 'B';
  played: number;
  won: number;
  lost: number;
  points: number;
  nrr: number;
}

export interface WorldCupState {
  active: boolean;
  userTeamId: string;
  format: MatchFormat;
  stadiumId: string;
  standings: WorldCupTableEntry[];
  fixtures: WorldCupFixture[];
  championTeamId: string | null;
}

export interface CustomTournamentState {
  active: boolean;
  name: string;
  format: MatchFormat;
  overs: number;
  teamIds: string[];
  userTeamId: string;
  stadiumId: string;
  fixtures: {
    id: string;
    teamA: string;
    teamB: string;
    played: boolean;
    winnerId?: string;
    summaryText?: string;
  }[];
  standings: {
    teamId: string;
    played: number;
    won: number;
    lost: number;
    points: number;
    nrr: number;
  }[];
  championTeamId: string | null;
}

export interface CareerState {
  started: boolean;
  playerName: string;
  nationalityTeamId: string;
  role: PlayerRole;
  battingHand: 'right' | 'left';
  tier: 'Club Academy' | 'Domestic First-Class' | 'National T20 League' | 'International Squad' | 'World Champion Captain';
  matchesPlayed: number;
  inningsPlayed: number;
  totalRuns: number;
  highScore: number;
  fifties: number;
  hundreds: number;
  totalWickets: number;
  bestBowlingWickets: number;
  bestBowlingRuns: number;
  skillPoints: number;
  battingSkill: number;
  bowlingSkill: number;
  fieldingSkill: number;
  powerSkill: number;
  milestonesUnlocked: string[];
}

export interface GameSettings {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  crowdVolume: number; // 0..1
  musicEnabled: boolean;
  commentaryEnabled: boolean;
  graphicsQuality: 'High' | 'Balanced' | 'Performance';
  defaultCamera: CameraMode;
  mobileControls: 'auto' | 'always' | 'off';
  difficulty: 'Rookie' | 'Pro' | 'Legend';
}

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
}

export interface StoreItem {
  id: string;
  name: string;
  category: 'Bat' | 'Helmet' | 'Boost' | 'Kit';
  description: string;
  price: number;
  colorHex?: string;
  statBonusText: string;
}

export interface UserSaveData {
  profileName: string;
  xp: number;
  level: number;
  coins: number;
  trophies: number;
  unlockedTeams: string[];
  unlockedStadiums: string[];
  ownedStoreItems: string[];
  equippedBatId: string;
  equippedHelmetId: string;
  customPlayer: {
    name: string;
    jerseyNumber: number;
    battingHand: 'right' | 'left';
    bowlingStyle: 'fast' | 'medium' | 'off_spin' | 'leg_spin';
    skinTone: string;
    hairColor: string;
    batColor: string;
    helmetColor: string;
    padColor: string;
  };
  playingXIs: Record<string, string[]>; // teamId -> 11 player IDs
  matchHistory: MatchSummaryRecord[];
  achievementsUnlocked: string[];
  dailyChallenges: DailyChallenge[];
  lastDailyLoginDate: string;
  dailyStreak: number;
  career: CareerState;
  worldCup: WorldCupState;
  customTournament: CustomTournamentState;
  settings: GameSettings;
}
