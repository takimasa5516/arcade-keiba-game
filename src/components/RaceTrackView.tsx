import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  FastForward,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { HorseEntry, RaceProgram, RaceResult } from '../types/racing';
import { soundEngine } from '../engine/soundEngine';

interface RaceTrackViewProps {
  program: RaceProgram;
  betUmaList: number[];
  result: RaceResult;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRaceFinished: () => void;
  onProceedNextRace: () => void;
}

type ViewMode = '3D' | '2D';
type CameraMode = 'auto' | 'overhead' | 'lock';

// オーバルトラックの定数（race_3d_simulator.py 準拠）
const TRACK_RZ = 26;
const STRAIGHT_LEN = 46;
const TOTAL_LOOP_LEN = 2 * STRAIGHT_LEN + 2 * Math.PI * TRACK_RZ;

function easeInOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 0.5 - 0.5 * Math.cos(Math.PI * c);
}

/**
 * 各馬の進行度(0..1)とレーン位置(0..1)を算出
 */
function computeHorseRaceState(
  horse: HorseEntry,
  idx: number,
  prog: number,
  predictedPace: RaceProgram['predictedPace']
): { trackProg: number; laneRatio: number } {
  let paceShift = 0.0;
  let paceEndBoost = 0.0;
  if (predictedPace === 'HIGH') {
    if (horse.style === '逃げ') {
      paceShift = 0.025;
      paceEndBoost = -0.008;
    } else if (horse.style === '先行') {
      paceShift = 0.01;
    } else if (horse.style === '差し') {
      paceShift = -0.012;
      paceEndBoost = 0.008;
    } else {
      paceShift = -0.022;
      paceEndBoost = 0.012;
    }
  } else if (predictedPace === 'SLOW') {
    if (horse.style === '逃げ') {
      paceShift = -0.008;
      paceEndBoost = 0.008;
    } else if (horse.style === '先行') {
      paceEndBoost = 0.005;
    } else {
      paceShift = -0.014;
      paceEndBoost = -0.006;
    }
  }

  let styleEarly = -0.04;
  let styleMid = -0.025;
  let laneBase = 0.25;
  if (horse.style === '逃げ') {
    styleEarly = 0.030 - (idx % 3) * 0.006;
    styleMid = 0.022 - (idx % 3) * 0.005;
    laneBase = 0.12 + (idx % 2) * 0.10;
  } else if (horse.style === '先行') {
    styleEarly = 0.006 - (idx % 4) * 0.007;
    styleMid = 0.005 - (idx % 4) * 0.006;
    laneBase = 0.24 + (idx % 3) * 0.14;
  } else if (horse.style === '差し') {
    styleEarly = -0.028 - (idx % 5) * 0.007;
    styleMid = -0.020 - (idx % 5) * 0.005;
    laneBase = 0.42 + (idx % 4) * 0.13;
  } else {
    styleEarly = -0.056 - (idx % 4) * 0.008;
    styleMid = -0.042 - (idx % 4) * 0.006;
    laneBase = 0.62 + (idx % 3) * 0.12;
  }

  // 確定着順・着差(finishOffset)へ収束させる
  const finishGap = -horse.finishOffset * 0.013;
  const midBlend = finishGap + paceEndBoost * 0.35;

  let relPos = 0.0;
  if (prog < 0.22) {
    const t = easeInOut(prog / 0.22);
    relPos = t * (styleEarly + paceShift);
  } else if (prog < 0.58) {
    const t = easeInOut((prog - 0.22) / 0.36);
    relPos = (1 - t) * (styleEarly + paceShift) + t * (styleMid + paceShift * 0.7);
  } else if (prog < 0.84) {
    const t = easeInOut((prog - 0.58) / 0.26);
    const spurtMid = (styleMid + midBlend) * 0.52 + (horse.capabilities.agility - 50) * 0.0002;
    relPos = (1 - t) * (styleMid + paceShift * 0.7) + t * spurtMid;
  } else {
    const t = easeInOut((prog - 0.84) / 0.16);
    const spurtMid = (styleMid + midBlend) * 0.52 + (horse.capabilities.agility - 50) * 0.0002;
    relPos = (1 - t) * spurtMid + t * finishGap;
  }

  // ゴール直前では揺らぎをゼロに収束させ、確定着順と完全一致させる
  const waveFade = 1.0 - Math.max(0, (prog - 0.88) / 0.12);
  const wave = Math.sin(prog * 18.0 + horse.uma * 1.7) * 0.0022 * waveFade;
  const trackProg = Math.max(0.0, prog * 0.96 + 0.02 + relPos + wave);

  const spurtWide =
    prog > 0.58 && (horse.style === '差し' || horse.style === '追込')
      ? easeInOut(Math.min(1, (prog - 0.58) / 0.28)) * 0.22
      : 0.0;
  const laneRatio = Math.max(0.08, Math.min(0.92, laneBase + spurtWide));

  return { trackProg, laneRatio };
}

