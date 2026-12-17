import type { PlayerProfile, PlayerRole, Team } from '../types/game';

interface SquadSeed {
  names: string[];
}

const SKIN_TONES = ['#f2c9ac', '#d99e73', '#b8764d', '#8c5230', '#5e341c', '#e6b899'];
const HAIR_COLORS = ['#18181b', '#2e1d12', '#4a321f', '#8a6236', '#1e293b'];

function buildSquad(teamId: string, names: string[], teamColors: Team['colors'], ratingBoost: number): PlayerProfile[] {
  const roles: PlayerRole[] = [
    'Batsman',
    'Batsman',
    'Batsman',
    'Wicketkeeper',
    'Batsman',
    'All-Rounder',
    'All-Rounder',
    'Spin Bowler',
    'Fast Bowler',
    'Fast Bowler',
    'Fast Bowler',
    'Batsman',
    'All-Rounder',
    'Spin Bowler',
    'Fast Bowler',
  ];

  const bowlingStyles: PlayerProfile['bowlingStyle'][] = [
    'medium', 'off_spin', 'medium', 'medium', 'leg_spin', 'fast', 'off_spin',
    'leg_spin', 'fast', 'fast', 'fast', 'medium', 'fast', 'off_spin', 'fast',
  ];

  return names.map((name, idx) => {
    const role = roles[idx] ?? 'All-Rounder';
    const baseBat =
      role === 'Batsman' ? 84 :
      role === 'Wicketkeeper' ? 80 :
      role === 'All-Rounder' ? 76 :
      58;
    const baseBowl =
      role === 'Fast Bowler' || role === 'Spin Bowler' ? 85 :
      role === 'All-Rounder' ? 78 :
      48;
    const variance = ((idx * 7) % 9) - 3;

    return {
      id: `${teamId}_p${idx + 1}`,
      name,
      jerseyNumber: [18, 56, 7, 10, 45, 33, 93, 21, 99, 14, 27, 11, 8, 63, 77][idx] ?? idx + 1,
      role,
      battingHand: idx % 4 === 1 ? 'left' : 'right',
      bowlingStyle: bowlingStyles[idx] ?? 'fast',
      battingRating: Math.min(97, Math.max(52, baseBat + ratingBoost + variance)),
      bowlingRating: Math.min(97, Math.max(45, baseBowl + ratingBoost - variance)),
      fieldingRating: Math.min(96, 74 + ratingBoost + (idx % 5)),
      skinTone: SKIN_TONES[(idx + teamId.length) % SKIN_TONES.length],
      hairColor: HAIR_COLORS[(idx * 3 + teamId.length) % HAIR_COLORS.length],
      batColor: '#e6c58b',
      padColor: teamColors.pads,
      helmetColor: teamColors.helmet,
    };
  });
}

