import * as THREE from 'three';
import type { Stadium } from '../types/game';
import {
  createCricketBallTexture,
  createLedBoardTexture,
  createOutfieldGrassTexture,
  createPitchTexture,
} from './textures';

export interface CricketerVisualOptions {
  jerseyPrimary: string;
  jerseySecondary: string;
  accentColor: string;
  helmetColor: string;
  padColor: string;
  skinTone: string;
  hairColor: string;
  batColor?: string;
  hasBat?: boolean;
  hasHelmet?: boolean;
  hasPads?: boolean;
  leftHanded?: boolean;
}

export interface CricketerRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  forearmL: THREE.Group;
  armR: THREE.Group;
  forearmR: THREE.Group;
  legL: THREE.Group;
  calfL: THREE.Group;
  legR: THREE.Group;
  calfR: THREE.Group;
  batPivot: THREE.Group;
  batBladeMesh: THREE.Mesh | null;
}

export function createCricketBatGroup(batColor = '#e6c58b'): { pivot: THREE.Group; blade: THREE.Mesh } {
  const pivot = new THREE.Group();

  // Grip / Handle
  const handleGeo = new THREE.CylinderGeometry(0.017, 0.019, 0.30, 12);
  const handleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78, metalness: 0.05 });
  const handle = new THREE.Mesh(handleGeo, handleMat);
  handle.position.y = -0.15;
  handle.castShadow = true;
  pivot.add(handle);

  // Rubber grip band accent
  const bandGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.06, 12);
  const bandMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.65 });
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.y = -0.09;
  pivot.add(band);

  // Willow Blade (Extruded subtle beveled cricket bat profile)
  const shape = new THREE.Shape();
  shape.moveTo(-0.054, 0);
  shape.lineTo(0.054, 0);
  shape.lineTo(0.052, -0.56);
  shape.quadraticCurveTo(0, -0.60, -0.052, -0.56);
  shape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, -0.28, -0.016);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: batColor,
    roughness: 0.42,
    metalness: 0.08,
  });
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.castShadow = true;
  pivot.add(blade);

  // Sticker spine accent
  const stickerGeo = new THREE.BoxGeometry(0.042, 0.34, 0.012);
  const stickerMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35, metalness: 0.45 });
  const sticker = new THREE.Mesh(stickerGeo, stickerMat);
  sticker.position.set(0, -0.52, -0.022);
  pivot.add(sticker);

  return { pivot, blade };
}