function trackToWorld(
  trackProg: number,
  laneRatio: number,
  direction: RaceProgram['direction']
): { x: number; z: number; yaw: number } {
  const dirSign = direction === '左' ? -1 : 1;
  const laneOffset = laneRatio * 11.5;

  if (direction === '直線') {
    const x = -60 + trackProg * 120;
    const z = -5.5 + laneRatio * 11.0;
    return { x, z, yaw: 0 };
  }

  const s = trackProg * 0.96 * TOTAL_LOOP_LEN;
  const halfS = STRAIGHT_LEN / 2;
  const r = TRACK_RZ + laneOffset;
  const arcLen = Math.PI * TRACK_RZ;
  const sWrap = s % TOTAL_LOOP_LEN;

  if (sWrap < STRAIGHT_LEN) {
    const u = sWrap / STRAIGHT_LEN;
    const x = (halfS - u * STRAIGHT_LEN) * dirSign;
    const z = -r;
    const yaw = dirSign > 0 ? Math.PI : 0;
    return { x, z, yaw };
  } else if (sWrap < STRAIGHT_LEN + arcLen) {
    const u = (sWrap - STRAIGHT_LEN) / arcLen;
    const theta = -Math.PI / 2 - u * Math.PI;
    const cx = -halfS * dirSign;
    const x = cx + Math.cos(theta) * r * dirSign;
    const z = Math.sin(theta) * r;
    const yaw = dirSign > 0 ? Math.PI + u * Math.PI : -u * Math.PI;
    return { x, z, yaw };
  } else if (sWrap < 2 * STRAIGHT_LEN + arcLen) {
    const u = (sWrap - STRAIGHT_LEN - arcLen) / STRAIGHT_LEN;
    const x = (-halfS + u * STRAIGHT_LEN) * dirSign;
    const z = r;
    const yaw = dirSign > 0 ? 0 : Math.PI;
    return { x, z, yaw };
  } else {
    const u = (sWrap - 2 * STRAIGHT_LEN - arcLen) / arcLen;
    const theta = Math.PI / 2 - u * Math.PI;
    const cx = halfS * dirSign;
    const x = cx + Math.cos(theta) * r * dirSign;
    const z = Math.sin(theta) * r;
    const yaw = dirSign > 0 ? u * Math.PI : Math.PI - u * Math.PI;
    return { x, z, yaw };
  }
}

function createNumberSprite(horse: HorseEntry, isBet: boolean): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 180;
  c.height = 96;
  const g = c.getContext('2d')!;

  g.fillStyle = isBet ? 'rgba(42, 24, 4, 0.92)' : 'rgba(10, 14, 28, 0.84)';
  g.strokeStyle = isBet ? '#facc15' : '#64748b';
  g.lineWidth = isBet ? 6 : 3;
  g.beginPath();
  g.roundRect(6, 6, 168, 84, 14);
  g.fill();
  g.stroke();

  g.fillStyle = horse.wakuColor.bg;
  g.fillRect(14, 16, 48, 64);
  g.strokeStyle = 'rgba(255,255,255,0.6)';
  g.lineWidth = 2;
  g.strokeRect(14, 16, 48, 64);

  g.fillStyle = horse.wakuColor.fg;
  g.font = 'bold 34px Meiryo';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(horse.uma), 38, 49);

  g.fillStyle = isBet ? '#fde047' : '#ffffff';
  g.font = 'bold 24px Meiryo';
  g.textAlign = 'left';
  const prefix = isBet ? '★' : horse.mark || '';
  g.fillText(`${prefix}${horse.name.slice(0, 4)}`, 70, 49);

  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(4.5, 2.4, 1);
  return sp;
}

interface HorseRig {
  root: THREE.Group;
  neckGroup: THREE.Group;
  jockeyGroup: THREE.Group;
  legs: THREE.Group[];
}