const SQUADS: Record<string, SquadSeed> = {
  pakistan: {
    names: [
      'Zain Qureshi', 'Hamza Tariq', 'Farhan Siddiqui', 'Bilal Mansoor', 'Saad Afridi',
      'Usman Dar', 'Kamran Raza', 'Haris Javed', 'Shaheen Kazmi', 'Naseem Bukhari',
      'Wahab Gilani', 'Taimoor Malik', 'Imad Hashmi', 'Abrar Chishti', 'Zaman Khattak',
    ],
  },
  india: {
    names: [
      'Aarav Deshmukh', 'Rohan Kulkarni', 'Vihaan Rathore', 'Kabir Verma', 'Shreyas Nair',
      'Hardik Solanki', 'Devansh Jadeja', 'Kuldeep Tiwari', 'Arjun Bumrah', 'Pranav Shastri',
      'Siddharth Menon', 'Yashwant Chauhan', 'Nikhil Joshi', 'Ravi Iyer', 'Deepak Thakur',
    ],
  },
  australia: {
    names: [
      'Lachlan Hayes', 'Callum Fraser', 'Mitchell Reid', 'Cooper Vance', 'Nathan Mercer',
      'Cameron Dawson', 'Glenn Gallagher', 'Adam Fletcher', 'Patrik Donovan', 'Josh Keaton',
      'Riley Thornton', 'Marcus O’Connor', 'Toby Maxwell', 'Liam Spencer', 'Blake Holloway',
    ],
  },
  england: {
    names: [
      'Oliver Sterling', 'Harry Caldwell', 'Joe Whitaker', 'Josiah Bennett', 'Benji Langford',
      'Samwell Stokes', 'Liam Aldridge', 'Adil Grayson', 'Jofra Prescott', 'Mark Ellington',
      'Chris Hargrave', 'Zakir Bairstow', 'Rehan Cavendish', 'Phil Ashworth', 'Tom Broadbent',
    ],
  },
  new_zealand: {
    names: [
      'Finn Gallagher', 'Devon Sinclair', 'Kane Hawthorne', 'Tomás McLeod', 'Daryl Kerr',
      'Mitchell Fenwick', 'Jimmy Beaumont', 'Ishaan Sodhi', 'Trent Halstead', 'Matt Lockyer',
      'Timon Southee', 'Glenn Barclay', 'Rachin Wallace', 'Kyle Fairbairn', 'Lockie Baird',
    ],
  },
  south_africa: {
    names: [
      'Quinton Botha', 'Reeza Van Der Berg', 'Aiden Pretorius', 'Heinrich Kruger', 'David Nel',
      'Marco Fourie', 'Tristan Olivier', 'Keshav Naidoo', 'Kagiso Mokoena', 'Anrich Steyn',
      'Lungi Ndlovu', 'Temba Khumalo', 'Gerald Coetzee', 'Tabraiz Pillay', 'Rassie Louw',
    ],
  },
  sri_lanka: {
    names: [
      'Pathum Jayawardene', 'Kusal Mendis', 'Charith Perera', 'Sadeera Gunasekara', 'Dhananjaya Silva',
      'Dasun Fernando', 'Wanindu Bandara', 'Maheesh Senanayake', 'Dushmantha Ranasinghe', 'Matheesha Kumara',
      'Dilshan Karunaratne', 'Avishka Wickrama', 'Dunith Ratnayake', 'Lahiru Gamage', 'Kasun Wijesinghe',
    ],
  },
  bangladesh: {
    names: [
      'Tamim Chowdhury', 'Litton Rahman', 'Najmul Hossain', 'Mushfiqur Alam', 'Towhid Karim',
      'Shakib Mahmud', 'Mehidy Islam', 'Rishad Siddique', 'Taskin Ahmed', 'Mustafizur Bari',
      'Shoriful Talukdar', 'Mahmudul Hasan', 'Tanzid Kabir', 'Nasum Uddin', 'Ebadot Sarkar',
    ],
  },
  afghanistan: {
    names: [
      'Rahmanullah Zadran', 'Ibrahim Stanikzai', 'Rahmat Noori', 'Azmatullah Wardak', 'Najibullah Shinwari',
      'Mohammad Mangal', 'Gulbadin Hotak', 'Rashid Momand', 'Mujeeb Niazi', 'Fazalhaq Barakzai',
      'Naveen Ghani', 'Hazratullah Popal', 'Karim Janat', 'Noor Ahmadzai', 'Fareed Safi',
    ],
  },
  west_indies: {
    names: [
      'Brandon Baptiste', 'Kyle Charles', 'Shai Brathwaite', 'Nicholas Gayle', 'Shimron Ambrose',
      'Andre Carrington', 'Jason Richards', 'Akeal Bishop', 'Alzarri Holding', 'Gudakesh Nurse',
      'Shamar Walsh', 'Rovman Sobers', 'Sherfane Lara', 'Obed Roach', 'Romario Haynes',
    ],
  },
};

