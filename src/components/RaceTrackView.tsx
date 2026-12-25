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
import {
  type JraCourseLayout,
  resolveJraCourseLayout,
  trackToWorld,
} from '../engine/courseLayouts';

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

function createFurlongSignSprite(label: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1b5e20';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 4;
  g.fillRect(4, 4, 120, 56);
  g.strokeRect(4, 4, 120, 56);
  g.fillStyle = '#ffffff';
  g.font = 'bold 28px Meiryo';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 64, 34);
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
  sp.scale.set(3.2, 1.6, 1);
  return sp;
}

interface HorseRig {
  root: THREE.Group;
  bodyPitchGroup: THREE.Group;
  neckGroup: THREE.Group;
  tail: THREE.Mesh;
  jockeyGroup: THREE.Group;
  whipArm: THREE.Group;
  upperLegs: THREE.Group[];
  lowerLegs: THREE.Group[];
}

/**
 * 多関節3D競走馬モデル（丸みのある馬体＋2段関節ギャロップ＋騎手ムチ動作）
 */
function buildArticulatedHorseMesh(horse: HorseEntry, isBet: boolean): HorseRig {
  const root = new THREE.Group();
  const bodyPitchGroup = new THREE.Group();
  root.add(bodyPitchGroup);

  const bodyMat = new THREE.MeshStandardMaterial({ color: horse.coat.bodyHex, roughness: 0.58 });
  const maneMat = new THREE.MeshStandardMaterial({ color: horse.coat.maneHex, roughness: 0.8 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.9 });
  const silkMat = new THREE.MeshStandardMaterial({ color: horse.wakuColor.hex, roughness: 0.42 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });

  // 丸みのある胴体（胸・胴・腰）
  const torsoCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 1.55, 12), bodyMat);
  torsoCyl.rotation.z = Math.PI / 2;
  torsoCyl.position.set(0, 1.48, 0);
  torsoCyl.castShadow = true;
  bodyPitchGroup.add(torsoCyl);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.50, 12, 10), bodyMat);
  chest.position.set(0.76, 1.50, 0);
  chest.castShadow = true;
  bodyPitchGroup.add(chest);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.50, 12, 10), bodyMat);
  rump.position.set(-0.76, 1.48, 0);
  rump.castShadow = true;
  bodyPitchGroup.add(rump);

  // 首・頭・耳・流星グループ
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0.86, 1.72, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.32, 1.05, 10), bodyMat);
  neck.position.set(0.26, 0.42, 0);
  neck.rotation.z = -0.52;
  neck.castShadow = true;
  neckGroup.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 0.32), bodyMat);
  head.position.set(0.66, 0.80, 0);
  head.rotation.z = -0.35;
  neckGroup.add(head);

  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.32, 8), bodyMat);
  muzzle.rotation.z = Math.PI / 2 + 0.35;
  muzzle.position.set(0.96, 0.68, 0);
  neckGroup.add(muzzle);

  // 耳(左右)
  [-0.10, 0.10].forEach((ez) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.20, 6), bodyMat);
    ear.position.set(0.46, 1.02, ez);
    ear.rotation.z = -0.15;
    neckGroup.add(ear);
  });

  // たてがみ
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.10), maneMat);
  mane.position.set(0.08, 0.48, 0);
  mane.rotation.z = -0.52;
  neckGroup.add(mane);
  bodyPitchGroup.add(neckGroup);

  // 尻尾
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.95, 8), maneMat);
  tail.position.set(-1.32, 1.44, 0);
  tail.rotation.z = 0.72;
  bodyPitchGroup.add(tail);

  // ゼッケン & 鞍
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.52, 0.96), whiteMat);
  saddle.position.set(-0.02, 1.62, 0);
  bodyPitchGroup.add(saddle);

  // 騎手（前傾モンキー乗り + 動くムチ腕）
  const jockeyGroup = new THREE.Group();
  jockeyGroup.position.set(0.08, 2.02, 0);
  const jBody = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 0.62, 10), silkMat);
  jBody.rotation.z = -0.78;
  jBody.position.set(0.12, 0.14, 0);
  jockeyGroup.add(jBody);

  const jHead = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), silkMat);
  jHead.position.set(0.42, 0.36, 0);
  jockeyGroup.add(jHead);

  const jFace = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), skinMat);
  jFace.position.set(0.48, 0.29, 0);
  jockeyGroup.add(jFace);

  const whipArm = new THREE.Group();
  whipArm.position.set(0.16, 0.22, 0.26);
  const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 6), silkMat);
  armMesh.position.set(0.16, -0.1, 0);
  armMesh.rotation.z = 0.8;
  whipArm.add(armMesh);
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.65, 5), hoofMat);
  whip.position.set(0.32, 0.12, 0);
  whip.rotation.z = -0.45;
  whipArm.add(whip);
  jockeyGroup.add(whipArm);
  bodyPitchGroup.add(jockeyGroup);

  // 4本脚（上腕・大腿 ＋ 前腕・下腿の2段関節）
  const upperGeo = new THREE.CylinderGeometry(0.12, 0.09, 0.56, 8);
  const lowerGeo = new THREE.CylinderGeometry(0.08, 0.06, 0.54, 8);
  const hoofGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.10, 8);

  const upperLegs: THREE.Group[] = [];
  const lowerLegs: THREE.Group[] = [];
  const legCoords: [number, number, number][] = [
    [0.74, 1.12, 0.25],
    [0.74, 1.12, -0.25],
    [-0.76, 1.12, 0.25],
    [-0.76, 1.12, -0.25],
  ];

  legCoords.forEach((p) => {
    const upperPivot = new THREE.Group();
    upperPivot.position.set(p[0], p[1], p[2]);
    const upperMesh = new THREE.Mesh(upperGeo, bodyMat);
    upperMesh.position.set(0, -0.26, 0);
    upperMesh.castShadow = true;
    upperPivot.add(upperMesh);

    const lowerPivot = new THREE.Group();
    lowerPivot.position.set(0, -0.52, 0);
    const lowerMesh = new THREE.Mesh(lowerGeo, bodyMat);
    lowerMesh.position.set(0, -0.25, 0);
    lowerMesh.castShadow = true;
    lowerPivot.add(lowerMesh);

    const hoof = new THREE.Mesh(hoofGeo, hoofMat);
    hoof.position.set(0, -0.53, 0);
    lowerPivot.add(hoof);

    upperPivot.add(lowerPivot);
    bodyPitchGroup.add(upperPivot);
    upperLegs.push(upperPivot);
    lowerLegs.push(lowerPivot);
  });

  const labelSprite = createNumberSprite(horse, isBet);
  labelSprite.position.set(0, 3.75, 0);
  root.add(labelSprite);

  return { root, bodyPitchGroup, neckGroup, tail, jockeyGroup, whipArm, upperLegs, lowerLegs };
}

