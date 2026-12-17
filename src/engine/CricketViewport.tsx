import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { audioEngine } from '../audio/soundEngine';
import { getStadiumById } from '../data/stadiums';
import { getTeamById } from '../data/teams';
import type {
  BattingShotType,
  CameraMode,
  DeliveryType,
  ShotSpecificName,
  Team,
} from '../types/game';
import {
  createCricketBall,
  createCricketerModel,
  createStadiumEnvironment,
  createStumpsSet,
  type CricketerRig,
  type StadiumBuiltResult,
  type StumpsSet,
} from './models';
import {
  computeBatContact,
  computeDeliveryInitialVelocity,
  FIELDING_POSITIONS,
  getDeliveryDefaults,
} from './physics';

export interface DeliveryLaunchRequest {
  deliveryType: DeliveryType;
  pitchX: number;
  pitchZ: number;
  speedKph: number;
  swing: number;
  spin: number;
  batterRating: number;
  bowlerRating: number;
  batPowerBonus: number;
  batTimingBonus: number;
  isAiBatting: boolean;
  difficulty: 'Rookie' | 'Pro' | 'Legend';
  leftHandedBatter: boolean;
}

export interface BallResolutionEvent {
  runs: number;
  isWicket: boolean;
  dismissalType?: 'bowled' | 'caught' | 'lbw' | 'run_out';
  isWide: boolean;
  isNoBall: boolean;
  isByes: boolean;
  timingLabel: 'PERFECT' | 'GOOD' | 'EARLY' | 'LATE' | 'MISS';
  specificShot: ShotSpecificName;
  fielderName?: string;
  drsInfo: {
    pitching: 'In Line' | 'Outside Off' | 'Outside Leg';
    impact: 'In Line' | 'Umpire’s Call' | 'Outside Off';
    wickets: 'Hitting Stumps' | 'Missing Stumps' | 'Umpire’s Call';
  };
  ballDistanceMeters: number;
}

export interface CricketViewportHandle {
  launchDelivery: (req: DeliveryLaunchRequest) => void;
  triggerBatSwing: (shotType: BattingShotType, aimX: number, aimForward: number) => void;
  setPitchMarker: (x: number, z: number, visible: boolean) => void;
  setBatsmanOffset: (xOffset: number) => void;
  playLastReplay: () => void;
  toggleDrsOverlay: (show: boolean) => void;
  resetBallState: () => void;
  requestExtraRun: (sprint: boolean) => void;
}

interface CricketViewportProps {
  mode: 'menu' | 'match';
  stadiumId: string;
  battingTeamId: string;
  bowlingTeamId: string;
  isRedBall?: boolean;
  cameraMode?: CameraMode;
  batColor?: string;
  helmetColor?: string;
  onBallPhaseChange?: (phase: 'idle' | 'runup' | 'in_flight' | 'hit_in_play' | 'dead') => void;
  onBallResolved?: (ev: BallResolutionEvent) => void;
  onTimingFeedback?: (label: string, shotName: string) => void;
  onPitchClick?: (x: number, z: number) => void;
}

const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.03);
const _hitPoint = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function resetRigPose(rig: CricketerRig, isBattingStance = false, leftHanded = false) {
  rig.hips.position.y = 0.92;
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.legL.rotation.set(0, 0, 0);
  rig.calfL.rotation.set(0, 0, 0);
  rig.legR.rotation.set(0, 0, 0);
  rig.calfR.rotation.set(0, 0, 0);
  rig.armL.rotation.set(0, 0, 0);
  rig.forearmL.rotation.set(0, 0, 0);
  rig.armR.rotation.set(0, 0, 0);
  rig.forearmR.rotation.set(0, 0, 0);
  rig.batPivot.rotation.set(0, 0, 0);

  if (isBattingStance) {
    const s = leftHanded ? -1 : 1;
    rig.torso.rotation.set(0.18, s * 0.65, 0);
    rig.head.rotation.set(-0.08, -s * 0.6, 0);
    rig.legL.rotation.set(-0.18, 0, -0.06);
    rig.calfL.rotation.set(0.24, 0, 0);
    rig.legR.rotation.set(0.12, 0, 0.06);
    rig.calfR.rotation.set(0.22, 0, 0);
    rig.armR.rotation.set(-0.55, 0, s * 0.25);
    rig.forearmR.rotation.set(-0.65, 0, 0);
    rig.armL.rotation.set(-0.48, 0, -s * 0.25);
    rig.forearmL.rotation.set(-0.55, 0, 0);
    rig.batPivot.rotation.set(-0.35, 0, s * 0.22);
  }
}