export function createCricketerModel(opts: CricketerVisualOptions): CricketerRig {
  const root = new THREE.Group();

  const jerseyMat = new THREE.MeshStandardMaterial({
    color: opts.jerseyPrimary,
    roughness: 0.72,
    metalness: 0.05,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: opts.jerseySecondary,
    roughness: 0.68,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: opts.accentColor,
    roughness: 0.45,
    metalness: 0.35,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinTone,
    roughness: 0.62,
    metalness: 0.02,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: opts.padColor,
    roughness: 0.48,
    metalness: 0.1,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.45,
    metalness: 0.1,
  });

  // Hips / pelvis pivot at y = 0.92 (bottom of feet sits cleanly at y = 0)
  const hips = new THREE.Group();
  hips.position.set(0, 0.92, 0);
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.22), secondaryMat);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  hips.add(torso);

  const chestMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.155, 0.52, 12), jerseyMat);
  chestMesh.scale.set(1.08, 1, 0.72);
  chestMesh.position.set(0, 0.26, 0);
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  // Chest accent stripe & collar
  const stripeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.24), accentMat);
  stripeMesh.position.set(0, 0.34, 0.01);
  torso.add(stripeMesh);

  const collarMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.07, 12), secondaryMat);
  collarMesh.position.set(0, 0.53, 0);
  torso.add(collarMesh);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.58, 0);
  torso.add(head);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.08, 10), skinMat);
  neckMesh.position.y = 0.02;
  head.add(neckMesh);

  const craniumMesh = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), skinMat);
  craniumMesh.scale.set(0.92, 1.08, 0.98);
  craniumMesh.position.y = 0.15;
  craniumMesh.castShadow = true;
  head.add(craniumMesh);

  if (opts.hasHelmet) {
    const helmetMat = new THREE.MeshStandardMaterial({
      color: opts.helmetColor,
      roughness: 0.28,
      metalness: 0.35,
    });
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.142, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
      helmetMat,
    );
    shell.position.set(0, 0.16, -0.01);
    shell.castShadow = true;
    head.add(shell);

    const peak = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.12), helmetMat);
    peak.position.set(0, 0.185, 0.13);
    peak.rotation.x = 0.22;
    head.add(peak);

    const grilleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 });
    const grilleBar1 = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.008, 6, 16, Math.PI * 0.85), grilleMat);
    grilleBar1.position.set(0, 0.10, 0.06);
    grilleBar1.rotation.x = Math.PI / 2;
    grilleBar1.rotation.z = -Math.PI * 0.42;
    head.add(grilleBar1);

    const grilleBar2 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.007, 6, 16, Math.PI * 0.8), grilleMat);
    grilleBar2.position.set(0, 0.06, 0.06);
    grilleBar2.rotation.x = Math.PI / 2;
    grilleBar2.rotation.z = -Math.PI * 0.4;
    head.add(grilleBar2);
  } else {
    const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor, roughness: 0.85 });
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat,
    );
    hair.position.set(0, 0.16, -0.01);
    head.add(hair);

    // Team cap
    const capMat = new THREE.MeshStandardMaterial({ color: opts.jerseyPrimary, roughness: 0.7 });
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.134, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.42),
      capMat,
    );
    cap.position.set(0, 0.175, -0.005);
    head.add(cap);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.015, 0.1), capMat);
    visor.position.set(0, 0.195, 0.11);
    head.add(visor);
  }

  // Arms helper
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.23, 0.46, 0);
    torso.add(shoulder);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.26, 10), jerseyMat);
    sleeve.position.y = -0.12;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.25, 0);
    shoulder.add(forearm);

    const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.24, 10), skinMat);
    armMesh.position.y = -0.12;
    armMesh.castShadow = true;
    forearm.add(armMesh);

    const handMat = opts.hasBat ? padMat : skinMat;
    const handMesh = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.075), handMat);
    handMesh.position.y = -0.26;
    forearm.add(handMesh);

    return { shoulder, forearm };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs helper
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.10, -0.04, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.062, 0.42, 10), secondaryMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const calf = new THREE.Group();
    calf.position.set(0, -0.42, 0);
    hip.add(calf);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.048, 0.40, 10), secondaryMat);
    shin.position.y = -0.20;
    shin.castShadow = true;
    calf.add(shin);

    if (opts.hasPads) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.46, 0.11), padMat);
      pad.position.set(0, -0.16, 0.045);
      pad.castShadow = true;
      calf.add(pad);
    }

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.21), shoeMat);
    shoe.position.set(0, -0.42, 0.045);
    shoe.castShadow = true;
    calf.add(shoe);

    return { hip, calf };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Bat attachment
  let batPivot = new THREE.Group();
  let batBladeMesh: THREE.Mesh | null = null;
  if (opts.hasBat) {
    const bat = createCricketBatGroup(opts.batColor);
    batPivot = bat.pivot;
    batBladeMesh = bat.blade;
    batPivot.position.set(0, -0.26, 0.03);
    const dominantForearm = opts.leftHanded ? leftArm.forearm : rightArm.forearm;
    dominantForearm.add(batPivot);
  }

  return {
    root,
    hips,
    torso,
    head,
    armL: leftArm.shoulder,
    forearmL: leftArm.forearm,
    armR: rightArm.shoulder,
    forearmR: rightArm.forearm,
    legL: leftLeg.hip,
    calfL: leftLeg.calf,
    legR: rightLeg.hip,
    calfR: rightLeg.calf,
    batPivot,
    batBladeMesh,
  };
}

export interface StumpsSet {
  group: THREE.Group;
  stumps: THREE.Mesh[];
  bails: THREE.Mesh[];
  reset: () => void;
}