function buildStylizedHorseMesh(horse: HorseEntry, isBet: boolean): HorseRig {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: horse.coat.bodyHex, roughness: 0.65 });
  const maneMat = new THREE.MeshStandardMaterial({ color: horse.coat.maneHex, roughness: 0.8 });
  const silkMat = new THREE.MeshStandardMaterial({ color: horse.wakuColor.hex, roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 0.85), bodyMat);
  torso.position.set(0, 1.45, 0);
  torso.castShadow = true;
  root.add(torso);

  const neckGroup = new THREE.Group();
  neckGroup.position.set(0.95, 1.75, 0);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 0.48), bodyMat);
  neck.position.set(0.2, 0.4, 0);
  neck.rotation.z = -0.45;
  neckGroup.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.38, 0.40), bodyMat);
  head.position.set(0.58, 0.82, 0);
  head.rotation.z = -0.25;
  neckGroup.add(head);

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.14), maneMat);
  mane.position.set(0.02, 0.48, 0);
  mane.rotation.z = -0.45;
  neckGroup.add(mane);
  root.add(neckGroup);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.20), maneMat);
  tail.position.set(-1.35, 1.55, 0);
  tail.rotation.z = 0.5;
  root.add(tail);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.58, 0.92), whiteMat);
  saddle.position.set(-0.05, 1.62, 0);
  root.add(saddle);

  const jockeyGroup = new THREE.Group();
  jockeyGroup.position.set(0.05, 2.08, 0);
  const jBody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.65, 0.48), silkMat);
  jBody.rotation.z = -0.55;
  jockeyGroup.add(jBody);
  const jHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), silkMat);
  jHead.position.set(0.32, 0.36, 0);
  jockeyGroup.add(jHead);
  const jFace = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), skinMat);
  jFace.position.set(0.37, 0.30, 0);
  jockeyGroup.add(jFace);
  root.add(jockeyGroup);

  const legGeo = new THREE.BoxGeometry(0.24, 1.05, 0.22);
  const legs: THREE.Group[] = [];
  const legCoords: [number, number, number][] = [
    [0.82, 0.98, 0.26],
    [0.82, 0.98, -0.26],
    [-0.82, 0.98, 0.26],
    [-0.82, 0.98, -0.26],
  ];
  legCoords.forEach((p) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(p[0], p[1], p[2]);
    const legMesh = new THREE.Mesh(legGeo, bodyMat);
    legMesh.position.set(0, -0.48, 0);
    legMesh.castShadow = true;
    legPivot.add(legMesh);
    root.add(legPivot);
    legs.push(legPivot);
  });

  const labelSprite = createNumberSprite(horse, isBet);
  labelSprite.position.set(0, 3.7, 0);
  root.add(labelSprite);

  return { root, neckGroup, jockeyGroup, legs };
}