export const TEAMS: Team[] = [
  {
    id: 'pakistan',
    name: 'Pakistan',
    shortCode: 'PAK',
    colors: { primary: '#0f6d3f', secondary: '#094326', accent: '#d4af37', helmet: '#0a4a2b', pads: '#0f6d3f' },
    flagColors: ['#01411c', '#ffffff'],
    flagStyle: 'crescent',
    emblemType: 'star',
    ratings: { batting: 87, bowling: 91, fielding: 83, overall: 88 },
    unlockedByDefault: true,
    unlockCost: 0,
    squad: buildSquad('pakistan', SQUADS.pakistan.names, { primary: '#0f6d3f', secondary: '#094326', accent: '#d4af37', helmet: '#0a4a2b', pads: '#0f6d3f' }, 4),
  },
  {
    id: 'india',
    name: 'India',
    shortCode: 'IND',
    colors: { primary: '#1456b8', secondary: '#0d3678', accent: '#f97316', helmet: '#103c85', pads: '#1456b8' },
    flagColors: ['#ff9933', '#ffffff', '#138808'],
    flagStyle: 'horizontal',
    emblemType: 'crest',
    ratings: { batting: 92, bowling: 88, fielding: 88, overall: 90 },
    unlockedByDefault: true,
    unlockCost: 0,
    squad: buildSquad('india', SQUADS.india.names, { primary: '#1456b8', secondary: '#0d3678', accent: '#f97316', helmet: '#103c85', pads: '#1456b8' }, 5),
  },
  {
    id: 'australia',
    name: 'Australia',
    shortCode: 'AUS',
    colors: { primary: '#eab308', secondary: '#0f5132', accent: '#14532d', helmet: '#0f5132', pads: '#0f5132' },
    flagColors: ['#00008b', '#ffffff', '#ff0000'],
    flagStyle: 'canton',
    emblemType: 'crown',
    ratings: { batting: 90, bowling: 90, fielding: 92, overall: 91 },
    unlockedByDefault: true,
    unlockCost: 0,
    squad: buildSquad('australia', SQUADS.australia.names, { primary: '#eab308', secondary: '#0f5132', accent: '#14532d', helmet: '#0f5132', pads: '#0f5132' }, 5),
  },
  {
    id: 'england',
    name: 'England',
    shortCode: 'ENG',
    colors: { primary: '#1e3a8a', secondary: '#b91c1c', accent: '#e2e8f0', helmet: '#172554', pads: '#1e3a8a' },
    flagColors: ['#ffffff', '#cf142b'],
    flagStyle: 'cross',
    emblemType: 'lion',
    ratings: { batting: 89, bowling: 86, fielding: 89, overall: 88 },
    unlockedByDefault: true,
    unlockCost: 0,
    squad: buildSquad('england', SQUADS.england.names, { primary: '#1e3a8a', secondary: '#b91c1c', accent: '#e2e8f0', helmet: '#172554', pads: '#1e3a8a' }, 4),
  },
  {
    id: 'new_zealand',
    name: 'New Zealand',
    shortCode: 'NZ',
    colors: { primary: '#18181b', secondary: '#3f3f46', accent: '#38bdf8', helmet: '#09090b', pads: '#18181b' },
    flagColors: ['#00247d', '#cc142b', '#ffffff'],
    flagStyle: 'canton',
    emblemType: 'fern',
    ratings: { batting: 86, bowling: 87, fielding: 91, overall: 88 },
    unlockedByDefault: true,
    unlockCost: 0,
    squad: buildSquad('new_zealand', SQUADS.new_zealand.names, { primary: '#18181b', secondary: '#3f3f46', accent: '#38bdf8', helmet: '#09090b', pads: '#18181b' }, 3),
  },
  {
    id: 'south_africa',
    name: 'South Africa',
    shortCode: 'SA',
    colors: { primary: '#15803d', secondary: '#facc15', accent: '#1e293b', helmet: '#14532d', pads: '#15803d' },
    flagColors: ['#007a4d', '#ffb612', '#de3831', '#002395'],
    flagStyle: 'trident',
    emblemType: 'proteas',
    ratings: { batting: 87, bowling: 89, fielding: 89, overall: 88 },
    unlockedByDefault: true,
    unlockCost: 0,
    squad: buildSquad('south_africa', SQUADS.south_africa.names, { primary: '#15803d', secondary: '#facc15', accent: '#1e293b', helmet: '#14532d', pads: '#15803d' }, 3),
  },
  {
    id: 'sri_lanka',
    name: 'Sri Lanka',
    shortCode: 'SL',
    colors: { primary: '#1d4ed8', secondary: '#f59e0b', accent: '#7c2d12', helmet: '#1e3a8a', pads: '#1d4ed8' },
    flagColors: ['#8d153a', '#ffbe29', '#00534e', '#eb7400'],
    flagStyle: 'vertical',
    emblemType: 'lion',
    ratings: { batting: 82, bowling: 84, fielding: 84, overall: 83 },
    unlockedByDefault: false,
    unlockCost: 350,
    squad: buildSquad('sri_lanka', SQUADS.sri_lanka.names, { primary: '#1d4ed8', secondary: '#f59e0b', accent: '#7c2d12', helmet: '#1e3a8a', pads: '#1d4ed8' }, 1),
  },
  {
    id: 'bangladesh',
    name: 'Bangladesh',
    shortCode: 'BAN',
    colors: { primary: '#047857', secondary: '#dc2626', accent: '#f8fafc', helmet: '#064e3b', pads: '#047857' },
    flagColors: ['#006a4e', '#f42a41'],
    flagStyle: 'circle',
    emblemType: 'tiger',
    ratings: { batting: 81, bowling: 83, fielding: 82, overall: 82 },
    unlockedByDefault: false,
    unlockCost: 300,
    squad: buildSquad('bangladesh', SQUADS.bangladesh.names, { primary: '#047857', secondary: '#dc2626', accent: '#f8fafc', helmet: '#064e3b', pads: '#047857' }, 0),
  },
  {
    id: 'afghanistan',
    name: 'Afghanistan',
    shortCode: 'AFG',
    colors: { primary: '#2563eb', secondary: '#b91c1c', accent: '#10b981', helmet: '#1e40af', pads: '#2563eb' },
    flagColors: ['#000000', '#bf0000', '#009900'],
    flagStyle: 'vertical',
    emblemType: 'eagle',
    ratings: { batting: 80, bowling: 88, fielding: 82, overall: 83 },
    unlockedByDefault: false,
    unlockCost: 400,
    squad: buildSquad('afghanistan', SQUADS.afghanistan.names, { primary: '#2563eb', secondary: '#b91c1c', accent: '#10b981', helmet: '#1e40af', pads: '#2563eb' }, 1),
  },
  {
    id: 'west_indies',
    name: 'West Indies',
    shortCode: 'WI',
    colors: { primary: '#7f1d1d', secondary: '#fbbf24', accent: '#f8fafc', helmet: '#450a0a', pads: '#7f1d1d' },
    flagColors: ['#7b1113', '#facc15', '#ffffff'],
    flagStyle: 'crest' as unknown as Team['flagStyle'],
    emblemType: 'palm',
    ratings: { batting: 86, bowling: 84, fielding: 85, overall: 85 },
    unlockedByDefault: false,
    unlockCost: 450,
    squad: buildSquad('west_indies', SQUADS.west_indies.names, { primary: '#7f1d1d', secondary: '#fbbf24', accent: '#f8fafc', helmet: '#450a0a', pads: '#7f1d1d' }, 2),
  },
];

export function getTeamById(id: string): Team {
  return TEAMS.find((t) => t.id === id) ?? TEAMS[0];
}