export function createStumpsSet(zPos: number): StumpsSet {
  const group = new THREE.Group();
  group.position.set(0, 0.025, zPos);

  const woodMat = new THREE.MeshStandardMaterial({
    color: '#e7c675',
    roughness: 0.38,
    metalness: 0.05,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.3,
    metalness: 0.5,
  });

  const stumpPositions = [-0.114, 0, 0.114];
  const stumps: THREE.Mesh[] = [];
  const bails: THREE.Mesh[] = [];

  for (const x of stumpPositions) {
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.71, 10), woodMat);
    stump.position.set(x, 0.355, 0);
    stump.castShadow = true;
    const ledCap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 10), capMat);
    ledCap.position.y = 0.34;
    stump.add(ledCap);
    group.add(stump);
    stumps.push(stump);
  }

  const bailPositions = [-0.057, 0.057];
  for (const bx of bailPositions) {
    const bail = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.105, 8), woodMat);
    bail.rotation.z = Math.PI / 2;
    bail.position.set(bx, 0.72, 0);
    bail.castShadow = true;
    group.add(bail);
    bails.push(bail);
  }

  const reset = () => {
    stumps.forEach((s, i) => {
      s.position.set(stumpPositions[i], 0.355, 0);
      s.rotation.set(0, 0, 0);
    });
    bails.forEach((b, i) => {
      b.position.set(bailPositions[i], 0.72, 0);
      b.rotation.set(0, 0, Math.PI / 2);
    });
  };

  return { group, stumps, bails, reset };
}

export function createCricketBall(isRedBall: boolean, maxAnisotropy: number): THREE.Mesh {
  const tex = createCricketBallTexture(isRedBall, maxAnisotropy);
  const mat = new THREE.MeshPhysicalMaterial({
    map: tex,
    roughness: 0.28,
    metalness: 0.05,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 16), mat);
  ball.castShadow = true;
  return ball;
}

export interface StadiumBuiltResult {
  group: THREE.Group;
  crowdMesh: THREE.InstancedMesh;
  crowdBaseColors: THREE.Color[];
  crowdPositions: THREE.Vector3[];
  flags: THREE.Mesh[];
  keyLight: THREE.DirectionalLight;
  updateCrowd: (elapsed: number, cheerAmount: number) => void;
  dispose: () => void;
}

