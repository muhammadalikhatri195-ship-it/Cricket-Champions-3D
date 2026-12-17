import type {
  BattingShotType,
  DeliveryType,
  ShotSpecificName,
  Stadium,
} from '../types/game';

export interface BallSimulationParams {
  deliveryType: DeliveryType;
  pitchX: number; // -0.75 (off/leg) to +0.75
  pitchZ: number; // -1.5 (yorker-ish near +8) .. +7.8
  speedKph: number;
  swing: number; // lateral air acceleration
  spin: number; // post-bounce lateral deviation
  stadium: Stadium;
}

export interface BatContactInput {
  shotType: BattingShotType;
  aimX: number; // -1 (off side) .. +1 (leg side)
  aimForward: number; // -1 (back foot) .. +1 (front foot)
  timingError: number; // seconds offset from ideal hit time (0 = perfect)
  batterRating: number;
  batPowerBonus: number;
  batTimingBonus: number;
  ballPos: { x: number; y: number; z: number };
  ballVel: { x: number; y: number; z: number };
  leftHanded: boolean;
}

export interface BatContactResult {
  contact: boolean;
  quality: 'perfect' | 'good' | 'edge' | 'miss';
  timingLabel: 'PERFECT' | 'GOOD' | 'EARLY' | 'LATE' | 'MISS';
  specificShot: ShotSpecificName;
  exitVel: { x: number; y: number; z: number };
  isAirborne: boolean;
}

export function getDeliveryDefaults(type: DeliveryType): {
  label: string;
  speedKph: number;
  defaultZ: number;
  swing: number;
  spin: number;
  category: 'pace' | 'spin';
} {
  switch (type) {
    case 'fast_straight':
      return { label: 'Fast Express', speedKph: 146, defaultZ: 4.5, swing: 0.1, spin: 0, category: 'pace' };
    case 'outswing':
      return { label: 'Outswinger', speedKph: 138, defaultZ: 5.2, swing: -1.65, spin: -0.3, category: 'pace' };
    case 'inswing':
      return { label: 'Inswinger', speedKph: 139, defaultZ: 5.2, swing: 1.75, spin: 0.35, category: 'pace' };
    case 'yorker':
      return { label: 'Toe-Crushing Yorker', speedKph: 145, defaultZ: 8.85, swing: 0.35, spin: 0, category: 'pace' };
    case 'bouncer':
      return { label: 'Sharp Bouncer', speedKph: 143, defaultZ: 0.8, swing: 0, spin: 0, category: 'pace' };
    case 'slower_ball':
      return { label: 'Deceptive Slower', speedKph: 112, defaultZ: 4.9, swing: 0.25, spin: 0.2, category: 'pace' };
    case 'good_length':
      return { label: 'Good Length', speedKph: 136, defaultZ: 4.2, swing: -0.45, spin: 0.15, category: 'pace' };
    case 'leg_spin':
      return { label: 'Leg Break Spin', speedKph: 84, defaultZ: 6.1, swing: 0.4, spin: -2.4, category: 'spin' };
    case 'off_spin':
      return { label: 'Off Break Spin', speedKph: 86, defaultZ: 6.2, swing: -0.35, spin: 2.35, category: 'spin' };
  }
}

export function resolveShotName(
  shotType: BattingShotType,
  aimX: number,
  aimForward: number,
): ShotSpecificName {
  if (shotType === 'defensive') {
    return aimForward < -0.2 ? 'Back-Foot Defense' : 'Forward Defense';
  }
  if (shotType === 'drive') {
    if (aimX < -0.25) return 'Cover Drive';
    if (aimX > 0.25) return 'On Drive';
    return 'Straight Drive';
  }
  if (shotType === 'pull_hook') {
    return aimForward < -0.2 ? 'Hook Shot' : 'Pull Shot';
  }
  if (shotType === 'sweep') {
    return aimX < -0.15 ? 'Reverse Sweep' : 'Sweep Shot';
  }
  return aimX > 0.35 ? 'Slog Sweep' : 'Lofted Drive';
}

export function computeDeliveryInitialVelocity(
  startPos: { x: number; y: number; z: number },
  targetX: number,
  targetZ: number,
  speedKph: number,
  stadium: Stadium,
): { vx: number; vy: number; vz: number } {
  const effectiveSpeed = (speedKph / 3.6) * (0.62 + 0.18 * stadium.pitchProfile.pace);
  const dz = targetZ - startPos.z;
  const dx = targetX - startPos.x;
  const horizDist = Math.hypot(dx, dz);
  const flightTime = Math.max(0.18, horizDist / effectiveSpeed);

  const g = 9.81;
  const vy = (0.045 - startPos.y + 0.5 * g * flightTime * flightTime) / flightTime;

  return {
    vx: dx / flightTime,
    vy,
    vz: dz / flightTime,
  };
}