export const RaceTrackView: React.FC<RaceTrackViewProps> = ({
  program,
  betUmaList,
  result,
  soundEnabled,
  onToggleSound,
  onRaceFinished,
  onProceedNextRace,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvas3dRef = useRef<HTMLCanvasElement>(null);
  const canvas2dRef = useRef<HTMLCanvasElement>(null);

  const betUmaSet = useMemo(() => new Set(betUmaList), [betUmaList]);

  const [viewMode, setViewMode] = useState<ViewMode>('3D');
  const [cameraMode, setCameraMode] = useState<CameraMode>('auto');
  const [focusUma, setFocusUma] = useState<number>(
    betUmaList[0] ?? program.horses[0]?.uma ?? 1
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playSpeed, setPlaySpeed] = useState<number>(1.0);
  const [progressUI, setProgressUI] = useState<number>(0);
  const [phaseLabel, setPhaseLabel] = useState<string>('ファンファーレ・ゲート待機');
  const [commentary, setCommentary] = useState<string>(
    `まもなく発走！${program.raceName}（${program.surface}${program.distance}m）各馬ゲートイン完了！`
  );
  const [remDistance, setRemDistance] = useState<number>(program.distance);
  const [top5Board, setTop5Board] = useState<
    { horse: HorseEntry; rank: number }[]
  >([]);
  const [photoFlash, setPhotoFlash] = useState<boolean>(false);
  const [showResultModal, setShowResultModal] = useState<boolean>(false);

  // アニメーションループ用の可変Ref
  const stateRef = useRef({
    viewMode: '3D' as ViewMode,
    cameraMode: 'auto' as CameraMode,
    focusUma: betUmaList[0] ?? program.horses[0]?.uma ?? 1,
    isPlaying: true,
    playSpeed: 1.0,
    simProgress: 0.0,
    gateDelay: 1.2, // ファンファーレ導入時間(秒)
    gateOpened: false,
    finishTriggered: false,
    lastHoofTs: 0,
  });

  useEffect(() => {
    stateRef.current.viewMode = viewMode;
  }, [viewMode]);

  useEffect(() => {
    stateRef.current.cameraMode = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    stateRef.current.focusUma = focusUma;
  }, [focusUma]);

  useEffect(() => {
    stateRef.current.isPlaying = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    stateRef.current.playSpeed = playSpeed;
  }, [playSpeed]);

  // ファンファーレ再生
  useEffect(() => {
    const isBig = program.grade === 'GI' || program.grade === 'GII' || program.grade === 'GIII';
    soundEngine.playFanfare(isBig);
  }, [program.id, program.grade]);

  // メインのThree.js + 2D Canvas アニメーションセットアップ
  useEffect(() => {
    const container = containerRef.current;
    const canvas3d = canvas3dRef.current;
    const canvas2d = canvas2dRef.current;
    if (!container || !canvas3d || !canvas2d) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let horseRigs: { horse: HorseEntry; idx: number; rig: HorseRig }[] = [];

    try {
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x87ceeb);
      scene.fog = new THREE.Fog(0x9fd8f2, 95, 290);

      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 560;
      camera = new THREE.PerspectiveCamera(50, w / h, 0.5, 500);
      renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;

      const hemi = new THREE.HemisphereLight(0xffffff, 0x3b5e2b, 0.85);
      scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xfff8e7, 0.95);
      sun.position.set(45, 75, 40);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 1024;
      sun.shadow.mapSize.height = 1024;
      scene.add(sun);

      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(460, 320),
        new THREE.MeshLambertMaterial({ color: 0x2e6f30 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);

      const isDirt = program.surface === 'ダート';
      const railMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4 });

      if (program.direction === '直線') {
        const laneMesh = new THREE.Mesh(
          new THREE.BoxGeometry(150, 0.08, 14),
          new THREE.MeshStandardMaterial({ color: isDirt ? 0xc8a472 : 0x238c33, roughness: 0.9 })
        );
        laneMesh.position.set(0, 0.04, 0);
        laneMesh.receiveShadow = true;
        scene.add(laneMesh);

        const goalPost = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 5.5, 0.45),
          new THREE.MeshStandardMaterial({ color: 0xd32f2f })
        );
        goalPost.position.set(57.6, 2.75, -7.2);
        scene.add(goalPost);
      } else {
        const steps = 120;
        for (let i = 0; i < steps; i++) {
          const p0 = i / steps;
          const p1 = (i + 1) / steps;
          const midIn = trackToWorld(p0 / 0.96, 0.0, program.direction);
          const midOut = trackToWorld(p0 / 0.96, 1.0, program.direction);
          const nextIn = trackToWorld(p1 / 0.96, 0.0, program.direction);
          const segLen = Math.hypot(nextIn.x - midIn.x, nextIn.z - midIn.z) + 0.8;
          const segMat = new THREE.MeshStandardMaterial({
            color: isDirt
              ? i % 2 === 0
                ? 0xc8a472
                : 0xbfa06c
              : i % 2 === 0
              ? 0x269237
              : 0x208030,
            roughness: 0.9,
          });
          const seg = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.08, 12.6), segMat);
          seg.position.set((midIn.x + midOut.x) / 2, 0.04, (midIn.z + midOut.z) / 2);
          seg.rotation.y = midIn.yaw;
          seg.receiveShadow = true;
          scene.add(seg);

          if (i % 3 === 0) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6), railMat);
            post.position.set(midIn.x, 0.55, midIn.z);
            scene.add(post);
          }
        }

        // ゴール板
        const gIn = trackToWorld(0.98, -0.05, program.direction);
        const gOut = trackToWorld(0.98, 1.05, program.direction);
        const redMat = new THREE.MeshStandardMaterial({ color: 0xe53935 });
        const postIn = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), redMat);
        postIn.position.set(gIn.x, 2.6, gIn.z);
        scene.add(postIn);
        const postOut = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), redMat);
        postOut.position.set(gOut.x, 2.6, gOut.z);
        scene.add(postOut);

        const gLine = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 0.12, 13.5),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        gLine.position.set((gIn.x + gOut.x) / 2, 0.08, (gIn.z + gOut.z) / 2);
        scene.add(gLine);

        // スタンド & ターフビジョン
        const stand = new THREE.Mesh(
          new THREE.BoxGeometry(58, 11, 14),
          new THREE.MeshStandardMaterial({ color: 0x37474f })
        );
        stand.position.set(0, 5.5, TRACK_RZ + 22);
        scene.add(stand);

        const tvBody = new THREE.Mesh(
          new THREE.BoxGeometry(16, 8, 2),
          new THREE.MeshStandardMaterial({ color: 0x111111 })
        );
        tvBody.position.set(-10, 7, 0);
        scene.add(tvBody);
        const tvScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(14.5, 6.8),
          new THREE.MeshBasicMaterial({ color: 0x1565c0 })
        );
        tvScreen.position.set(-10, 7, 1.05);
        scene.add(tvScreen);
      }

      horseRigs = program.horses.map((horse, idx) => {
        const rig = buildStylizedHorseMesh(horse, betUmaSet.has(horse.uma));
        scene!.add(rig.root);
        return { horse, idx, rig };
      });
    } catch {
      // WebGL不可時は自動で2Dモードへフォールバック
      setViewMode('2D');
      stateRef.current.viewMode = '2D';
    }

    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTs = performance.now();
    let hudTick = 0;

    const animate = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000.0);
      lastTs = ts;
      const st = stateRef.current;

      if (st.isPlaying) {
        if (st.gateDelay > 0) {
          st.gateDelay = Math.max(0, st.gateDelay - dt * st.playSpeed);
          if (st.gateDelay === 0 && !st.gateOpened) {
            st.gateOpened = true;
            soundEngine.playGateOpen();
          }
        } else if (st.simProgress < 1.0) {
          const slowFactor = st.simProgress >= 0.86 && st.simProgress <= 0.985 ? 0.55 : 1.0;
          st.simProgress = Math.min(1.0, st.simProgress + dt * 0.068 * st.playSpeed * slowFactor);
          if (st.simProgress >= 1.0) {
            st.isPlaying = false;
            setIsPlaying(false);
          }
        }
      }

      const states = program.horses.map((horse, idx) => {
        const hs = computeHorseRaceState(horse, idx, st.simProgress, program.predictedPace);
        const world = trackToWorld(hs.trackProg, hs.laneRatio, program.direction);
        return { horse, trackProg: hs.trackProg, laneRatio: hs.laneRatio, world };
      });

      const sorted = [...states].sort((a, b) => b.trackProg - a.trackProg);

      // 3D描画
      if (st.viewMode === '3D' && renderer && scene && camera) {
        const running = st.isPlaying && st.gateDelay === 0 && st.simProgress < 1.0;
        const gallopSpeed = 0.018 * (st.simProgress > 0.72 ? 1.35 : 1.0);

        states.forEach((s, i) => {
          const item = horseRigs[i];
          if (!item) return;
          const b = item.rig;
          b.root.position.set(s.world.x, 0, s.world.z);
          b.root.rotation.y = s.world.yaw;

          const phase = ts * gallopSpeed + s.horse.uma * 0.9;
          b.root.position.y = running ? Math.abs(Math.sin(phase)) * 0.18 : 0;
          b.neckGroup.rotation.z = running ? Math.sin(phase) * 0.14 : 0;
          b.jockeyGroup.position.y = 2.08 + (running ? Math.cos(phase) * 0.06 : 0);
          b.legs[0].rotation.z = running ? Math.sin(phase) * 0.75 : 0;
          b.legs[1].rotation.z = running ? Math.sin(phase + 0.5) * 0.75 : 0;
          b.legs[2].rotation.z = running ? -Math.sin(phase) * 0.75 : 0;
          b.legs[3].rotation.z = running ? -Math.sin(phase + 0.5) * 0.75 : 0;
        });

        let targetState = sorted[0];
        if (st.cameraMode === 'lock') {
          const found = states.find((x) => x.horse.uma === st.focusUma);
          if (found) targetState = found;
        }

        if (targetState) {
          const tx = targetState.world.x;
          const tz = targetState.world.z;
          const yaw = targetState.world.yaw;
          const camGoalPos = new THREE.Vector3(tx, 16, tz + 26);

          if (st.cameraMode === 'overhead') {
            camGoalPos.set(0, 88, 52);
            camera.position.lerp(camGoalPos, 0.08);
            camera.lookAt(0, 0, 0);
          } else if (st.cameraMode === 'lock') {
            const backX = tx - Math.cos(yaw) * 11.5;
            const backZ = tz + Math.sin(yaw) * 11.5 + 4.5;
            camGoalPos.set(backX, 5.2, backZ);
            camera.position.lerp(camGoalPos, 0.12);
            camera.lookAt(tx, 1.8, tz);
          } else {
            if (st.simProgress < 0.25) {
              camGoalPos.set(tx + 10, 9.5, tz - 16);
            } else if (st.simProgress < 0.62) {
              camGoalPos.set(tx * 0.65, 22, tz + 30);
            } else if (st.simProgress < 0.85) {
              camGoalPos.set(tx - 11, 7.5, tz + 15);
            } else {
              camGoalPos.set(tx + 14, 5.8, tz + 11.5);
            }
            camera.position.lerp(camGoalPos, 0.08);
            camera.lookAt(tx, 1.6, tz);
          }
        }
        renderer.render(scene, camera);
      } else {
        // 2D 60fps 俯瞰描画
        const ctx = canvas2d.getContext('2d');
        if (ctx) {
          const w = (canvas2d.width = container.clientWidth || 800);
          const h = (canvas2d.height = container.clientHeight || 540);
          ctx.fillStyle = '#0c1d14';
          ctx.fillRect(0, 0, w, h);

          const cx = w / 2;
          const cy = h / 2 + 10;
          const scale = Math.min(w / 145, h / 95);

          ctx.save();
          ctx.translate(cx, cy);
          ctx.lineCap = 'round';
          ctx.strokeStyle = program.surface === 'ダート' ? '#c8a472' : '#269237';
          ctx.lineWidth = 13 * scale;
          ctx.beginPath();
          for (let i = 0; i <= 120; i++) {
            const p = trackToWorld(i / 120 / 0.96, 0.5, program.direction);
            if (i === 0) ctx.moveTo(p.x * scale, p.z * scale);
            else ctx.lineTo(p.x * scale, p.z * scale);
          }
          if (program.direction !== '直線') ctx.closePath();
          ctx.stroke();

          const gIn = trackToWorld(0.98, 0.0, program.direction);
          const gOut = trackToWorld(0.98, 1.0, program.direction);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(gIn.x * scale, gIn.z * scale);
          ctx.lineTo(gOut.x * scale, gOut.z * scale);
          ctx.stroke();

          states.forEach((s) => {
            const x = s.world.x * scale;
            const y = s.world.z * scale;
            const hr = s.horse;
            const isBet = betUmaSet.has(hr.uma);
            ctx.fillStyle = hr.wakuColor.bg;
            ctx.strokeStyle = isBet ? '#facc15' : '#111827';
            ctx.lineWidth = isBet ? 3.5 : 1.5;
            ctx.beginPath();
            ctx.arc(x, y, isBet ? 10 : 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = hr.wakuColor.fg;
            ctx.font = 'bold 10px Meiryo';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(hr.uma), x, y);

            ctx.fillStyle = isBet ? '#fde047' : '#ffffff';
            ctx.font = 'bold 10px Meiryo';
            ctx.textAlign = 'left';
            ctx.fillText(`${isBet ? '★' : hr.mark}${hr.name.slice(0, 5)}`, x + 12, y + 1);
          });
          ctx.restore();
        }
      }

      // 蹄の音
      if (st.isPlaying && st.gateDelay === 0 && st.simProgress < 0.98) {
        const interval = st.simProgress > 0.72 ? 125 : 180;
        if (ts - st.lastHoofTs > interval) {
          st.lastHoofTs = ts;
          soundEngine.playHoofBeat();
        }
      }

      // HUD更新（約12fpsに間引いてReact再描画負荷を抑制）
      hudTick++;
      if (hudTick % 5 === 0 || st.simProgress >= 0.975) {
        setProgressUI(Math.round(st.simProgress * 1000));
        const rem = Math.max(
          0,
          Math.round(program.distance * (1.0 - Math.min(1.0, st.simProgress / 0.97)))
        );
        setRemDistance(rem);
        setTop5Board(sorted.slice(0, 5).map((x, idx) => ({ horse: x.horse, rank: idx + 1 })));

        const lead = sorted[0]?.horse;
        const second = sorted[1]?.horse;
        if (st.gateDelay > 0) {
          setPhaseLabel('ゲート待機');
          setCommentary(`各馬ゲートイン完了！${program.raceName}、まもなくスタート！`);
        } else if (st.simProgress < 0.08) {
          setPhaseLabel('ゲートオープン！');
          setCommentary(`一斉にスタート！${lead?.uma}番 ${lead?.name} が好スタートを切りました！`);
        } else if (st.simProgress < 0.28) {
          setPhaseLabel('1〜2コーナー');
          setCommentary(
            `先頭は ${lead?.uma}番 ${lead?.name}！2番手に ${second?.uma}番 ${second?.name} が続きます。`
          );
        } else if (st.simProgress < 0.58) {
          setPhaseLabel('向正面〜3コーナー');
          setCommentary(`馬群は向正面から3コーナーへ！各馬、勝負所に向けて脚を溜めています。`);
        } else if (st.simProgress < 0.80) {
          setPhaseLabel('4コーナー・直線へ');
          setCommentary(`4コーナーをカーブして最後の直線！外から差し・追込勢が猛追開始！`);
        } else if (st.simProgress < 0.97) {
          setPhaseLabel('最後の直線・叩き合い！');
          setCommentary(
            `残り200m！${lead?.uma}番 ${lead?.name} 先頭！${second?.uma}番 ${second?.name} が迫る！`
          );
        } else {
          setPhaseLabel('ゴールイン！');
          setCommentary(
            `ゴールイン！！ ${result.rankings[0].uma}番 ${result.rankings[0].name} が堂々の1着！`
          );
        }
      }

      if (st.simProgress >= 0.975 && !st.finishTriggered) {
        st.finishTriggered = true;
        setPhotoFlash(true);
        soundEngine.playGoalFlash();
        setTimeout(() => setPhotoFlash(false), 180);
        setTimeout(() => {
          setShowResultModal(true);
          onRaceFinished();
          if (result.totalPayout > 0) {
            soundEngine.playWinJingle(result.totalPayout >= result.totalInvest * 3 || result.bestHitOdds >= 50);
          }
        }, 650);
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      if (renderer) {
        renderer.dispose();
      }
    };
  }, [program, betUmaSet, result, onRaceFinished]);

  const handleRestart = () => {
    soundEngine.playClick();
    stateRef.current.simProgress = 0;
    stateRef.current.gateDelay = 0.6;
    stateRef.current.gateOpened = false;
    stateRef.current.finishTriggered = false;
    stateRef.current.isPlaying = true;
    setIsPlaying(true);
    setShowResultModal(false);
  };

  const handleSkipToFinish = () => {
    soundEngine.playClick();
    stateRef.current.gateDelay = 0;
    stateRef.current.gateOpened = true;
    stateRef.current.simProgress = 0.985;
    stateRef.current.isPlaying = false;
    setIsPlaying(false);
  };

  const handleSeek = (val: number) => {
    const p = Math.max(0, Math.min(1, val / 1000));
    stateRef.current.gateDelay = 0;
    stateRef.current.gateOpened = true;
    stateRef.current.simProgress = p;
    if (p < 0.97) {
      stateRef.current.finishTriggered = false;
      setShowResultModal(false);
    }
    setProgressUI(val);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[calc(100vh-110px)] min-h-[540px] rounded-xl overflow-hidden border border-amber-500/40 bg-slate-950 shadow-2xl select-none"
    >
      {/* 3D & 2D Canvas */}
      <canvas
        ref={canvas3dRef}
        className={`absolute inset-0 w-full h-full ${viewMode === '3D' ? 'block' : 'hidden'}`}
      />
      <canvas
        ref={canvas2dRef}
        className={`absolute inset-0 w-full h-full ${viewMode === '2D' ? 'block' : 'hidden'}`}
      />

      {/* 写真判定フラッシュ */}
      <div
        className={`absolute inset-0 bg-white pointer-events-none z-30 transition-opacity duration-200 ${
          photoFlash ? 'opacity-75' : 'opacity-0'
        }`}
      />

      {/* テレビ中継風トップHUD */}
      <div className="absolute top-3 left-3 right-3 flex flex-col sm:flex-row justify-between items-start gap-2 z-20 pointer-events-none">
        <div className="bg-slate-950/90 border border-amber-400/50 border-l-4 border-l-amber-400 rounded-lg px-3.5 py-2.5 shadow-xl pointer-events-auto max-w-md">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 text-[11px] font-black rounded bg-amber-500 text-slate-950">
              {program.grade}
            </span>
            <span className="text-sm sm:text-base font-extrabold text-white">
              {program.venue} {program.raceNumber}R {program.raceName}
            </span>
            {program.jpMultiplier > 1 && (
              <span className="px-2 py-0.5 text-[11px] font-black rounded bg-rose-600 text-white animate-pulse">
                JP {program.jpMultiplier}x
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2.5 text-xs text-slate-300 flex-wrap">
            <span>
              {program.surface} {program.distance}m ({program.direction}回り / {program.trackCond})
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 font-bold text-[11px]">
              {phaseLabel}
            </span>
            <span className="font-mono font-extrabold text-cyan-300 text-sm">
              {remDistance === 0 ? '🏁 GOAL!' : `残り ${remDistance}m`}
            </span>
          </div>
        </div>

        {/* リアルタイム上位5頭リーダーボード */}
        <div className="bg-slate-950/85 backdrop-blur-md border border-white/15 rounded-lg px-3 py-2 min-w-[230px] sm:min-w-[265px] shadow-xl pointer-events-auto">
          <div className="text-[11px] font-bold text-amber-300 flex justify-between items-center mb-1">
            <span>📡 リアルタイム順位</span>
            <span className="text-slate-400 text-[10px]">★ = 購入馬</span>
          </div>
          <div className="space-y-1">
            {top5Board.map((item, i) => {
              const h = item.horse;
              const isBet = betUmaSet.has(h.uma);
              return (
                <div
                  key={h.uma}
                  onClick={() => {
                    setFocusUma(h.uma);
                    setCameraMode('lock');
                  }}
                  className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded text-xs cursor-pointer transition ${
                    i === 0 ? 'bg-amber-400/20 font-bold' : 'hover:bg-white/10'
                  }`}
                >
                  <span className="w-4 text-center font-extrabold text-sky-300">{item.rank}</span>
                  <span
                    className="w-5 h-4 rounded text-[10px] font-extrabold flex items-center justify-center border border-white/30 shrink-0"
                    style={{ backgroundColor: h.wakuColor.bg, color: h.wakuColor.fg }}
                  >
                    {h.uma}
                  </span>
                  <span className="truncate flex-1 text-white">
                    {isBet && <span className="text-amber-300 mr-0.5">★</span>}
                    {h.name}
                  </span>
                  <span className="text-[10px] px-1 rounded bg-white/10 text-slate-300">
                    {h.style}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 下部実況テロップ & コントロールバー */}
      <div className="absolute left-3 right-3 bottom-3 flex flex-col gap-2 z-20">
        <div className="bg-slate-950/90 border border-cyan-400/40 border-l-4 border-l-cyan-400 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-bold text-white shadow-lg flex items-center gap-2.5">
          <span className="bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded tracking-wider shrink-0">
            LIVE実況
          </span>
          <span className="truncate">{commentary}</span>
        </div>

        <div className="bg-slate-950/90 backdrop-blur-md border border-white/15 rounded-xl px-3 py-2 flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              soundEngine.playClick();
              setIsPlaying((p) => !p);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? '一時停止' : '再生'}
          </button>

          <button
            onClick={handleRestart}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            最初へ
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              setViewMode((m) => (m === '3D' ? '2D' : '3D'));
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition cursor-pointer"
          >
            <Video className="w-3.5 h-3.5" />
            {viewMode === '3D' ? '3D中継' : '2D俯瞰'}
          </button>

          <div className="flex items-center gap-1 bg-slate-900 border border-white/15 rounded-lg px-2 py-1">
            <Camera className="w-3.5 h-3.5 text-amber-300" />
            <select
              value={cameraMode}
              onChange={(e) => setCameraMode(e.target.value as CameraMode)}
              className="bg-transparent text-xs text-white focus:outline-none cursor-pointer"
            >
              <option value="auto" className="bg-slate-900">自動中継カメラ</option>
              <option value="overhead" className="bg-slate-900">上空パノラマ</option>
              <option value="lock" className="bg-slate-900">注目馬ロックオン</option>
            </select>
          </div>

          <select
            value={focusUma}
            onChange={(e) => {
              setFocusUma(Number(e.target.value));
              setCameraMode('lock');
            }}
            className="bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-xs text-white focus:outline-none cursor-pointer max-w-[150px]"
          >
            {program.horses.map((h) => (
              <option key={h.uma} value={h.uma} className="bg-slate-900">
                {betUmaSet.has(h.uma) ? '★' : ''}
                {h.uma}番 {h.name}
              </option>
            ))}
          </select>

          <select
            value={playSpeed}
            onChange={(e) => setPlaySpeed(Number(e.target.value))}
            className="bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-xs text-white focus:outline-none cursor-pointer"
          >
            <option value={0.6} className="bg-slate-900">0.6x</option>
            <option value={1.0} className="bg-slate-900">1.0x</option>
            <option value={1.5} className="bg-slate-900">1.5x</option>
            <option value={2.0} className="bg-slate-900">2.0x</option>
          </select>

          <input
            type="range"
            min={0}
            max={1000}
            value={progressUI}
            onChange={(e) => handleSeek(Number(e.target.value))}
            className="flex-1 min-w-[90px] accent-amber-400 cursor-pointer"
          />

          <button
            onClick={onToggleSound}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-white/10 cursor-pointer"
            title="効果音ON/OFF"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {!showResultModal && (
            <button
              onClick={handleSkipToFinish}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              結果へ
            </button>
          )}
        </div>
      </div>

      {/* ゴール確定＆払戻リザルトモーダル */}
      {showResultModal && (
        <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm z-40 flex items-center justify-center p-3">
          <div className="bg-slate-900 border-2 border-amber-400 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-amber-400/30 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Flag className="w-5 h-5 text-amber-400" />
                <h2 className="text-lg font-black text-amber-300">
                  確定着順・払戻結果 ({program.raceName})
                </h2>
              </div>
              <button
                onClick={() => setShowResultModal(false)}
                className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                映像を見る
              </button>
            </div>

            {/* 払戻サマリー */}
            <div
              className={`rounded-xl p-4 mb-4 border ${
                result.totalPayout > 0
                  ? 'bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-amber-500/20 border-amber-400'
                  : 'bg-slate-800/70 border-slate-700'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-300">
                    {result.totalInvest > 0
                      ? `投資: ${result.totalInvest.toLocaleString()} 枚`
                      : '観戦モード（BETなし）'}
                  </div>
                  <div className="text-2xl sm:text-3xl font-black mt-0.5 flex items-center gap-2">
                    {result.totalPayout > 0 ? (
                      <>
                        <Trophy className="w-7 h-7 text-amber-400 animate-bounce" />
                        <span className="text-amber-300">
                          WIN!! +{result.totalPayout.toLocaleString()} 枚
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-400 text-lg">残念… 払戻なし</span>
                    )}
                  </div>
                  {result.jpMultiplier > 1 && result.totalPayout > 0 && (
                    <div className="text-xs text-rose-300 font-bold mt-1 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      ジャックポット {result.jpMultiplier}倍ボーナス適用済み！
                    </div>
                  )}
                </div>

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onProceedNextRace();
                  }}
                  className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-sm shadow-lg cursor-pointer transition"
                >
                  次のレースへ進む ▶
                </button>
              </div>

              {/* 的中馬券内訳 */}
              {result.settledTickets.some((t) => t.isHit) && (
                <div className="mt-3 pt-3 border-t border-amber-400/25 space-y-1.5">
                  {result.settledTickets
                    .filter((t) => t.isHit)
                    .map((st) => (
                      <div
                        key={st.ticket.id}
                        className="flex items-center justify-between text-xs bg-slate-950/60 px-3 py-1.5 rounded-lg"
                      >
                        <span className="font-bold text-amber-200">
                          🎯 {st.ticket.ticketType} [{st.ticket.label}] ({st.appliedOdds}倍)
                        </span>
                        <span className="font-black text-amber-300">
                          +{st.totalPayout.toLocaleString()} 枚
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* 確定着順テーブル (上位5頭) */}
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="text-sky-300 border-b border-white/15 text-left">
                  <th className="py-1.5 px-2">着順</th>
                  <th className="py-1.5 px-2">枠/番</th>
                  <th className="py-1.5 px-2">馬名</th>
                  <th className="py-1.5 px-2 hidden sm:table-cell">騎手</th>
                  <th className="py-1.5 px-2">単勝</th>
                  <th className="py-1.5 px-2">着差</th>
                </tr>
              </thead>
              <tbody>
                {result.rankings.slice(0, 6).map((r) => (
                  <tr
                    key={r.uma}
                    className={`border-b border-white/10 ${
                      r.rank === 1 ? 'bg-amber-400/15 font-bold' : ''
                    }`}
                  >
                    <td className="py-2 px-2 font-black text-amber-300">{r.rank}着</td>
                    <td className="py-2 px-2">
                      <span
                        className="inline-flex items-center justify-center w-6 h-5 rounded text-xs font-black border border-white/30"
                        style={{ backgroundColor: r.wakuColor.bg, color: r.wakuColor.fg }}
                      >
                        {r.uma}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-white">
                      {betUmaSet.has(r.uma) && <span className="text-amber-300 mr-1">★</span>}
                      {r.mark && <span className="text-amber-400 mr-1">{r.mark}</span>}
                      {r.name}
                    </td>
                    <td className="py-2 px-2 text-slate-300 hidden sm:table-cell">{r.jockey}</td>
                    <td className="py-2 px-2 font-mono text-slate-200">{r.tanOdds.toFixed(1)}</td>
                    <td className="py-2 px-2 text-slate-300">{r.marginText}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