/**
 * JRAコードベースで芝カラーを解決
 */
function getTurfPalette(layout: JraCourseLayout): { c1: number; c2: number; css1: string; css2: string } {
  const isYoushiba = layout.turfType.includes('洋芝');
  if (isYoushiba) {
    return { c1: 0x1c7a2e, c2: 0x166626, css1: '#1c7a2e', css2: '#166626' };
  }
  return { c1: 0x269237, c2: 0x1f7e2e, css1: '#269237', css2: '#1f7e2e' };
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
  const minimapCanvasRef = useRef<HTMLCanvasElement>(null);

  const betUmaSet = useMemo(() => new Set(betUmaList), [betUmaList]);
  const courseLayout = useMemo(
    () =>
      resolveJraCourseLayout(
        program.venue,
        program.surface,
        program.distance,
        program.direction
      ),
    [program.venue, program.surface, program.distance, program.direction]
  );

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
  const [top5Board, setTop5Board] = useState<{ horse: HorseEntry; rank: number }[]>([]);
  const [photoFlash, setPhotoFlash] = useState<boolean>(false);
  const [showResultModal, setShowResultModal] = useState<boolean>(false);

  const stateRef = useRef({
    viewMode: '3D' as ViewMode,
    cameraMode: 'auto' as CameraMode,
    focusUma: betUmaList[0] ?? program.horses[0]?.uma ?? 1,
    isPlaying: true,
    playSpeed: 1.0,
    simProgress: 0.0,
    gateDelay: 1.2,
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

  useEffect(() => {
    const isBig = program.grade === 'GI' || program.grade === 'GII' || program.grade === 'GIII';
    soundEngine.playFanfare(isBig);
  }, [program.id, program.grade]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas3d = canvas3dRef.current;
    const canvas2d = canvas2dRef.current;
    if (!container || !canvas3d || !canvas2d) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let horseRigs: { horse: HorseEntry; idx: number; rig: HorseRig }[] = [];

    // 3D 芝飛沫 / 砂煙パーティクルプール
    interface ParticleItem {
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      life: number;
    }
    const particles: ParticleItem[] = [];
    let particleCursor = 0;

    const isDirt = program.surface === 'ダート';
    const turfPal = getTurfPalette(courseLayout);

    try {
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x87ceeb);
      scene.fog = new THREE.Fog(0xa6dcf5, 95, 310);

      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 560;
      camera = new THREE.PerspectiveCamera(48, w / h, 0.5, 520);
      renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;

      const hemi = new THREE.HemisphereLight(0xffffff, 0x3b5e2b, 0.88);
      scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xfff8e7, 0.96);
      sun.position.set(45, 78, 40);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 1024;
      sun.shadow.mapSize.height = 1024;
      scene.add(sun);

      // 大地
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(520, 380),
        new THREE.MeshLambertMaterial({ color: 0x265e2a })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.05;
      ground.receiveShadow = true;
      scene.add(ground);

      // 遠景の山並み（周囲リング）
      const mtnMat = new THREE.MeshLambertMaterial({ color: 0x2e6248 });
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2;
        const distR = 165 + (i % 3) * 18;
        const mtn = new THREE.Mesh(
          new THREE.ConeGeometry(28 + (i % 4) * 8, 22 + (i % 3) * 10, 6),
          mtnMat
        );
        mtn.position.set(Math.cos(ang) * distR, 9, Math.sin(ang) * distR * 0.78);
        scene.add(mtn);
      }

      const railMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.35 });
      const steps = courseLayout.direction === '直線' ? 60 : 140;

      // コース帯（実高低差・おにぎり型・芝ストライプ・白ラチ反映）
      for (let i = 0; i < steps; i++) {
        const p0 = i / steps;
        const p1 = (i + 1) / steps;
        const midIn = trackToWorld(p0 / 0.96, 0.0, courseLayout);
        const midOut = trackToWorld(p0 / 0.96, 1.0, courseLayout);
        const nextMid = trackToWorld(p1 / 0.96, 0.5, courseLayout);
        const curMid = trackToWorld(p0 / 0.96, 0.5, courseLayout);

        const segLen = Math.hypot(nextMid.x - curMid.x, nextMid.z - curMid.z) + 0.85;
        const segMat = new THREE.MeshStandardMaterial({
          color: isDirt
            ? i % 2 === 0
              ? 0xc8a472
              : 0xbba06a
            : i % 2 === 0
            ? turfPal.c1
            : turfPal.c2,
          roughness: 0.9,
        });
        const seg = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.16, 12.8), segMat);
        seg.position.set(curMid.x, curMid.y - 0.06, curMid.z);
        seg.rotation.order = 'YXZ';
        seg.rotation.y = curMid.yaw;
        seg.rotation.z = curMid.pitch;
        seg.receiveShadow = true;
        scene.add(seg);

        // 内ラチ＆外ラチ支柱
        if (i % 3 === 0) {
          const postIn = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6), railMat);
          postIn.position.set(midIn.x, midIn.y + 0.55, midIn.z);
          scene.add(postIn);

          const postOut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6), railMat);
          postOut.position.set(midOut.x, midOut.y + 0.55, midOut.z);
          scene.add(postOut);
        }

        // 内・外水平レールバー
        const nextIn = trackToWorld(p1 / 0.96, 0.0, courseLayout);
        const inLen = Math.hypot(nextIn.x - midIn.x, nextIn.z - midIn.z) + 0.2;
        const railBarIn = new THREE.Mesh(new THREE.BoxGeometry(inLen, 0.10, 0.08), railMat);
        railBarIn.position.set(
          (midIn.x + nextIn.x) / 2,
          (midIn.y + nextIn.y) / 2 + 0.95,
          (midIn.z + nextIn.z) / 2
        );
        railBarIn.rotation.y = midIn.yaw;
        scene.add(railBarIn);
      }

      // 残りハロン標識 (600m / 400m / 200m)
      const furlongMarks: [string, number][] = [
        ['600m', Math.max(0.55, 0.98 - (600 / Math.max(1000, program.distance)) * 0.96)],
        ['400m', Math.max(0.68, 0.98 - (400 / Math.max(1000, program.distance)) * 0.96)],
        ['200m', Math.max(0.82, 0.98 - (200 / Math.max(1000, program.distance)) * 0.96)],
      ];
      furlongMarks.forEach(([lbl, fProg]) => {
        const fpIn = trackToWorld(fProg, -0.08, courseLayout);
        const fpOut = trackToWorld(fProg, 1.05, courseLayout);
        const sign = createFurlongSignSprite(lbl);
        sign.position.set(fpIn.x, fpIn.y + 2.6, fpIn.z);
        scene!.add(sign);

        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6),
          railMat
        );
        pole.position.set(fpIn.x, fpIn.y + 1.1, fpIn.z);
        scene!.add(pole);

        const fLine = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.04, 12.2),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })
        );
        fLine.position.set((fpIn.x + fpOut.x) / 2, fpIn.y + 0.05, (fpIn.z + fpOut.z) / 2);
        fLine.rotation.y = fpIn.yaw;
        scene!.add(fLine);
      });

      // 金メダル飾り付きゴール板
      const gIn = trackToWorld(0.98, -0.06, courseLayout);
      const gOut = trackToWorld(0.98, 1.06, courseLayout);
      const redMat = new THREE.MeshStandardMaterial({ color: 0xd32f2f });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.5, roughness: 0.3 });

      [gIn, gOut].forEach((gp) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.4, 0.45), redMat);
        post.position.set(gp.x, gp.y + 2.7, gp.z);
        scene!.add(post);

        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.25, 16), goldMat);
        disc.rotation.x = Math.PI / 2;
        disc.position.set(gp.x, gp.y + 5.6, gp.z);
        scene!.add(disc);
      });

      const gLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.12, 13.5),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      gLine.position.set((gIn.x + gOut.x) / 2, gIn.y + 0.08, (gIn.z + gOut.z) / 2);
      gLine.rotation.y = gIn.yaw;
      scene.add(gLine);

      // 観客スタンド（階層＋色とりどりの観客） & ターフビジョン
      const standZ = courseLayout.direction === '直線' ? 22 : courseLayout.trackRz + 22;
      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(64, 11, 14),
        new THREE.MeshStandardMaterial({ color: 0x37474f })
      );
      stand.position.set(0, 5.5, standZ);
      scene.add(stand);

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(66, 1.2, 16),
        new THREE.MeshStandardMaterial({ color: 0xeceff1 })
      );
      roof.position.set(0, 11.4, standZ - 1);
      scene.add(roof);

      const crowdColors = [0xef5350, 0xffd54f, 0x64b5f6, 0x81c784];
      for (let cIdx = 0; cIdx < 36; cIdx++) {
        const dot = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.9, 0.9),
          new THREE.MeshBasicMaterial({ color: crowdColors[cIdx % crowdColors.length] })
        );
        dot.position.set(-28 + (cIdx % 18) * 3.3, 2.5 + Math.floor(cIdx / 18) * 2.2, standZ - 7.3);
        scene.add(dot);
      }

      if (courseLayout.direction !== '直線') {
        const tvBody = new THREE.Mesh(
          new THREE.BoxGeometry(16, 8, 2),
          new THREE.MeshStandardMaterial({ color: 0x111111 })
        );
        tvBody.position.set(-10, 7, 0);
        scene!.add(tvBody);
        const tvScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(14.5, 6.8),
          new THREE.MeshBasicMaterial({ color: 0x1565c0 })
        );
        tvScreen.position.set(-10, 7, 1.05);
        scene!.add(tvScreen);
      }

      // 芝飛沫 / 砂煙パーティクルプール初期化
      const pGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
      const pMat = new THREE.MeshBasicMaterial({
        color: isDirt ? 0xe6d3b1 : 0x81c784,
      });
      for (let i = 0; i < 110; i++) {
        const pm = new THREE.Mesh(pGeo, pMat);
        pm.visible = false;
        scene!.add(pm);
        particles.push({ mesh: pm, vx: 0, vy: 0, vz: 0, life: 0 });
      }

      horseRigs = program.horses.map((horse, idx) => {
        const rig = buildArticulatedHorseMesh(horse, betUmaSet.has(horse.uma));
        scene!.add(rig.root);
        return { horse, idx, rig };
      });
    } catch {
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

    // ミニマップ描画ヘルパー
    const drawMinimap = (
      states: { horse: HorseEntry; trackProg: number; laneRatio: number }[]
    ) => {
      const mc = minimapCanvasRef.current;
      if (!mc) return;
      const g = mc.getContext('2d');
      if (!g) return;
      const mw = mc.width;
      const mh = mc.height;
      g.clearRect(0, 0, mw, mh);

      const cx = mw / 2;
      const cy = mh / 2 + 4;
      const scale = Math.min(mw / 150, mh / 88);

      g.save();
      g.translate(cx, cy);
      g.strokeStyle = isDirt ? '#c8a472' : '#2e9e44';
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const p = trackToWorld(i / 60 / 0.96, 0.5, courseLayout);
        if (i === 0) g.moveTo(p.x * scale, p.z * scale);
        else g.lineTo(p.x * scale, p.z * scale);
      }
      if (courseLayout.direction !== '直線') g.closePath();
      g.stroke();

      // ゴール線
      const gIn = trackToWorld(0.98, 0.0, courseLayout);
      const gOut = trackToWorld(0.98, 1.0, courseLayout);
      g.strokeStyle = '#ef4444';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(gIn.x * scale, gIn.z * scale);
      g.lineTo(gOut.x * scale, gOut.z * scale);
      g.stroke();

      states.forEach((s) => {
        const p = trackToWorld(s.trackProg, s.laneRatio, courseLayout);
        const isBet = betUmaSet.has(s.horse.uma);
        g.fillStyle = s.horse.wakuColor.bg;
        g.strokeStyle = isBet ? '#facc15' : '#000000';
        g.lineWidth = isBet ? 2 : 1;
        g.beginPath();
        g.arc(p.x * scale, p.z * scale, isBet ? 4.2 : 3.2, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      });
      g.restore();
    };

    // 2D SFC ウイニングポスト/ダビスタ風 横スクロール中継描画
    const draw2DSfcBroadcast = (
      states: { horse: HorseEntry; trackProg: number; laneRatio: number }[],
      sorted: { horse: HorseEntry; trackProg: number; laneRatio: number }[],
      ts: number
    ) => {
      const ctx = canvas2d.getContext('2d');
      if (!ctx) return;
      const w = (canvas2d.width = container.clientWidth || 840);
      const h = (canvas2d.height = container.clientHeight || 520);

      const leadProg = sorted[0]?.trackProg ?? stateRef.current.simProgress;
      const scrollPx = leadProg * 3600;
      const anchorX = w * 0.70;
      const skyBottom = Math.round(h * 0.34);
      const trackTop = skyBottom;
      const trackBottom = Math.round(h * 0.80);
      const trackH = trackBottom - trackTop;

      // 1. 青空グラデーション
      const skyGrad = ctx.createLinearGradient(0, 0, 0, skyBottom);
      skyGrad.addColorStop(0, '#1c7de1');
      skyGrad.addColorStop(1, '#82ccf8');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, skyBottom);

      // 2. 遠景山並みパララックス
      const mOff = (scrollPx * 0.14) % 220;
      ctx.fillStyle = '#2e6248';
      for (let mx = -220; mx < w + 220; mx += 220) {
        const px = mx - mOff;
        ctx.beginPath();
        ctx.moveTo(px, skyBottom - 24);
        ctx.lineTo(px + 110, skyBottom - 78);
        ctx.lineTo(px + 220, skyBottom - 24);
        ctx.closePath();
        ctx.fill();
      }

      // 3. 観客スタンド＆観客ドット
      ctx.fillStyle = '#37474f';
      ctx.fillRect(0, skyBottom - 44, w, 44);
      const stOff = (scrollPx * 0.35) % 30;
      const dotCols = ['#ef5350', '#ffd54f', '#64b5f6', '#81c784'];
      for (let sx = -30; sx < w + 30; sx += 30) {
        ctx.fillStyle = '#b0bec5';
        ctx.fillRect(sx - stOff, skyBottom - 40, 18, 9);
        ctx.fillStyle = dotCols[Math.abs(Math.floor(sx / 30)) % dotCols.length];
        ctx.fillRect(sx - stOff + 3, skyBottom - 24, 5, 5);
        ctx.fillStyle = dotCols[(Math.abs(Math.floor(sx / 30)) + 1) % dotCols.length];
        ctx.fillRect(sx - stOff + 14, skyBottom - 24, 5, 5);
      }

      // 4. コース面（芝ストライプ or ダート）
      ctx.fillStyle = isDirt ? '#c49e6c' : turfPal.css1;
      ctx.fillRect(0, trackTop, w, trackH);
      const stripeW = 54;
      const sOff = scrollPx % (stripeW * 2);
      ctx.fillStyle = isDirt ? '#b69160' : turfPal.css2;
      for (let sx = -stripeW * 2; sx < w + stripeW * 2; sx += stripeW * 2) {
        ctx.fillRect(sx - sOff, trackTop, stripeW, trackH);
      }

      // 内・外 白ラチ
      ctx.fillStyle = '#f5f5f5';
      ctx.fillRect(0, trackTop, w, 5);
      ctx.fillRect(0, trackBottom - 5, w, 5);
      const rOff = scrollPx % 44;
      for (let rx = -44; rx < w + 44; rx += 44) {
        ctx.fillRect(rx - rOff, trackTop - 8, 4, 12);
      }

      // 5. ハロン標識 & ゴール板
      const marks: [string, number][] = [
        ['600m', Math.max(0.55, 0.98 - (600 / Math.max(1000, program.distance)) * 0.96)],
        ['400m', Math.max(0.68, 0.98 - (400 / Math.max(1000, program.distance)) * 0.96)],
        ['200m', Math.max(0.82, 0.98 - (200 / Math.max(1000, program.distance)) * 0.96)],
      ];
      marks.forEach(([lbl, hp]) => {
        const hx = anchorX + (hp - leadProg) * 3600;
        if (hx > -40 && hx < w + 40) {
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(hx, trackTop);
          ctx.lineTo(hx, trackBottom);
          ctx.stroke();

          ctx.fillStyle = '#1b5e20';
          ctx.strokeStyle = '#ffffff';
          ctx.fillRect(hx - 20, trackTop - 22, 40, 17);
          ctx.strokeRect(hx - 20, trackTop - 22, 40, 17);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px Meiryo';
          ctx.textAlign = 'center';
          ctx.fillText(lbl, hx, trackTop - 10);
        }
      });

      const goalX = anchorX + (0.98 - leadProg) * 3600;
      if (goalX > -40 && goalX < w + 40) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(goalX - 3, trackTop, 6, trackH);
        ctx.fillStyle = '#d32f2f';
        ctx.fillRect(goalX - 5, trackTop - 36, 10, 38);
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.arc(goalX, trackTop - 40, 8, 0, Math.PI * 2);
        ctx.fill();
      }

      // 下部ベース背景
      ctx.fillStyle = '#0c1328';
      ctx.fillRect(0, trackBottom, w, h - trackBottom);

      // 6. 各馬を奥行き(laneRatio)順にSFC風ピクセル描画
      const running =
        stateRef.current.isPlaying &&
        stateRef.current.gateDelay === 0 &&
        stateRef.current.simProgress < 1.0;

      [...states]
        .sort((a, b) => a.laneRatio - b.laneRatio)
        .forEach((s) => {
          const hr = s.horse;
          const sx = anchorX + (s.trackProg - leadProg) * 3600;
          const sy = trackTop + 26 + s.laneRatio * (trackH - 52);
          if (sx < -60 || sx > w + 60) return;

          const phase = ts * 0.02 + hr.uma * 0.8;
          const legA = running ? Math.sin(phase) * 7 : 0;
          const legB = running ? Math.cos(phase) * 7 : 0;
          const bob = running ? Math.abs(Math.sin(phase)) * 2.5 : 0;
          const y0 = sy - bob;
          const coatHex = `#${hr.coat.bodyHex.toString(16).padStart(6, '0')}`;
          const maneHex = `#${hr.coat.maneHex.toString(16).padStart(6, '0')}`;
          const isBet = betUmaSet.has(hr.uma);

          // 地面影
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 13, 15, 4, 0, 0, Math.PI * 2);
          ctx.fill();

          // 芝飛沫 / 砂煙パーティクル
          if (running && Math.floor(ts / 60 + hr.uma) % 2 === 0) {
            ctx.fillStyle = isDirt ? '#ebd7af' : '#b4dc8c';
            ctx.fillRect(sx - 22, sy + 9, 3, 3);
            ctx.fillRect(sx - 28, sy + 11, 2.5, 2.5);
          }

          // 4本脚
          ctx.strokeStyle = coatHex;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(sx - 9, y0 + 3);
          ctx.lineTo(sx - 12 - legA, y0 + 12);
          ctx.moveTo(sx + 8, y0 + 3);
          ctx.lineTo(sx + 11 + legA, y0 + 12);
          ctx.stroke();

          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx - 6, y0 + 3);
          ctx.lineTo(sx - 7 + legB, y0 + 12);
          ctx.moveTo(sx + 10, y0 + 3);
          ctx.lineTo(sx + 9 - legB, y0 + 12);
          ctx.stroke();

          // 尻尾
          ctx.strokeStyle = maneHex;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(sx - 12, y0 - 1);
          ctx.lineTo(sx - 20, y0 + 4 + legA * 0.4);
          ctx.stroke();

          // 胴体
          ctx.fillStyle = coatHex;
          ctx.beginPath();
          ctx.roundRect(sx - 13, y0 - 4, 25, 9, 4);
          ctx.fill();

          // 首・頭
          const headDy = running ? Math.sin(phase) * 1.5 : 0;
          ctx.beginPath();
          ctx.moveTo(sx + 8, y0 - 2);
          ctx.lineTo(sx + 17, y0 - 12 + headDy);
          ctx.lineTo(sx + 23, y0 - 8 + headDy);
          ctx.lineTo(sx + 20, y0 - 4 + headDy);
          ctx.lineTo(sx + 11, y0 + 2);
          ctx.closePath();
          ctx.fill();

          // ゼッケン & 騎手
          ctx.fillStyle = hr.wakuColor.bg;
          ctx.fillRect(sx - 6, y0 - 4, 10, 7);
          ctx.fillRect(sx - 4, y0 - 12, 8, 8);
          ctx.beginPath();
          ctx.arc(sx + 3, y0 - 14, 3.5, 0, Math.PI * 2);
          ctx.fill();

          // 馬名タグ
          const tagTxt = `${isBet ? '★' : hr.mark}${hr.uma}.${hr.name.slice(0, 4)}`;
          ctx.font = 'bold 10px Meiryo';
          const tw = ctx.measureText(tagTxt).width + 8;
          ctx.fillStyle = isBet ? 'rgba(66,32,6,0.9)' : 'rgba(12,18,40,0.85)';
          ctx.strokeStyle = isBet ? '#facc15' : hr.wakuColor.bg;
          ctx.lineWidth = isBet ? 2 : 1;
          ctx.fillRect(sx - tw / 2, y0 - 32, tw, 13);
          ctx.strokeRect(sx - tw / 2, y0 - 32, tw, 13);

          ctx.fillStyle = isBet ? '#fde047' : '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tagTxt, sx, y0 - 25.5);
        });
    };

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
        const world = trackToWorld(hs.trackProg, hs.laneRatio, courseLayout);
        return { horse, trackProg: hs.trackProg, laneRatio: hs.laneRatio, world };
      });

      const sorted = [...states].sort((a, b) => b.trackProg - a.trackProg);

      // 3D描画
      if (st.viewMode === '3D' && renderer && scene && camera) {
        const running = st.isPlaying && st.gateDelay === 0 && st.simProgress < 1.0;
        const gallopSpeed = 0.020 * (st.simProgress > 0.72 ? 1.35 : 1.0);

        states.forEach((s, i) => {
          const item = horseRigs[i];
          if (!item) return;
          const b = item.rig;
          b.root.position.set(s.world.x, s.world.y, s.world.z);
          b.root.rotation.y = s.world.yaw;

          const phase = ts * gallopSpeed + s.horse.uma * 0.9;
          const bounce = running ? Math.abs(Math.sin(phase)) * 0.16 : 0;
          b.bodyPitchGroup.position.y = bounce;
          b.bodyPitchGroup.rotation.z = s.world.pitch + (running ? Math.cos(phase) * 0.05 : 0);
          b.neckGroup.rotation.z = running ? Math.sin(phase) * 0.16 : 0;
          b.tail.rotation.z = 0.72 + (running ? Math.sin(phase * 1.2) * 0.18 : 0);
          b.jockeyGroup.position.y = 2.02 + (running ? Math.cos(phase) * 0.06 : 0);

          // 直線でムチ動作
          if (running && st.simProgress > 0.70) {
            b.whipArm.rotation.z = Math.sin(phase * 1.8) * 0.65;
          } else {
            b.whipArm.rotation.z = 0;
          }

          // 2段関節ギャロップ
          const legOffsets = [0, 0.55, Math.PI, Math.PI + 0.55];
          legOffsets.forEach((lo, li) => {
            const uAngle = running ? Math.sin(phase + lo) * 0.68 : 0;
            const lAngle = running ? Math.min(0, Math.cos(phase + lo) * 0.85 - 0.15) : 0;
            b.upperLegs[li].rotation.z = uAngle;
            b.lowerLegs[li].rotation.z = lAngle;
          });

          // 芝飛沫 / 砂煙パーティクル放出
          if (running && Math.random() < 0.35 && particles.length > 0) {
            const p = particles[particleCursor % particles.length];
            particleCursor++;
            p.mesh.visible = true;
            const backX = s.world.x - Math.cos(s.world.yaw) * 1.2;
            const backZ = s.world.z + Math.sin(s.world.yaw) * 1.2;
            p.mesh.position.set(backX, s.world.y + 0.15, backZ);
            p.vx = -Math.cos(s.world.yaw) * (2.5 + Math.random() * 2.5) + (Math.random() - 0.5);
            p.vy = 1.6 + Math.random() * 1.8;
            p.vz = Math.sin(s.world.yaw) * (2.5 + Math.random() * 2.5) + (Math.random() - 0.5);
            p.life = 0.42;
          }
        });

        // パーティクル更新
        for (const p of particles) {
          if (!p.mesh.visible) continue;
          p.life -= dt;
          if (p.life <= 0) {
            p.mesh.visible = false;
            continue;
          }
          p.vy -= 7.5 * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
        }

        let targetState = sorted[0];
        if (st.cameraMode === 'lock') {
          const found = states.find((x) => x.horse.uma === st.focusUma);
          if (found) targetState = found;
        }

        if (targetState) {
          const tx = targetState.world.x;
          const ty = targetState.world.y;
          const tz = targetState.world.z;
          const yaw = targetState.world.yaw;
          const camGoalPos = new THREE.Vector3(tx, ty + 16, tz + 26);

          if (st.cameraMode === 'overhead') {
            camGoalPos.set(0, 92, 54);
            camera.position.lerp(camGoalPos, 0.08);
            camera.lookAt(0, 0, 0);
          } else if (st.cameraMode === 'lock') {
            const backX = tx - Math.cos(yaw) * 11.5;
            const backZ = tz + Math.sin(yaw) * 11.5 + 4.5;
            camGoalPos.set(backX, ty + 5.2, backZ);
            camera.position.lerp(camGoalPos, 0.12);
            camera.lookAt(tx, ty + 1.8, tz);
          } else {
            if (st.simProgress < 0.25) {
              camGoalPos.set(tx + 10, ty + 9.5, tz - 16);
            } else if (st.simProgress < 0.62) {
              camGoalPos.set(tx * 0.65, ty + 22, tz + 30);
            } else if (st.simProgress < 0.85) {
              camGoalPos.set(tx - 11, ty + 7.5, tz + 15);
            } else {
              camGoalPos.set(tx + 14, ty + 5.8, tz + 11.5);
            }
            camera.position.lerp(camGoalPos, 0.08);
            camera.lookAt(tx, ty + 1.6, tz);
          }
        }
        renderer.render(scene, camera);
      } else {
        draw2DSfcBroadcast(states, sorted, ts);
      }

      if (st.isPlaying && st.gateDelay === 0 && st.simProgress < 0.98) {
        const interval = st.simProgress > 0.72 ? 125 : 180;
        if (ts - st.lastHoofTs > interval) {
          st.lastHoofTs = ts;
          soundEngine.playHoofBeat();
        }
      }

      hudTick++;
      if (hudTick % 4 === 0 || st.simProgress >= 0.975) {
        drawMinimap(states);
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
            soundEngine.playWinJingle(
              result.totalPayout >= result.totalInvest * 3 || result.bestHitOdds >= 50
            );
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
  }, [program, betUmaSet, courseLayout, result, onRaceFinished]);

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
      <canvas
        ref={canvas3dRef}
        className={`absolute inset-0 w-full h-full ${viewMode === '3D' ? 'block' : 'hidden'}`}
      />
      <canvas
        ref={canvas2dRef}
        className={`absolute inset-0 w-full h-full ${viewMode === '2D' ? 'block' : 'hidden'}`}
      />

      <div
        className={`absolute inset-0 bg-white pointer-events-none z-30 transition-opacity duration-200 ${
          photoFlash ? 'opacity-75' : 'opacity-0'
        }`}
      />

      {/* テレビ中継風トップHUD */}
      <div className="absolute top-3 left-3 right-3 flex flex-col sm:flex-row justify-between items-start gap-2 z-20 pointer-events-none">
        <div className="space-y-2 pointer-events-auto">
          <div className="bg-slate-950/90 border border-amber-400/50 border-l-4 border-l-amber-400 rounded-lg px-3.5 py-2.5 shadow-xl max-w-md">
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
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-300 flex-wrap">
              <span>
                {program.surface} {program.distance}m ({courseLayout.direction}回り / 直線
                {courseLayout.straightM}m / 高低差{courseLayout.heightDiffM}m / {program.trackCond})
              </span>
              <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 font-bold text-[11px]">
                {phaseLabel}
              </span>
              <span className="font-mono font-extrabold text-cyan-300 text-sm">
                {remDistance === 0 ? '🏁 GOAL!' : `残り ${remDistance}m`}
              </span>
            </div>
          </div>

          {/* JRA実コース ミニマップ */}
          <div className="hidden sm:block bg-slate-950/85 border border-amber-400/40 rounded-lg p-1.5 w-[176px] shadow-lg">
            <div className="text-[10px] font-bold text-amber-300 mb-0.5 flex justify-between">
              <span>🏟️ {courseLayout.venue}コース図</span>
              <span className="text-slate-400">{courseLayout.turfType}</span>
            </div>
            <canvas ref={minimapCanvasRef} width={164} height={78} className="w-full h-auto" />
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
            {viewMode === '3D' ? '3D立体中継' : '2D SFC中継'}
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