export function computeBatContact(input: BatContactInput): BatContactResult {
  const specificShot = resolveShotName(input.shotType, input.aimX, input.aimForward);
  const timingWindowScale = 1 + input.batTimingBonus * 0.04 + (input.batterRating - 75) * 0.008;
  const absErr = Math.abs(input.timingError) / timingWindowScale;

  // Check lateral reach
  const lateralGap = Math.abs(input.ballPos.x);
  if (absErr > 0.22 || lateralGap > 0.95) {
    return {
      contact: false,
      quality: 'miss',
      timingLabel: 'MISS',
      specificShot,
      exitVel: { ...input.ballVel },
      isAirborne: false,
    };
  }

  let quality: 'perfect' | 'good' | 'edge' = 'good';
  let timingLabel: 'PERFECT' | 'GOOD' | 'EARLY' | 'LATE' = 'GOOD';

  if (absErr <= 0.065) {
    quality = 'perfect';
    timingLabel = 'PERFECT';
  } else if (absErr <= 0.14) {
    quality = 'good';
    timingLabel = 'GOOD';
  } else {
    quality = 'edge';
    timingLabel = input.timingError < 0 ? 'EARLY' : 'LATE';
  }

  // Determine outgoing shot direction (-Z is straight down the pitch toward bowler)
  // Note: aimX < 0 is off-side (left from bowler cam / right-hander's off-side = -X)
  const handSign = input.leftHanded ? -1 : 1;
  let baseAngleRad = input.aimX * handSign * 1.15; // radians from -Z axis

  if (input.shotType === 'pull_hook') {
    baseAngleRad = handSign * (1.25 + input.aimX * 0.45);
  } else if (input.shotType === 'sweep') {
    baseAngleRad = input.aimX < -0.15 ? -handSign * 1.65 : handSign * 1.55;
  }

  if (quality === 'edge') {
    baseAngleRad += (Math.random() - 0.5) * 1.1;
  }

  const ratingFactor = 0.85 + (input.batterRating / 100) * 0.28 + input.batPowerBonus * 0.015;
  let speed = 18;
  let loftDeg = 6;

  if (input.shotType === 'defensive') {
    speed = quality === 'perfect' ? 5.5 : 4.2;
    loftDeg = 2;
  } else if (input.shotType === 'drive') {
    speed = (quality === 'perfect' ? 28.5 : quality === 'good' ? 22.5 : 13.5) * ratingFactor;
    loftDeg = quality === 'perfect' ? 6 : quality === 'good' ? 9 : 26;
  } else if (input.shotType === 'pull_hook') {
    speed = (quality === 'perfect' ? 30.5 : quality === 'good' ? 23.5 : 14) * ratingFactor;
    loftDeg = quality === 'perfect' ? 19 : quality === 'good' ? 14 : 38;
  } else if (input.shotType === 'sweep') {
    speed = (quality === 'perfect' ? 26 : quality === 'good' ? 20.5 : 12) * ratingFactor;
    loftDeg = quality === 'perfect' ? 14 : quality === 'good' ? 10 : 34;
  } else if (input.shotType === 'lofted') {
    speed = (quality === 'perfect' ? 33.5 : quality === 'good' ? 25.5 : 15.5) * ratingFactor;
    loftDeg = quality === 'perfect' ? 33 : quality === 'good' ? 38 : 52;
  }

  const loftRad = (loftDeg * Math.PI) / 180;
  const horizSpeed = speed * Math.cos(loftRad);
  const vy = speed * Math.sin(loftRad);
  const vx = Math.sin(baseAngleRad) * horizSpeed;
  const vz = -Math.cos(baseAngleRad) * horizSpeed;

  return {
    contact: true,
    quality,
    timingLabel,
    specificShot,
    exitVel: { x: vx, y: vy, z: vz },
    isAirborne: loftDeg >= 15,
  };
}

export const FIELDING_POSITIONS: { name: string; x: number; z: number }[] = [
  { name: 'First Slip', x: -1.8, z: 13.5 },
  { name: 'Point', x: -21, z: 9.5 },
  { name: 'Cover', x: -23, z: -8 },
  { name: 'Mid-Off', x: -11, z: -22 },
  { name: 'Mid-On', x: 11, z: -22 },
  { name: 'Mid-Wicket', x: 24, z: -5 },
  { name: 'Square Leg', x: 22, z: 11 },
  { name: 'Fine Leg', x: 16, z: 36 },
  { name: 'Third Man', x: -18, z: 35 },
];