export const CricketViewport = forwardRef<CricketViewportHandle, CricketViewportProps>(
  function CricketViewport(
    {
      mode,
      stadiumId,
      battingTeamId,
      bowlingTeamId,
      isRedBall = false,
      cameraMode = 'broadcast',
      batColor = '#e6c58b',
      helmetColor,
      onBallPhaseChange,
      onBallResolved,
      onTimingFeedback,
      onPitchClick,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);

    // Keep latest props in refs so we never recreate WebGL context on UI state changes
    const propsRef = useRef({
      mode,
      stadiumId,
      battingTeamId,
      bowlingTeamId,
      isRedBall,
      cameraMode,
      batColor,
      helmetColor,
      onBallPhaseChange,
      onBallResolved,
      onTimingFeedback,
      onPitchClick,
    });
    propsRef.current = {
      mode,
      stadiumId,
      battingTeamId,
      bowlingTeamId,
      isRedBall,
      cameraMode,
      batColor,
      helmetColor,
      onBallPhaseChange,
      onBallResolved,
      onTimingFeedback,
      onPitchClick,
    };

    // Mutable Simulation State inside Ref
    const simRef = useRef({
      phase: 'idle' as 'idle' | 'runup' | 'in_flight' | 'hit_in_play' | 'dead',
      runupProgress: 0,
      deliveryReq: null as DeliveryLaunchRequest | null,
      ballPos: new THREE.Vector3(0.32, 2.05, -9.8),
      ballVel: new THREE.Vector3(0, 0, 0),
      ballBounced: false,
      ballBouncePos: new THREE.Vector3(),
      batSwinging: false,
      batSwingTimer: 0,
      batSwingType: 'drive' as BattingShotType,
      batAimX: 0,
      batAimForward: 0,
      batContactDone: false,
      aiScheduledSwing: false,
      aiSwingShot: 'drive' as BattingShotType,
      aiSwingAimX: 0,
      aiSwingAimF: 0,
      aiSwingTargetZ: 8.85,
      batsmanOffsetX: 0,
      hitResult: {
        contact: false,
        timingLabel: 'MISS' as 'PERFECT' | 'GOOD' | 'EARLY' | 'LATE' | 'MISS',
        specificShot: 'Leave' as ShotSpecificName,
        isAirborne: false,
        bouncesAfterBat: 0,
        maxDistance: 0,
        runsScored: 0,
        isWicket: false,
        dismissalType: undefined as 'bowled' | 'caught' | 'lbw' | 'run_out' | undefined,
        fielderName: undefined as string | undefined,
        playTimer: 0,
      },
      activeFielderIdx: -1,
      fielderDiveTimer: 0,
      cheerAmount: 0,
      stumpHitActive: false,
      stumpHitTimer: 0,
      runningActive: false,
      runningLegsPhase: 0,
      runsCrossed: 0,
      runnerTargetEnd: -1, // -1 means running toward bowler end (-Z), +1 back to striker
      orbitYawOffset: 0,
      orbitPitchOffset: 0,
      isDragging: false,
      lastPointerX: 0,
      lastPointerY: 0,
      trailPoints: [] as THREE.Vector3[],
      replayFrames: [] as { pos: THREE.Vector3; batRot: number }[],
      replayActive: false,
      replayIndex: 0,
      drsVisible: false,
      drsPoints: [] as THREE.Vector3[],
    });

    // Scene Object References
    const objsRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
      stadiumBuilt: StadiumBuiltResult | null;
      batterRig: CricketerRig | null;
      nonStrikerRig: CricketerRig | null;
      bowlerRig: CricketerRig | null;
      keeperRig: CricketerRig | null;
      fielderRigs: CricketerRig[];
      stumpsStriker: StumpsSet | null;
      stumpsBowler: StumpsSet | null;
      ballMesh: THREE.Mesh | null;
      pitchMarker: THREE.Mesh | null;
      trailLine: THREE.Line | null;
      drsLine: THREE.Line | null;
      isSoftwareGl: boolean;
      maxAnisotropy: number;
      rebuildEnvironment: () => void;
    } | null>(null);

    const notifyPhase = (p: 'idle' | 'runup' | 'in_flight' | 'hit_in_play' | 'dead') => {
      simRef.current.phase = p;
      propsRef.current.onBallPhaseChange?.(p);
    };

    useImperativeHandle(ref, () => ({
      setPitchMarker(x: number, z: number, visible: boolean) {
        const pm = objsRef.current?.pitchMarker;
        if (!pm) return;
        pm.position.set(THREE.MathUtils.clamp(x, -1.05, 1.05), 0.04, THREE.MathUtils.clamp(z, -2.5, 9.2));
        pm.visible = visible;
      },
      setBatsmanOffset(xOffset: number) {
        simRef.current.batsmanOffsetX = THREE.MathUtils.clamp(xOffset, -0.85, 0.85);
      },
      resetBallState() {
        const sim = simRef.current;
        const objs = objsRef.current;
        sim.replayActive = false;
        sim.drsVisible = false;
        sim.batSwinging = false;
        sim.batContactDone = false;
        sim.ballBounced = false;
        sim.stumpHitActive = false;
        sim.runningActive = false;
        sim.runsCrossed = 0;
        sim.activeFielderIdx = -1;
        sim.fielderDiveTimer = 0;
        sim.trailPoints = [];
        sim.hitResult = {
          contact: false,
          timingLabel: 'MISS',
          specificShot: 'Leave',
          isAirborne: false,
          bouncesAfterBat: 0,
          maxDistance: 0,
          runsScored: 0,
          isWicket: false,
          dismissalType: undefined,
          fielderName: undefined,
          playTimer: 0,
        };
        objs?.stumpsStriker?.reset();
        objs?.stumpsBowler?.reset();
        if (objs?.trailLine) {
          objs.trailLine.visible = false;
        }
        if (objs?.drsLine) {
          objs.drsLine.visible = false;
        }
        if (objs?.batterRig) {
          objs.batterRig.root.position.set(sim.batsmanOffsetX, 0, 9.0);
          objs.batterRig.root.rotation.y = Math.PI;
          resetRigPose(objs.batterRig, true, sim.deliveryReq?.leftHandedBatter);
        }
        if (objs?.nonStrikerRig) {
          objs.nonStrikerRig.root.position.set(-1.1, 0, -9.1);
          objs.nonStrikerRig.root.rotation.y = 0;
          resetRigPose(objs.nonStrikerRig, true, false);
        }
        if (objs?.bowlerRig) {
          objs.bowlerRig.root.position.set(0.35, 0, -19.5);
          objs.bowlerRig.root.rotation.y = 0;
          resetRigPose(objs.bowlerRig, false);
        }
        FIELDING_POSITIONS.forEach((fp, idx) => {
          const fr = objs?.fielderRigs[idx];
          if (fr) {
            fr.root.position.set(fp.x, 0, fp.z);
            fr.root.lookAt(0, 0, 9);
            resetRigPose(fr, false);
          }
        });
        if (objs?.ballMesh) {
          objs.ballMesh.position.set(0.35, 1.35, -19.2);
          objs.ballMesh.visible = true;
        }
        notifyPhase('idle');
      },
      launchDelivery(req: DeliveryLaunchRequest) {
        const sim = simRef.current;
        const objs = objsRef.current;
        if (!objs) return;

        // Reset positions first
        sim.replayActive = false;
        sim.drsVisible = false;
        sim.batSwinging = false;
        sim.batContactDone = false;
        sim.ballBounced = false;
        sim.stumpHitActive = false;
        sim.runningActive = false;
        sim.runsCrossed = 0;
        sim.activeFielderIdx = -1;
        sim.fielderDiveTimer = 0;
        sim.trailPoints = [];
        sim.replayFrames = [];
        sim.drsPoints = [];
        sim.hitResult = {
          contact: false,
          timingLabel: 'MISS',
          specificShot: 'Leave',
          isAirborne: false,
          bouncesAfterBat: 0,
          maxDistance: 0,
          runsScored: 0,
          isWicket: false,
          dismissalType: undefined,
          fielderName: undefined,
          playTimer: 0,
        };
        objs.stumpsStriker?.reset();
        objs.stumpsBowler?.reset();
        if (objs.trailLine) objs.trailLine.visible = false;
        if (objs.drsLine) objs.drsLine.visible = false;

        sim.deliveryReq = req;
        sim.runupProgress = 0;

        // Show pitch target marker briefly
        if (objs.pitchMarker) {
          objs.pitchMarker.position.set(req.pitchX, 0.04, req.pitchZ);
          objs.pitchMarker.visible = true;
        }

        // Pre-plan AI batting if AI is batting
        if (req.isAiBatting) {
          sim.aiScheduledSwing = Math.random() > 0.08;
          const shots: BattingShotType[] = ['drive', 'pull_hook', 'sweep', 'lofted', 'defensive'];
          const diffRoll = Math.random();
          sim.aiSwingShot =
            req.pitchZ < 2.2
              ? 'pull_hook'
              : diffRoll > 0.68
                ? 'lofted'
                : diffRoll > 0.25
                  ? 'drive'
                  : shots[Math.floor(Math.random() * shots.length)];
          sim.aiSwingAimX = (Math.random() - 0.5) * 1.5;
          sim.aiSwingAimF = req.pitchZ < 2.5 ? -0.6 : 0.6;
          const errScale = req.difficulty === 'Legend' ? 0.14 : req.difficulty === 'Pro' ? 0.22 : 0.34;
          sim.aiSwingTargetZ = 8.95 + (Math.random() - 0.5) * errScale;
        } else {
          sim.aiScheduledSwing = false;
        }

        notifyPhase('runup');
      },
      triggerBatSwing(shotType: BattingShotType, aimX: number, aimForward: number) {
        const sim = simRef.current;
        if (sim.batSwinging || (sim.phase !== 'in_flight' && sim.phase !== 'runup')) return;
        sim.batSwinging = true;
        sim.batSwingTimer = 0;
        sim.batSwingType = shotType;
        sim.batAimX = aimX;
        sim.batAimForward = aimForward;
      },
      requestExtraRun(sprint: boolean) {
        const sim = simRef.current;
        if (sim.phase === 'hit_in_play' && !sim.hitResult.isAirborne && sim.runsCrossed < 3) {
          sim.runningActive = true;
          sim.runningLegsPhase = sprint ? 14 : 10;
        }
      },
      playLastReplay() {
        const sim = simRef.current;
        if (sim.replayFrames.length > 5) {
          sim.replayActive = true;
          sim.replayIndex = 0;
        }
      },
      toggleDrsOverlay(show: boolean) {
        const sim = simRef.current;
        const objs = objsRef.current;
        sim.drsVisible = show;
        if (objs?.drsLine && sim.drsPoints.length > 2) {
          objs.drsLine.geometry.setFromPoints(sim.drsPoints);
          objs.drsLine.visible = show;
        }
      },
    }));

    // Rebuild dynamic scene entities whenever stadium, teams, or ball color changes
    useEffect(() => {
      objsRef.current?.rebuildEnvironment();
    }, [stadiumId, battingTeamId, bowlingTeamId, isRedBall, mode, batColor, helmetColor]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(
        46,
        container.clientWidth / Math.max(1, container.clientHeight),
        0.2,
        650,
      );

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      // Studio Environment Reflections (RoomEnvironment + PMREMGenerator)
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

      // Shared Pitch Aim Marker
      const markerGeo = new THREE.RingGeometry(0.18, 0.30, 28);
      const markerMat = new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
      const pitchMarker = new THREE.Mesh(markerGeo, markerMat);
      pitchMarker.rotation.x = -Math.PI / 2;
      pitchMarker.position.set(0, 0.04, 4.5);
      pitchMarker.visible = false;
      scene.add(pitchMarker);

      // Ball Trail Ribbon
      const trailGeo = new THREE.BufferGeometry();
      const trailMat = new THREE.LineBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.85,
      });
      const trailLine = new THREE.Line(trailGeo, trailMat);
      trailLine.visible = false;
      trailLine.frustumCulled = false;
      scene.add(trailLine);

      // DRS Ball Tracking Path Line
      const drsGeo = new THREE.BufferGeometry();
      const drsMat = new THREE.LineBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.95,
      });
      const drsLine = new THREE.Line(drsGeo, drsMat);
      drsLine.visible = false;
      drsLine.frustumCulled = false;
      scene.add(drsLine);

      // Stumps
      const stumpsStriker = createStumpsSet(10.06);
      const stumpsBowler = createStumpsSet(-10.06);
      scene.add(stumpsStriker.group, stumpsBowler.group);

      const objs = {
        scene,
        camera,
        renderer,
        stadiumBuilt: null as StadiumBuiltResult | null,
        batterRig: null as CricketerRig | null,
        nonStrikerRig: null as CricketerRig | null,
        bowlerRig: null as CricketerRig | null,
        keeperRig: null as CricketerRig | null,
        fielderRigs: [] as CricketerRig[],
        stumpsStriker,
        stumpsBowler,
        ballMesh: null as THREE.Mesh | null,
        pitchMarker,
        trailLine,
        drsLine,
        isSoftwareGl,
        maxAnisotropy,
        rebuildEnvironment: () => {},
      };

      const clearPlayers = () => {
        if (objs.batterRig) scene.remove(objs.batterRig.root);
        if (objs.nonStrikerRig) scene.remove(objs.nonStrikerRig.root);
        if (objs.bowlerRig) scene.remove(objs.bowlerRig.root);
        if (objs.keeperRig) scene.remove(objs.keeperRig.root);
        for (const f of objs.fielderRigs) scene.remove(f.root);
        objs.fielderRigs = [];
        if (objs.ballMesh) scene.remove(objs.ballMesh);
      };

      objs.rebuildEnvironment = () => {
        const p = propsRef.current;
        const stadium = getStadiumById(p.stadiumId);
        const batTeam: Team = getTeamById(p.battingTeamId);
        const bowlTeam: Team = getTeamById(p.bowlingTeamId);

        if (objs.stadiumBuilt) {
          objs.stadiumBuilt.dispose();
          objs.stadiumBuilt = null;
        }
        clearPlayers();

        objs.stadiumBuilt = createStadiumEnvironment(scene, stadium, maxAnisotropy, isSoftwareGl);

        // Create Batter
        objs.batterRig = createCricketerModel({
          jerseyPrimary: batTeam.colors.primary,
          jerseySecondary: batTeam.colors.secondary,
          accentColor: batTeam.colors.accent,
          helmetColor: p.helmetColor || batTeam.colors.helmet,
          padColor: batTeam.colors.pads,
          skinTone: '#d99e73',
          hairColor: '#18181b',
          batColor: p.batColor,
          hasBat: true,
          hasHelmet: true,
          hasPads: true,
        });
        objs.batterRig.root.position.set(0, 0, 9.0);
        objs.batterRig.root.rotation.y = Math.PI;
        resetRigPose(objs.batterRig, true);
        scene.add(objs.batterRig.root);

        // Non-Striker
        objs.nonStrikerRig = createCricketerModel({
          jerseyPrimary: batTeam.colors.primary,
          jerseySecondary: batTeam.colors.secondary,
          accentColor: batTeam.colors.accent,
          helmetColor: batTeam.colors.helmet,
          padColor: batTeam.colors.pads,
          skinTone: '#b8764d',
          hairColor: '#2e1d12',
          batColor: '#e6c58b',
          hasBat: true,
          hasHelmet: true,
          hasPads: true,
        });
        objs.nonStrikerRig.root.position.set(-1.1, 0, -9.1);
        resetRigPose(objs.nonStrikerRig, true);
        scene.add(objs.nonStrikerRig.root);

        // Bowler
        objs.bowlerRig = createCricketerModel({
          jerseyPrimary: bowlTeam.colors.primary,
          jerseySecondary: bowlTeam.colors.secondary,
          accentColor: bowlTeam.colors.accent,
          helmetColor: bowlTeam.colors.helmet,
          padColor: bowlTeam.colors.pads,
          skinTone: '#c68652',
          hairColor: '#18181b',
          hasBat: false,
          hasHelmet: false,
          hasPads: false,
        });
        objs.bowlerRig.root.position.set(p.mode === 'menu' ? -0.9 : 0.35, 0, p.mode === 'menu' ? 6.2 : -19.5);
        scene.add(objs.bowlerRig.root);

        // Wicketkeeper
        objs.keeperRig = createCricketerModel({
          jerseyPrimary: bowlTeam.colors.primary,
          jerseySecondary: bowlTeam.colors.secondary,
          accentColor: bowlTeam.colors.accent,
          helmetColor: bowlTeam.colors.helmet,
          padColor: bowlTeam.colors.pads,
          skinTone: '#d99e73',
          hairColor: '#18181b',
          hasBat: false,
          hasHelmet: true,
          hasPads: true,
        });
        objs.keeperRig.root.position.set(0, 0, 13.0);
        objs.keeperRig.root.rotation.y = Math.PI;
        objs.keeperRig.hips.position.y = 0.72;
        objs.keeperRig.legL.rotation.x = -0.55;
        objs.keeperRig.calfL.rotation.x = 0.9;
        objs.keeperRig.legR.rotation.x = -0.55;
        objs.keeperRig.calfR.rotation.x = 0.9;
        objs.keeperRig.torso.rotation.x = 0.4;
        scene.add(objs.keeperRig.root);

        // 9 Fielders
        FIELDING_POSITIONS.forEach((fp) => {
          const fRig = createCricketerModel({
            jerseyPrimary: bowlTeam.colors.primary,
            jerseySecondary: bowlTeam.colors.secondary,
            accentColor: bowlTeam.colors.accent,
            helmetColor: bowlTeam.colors.helmet,
            padColor: bowlTeam.colors.pads,
            skinTone: '#d99e73',
            hairColor: '#18181b',
            hasBat: false,
            hasHelmet: false,
            hasPads: false,
          });
          fRig.root.position.set(fp.x, 0, fp.z);
          fRig.root.lookAt(0, 0, 9);
          scene.add(fRig.root);
          objs.fielderRigs.push(fRig);
        });

        // Ball
        objs.ballMesh = createCricketBall(p.isRedBall, maxAnisotropy);
        objs.ballMesh.position.set(0.35, 1.35, -19.2);
        scene.add(objs.ballMesh);

        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }
      };

      objsRef.current = objs;
      objs.rebuildEnvironment();

      // Pointer / Mouse Orbit & Pitch Click Controls
      const raycaster = new THREE.Raycaster();
      const onPointerDown = (e: PointerEvent) => {
        simRef.current.isDragging = true;
        simRef.current.lastPointerX = e.clientX;
        simRef.current.lastPointerY = e.clientY;

        if (propsRef.current.mode === 'match' && propsRef.current.onPitchClick) {
          const rect = renderer.domElement.getBoundingClientRect();
          _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(_rayMouse, camera);
          if (raycaster.ray.intersectPlane(_groundPlane, _hitPoint)) {
            if (Math.abs(_hitPoint.x) <= 1.25 && _hitPoint.z >= -3 && _hitPoint.z <= 9.5) {
              propsRef.current.onPitchClick(_hitPoint.x, _hitPoint.z);
            }
          }
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!simRef.current.isDragging) return;
        const dx = e.clientX - simRef.current.lastPointerX;
        const dy = e.clientY - simRef.current.lastPointerY;
        simRef.current.lastPointerX = e.clientX;
        simRef.current.lastPointerY = e.clientY;
        simRef.current.orbitYawOffset = THREE.MathUtils.clamp(
          simRef.current.orbitYawOffset - dx * 0.004,
          -1.2,
          1.2,
        );
        simRef.current.orbitPitchOffset = THREE.MathUtils.clamp(
          simRef.current.orbitPitchOffset + dy * 0.003,
          -0.35,
          0.6,
        );
      };

      const onPointerUp = () => {
        simRef.current.isDragging = false;
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth;
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      const onContextLost = (e: Event) => {
        e.preventDefault();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);

      // Clock & Main Loop
      const clock = new THREE.Clock();
      let frameId = 0;
      let disposed = false;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
        gl.flush();
        if (!sync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const poll = () => {
          if (disposed) return;
          const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const resolveDeliveryFinal = (
        runs: number,
        isWicket: boolean,
        dismissalType: 'bowled' | 'caught' | 'lbw' | 'run_out' | undefined,
        isWide: boolean,
        isByes: boolean,
      ) => {
        const sim = simRef.current;
        const req = sim.deliveryReq;
        const pitchX = req?.pitchX ?? 0;
        const pitching: 'In Line' | 'Outside Off' | 'Outside Leg' =
          pitchX < -0.14 ? 'Outside Off' : pitchX > 0.14 ? 'Outside Leg' : 'In Line';
        const impact: 'In Line' | 'Umpire’s Call' | 'Outside Off' =
          Math.abs(pitchX) < 0.11 ? 'In Line' : pitchX < -0.15 ? 'Outside Off' : 'Umpire’s Call';
        const wickets: 'Hitting Stumps' | 'Missing Stumps' | 'Umpire’s Call' =
          dismissalType === 'bowled' || dismissalType === 'lbw' || Math.abs(pitchX) < 0.12
            ? 'Hitting Stumps'
            : Math.abs(pitchX) < 0.18
              ? 'Umpire’s Call'
              : 'Missing Stumps';

        if (runs >= 6) sim.cheerAmount = 1.0;
        else if (runs === 4 || isWicket) sim.cheerAmount = 0.78;
        else if (runs > 0) sim.cheerAmount = 0.35;

        notifyPhase('dead');
        propsRef.current.onBallResolved?.({
          runs,
          isWicket,
          dismissalType,
          isWide,
          isNoBall: false,
          isByes,
          timingLabel: sim.hitResult.timingLabel,
          specificShot: sim.hitResult.specificShot,
          fielderName: sim.hitResult.fielderName,
          drsInfo: { pitching, impact, wickets },
          ballDistanceMeters: Math.round(sim.hitResult.maxDistance),
        });
      };

      const stepSimulation = (dt: number, elapsed: number) => {
        const sim = simRef.current;
        const p = propsRef.current;
        const stadium = getStadiumById(p.stadiumId);

        // Crowd & flags animation
        sim.cheerAmount = Math.max(0, sim.cheerAmount - dt * 0.25);
        objs.stadiumBuilt?.updateCrowd(elapsed, sim.cheerAmount);

        // MENU MODE CINEMATIC CAMERA
        if (p.mode === 'menu') {
          const angle = elapsed * 0.12 + sim.orbitYawOffset;
          const radius = 38;
          _camPos.set(Math.sin(angle) * radius, 14 + Math.sin(elapsed * 0.3) * 2.5, Math.cos(angle) * radius);
          _camTarget.set(0, 1.5, 5);
          camera.position.lerp(_camPos, 1 - Math.exp(-3 * dt));
          camera.lookAt(_camTarget);

          // Hero players gentle breathing idle
          if (objs.batterRig) {
            objs.batterRig.torso.rotation.x = 0.18 + Math.sin(elapsed * 2.1) * 0.025;
            objs.batterRig.root.position.set(0.4, 0, 7.6);
          }
          if (objs.bowlerRig) {
            objs.bowlerRig.torso.rotation.x = Math.sin(elapsed * 1.8) * 0.03;
            objs.bowlerRig.root.position.set(-1.1, 0, 5.8);
            objs.bowlerRig.root.rotation.y = 0.35;
          }
          if (objs.ballMesh) objs.ballMesh.visible = false;
          return;
        }

        // MATCH MODE
        if (objs.ballMesh) objs.ballMesh.visible = true;

        // Replay Playback Override
        if (sim.replayActive && sim.replayFrames.length > 0) {
          const idx = Math.floor(sim.replayIndex);
          const frame = sim.replayFrames[Math.min(idx, sim.replayFrames.length - 1)];
          if (objs.ballMesh && frame) {
            objs.ballMesh.position.copy(frame.pos);
          }
          if (objs.batterRig && frame) {
            objs.batterRig.batPivot.rotation.x = frame.batRot;
          }
          sim.replayIndex += dt * 28; // Slow motion!
          if (sim.replayIndex >= sim.replayFrames.length) {
            sim.replayActive = false;
          }
        }

        // Smooth Batsman Crease Lateral Offset
        if (objs.batterRig && !sim.runningActive) {
          objs.batterRig.root.position.x = THREE.MathUtils.damp(
            objs.batterRig.root.position.x,
            sim.batsmanOffsetX,
            10,
            dt,
          );
        }

        // Bat Swing Animation
        if (sim.batSwinging && objs.batterRig) {
          sim.batSwingTimer += dt;
          const prog = Math.min(1, sim.batSwingTimer / 0.34);
          const swingCurve = Math.sin(prog * Math.PI);
          const s = sim.deliveryReq?.leftHandedBatter ? -1 : 1;

          if (sim.batSwingType === 'pull_hook') {
            objs.batterRig.torso.rotation.y = s * (0.65 - swingCurve * 1.5);
            objs.batterRig.armR.rotation.x = -0.6 - swingCurve * 0.9;
            objs.batterRig.armR.rotation.z = s * (0.3 + swingCurve * 0.9);
            objs.batterRig.batPivot.rotation.x = -0.4 - swingCurve * 1.3;
          } else if (sim.batSwingType === 'sweep') {
            objs.batterRig.hips.position.y = 0.92 - swingCurve * 0.25;
            objs.batterRig.torso.rotation.x = 0.25 + swingCurve * 0.35;
            objs.batterRig.torso.rotation.y = s * (0.5 - swingCurve * 1.3);
            objs.batterRig.batPivot.rotation.z = s * (0.2 + swingCurve * 1.35);
          } else if (sim.batSwingType === 'lofted') {
            objs.batterRig.torso.rotation.x = 0.18 - swingCurve * 0.25;
            objs.batterRig.armR.rotation.x = -0.55 - swingCurve * 1.75;
            objs.batterRig.armL.rotation.x = -0.48 - swingCurve * 1.65;
            objs.batterRig.batPivot.rotation.x = -0.35 - swingCurve * 1.45;
          } else if (sim.batSwingType === 'defensive') {
            objs.batterRig.torso.rotation.x = 0.18 + swingCurve * 0.28;
            objs.batterRig.armR.rotation.x = -0.55 - swingCurve * 0.45;
            objs.batterRig.batPivot.rotation.x = -0.35 + swingCurve * 0.25;
          } else {
            // Drive
            objs.batterRig.torso.rotation.x = 0.18 + swingCurve * 0.22;
            objs.batterRig.armR.rotation.x = -0.55 - swingCurve * 1.25;
            objs.batterRig.armL.rotation.x = -0.48 - swingCurve * 1.15;
            objs.batterRig.batPivot.rotation.x = -0.35 - swingCurve * 1.15;
          }

          if (prog >= 1) {
            sim.batSwinging = false;
            resetRigPose(objs.batterRig, true, sim.deliveryReq?.leftHandedBatter);
          }
        }

        // Phase 1: Bowler Run-up
        if (sim.phase === 'runup' && objs.bowlerRig && sim.deliveryReq) {
          const isSpin = getDeliveryDefaults(sim.deliveryReq.deliveryType).category === 'spin';
          const runSpeed = isSpin ? 1.55 : 1.05;
          sim.runupProgress += dt * runSpeed;
          const t = Math.min(1, sim.runupProgress);
          const startZ = isSpin ? -14.0 : -19.5;
          const releaseZ = -9.6;
          const bz = THREE.MathUtils.lerp(startZ, releaseZ, t);
          objs.bowlerRig.root.position.set(0.35, 0, bz);

          // Leg & arm run-up stride
          const stride = Math.sin(t * Math.PI * (isSpin ? 6 : 12));
          objs.bowlerRig.legL.rotation.x = stride * 0.65;
          objs.bowlerRig.legR.rotation.x = -stride * 0.65;
          objs.bowlerRig.armL.rotation.x = -stride * 0.55;
          // Bowling arm wind-up at end of run-up
          if (t > 0.72) {
            const wind = (t - 0.72) / 0.28;
            objs.bowlerRig.armR.rotation.x = -wind * Math.PI * 1.7;
          } else {
            objs.bowlerRig.armR.rotation.x = stride * 0.55;
          }

          if (objs.ballMesh) {
            objs.ballMesh.position.set(0.42, 1.35 + (t > 0.72 ? (t - 0.72) * 2.5 : 0), bz + 0.15);
          }

          if (t >= 1) {
            // Release ball!
            sim.ballPos.set(0.32, 2.08, -9.55);
            const req = sim.deliveryReq;
            const v = computeDeliveryInitialVelocity(
              sim.ballPos,
              req.pitchX,
              req.pitchZ,
              req.speedKph,
              stadium,
            );
            sim.ballVel.set(v.vx, v.vy, v.vz);
            sim.drsPoints = [sim.ballPos.clone()];
            sim.replayFrames = [{ pos: sim.ballPos.clone(), batRot: -0.35 }];
            if (objs.pitchMarker) objs.pitchMarker.visible = false;
            notifyPhase('in_flight');
          }
        }

        // Phase 2: Ball in flight toward batsman
        if (sim.phase === 'in_flight' && objs.ballMesh && sim.deliveryReq) {
          const req = sim.deliveryReq;
          // Gravity & Swing
          sim.ballVel.y -= 9.81 * dt;
          if (!sim.ballBounced) {
            sim.ballVel.x += req.swing * dt;
          }

          sim.ballPos.addScaledVector(sim.ballVel, dt);
          objs.ballMesh.position.copy(sim.ballPos);
          objs.ballMesh.rotation.x += dt * 28;

          sim.drsPoints.push(sim.ballPos.clone());
          sim.replayFrames.push({
            pos: sim.ballPos.clone(),
            batRot: objs.batterRig?.batPivot.rotation.x ?? -0.35,
          });

          // Pitch Bounce
          if (sim.ballPos.y <= 0.065 && sim.ballVel.y < 0) {
            sim.ballPos.y = 0.065;
            const bounceRestitution = 0.62 * stadium.pitchProfile.bounce;
            sim.ballVel.y = Math.abs(sim.ballVel.y) * bounceRestitution;
            if (!sim.ballBounced) {
              sim.ballBounced = true;
              sim.ballBouncePos.copy(sim.ballPos);
              // Apply spin deviation
              sim.ballVel.x += req.spin * stadium.pitchProfile.spin;
            }
          }

          // AI Batting Trigger
          if (req.isAiBatting && sim.aiScheduledSwing && !sim.batSwinging && sim.ballPos.z >= sim.aiSwingTargetZ) {
            sim.aiScheduledSwing = false;
            sim.batSwinging = true;
            sim.batSwingTimer = 0;
            sim.batSwingType = sim.aiSwingShot;
            sim.batAimX = sim.aiSwingAimX;
            sim.batAimForward = sim.aiSwingAimF;
          }

          // Bat Contact Window Check (around z = 8.95)
          if (
            !sim.batContactDone &&
            sim.batSwinging &&
            sim.ballPos.z >= 8.2 &&
            sim.ballPos.z <= 9.65 &&
            sim.batSwingTimer >= 0.04 &&
            sim.batSwingTimer <= 0.27
          ) {
            sim.batContactDone = true;
            const idealHitZ = 8.95;
            const timingError = (sim.ballPos.z - idealHitZ) / Math.max(8, sim.ballVel.z);
            const contact = computeBatContact({
              shotType: sim.batSwingType,
              aimX: sim.batAimX,
              aimForward: sim.batAimForward,
              timingError,
              batterRating: req.batterRating,
              batPowerBonus: req.batPowerBonus,
              batTimingBonus: req.batTimingBonus,
              ballPos: {
                x: sim.ballPos.x - sim.batsmanOffsetX,
                y: sim.ballPos.y,
                z: sim.ballPos.z,
              },
              ballVel: { x: sim.ballVel.x, y: sim.ballVel.y, z: sim.ballVel.z },
              leftHanded: req.leftHandedBatter,
            });

            sim.hitResult.timingLabel = contact.timingLabel;
            sim.hitResult.specificShot = contact.specificShot;
            propsRef.current.onTimingFeedback?.(contact.timingLabel, contact.specificShot);

            if (contact.contact) {
              sim.hitResult.contact = true;
              sim.hitResult.isAirborne = contact.isAirborne;
              sim.ballVel.set(contact.exitVel.x, contact.exitVel.y, contact.exitVel.z);
              audioEngine.playBatHit(contact.quality);
              sim.trailPoints = [sim.ballPos.clone()];
              if (objs.trailLine) {
                objs.trailLine.visible = true;
              }
              // Assign nearest fielder
              let bestIdx = 0;
              let bestDot = -Infinity;
              const shotDirX = contact.exitVel.x;
              const shotDirZ = contact.exitVel.z;
              FIELDING_POSITIONS.forEach((fp, idx) => {
                const dot = fp.x * shotDirX + (fp.z - 9) * shotDirZ;
                if (dot > bestDot) {
                  bestDot = dot;
                  bestIdx = idx;
                }
              });
              sim.activeFielderIdx = bestIdx;
              if (sim.batSwingType !== 'defensive') {
                sim.runningActive = true;
                sim.runnerTargetEnd = -1;
              }
              notifyPhase('hit_in_play');
              return;
            }
          }

          // Check Stumps Collision (Clean Bowled!)
          if (sim.ballPos.z >= 9.95 && sim.ballPos.z <= 10.25 && Math.abs(sim.ballPos.x) <= 0.16 && sim.ballPos.y <= 0.74) {
            sim.stumpHitActive = true;
            sim.stumpHitTimer = 0;
            sim.hitResult.isWicket = true;
            sim.hitResult.dismissalType = 'bowled';
            audioEngine.playStumpHit();
            audioEngine.playCrowdCheer('wicket');
            resolveDeliveryFinal(0, true, 'bowled', false, false);
            return;
          }

          // Check LBW Collision (hit pads in front of stumps)
          if (
            !sim.hitResult.contact &&
            sim.ballPos.z >= 8.9 &&
            sim.ballPos.z <= 9.25 &&
            Math.abs(sim.ballPos.x - sim.batsmanOffsetX) <= 0.18 &&
            sim.ballPos.y <= 0.68
          ) {
            const pitchInLine = Math.abs(sim.ballBouncePos.x) <= 0.16;
            const impactInLine = Math.abs(sim.ballPos.x) <= 0.13;
            const hittingStumps = Math.abs(sim.ballPos.x + sim.ballVel.x * 0.05) <= 0.13 && sim.ballPos.y < 0.71;
            if (pitchInLine && impactInLine && hittingStumps && Math.random() < 0.72) {
              sim.hitResult.isWicket = true;
              sim.hitResult.dismissalType = 'lbw';
              audioEngine.playUmpireSignalChime();
              audioEngine.playCrowdCheer('wicket');
              resolveDeliveryFinal(0, true, 'lbw', false, false);
              return;
            }
          }

          // Passed keeper / Wide ball check
          if (sim.ballPos.z >= 13.4) {
            const isWide = Math.abs(sim.ballPos.x) > 0.92;
            resolveDeliveryFinal(isWide ? 1 : 0, false, undefined, isWide, false);
            return;
          }
        }

        // Stumps Scatter Physics
        if (sim.stumpHitActive && objs.stumpsStriker) {
          sim.stumpHitTimer += dt;
          const t = Math.min(1, sim.stumpHitTimer / 0.8);
          objs.stumpsStriker.stumps[1].rotation.x = t * 1.15;
          objs.stumpsStriker.stumps[1].position.z = t * 0.8;
          objs.stumpsStriker.stumps[2].rotation.z = -t * 0.75;
          objs.stumpsStriker.bails[0].position.set(-0.2 - t * 0.7, 0.72 + Math.sin(t * Math.PI) * 1.1 - t * 0.65, t * 1.1);
          objs.stumpsStriker.bails[1].position.set(0.2 + t * 0.6, 0.72 + Math.sin(t * Math.PI) * 0.9 - t * 0.65, t * 0.9);
        }

        // Phase 3: Ball Hit In Play (Boundaries, Catches, Fielder Chase, Running!)
        if (sim.phase === 'hit_in_play' && objs.ballMesh) {
          sim.hitResult.playTimer += dt;
          sim.ballVel.y -= 9.81 * dt;
          sim.ballPos.addScaledVector(sim.ballVel, dt);
          objs.ballMesh.position.copy(sim.ballPos);

          sim.replayFrames.push({
            pos: sim.ballPos.clone(),
            batRot: objs.batterRig?.batPivot.rotation.x ?? -0.35,
          });

          // Trail update
          sim.trailPoints.push(sim.ballPos.clone());
          if (sim.trailPoints.length > 48) sim.trailPoints.shift();
          if (objs.trailLine && sim.trailPoints.length >= 2) {
            objs.trailLine.geometry.setFromPoints(sim.trailPoints);
          }

          const distFromCenter = Math.hypot(sim.ballPos.x, sim.ballPos.z);
          sim.hitResult.maxDistance = Math.max(sim.hitResult.maxDistance, distFromCenter);

          // Ground bounce & friction
          if (sim.ballPos.y <= 0.048 && sim.ballVel.y < 0) {
            sim.ballPos.y = 0.048;
            sim.hitResult.bouncesAfterBat += 1;
            sim.ballVel.y = Math.abs(sim.ballVel.y) * 0.48;
            if (Math.abs(sim.ballVel.y) < 0.7) sim.ballVel.y = 0;
            const outFric = 0.88 * stadium.pitchProfile.outfieldSpeed;
            sim.ballVel.x *= Math.min(0.95, outFric);
            sim.ballVel.z *= Math.min(0.95, outFric);
          } else if (sim.ballPos.y <= 0.06) {
            // Rolling friction
            const rollDrag = Math.pow(0.56, dt);
            sim.ballVel.x *= rollDrag;
            sim.ballVel.z *= rollDrag;
          }

          // Batters Running Between Wickets
          if (sim.runningActive && objs.batterRig && objs.nonStrikerRig) {
            sim.runningLegsPhase += dt * 11;
            const legOsc = Math.sin(sim.runningLegsPhase) * 0.7;
            objs.batterRig.legL.rotation.x = legOsc;
            objs.batterRig.legR.rotation.x = -legOsc;
            objs.nonStrikerRig.legL.rotation.x = -legOsc;
            objs.nonStrikerRig.legR.rotation.x = legOsc;

            const speed = 5.9;
            const dir = sim.runnerTargetEnd; // -1 toward bowler
            objs.batterRig.root.position.z += dir * speed * dt;
            objs.nonStrikerRig.root.position.z -= dir * speed * dt;

            if (dir === -1 && objs.batterRig.root.position.z <= -8.8) {
              sim.runsCrossed += 1;
              sim.runnerTargetEnd = 1;
              if (sim.hitResult.bouncesAfterBat === 0 || sim.runsCrossed >= 2) {
                sim.runningActive = false;
              }
            } else if (dir === 1 && objs.batterRig.root.position.z >= 8.8) {
              sim.runsCrossed += 1;
              sim.runnerTargetEnd = -1;
              sim.runningActive = false;
            }
          }

          // Active Fielder Chase & Catch / Dive Stop
          if (sim.activeFielderIdx >= 0) {
            const fRig = objs.fielderRigs[sim.activeFielderIdx];
            if (fRig) {
              const dx = sim.ballPos.x - fRig.root.position.x;
              const dz = sim.ballPos.z - fRig.root.position.z;
              const fDist = Math.hypot(dx, dz);
              if (fDist > 0.45) {
                const fSpeed = 7.4;
                fRig.root.position.x += (dx / fDist) * fSpeed * dt;
                fRig.root.position.z += (dz / fDist) * fSpeed * dt;
                fRig.root.lookAt(sim.ballPos.x, 0, sim.ballPos.z);
                const stride = Math.sin(elapsed * 13) * 0.65;
                fRig.legL.rotation.x = stride;
                fRig.legR.rotation.x = -stride;
              }

              // Catch Check (Airborne before first bounce!)
              if (
                sim.hitResult.bouncesAfterBat === 0 &&
                fDist <= 1.25 &&
                sim.ballPos.y >= 0.45 &&
                sim.ballPos.y <= 2.35 &&
                sim.hitResult.playTimer > 0.25
              ) {
                // Caught!
                sim.hitResult.fielderName = FIELDING_POSITIONS[sim.activeFielderIdx].name;
                fRig.armL.rotation.x = -2.2;
                fRig.armR.rotation.x = -2.2;
                audioEngine.playCrowdCheer('wicket');
                resolveDeliveryFinal(0, true, 'caught', false, false);
                return;
              }

              // Ground Stop / Diving Save
              if (sim.hitResult.bouncesAfterBat >= 1 && fDist <= 1.05 && sim.ballPos.y <= 0.65 && sim.hitResult.playTimer > 0.45) {
                sim.hitResult.fielderName = FIELDING_POSITIONS[sim.activeFielderIdx].name;
                sim.ballVel.set(0, 0, 0);
                // Diving pose if fast ball near boundary
                if (distFromCenter > 45) {
                  fRig.hips.rotation.z = 0.85;
                  fRig.hips.position.y = 0.42;
                }
                const runs = Math.min(3, Math.max(sim.runsCrossed, distFromCenter > 42 ? 2 : distFromCenter > 22 ? 1 : 0));
                if (runs > 0) audioEngine.playCrowdCheer('mild');
                resolveDeliveryFinal(runs, false, undefined, false, false);
                return;
              }
            }
          }

          // Boundary Check (66m rope)
          if (distFromCenter >= 66) {
            const isSix = sim.hitResult.bouncesAfterBat === 0;
            audioEngine.playCrowdCheer(isSix ? 'six' : 'boundary');
            resolveDeliveryFinal(isSix ? 6 : 4, false, undefined, false, false);
            return;
          }

          // Ball came to rest or timeout
          const horizSpeed = Math.hypot(sim.ballVel.x, sim.ballVel.z);
          if ((horizSpeed < 0.8 && sim.hitResult.playTimer > 1.1) || sim.hitResult.playTimer > 4.6) {
            const runs = Math.min(3, Math.max(sim.runsCrossed, distFromCenter > 38 ? 2 : distFromCenter > 18 ? 1 : 0));
            if (runs > 0) audioEngine.playCrowdCheer('mild');
            resolveDeliveryFinal(runs, false, undefined, false, false);
            return;
          }
        }

        // Camera Choreography (7 Angles + Smooth Damping)
        const camMode = p.cameraMode;
        const bPos = sim.ballPos;
        const yaw = sim.orbitYawOffset;
        const pitch = sim.orbitPitchOffset;

        if (sim.phase === 'hit_in_play' && (camMode === 'six_tracking' || (sim.hitResult.isAirborne && camMode === 'broadcast'))) {
          _camPos.set(bPos.x * 0.45 + Math.sin(yaw) * 14, Math.max(5.5, bPos.y + 4.5 + pitch * 10), bPos.z + 18);
          _camTarget.set(bPos.x, Math.max(0.5, bPos.y), bPos.z);
        } else if (camMode === 'behind_batsman') {
          _camPos.set(sim.batsmanOffsetX + Math.sin(yaw) * 4, 2.35 + pitch * 3, 14.5);
          _camTarget.set(0, 1.0, -4);
        } else if (camMode === 'bowling') {
          _camPos.set(0.4 + Math.sin(yaw) * 5, 3.3 + pitch * 4, -22.5);
          _camTarget.set(0, 0.9, 9.0);
        } else if (camMode === 'closeup_batting') {
          _camPos.set(sim.batsmanOffsetX + 2.8 + Math.sin(yaw) * 2.5, 1.65 + pitch * 2, 11.4);
          _camTarget.set(sim.batsmanOffsetX, 1.05, 8.8);
        } else if (camMode === 'boundary') {
          _camPos.set(Math.sin(yaw) * 48, 12 + pitch * 12, 46);
          _camTarget.set(bPos.x * 0.35, 1.0, 2);
        } else if (camMode === 'replay' || sim.replayActive) {
          _camPos.set(-14 + Math.sin(yaw) * 6, 4.2 + pitch * 4, 11);
          _camTarget.set(bPos.x, Math.max(0.8, bPos.y), bPos.z);
        } else {
          // Broadcast Camera (Classic TV Cricket View from Bowler's High Arm)
          _camPos.set(Math.sin(yaw) * 10, 6.2 + pitch * 6, -24.5);
          _camTarget.set(0, 1.1, 7.5);
        }

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPos.z, 7, dt);
        camera.lookAt(_camTarget);
      };

      const tick = () => {
        if (disposed) return;
        const dt = Math.min(0.05, clock.getDelta());
        const elapsed = clock.getElapsedTime();

        stepSimulation(dt, elapsed);
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('resize', onResize);
        objs.stadiumBuilt?.dispose();
        envTex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    return <div ref={mountRef} className="w-full h-full relative select-none cursor-grab active:cursor-grabbing" />;
  },
);