export function createStadiumEnvironment(
  scene: THREE.Scene,
  stadium: Stadium,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): StadiumBuiltResult {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // Sky & Fog matching horizon
  const skyColor = new THREE.Color(stadium.skyHorizonColor);
  scene.background = new THREE.Color(stadium.skyTopColor);
  scene.fog = new THREE.FogExp2(stadium.skyHorizonColor, 0.0022);

  // Sky dome gradient
  const skyGeo = new THREE.SphereGeometry(360, 24, 16);
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 16;
  skyCanvas.height = 256;
  const sCtx = skyCanvas.getContext('2d')!;
  const sg = sCtx.createLinearGradient(0, 0, 0, 256);
  sg.addColorStop(0, stadium.skyTopColor);
  sg.addColorStop(0.55, stadium.skyHorizonColor);
  sg.addColorStop(1, '#08121f');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 16, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);
  disposables.push(skyGeo, skyTex, skyMat);

  // Extended Outer Landscape Terrain (prevents floating island void)
  const outerGroundGeo = new THREE.CircleGeometry(350, 64);
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: stadium.lightingMode === 'day' ? '#1c3b22' : '#0b1814',
    roughness: 0.95,
  });
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.05;
  group.add(outerGround);
  disposables.push(outerGroundGeo, outerGroundMat);

  // Main Cricket Outfield (75m radius)
  const grassTex = createOutfieldGrassTexture(maxAnisotropy);
  const outfieldGeo = new THREE.CircleGeometry(74, 72);
  const outfieldMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 0.86,
    metalness: 0.02,
  });
  const outfield = new THREE.Mesh(outfieldGeo, outfieldMat);
  outfield.rotation.x = -Math.PI / 2;
  outfield.receiveShadow = true;
  group.add(outfield);
  disposables.push(grassTex, outfieldGeo, outfieldMat);

  // Central 22-Yard Pitch Strip (3.05m wide x 22.5m long)
  const pitchTex = createPitchTexture(maxAnisotropy);
  const pitchGeo = new THREE.PlaneGeometry(3.15, 22.6);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughness: 0.82,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const pitch = new THREE.Mesh(pitchGeo, pitchMat);
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.022;
  pitch.receiveShadow = true;
  group.add(pitch);
  disposables.push(pitchTex, pitchGeo, pitchMat);

  // 30-yard Powerplay Inner Ring Markings
  const innerCircleGeo = new THREE.RingGeometry(27.2, 27.45, 72);
  const lineMat = new THREE.MeshBasicMaterial({
    color: '#f8fafc',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const innerCircle = new THREE.Mesh(innerCircleGeo, lineMat);
  innerCircle.rotation.x = -Math.PI / 2;
  innerCircle.position.y = 0.03;
  group.add(innerCircle);
  disposables.push(innerCircleGeo, lineMat);

  // Boundary Cushion Rope (Radius 66m)
  const ropeGeo = new THREE.TorusGeometry(66, 0.28, 10, 96);
  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    roughness: 0.45,
    metalness: 0.15,
  });
  const rope = new THREE.Mesh(ropeGeo, ropeMat);
  rope.rotation.x = Math.PI / 2;
  rope.position.y = 0.22;
  group.add(rope);
  disposables.push(ropeGeo, ropeMat);

  // LED Advertising Perimeter Boards
  const ledTex = createLedBoardTexture(maxAnisotropy);
  const ledGeo = new THREE.CylinderGeometry(71.5, 71.5, 1.35, 64, 1, true);
  const ledMat = new THREE.MeshStandardMaterial({
    map: ledTex,
    emissiveMap: ledTex,
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: stadium.lightingMode === 'day' ? 0.25 : 0.75,
    roughness: 0.4,
    side: THREE.BackSide,
  });
  const ledWall = new THREE.Mesh(ledGeo, ledMat);
  ledWall.position.y = 0.68;
  group.add(ledWall);
  disposables.push(ledTex, ledGeo, ledMat);

  // Multi-Tier Stadium Stands Bowl (varies by stadium architecture)
  const standColor = stadium.architecture === 'historic_pavilion' ? '#991b1b' : '#1e293b';
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85, metalness: 0.1 });
  const tier1Geo = new THREE.CylinderGeometry(86, 72.5, 11, 56, 1, true);
  const tier1Mat = new THREE.MeshStandardMaterial({ color: standColor, roughness: 0.8, side: THREE.DoubleSide });
  const tier1 = new THREE.Mesh(tier1Geo, tier1Mat);
  tier1.position.y = 5.5;
  group.add(tier1);
  disposables.push(concreteMat, tier1Geo, tier1Mat);

  // Upper Tier Stand
  const upperRadiusTop = stadium.architecture === 'grand_colosseum' ? 102 : 95;
  const tier2Geo = new THREE.CylinderGeometry(upperRadiusTop, 85, 13, 56, 1, true);
  const tier2 = new THREE.Mesh(tier2Geo, concreteMat);
  tier2.position.y = 16.5;
  group.add(tier2);
  disposables.push(tier2Geo);

  // Stadium Roof / Cantilever Canopy
  const roofMat = new THREE.MeshStandardMaterial({
    color: stadium.architecture === 'desert_crescent' ? '#e2e8f0' : '#0f172a',
    roughness: 0.35,
    metalness: 0.65,
    side: THREE.DoubleSide,
  });
  const roofArc = stadium.architecture === 'historic_pavilion' ? Math.PI * 1.4 : Math.PI * 2;
  const roofGeo = new THREE.RingGeometry(74, upperRadiusTop + 4, 56, 1, 0, roofArc);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.y = 24.5;
  group.add(roof);
  disposables.push(roofGeo, roofMat);

  // Sightscreen behind both ends (white for red ball, dark green/black for white ball)
  const sightColor = stadium.lightingMode === 'day' ? '#f8fafc' : '#0f172a';
  const sightMat = new THREE.MeshStandardMaterial({ color: sightColor, roughness: 0.55 });
  const sightGeo = new THREE.BoxGeometry(15, 5.5, 0.8);
  const sightN = new THREE.Mesh(sightGeo, sightMat);
  sightN.position.set(0, 2.75, -72.2);
  const sightS = new THREE.Mesh(sightGeo, sightMat);
  sightS.position.set(0, 2.75, 72.2);
  group.add(sightN, sightS);
  disposables.push(sightGeo, sightMat);

  // Iconic Historic Pavilion OR Desert Ring of Fire OR Mountain Backdrop
  if (stadium.architecture === 'mountain_oval') {
    const mtnMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.9 });
    for (let i = 0; i < 6; i++) {
      const mGeo = new THREE.ConeGeometry(45 + i * 7, 55 + (i % 3) * 18, 6);
      const m = new THREE.Mesh(mGeo, mtnMat);
      const ang = -Math.PI * 0.75 + i * 0.28;
      m.position.set(Math.cos(ang) * 175, 22, Math.sin(ang) * 175);
      group.add(m);
      disposables.push(mGeo);
    }
    disposables.push(mtnMat);
  }

  // Towering Floodlight Pylons (4 or 6 depending on stadium)
  const pylonMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.4, metalness: 0.7 });
  const lampMat = new THREE.MeshBasicMaterial({
    color: stadium.lightingMode === 'day' ? '#cbd5e1' : '#f8fafc',
  });
  const pylonCount = stadium.architecture === 'desert_crescent' ? 0 : 4;
  for (let i = 0; i < pylonCount; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const dist = 94;
    const pylonGroup = new THREE.Group();
    pylonGroup.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
    pylonGroup.lookAt(0, 0, 0);

    const mastGeo = new THREE.CylinderGeometry(0.9, 1.5, 48, 8);
    const mast = new THREE.Mesh(mastGeo, pylonMat);
    mast.position.y = 24;
    pylonGroup.add(mast);

    const headGeo = new THREE.BoxGeometry(11, 5.5, 1.2);
    const head = new THREE.Mesh(headGeo, pylonMat);
    head.position.set(0, 48, 0.5);
    pylonGroup.add(head);

    const lightPanelGeo = new THREE.PlaneGeometry(9.6, 4.4);
    const lightPanel = new THREE.Mesh(lightPanelGeo, lampMat);
    lightPanel.position.set(0, 48, 1.15);
    pylonGroup.add(lightPanel);

    group.add(pylonGroup);
    disposables.push(mastGeo, headGeo, lightPanelGeo);
  }
  disposables.push(pylonMat, lampMat);

  // Dubai Ring-of-Fire Roof Lights
  if (stadium.architecture === 'desert_crescent') {
    const ringGlowGeo = new THREE.TorusGeometry(75, 0.7, 8, 64);
    const ringGlowMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe' });
    const ringGlow = new THREE.Mesh(ringGlowGeo, ringGlowMat);
    ringGlow.rotation.x = Math.PI / 2;
    ringGlow.position.y = 24.1;
    group.add(ringGlow);
    disposables.push(ringGlowGeo, ringGlowMat);
  }

  // Animated Flags along Roof Rim
  const flags: THREE.Mesh[] = [];
  const flagPalette = ['#eab308', '#38bdf8', '#10b981', '#ef4444', '#f8fafc'];
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.08, 4.2, 6);
  const flagGeo = new THREE.PlaneGeometry(2.4, 1.4, 4, 2);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const r = 88;
    const pole = new THREE.Mesh(poleGeo, pylonMat);
    pole.position.set(Math.cos(ang) * r, 26.5, Math.sin(ang) * r);
    group.add(pole);

    const fMat = new THREE.MeshStandardMaterial({
      color: flagPalette[i % flagPalette.length],
      side: THREE.DoubleSide,
      roughness: 0.7,
    });
    const flag = new THREE.Mesh(flagGeo, fMat);
    flag.position.set(Math.cos(ang) * r + 1.2, 27.8, Math.sin(ang) * r);
    flag.userData.phase = i * 0.65;
    group.add(flag);
    flags.push(flag);
    disposables.push(fMat);
  }
  disposables.push(poleGeo, flagGeo);

  // Instanced Animated Spectators (1,600 spectators distributed across Tier 1 & Tier 2)
  const crowdCount = 1600;
  const specGeo = new THREE.BoxGeometry(0.65, 0.95, 0.45);
  const specMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 });
  const crowdMesh = new THREE.InstancedMesh(specGeo, specMat, crowdCount);
  crowdMesh.frustumCulled = false;

  const shirtColors = [
    new THREE.Color('#0f6d3f'),
    new THREE.Color('#1d4ed8'),
    new THREE.Color('#eab308'),
    new THREE.Color('#f8fafc'),
    new THREE.Color('#dc2626'),
    new THREE.Color('#38bdf8'),
    new THREE.Color('#94a3b8'),
  ];
  const crowdBaseColors: THREE.Color[] = [];
  const crowdPositions: THREE.Vector3[] = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < crowdCount; i++) {
    const tier = i < 950 ? 1 : 2;
    const angle = ((i * 137.5) % 360) * (Math.PI / 180);
    const t = Math.random();
    const radius = tier === 1 ? 74 + t * 10 : 86 + t * 12;
    const height = tier === 1 ? 1.5 + t * 8.2 : 12 + t * 9.5;
    const pos = new THREE.Vector3(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    crowdPositions.push(pos);

    dummy.position.copy(pos);
    dummy.lookAt(0, pos.y, 0);
    const s = 0.88 + Math.random() * 0.24;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(i, dummy.matrix);

    const col = shirtColors[i % shirtColors.length].clone();
    crowdBaseColors.push(col);
    crowdMesh.setColorAt(i, col);
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  group.add(crowdMesh);
  disposables.push(specGeo, specMat);

  // 3-Point Stadium Lighting Rig (Warm Key Light + Cool Hemisphere Fill + Rim)
  const isDay = stadium.lightingMode === 'day';
  const hemiLight = new THREE.HemisphereLight(
    isDay ? 0xbae6fd : 0x60a5fa,
    isDay ? 0x166534 : 0x064e3b,
    isDay ? 0.95 : 0.72,
  );
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(isDay ? 0xfff5db : 0xeff6ff, isDay ? 2.1 : 1.85);
  keyLight.position.set(28, 48, 22);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 5;
  keyLight.shadow.camera.far = 120;
  const d = 24;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(isDay ? 0x93c5fd : 0x38bdf8, 0.75);
  rimLight.position.set(-32, 30, -34);
  group.add(rimLight);

  scene.add(group);

  const _dummy = new THREE.Object3D();
  const updateCrowd = (elapsed: number, cheerAmount: number) => {
    // Animate flags
    for (const f of flags) {
      f.rotation.y = Math.sin(elapsed * 4.5 + (f.userData.phase as number)) * 0.28;
    }
    // Animate crowd jump wave
    const jumpAmp = 0.1 + cheerAmount * 0.65;
    const freq = 3.2 + cheerAmount * 6.5;
    // Update a rolling slice per frame or all 1600 cleanly
    for (let i = 0; i < crowdCount; i++) {
      const p = crowdPositions[i];
      const wave = Math.max(0, Math.sin(elapsed * freq + i * 0.37));
      _dummy.position.set(p.x, p.y + wave * jumpAmp, p.z);
      _dummy.lookAt(0, p.y, 0);
      _dummy.updateMatrix();
      crowdMesh.setMatrixAt(i, _dummy.matrix);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    scene.remove(group);
    for (const item of disposables) {
      item.dispose();
    }
  };

  return {
    group,
    crowdMesh,
    crowdBaseColors,
    crowdPositions,
    flags,
    keyLight,
    updateCrowd,
    dispose,
  };
}
