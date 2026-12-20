import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  X,
  Glasses,
  RotateCcw,
  Atom as AtomIcon,
  Sparkles,
  CheckCircle2,
  Move3d,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { analytics } from '../services/analytics';
import {
  checkWebXRSupport,
  startWebXRSession,
  formatWebXRError,
  XRRefSpaceType,
} from '../utils/webxr';

const SIM_ID = 'penghasilan-sebatian-kovalen';

type CompoundKey = 'nacl' | 'mgcl2' | 'ch4' | 'co2' | 'n2';

interface StaticElectronSpec {
  shellIndex: number;
  angleRad: number;
  color: string;
}

interface AtomSpec {
  id: string;
  symbol: string;
  x: number;
  y: number;
  z: number;
  completedX?: number;
  completedY?: number;
  color: string;
  electronColor: string;
  shellRadii: number[];
  coreElectrons: number[];
  /** Explicit static outer-shell electrons (e.g., lone pairs or partner electrons) */
  staticOuterAngles: number[];
  /** Hide outermost shell when ion loses all valence electrons (e.g. Na⁺, Mg²⁺) */
  dropOuterShellOnComplete?: boolean;
  ionChargeLabel?: string;
}

interface ElectronTask {
  id: string;
  fromAtomId: string;
  electronColor: string;
  /** Position in world space when transferred/shared */
  targetX: number;
  targetY: number;
  targetZ: number;
  /** Optional partner electron already in the shared pair (for covalent bonds) */
  partnerSharedPos?: [number, number, number];
  partnerColor?: string;
  startOffset: [number, number, number];
}

interface BondingScenario {
  key: CompoundKey;
  title: string;
  formula: string;
  bondType: 'ion' | 'kovalen';
  bondLabel: string;
  atoms: AtomSpec[];
  tasks: ElectronTask[];
  equationText: string;
  explanation: string;
}

// Helper: evenly spaced angles excluding one or more blocked angles
function getOuterAngles(total: number, skipIndices: number[] = [], offset = 0): number[] {
  const res: number[] = [];
  for (let i = 0; i < total; i++) {
    if (!skipIndices.includes(i)) {
      res.push(offset + (i / total) * Math.PI * 2);
    }
  }
  return res;
}

const SCENARIOS: Record<CompoundKey, BondingScenario> = {
  nacl: {
    key: 'nacl',
    title: 'Natrium klorida',
    formula: 'NaCl',
    bondType: 'ion',
    bondLabel: 'Ikatan Ion (Pemindahan Elektron)',
    atoms: [
      {
        id: 'na',
        symbol: 'Na (2.8.1)',
        x: -1.75,
        y: 0,
        z: 0,
        color: '#f59e0b',
        electronColor: '#facc15',
        shellRadii: [0.5, 0.9, 1.32],
        coreElectrons: [2, 8],
        staticOuterAngles: [], // 1 valence electron is the draggable task
        dropOuterShellOnComplete: true,
        ionChargeLabel: '[Na]⁺ (2.8)',
      },
      {
        id: 'cl',
        symbol: 'Cl (2.8.7)',
        x: 1.75,
        y: 0,
        z: 0,
        color: '#10b981',
        electronColor: '#38bdf8',
        shellRadii: [0.5, 0.9, 1.32],
        coreElectrons: [2, 8],
        // Textbook paired 7 valence electrons: Top pair, Right pair, Bottom pair, and 1 on Left (leaving 1 empty slot on Left!)
        staticOuterAngles: [
          Math.PI / 2 - 0.12, Math.PI / 2 + 0.12, // Top pair
          -0.12, 0.12,                             // Right pair
          -Math.PI / 2 - 0.12, -Math.PI / 2 + 0.12, // Bottom pair
          Math.PI - 0.12,                          // Left single (slot at PI + 0.12 is EMPTY!)
        ],
        ionChargeLabel: '[Cl]⁻ (2.8.8)',
      },
    ],
    tasks: [
      {
        id: 'e-na-1',
        fromAtomId: 'na',
        electronColor: '#facc15',
        // Lands EXACTLY in Cl's empty slot at angle (PI + 0.12) on shell r=1.32 around x=1.75
        targetX: 1.75 + Math.cos(Math.PI + 0.12) * 1.32,
        targetY: Math.sin(Math.PI + 0.12) * 1.32,
        targetZ: 0,
        startOffset: [1.32, 0, 0],
      },
    ],
    equationText: 'Na (2.8.1) → Na⁺ (2.8) + e⁻   |   Cl (2.8.7) + e⁻ → Cl⁻ (2.8.8)',
    explanation:
      'Atom Na (2.8.1) mendermakan 1 elektron valens ke ruang kosong pada petala luar atom Cl (2.8.7) untuk membentuk ion Na⁺ dan Cl⁻ (tiada pertindihan petala).',
  },
  mgcl2: {
    key: 'mgcl2',
    title: 'Magnesium klorida',
    formula: 'MgCl₂',
    bondType: 'ion',
    bondLabel: 'Ikatan Ion (Pemindahan Elektron)',
    atoms: [
      {
        id: 'cl1',
        symbol: 'Cl (2.8.7)',
        x: -2.85,
        y: 0,
        z: 0,
        color: '#10b981',
        electronColor: '#38bdf8',
        shellRadii: [0.46, 0.82, 1.2],
        coreElectrons: [2, 8],
        // Paired 7 valence electrons, leaving 1 empty slot on Right (facing Mg)
        staticOuterAngles: [
          Math.PI / 2 - 0.12, Math.PI / 2 + 0.12,
          Math.PI - 0.12, Math.PI + 0.12,
          -Math.PI / 2 - 0.12, -Math.PI / 2 + 0.12,
          -0.12, // Right single (slot at +0.12 is EMPTY!)
        ],
        ionChargeLabel: '[Cl]⁻ (2.8.8)',
      },
      {
        id: 'mg',
        symbol: 'Mg (2.8.2)',
        x: 0,
        y: 0,
        z: 0,
        color: '#f97316',
        electronColor: '#facc15',
        shellRadii: [0.46, 0.82, 1.2],
        coreElectrons: [2, 8],
        staticOuterAngles: [], // 2 valence electrons are draggable tasks
        dropOuterShellOnComplete: true,
        ionChargeLabel: '[Mg]²⁺ (2.8)',
      },
      {
        id: 'cl2',
        symbol: 'Cl (2.8.7)',
        x: 2.85,
        y: 0,
        z: 0,
        color: '#10b981',
        electronColor: '#38bdf8',
        shellRadii: [0.46, 0.82, 1.2],
        coreElectrons: [2, 8],
        // Paired 7 valence electrons, leaving 1 empty slot on Left (facing Mg)
        staticOuterAngles: [
          Math.PI / 2 - 0.12, Math.PI / 2 + 0.12,
          -0.12, 0.12,
          -Math.PI / 2 - 0.12, -Math.PI / 2 + 0.12,
          Math.PI - 0.12, // Left single (slot at PI + 0.12 is EMPTY!)
        ],
        ionChargeLabel: '[Cl]⁻ (2.8.8)',
      },
    ],
    tasks: [
      {
        id: 'e-mg-1',
        fromAtomId: 'mg',
        electronColor: '#facc15',
        // Lands in cl1's empty slot at angle (+0.12) on shell r=1.20 around x=-2.85
        targetX: -2.85 + Math.cos(0.12) * 1.2,
        targetY: Math.sin(0.12) * 1.2,
        targetZ: 0,
        startOffset: [-1.2, 0, 0],
      },
      {
        id: 'e-mg-2',
        fromAtomId: 'mg',
        electronColor: '#facc15',
        // Lands in cl2's empty slot at angle (PI + 0.12) on shell r=1.20 around x=+2.85
        targetX: 2.85 + Math.cos(Math.PI + 0.12) * 1.2,
        targetY: Math.sin(Math.PI + 0.12) * 1.2,
        targetZ: 0,
        startOffset: [1.2, 0, 0],
      },
    ],
    equationText: 'Mg (2.8.2) → Mg²⁺ (2.8) + 2e⁻   |   2Cl (2.8.7) + 2e⁻ → 2Cl⁻ (2.8.8)',
    explanation:
      'Atom Mg (2.8.2) mendermakan 2 elektron valens ke ruang kosong pada setiap atom Cl (2.8.7) membentuk ion Mg²⁺ dan dua ion Cl⁻ tanpa pertindihan petala.',
  },
  ch4: {
    key: 'ch4',
    title: 'Metana',
    formula: 'CH₄',
    bondType: 'kovalen',
    bondLabel: 'Ikatan Kovalen Tunggal (Perkongsian Elektron)',
    atoms: [
      {
        id: 'c',
        symbol: 'C (2.4)',
        x: 0,
        y: 0,
        z: 0,
        color: '#334155',
        electronColor: '#facc15',
        shellRadii: [0.5, 1.15],
        coreElectrons: [2],
        staticOuterAngles: [Math.PI / 2, 0, -Math.PI / 2, Math.PI],
        ionChargeLabel: 'C (Oktet)',
      },
      {
        id: 'h1',
        symbol: 'H (1)',
        x: 0,
        y: 2.45,
        z: 0,
        completedX: 0,
        completedY: 1.62,
        color: '#94a3b8',
        electronColor: '#38bdf8',
        shellRadii: [0.72],
        coreElectrons: [],
        staticOuterAngles: [],
        ionChargeLabel: 'H (Duplet)',
      },
      {
        id: 'h2',
        symbol: 'H (1)',
        x: 2.45,
        y: 0,
        z: 0,
        completedX: 1.62,
        completedY: 0,
        color: '#94a3b8',
        electronColor: '#38bdf8',
        shellRadii: [0.72],
        coreElectrons: [],
        staticOuterAngles: [],
        ionChargeLabel: 'H (Duplet)',
      },
      {
        id: 'h3',
        symbol: 'H (1)',
        x: 0,
        y: -2.45,
        z: 0,
        completedX: 0,
        completedY: -1.62,
        color: '#94a3b8',
        electronColor: '#38bdf8',
        shellRadii: [0.72],
        coreElectrons: [],
        staticOuterAngles: [],
        ionChargeLabel: 'H (Duplet)',
      },
      {
        id: 'h4',
        symbol: 'H (1)',
        x: -2.45,
        y: 0,
        z: 0,
        completedX: -1.62,
        completedY: 0,
        color: '#94a3b8',
        electronColor: '#38bdf8',
        shellRadii: [0.72],
        coreElectrons: [],
        staticOuterAngles: [],
        ionChargeLabel: 'H (Duplet)',
      },
    ],
    // Atoms start separated; once electrons are shared, shells overlap and pairs sit inside overlap lens!
    tasks: [
      {
        id: 'e-ch-1',
        fromAtomId: 'h1',
        electronColor: '#38bdf8',
        targetX: 0.14,
        targetY: 1.03,
        targetZ: 0,
        startOffset: [0, -0.72, 0],
      },
      {
        id: 'e-ch-2',
        fromAtomId: 'h2',
        electronColor: '#38bdf8',
        targetX: 1.03,
        targetY: 0.14,
        targetZ: 0,
        startOffset: [-0.72, 0, 0],
      },
      {
        id: 'e-ch-3',
        fromAtomId: 'h3',
        electronColor: '#38bdf8',
        targetX: -0.14,
        targetY: -1.03,
        targetZ: 0,
        startOffset: [0, 0.72, 0],
      },
      {
        id: 'e-ch-4',
        fromAtomId: 'h4',
        electronColor: '#38bdf8',
        targetX: -1.03,
        targetY: -0.14,
        targetZ: 0,
        startOffset: [0.72, 0, 0],
      },
    ],
    equationText: 'C (2.4) + 4H (1)  ⇒  CH₄ (4 pasangan elektron berkongsi)',
    explanation:
      'Setiap atom H berkongsi 1 elektron (biru) dengan 1 elektron atom C (kuning); petala luar bertindih membentuk 4 ikatan kovalen tunggal.',
  },
  co2: {
    key: 'co2',
    title: 'Karbon dioksida',
    formula: 'CO₂',
    bondType: 'kovalen',
    bondLabel: 'Ikatan Kovalen Ganda Dua (Perkongsian Elektron)',
    atoms: [
      {
        id: 'o1',
        symbol: 'O (2.6)',
        x: -2.85,
        y: 0,
        z: 0,
        completedX: -1.78,
        completedY: 0,
        color: '#ef4444',
        electronColor: '#38bdf8',
        shellRadii: [0.5, 1.15],
        coreElectrons: [2],
        staticOuterAngles: [Math.PI * 0.65, Math.PI * 0.88, Math.PI * 1.12, Math.PI * 1.35],
        ionChargeLabel: 'O (Oktet)',
      },
      {
        id: 'c',
        symbol: 'C (2.4)',
        x: 0,
        y: 0,
        z: 0,
        color: '#334155',
        electronColor: '#facc15',
        shellRadii: [0.5, 1.15],
        coreElectrons: [2],
        staticOuterAngles: [Math.PI - 0.22, Math.PI + 0.22, -0.22, 0.22],
        ionChargeLabel: 'C (Oktet)',
      },
      {
        id: 'o2',
        symbol: 'O (2.6)',
        x: 2.85,
        y: 0,
        z: 0,
        completedX: 1.78,
        completedY: 0,
        color: '#ef4444',
        electronColor: '#38bdf8',
        shellRadii: [0.5, 1.15],
        coreElectrons: [2],
        staticOuterAngles: [-0.35 * Math.PI, -0.12 * Math.PI, 0.12 * Math.PI, 0.35 * Math.PI],
        ionChargeLabel: 'O (Oktet)',
      },
    ],
    // O1 & O2 start separated at ±2.85; when shared, they overlap at ±1.78 with 2 pairs in each lens!
    tasks: [
      {
        id: 'e-co-1',
        fromAtomId: 'o1',
        electronColor: '#38bdf8',
        targetX: -0.92,
        targetY: 0.28,
        targetZ: 0,
        startOffset: [1.12, 0.25, 0],
      },
      {
        id: 'e-co-2',
        fromAtomId: 'o1',
        electronColor: '#38bdf8',
        targetX: -0.92,
        targetY: -0.28,
        targetZ: 0,
        startOffset: [1.12, -0.25, 0],
      },
      {
        id: 'e-co-3',
        fromAtomId: 'o2',
        electronColor: '#38bdf8',
        targetX: 0.92,
        targetY: 0.28,
        targetZ: 0,
        startOffset: [-1.12, 0.25, 0],
      },
      {
        id: 'e-co-4',
        fromAtomId: 'o2',
        electronColor: '#38bdf8',
        targetX: 0.92,
        targetY: -0.28,
        targetZ: 0,
        startOffset: [-1.12, -0.25, 0],
      },
    ],
    equationText: 'O═C═O  (2 pasang elektron berkongsi di setiap sisi)',
    explanation:
      'Atom C dan dua atom O mendekat serta menindihkan petala luar untuk berkongsi 2 pasang elektron (4 elektron) pada setiap ikatan ganda dua.',
  },
  n2: {
    key: 'n2',
    title: 'Gas Nitrogen',
    formula: 'N₂',
    bondType: 'kovalen',
    bondLabel: 'Ikatan Kovalen Ganda Tiga (Perkongsian Elektron)',
    atoms: [
      {
        id: 'n1',
        symbol: 'N (2.5)',
        x: -1.75,
        y: 0,
        z: 0,
        completedX: -0.92,
        completedY: 0,
        color: '#2563eb',
        electronColor: '#facc15',
        shellRadii: [0.5, 1.2],
        coreElectrons: [2],
        staticOuterAngles: [Math.PI - 0.3, Math.PI + 0.3],
        ionChargeLabel: 'N (Oktet)',
      },
      {
        id: 'n2',
        symbol: 'N (2.5)',
        x: 1.75,
        y: 0,
        z: 0,
        completedX: 0.92,
        completedY: 0,
        color: '#2563eb',
        electronColor: '#38bdf8',
        shellRadii: [0.5, 1.2],
        coreElectrons: [2],
        // 2 lone pair on right + 3 valence on left facing N1
        staticOuterAngles: [-0.3, 0.3, Math.PI - 0.34, Math.PI, Math.PI + 0.34],
        ionChargeLabel: 'N (Oktet)',
      },
    ],
    // N1 & N2 start separated at ±1.75; when all 3 electrons are shared, they overlap at ±0.92!
    tasks: [
      {
        id: 'e-n-1',
        fromAtomId: 'n1',
        electronColor: '#facc15',
        targetX: -0.14,
        targetY: 0.40,
        targetZ: 0,
        startOffset: [1.14, 0.38, 0],
      },
      {
        id: 'e-n-2',
        fromAtomId: 'n1',
        electronColor: '#facc15',
        targetX: -0.14,
        targetY: 0.0,
        targetZ: 0,
        startOffset: [1.20, 0.0, 0],
      },
      {
        id: 'e-n-3',
        fromAtomId: 'n1',
        electronColor: '#facc15',
        targetX: -0.14,
        targetY: -0.40,
        targetZ: 0,
        startOffset: [1.14, -0.38, 0],
      },
    ],
    equationText: 'N≡N  (3 pasang elektron berkongsi di zon pertindihan)',
    explanation:
      'Dua atom N (2.5) mendekat dan menindihkan petala luar untuk berkongsi 3 pasang elektron (6 elektron di tengah) membentuk ikatan kovalen ganda tiga.',
  },
};

function createNucleusLabelSprite(THREE: any, text: string, bgHex: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 110;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(12, 12, 296, 86, 22);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 55);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.2, 0.42, 1);
  return sprite;
}

function createVRInfoBoardTexture(THREE: any, title: string, eq: string, sub: string, done: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 240;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = done ? '#064e3b' : '#0f172a';
  ctx.fillRect(0, 0, 960, 240);
  ctx.strokeStyle = done ? '#10b981' : '#38bdf8';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 952, 232);

  ctx.fillStyle = done ? '#6ee7b7' : '#38bdf8';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 480, 56);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(eq, 480, 120);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText(sub, 480, 184);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const BondingVRModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [scenarioKey, setScenarioKey] = useState<CompoundKey>('nacl');
  const [completedTaskIds, setCompletedTaskIds] = useState<string[]>([]);
  const [vrStereoMode, setVrStereoMode] = useState<boolean>(false);
  const [webXRSupported, setWebXRSupported] = useState<boolean>(false);
  const [webXRReason, setWebXRReason] = useState<string>('');
  const [webXRActive, setWebXRActive] = useState<boolean>(false);
  const [webXRError, setWebXRError] = useState<string | null>(null);
  const [activeHint, setActiveHint] = useState<string>(
    'Tarik elektron kuning ke slot sasaran biru berkilau'
  );

  const scenario = SCENARIOS[scenarioKey];
  const isComplete = completedTaskIds.length >= scenario.tasks.length;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<any>(null);
  const sceneRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const worldGroupRef = useRef<any>(null);
  const atomGroupsRef = useRef<Map<string, any>>(new Map());
  const electronMeshesRef = useRef<Map<string, any>>(new Map());
  const targetSlotMeshesRef = useRef<Map<string, any>>(new Map());
  const vrBoardMeshRef = useRef<any>(null);
  const threeModRef = useRef<any>(null);

  const orbitRef = useRef<{ theta: number; phi: number; radius: number }>({
    theta: 0,
    phi: 1.42,
    radius: 6.8,
  });
  const isOrbitingRef = useRef<boolean>(false);
  const draggedObjRef = useRef<{
    kind: 'electron' | 'atom';
    id: string;
    obj: any;
    inputSource?: any;
    distance?: number;
  } | null>(null);
  const lastPtrRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const vrStereoRef = useRef<boolean>(vrStereoMode);
  const completedRef = useRef<string[]>(completedTaskIds);
  const scenarioRef = useRef<BondingScenario>(scenario);
  const xrRefSpaceTypeRef = useRef<XRRefSpaceType>('local-floor');
  const completeElectronTaskRef = useRef<(taskId: string) => void>(() => {});
  const rebuildAtomicSceneRef = useRef<() => void>(() => {});

  useEffect(() => {
    vrStereoRef.current = vrStereoMode;
  }, [vrStereoMode]);

  useEffect(() => {
    completedRef.current = completedTaskIds;
  }, [completedTaskIds]);

  useEffect(() => {
    scenarioRef.current = scenario;
  }, [scenario]);

  useEffect(() => {
    if (!isOpen) return;
    setWebXRError(null);
    checkWebXRSupport().then(({ supported, reason }) => {
      setWebXRSupported(supported);
      setWebXRReason(reason || '');
    });
  }, [isOpen]);

  const completeElectronTask = useCallback((taskId: string) => {
    setCompletedTaskIds((prev) => {
      if (prev.includes(taskId)) return prev;
      const next = [...prev, taskId];
      analytics.recordSimulationClick(SIM_ID, 2);
      if (next.length >= scenarioRef.current.tasks.length) {
        confetti({ particleCount: 70, spread: 65, origin: { y: 0.55 } });
      }
      return next;
    });
  }, []);

  const handleSelectScenario = (key: CompoundKey) => {
    setScenarioKey(key);
    setCompletedTaskIds([]);
    setActiveHint(
      SCENARIOS[key].bondType === 'ion'
        ? 'Tarik elektron valens kuning ke slot kosong pada petala luar atom Cl!'
        : 'Tarik elektron valens kuning ke zon pertindihan petala untuk berkongsi pasangan elektron!'
    );
  };

  // Rebuild 3D atomic scene whenever scenario or completed tasks change
  const rebuildAtomicScene = useCallback(() => {
    const THREE = threeModRef.current;
    const world = worldGroupRef.current;
    if (!THREE || !world) return;

    while (world.children.length > 0) {
      const ch = world.children[0];
      world.remove(ch);
      ch.traverse?.((node: any) => {
        if (node.geometry) node.geometry.dispose();
        if (node.material) {
          if (Array.isArray(node.material)) node.material.forEach((m: any) => m.dispose());
          else node.material.dispose();
        }
      });
    }
    atomGroupsRef.current.clear();
    electronMeshesRef.current.clear();
    targetSlotMeshesRef.current.clear();

    const sc = scenario;
    const allDone = completedTaskIds.length >= sc.tasks.length;

    // 1. Build 3D Atoms (Nucleus + Overlapping/Ionic Shells + Exact Core & Valence Electrons)
    for (const atom of sc.atoms) {
      const grp = new THREE.Group();
      const posX = allDone && atom.completedX !== undefined ? atom.completedX : atom.x;
      const posY = allDone && atom.completedY !== undefined ? atom.completedY : atom.y;
      grp.position.set(posX, posY, atom.z);
      grp.userData = { atomId: atom.id };

      // Nucleus sphere
      const nuc = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 28, 24),
        new THREE.MeshStandardMaterial({
          color: atom.color,
          roughness: 0.25,
          metalness: 0.2,
          emissive: allDone ? atom.color : '#000000',
          emissiveIntensity: allDone ? 0.35 : 0,
        })
      );
      nuc.userData = { atomId: atom.id };
      grp.add(nuc);

      // Nucleus Symbol/Charge Sprite placed clearly ABOVE the outermost shell so it never overlaps electrons!
      const outerR = atom.shellRadii[atom.shellRadii.length - 1];
      const lblText = allDone && atom.ionChargeLabel ? atom.ionChargeLabel : atom.symbol;
      const sprite = createNucleusLabelSprite(THREE, lblText, atom.color);
      sprite.position.set(0, outerR + 0.38, 0);
      grp.add(sprite);

      // Concentric 3D Shell Rings
      atom.shellRadii.forEach((r, sIdx) => {
        const isOuter = sIdx === atom.shellRadii.length - 1;
        // When Na+ / Mg2+ loses its outer valence electrons, drop the empty 3rd shell (KSSM textbook!)
        if (isOuter && allDone && atom.dropOuterShellOnComplete) {
          return;
        }
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, isOuter ? 0.024 : 0.012, 12, 64),
          new THREE.MeshBasicMaterial({
            color: isOuter ? (allDone ? '#10b981' : '#38bdf8') : '#475569',
            transparent: true,
            opacity: isOuter ? 0.9 : 0.45,
          })
        );
        ring.userData = { atomId: atom.id };
        grp.add(ring);

        // Inner core electrons
        const count = atom.coreElectrons[sIdx] || 0;
        for (let e = 0; e < count; e++) {
          const ang = (e / count) * Math.PI * 2;
          const eMesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 12, 12),
            new THREE.MeshBasicMaterial({ color: '#94a3b8' })
          );
          eMesh.position.set(Math.cos(ang) * r, Math.sin(ang) * r, 0);
          grp.add(eMesh);
        }
      });

      // Static outer-shell electrons (with atom's distinct Dot/Cross color)
      for (const ang of atom.staticOuterAngles) {
        const eMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.088, 16, 16),
          new THREE.MeshStandardMaterial({
            color: atom.electronColor,
            emissive: atom.electronColor,
            emissiveIntensity: 0.45,
          })
        );
        eMesh.position.set(Math.cos(ang) * outerR, Math.sin(ang) * outerR, 0);
        grp.add(eMesh);
      }

      world.add(grp);
      atomGroupsRef.current.set(atom.id, grp);
    }

    // 2. Build Interactive Draggable Valence Electrons & Covalent Partner Electrons in Overlap Zone
    for (const task of sc.tasks) {
      const isTaskDone = completedTaskIds.includes(task.id);
      const fromAtom = sc.atoms.find((a) => a.id === task.fromAtomId)!;

      // Partner shared electron (for Covalent dot-and-cross pairs in overlap zone!)
      if (task.partnerSharedPos) {
        const partnerMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.095, 18, 18),
          new THREE.MeshStandardMaterial({
            color: task.partnerColor || '#facc15',
            emissive: task.partnerColor || '#eab308',
            emissiveIntensity: 0.6,
          })
        );
        partnerMesh.position.set(...task.partnerSharedPos);
        world.add(partnerMesh);
      }

      // Target Drop Slot (pulsing cyan ring)
      const slotMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.028, 12, 32),
        new THREE.MeshBasicMaterial({
          color: isTaskDone ? '#10b981' : '#22d3ee',
          transparent: true,
          opacity: isTaskDone ? 0.3 : 0.9,
        })
      );
      slotMesh.position.set(task.targetX, task.targetY, task.targetZ);
      slotMesh.userData = { taskId: task.id };
      world.add(slotMesh);
      targetSlotMeshesRef.current.set(task.id, slotMesh);

      // Draggable Glowing Electron Sphere
      const eMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.125, 24, 24),
        new THREE.MeshStandardMaterial({
          color: task.electronColor,
          emissive: task.electronColor,
          emissiveIntensity: 0.8,
          roughness: 0.15,
        })
      );

      if (isTaskDone) {
        eMesh.position.set(task.targetX, task.targetY, task.targetZ);
      } else {
        eMesh.position.set(
          fromAtom.x + task.startOffset[0],
          fromAtom.y + task.startOffset[1],
          fromAtom.z + task.startOffset[2]
        );
      }
      eMesh.userData = {
        electronTaskId: task.id,
        homeX: eMesh.position.x,
        homeY: eMesh.position.y,
        homeZ: eMesh.position.z,
      };
      world.add(eMesh);
      electronMeshesRef.current.set(task.id, eMesh);
    }

    // Update VR Floating Info Board
    if (vrBoardMeshRef.current) {
      const oldMat = vrBoardMeshRef.current.material;
      const title = allDone
        ? `✓ Terbentuk: ${sc.title} (${sc.formula})`
        : `${sc.title} (${sc.formula}) · ${sc.bondLabel}`;
      const sub = allDone
        ? sc.explanation.slice(0, 76)
        : 'Tarik elektron kuning ke slot sasaran berkilau untuk membentuk ikatan';
      const tex = createVRInfoBoardTexture(THREE, title, sc.equationText, sub, allDone);
      vrBoardMeshRef.current.material = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      if (oldMat?.map) oldMat.map.dispose();
      if (oldMat) oldMat.dispose();
    }
  }, [scenario, completedTaskIds]);

  // Initialize Three.js + WebXR Quantum Atomic Space
  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    let removeResize: (() => void) | null = null;
    let resizeRaf = 0;

    const initThree = async () => {
      const container = containerRef.current;
      if (!container) return;

      const THREE = await import('three');
      const { XRHandModelFactory } = await import('three/examples/jsm/webxr/XRHandModelFactory.js');
      if (!mounted) return;
      threeModRef.current = THREE;

      const width = container.clientWidth || 640;
      const height = container.clientHeight || 440;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#030712');
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 100);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      renderer.xr.enabled = true;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(width, height);
      rendererRef.current = renderer;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      scene.add(new THREE.AmbientLight('#e2e8f0', 0.95));
      const keyLight = new THREE.DirectionalLight('#ffffff', 1.4);
      keyLight.position.set(5, 8, 6);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight('#38bdf8', 0.8);
      rimLight.position.set(-5, -4, -4);
      scene.add(rimLight);

      const pCount = 240;
      const pGeo = new THREE.BufferGeometry();
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pPos[i * 3] = (Math.random() - 0.5) * 18;
        pPos[i * 3 + 1] = (Math.random() - 0.5) * 12;
        pPos[i * 3 + 2] = (Math.random() - 0.5) * 16;
      }
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const particles = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({ color: '#38bdf8', size: 0.055, transparent: true, opacity: 0.5 })
      );
      scene.add(particles);

      const worldGroup = new THREE.Group();
      scene.add(worldGroup);
      worldGroupRef.current = worldGroup;

      const boardTex = createVRInfoBoardTexture(
        THREE,
        'Ruang Atomik VR: Ikatan Kimia',
        'Na → Na⁺ + e⁻ | Cl + e⁻ → Cl⁻',
        'Tarik elektron kuning ke slot sasaran berkilau',
        false
      );
      const vrBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 0.95),
        new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide })
      );
      vrBoard.position.set(0, 2.35, -2.5);
      vrBoard.visible = false;
      scene.add(vrBoard);
      vrBoardMeshRef.current = vrBoard;

      const raycaster = new THREE.Raycaster();
      const tempMatrix = new THREE.Matrix4();
      const handModelFactory = new XRHandModelFactory();

      for (let i = 0; i < 2; i++) {
        const controller = renderer.xr.getController(i);
        controller.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, 0, -4),
            ]),
            new THREE.LineBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.85 })
          )
        );
        const reticle = new THREE.Mesh(
          new THREE.SphereGeometry(0.016, 10, 10),
          new THREE.MeshBasicMaterial({ color: '#38bdf8' })
        );
        reticle.position.set(0, 0, -1.65);
        controller.add(reticle);
        scene.add(controller);

        const grabController = () => {
          tempMatrix.identity().extractRotation(controller.matrixWorld);
          raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
          raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);

          const eList = Array.from(electronMeshesRef.current.values());
          const eHits = raycaster.intersectObjects(eList, false);
          if (eHits.length > 0) {
            const tid = eHits[0].object.userData.electronTaskId;
            if (!completedRef.current.includes(tid)) {
              draggedObjRef.current = {
                kind: 'electron',
                id: tid,
                obj: eHits[0].object,
                inputSource: controller,
                distance: eHits[0].distance,
              };
              return;
            }
          }

          // Forgiving ray-to-sphere proximity check for small electron targets in VR
          let bestElectron: { id: string; obj: any; dist: number } | null = null;
          let bestRaySq = 0.18 * 0.18;
          const eWorldPos = new THREE.Vector3();
          electronMeshesRef.current.forEach((mesh, tid) => {
            if (completedRef.current.includes(tid)) return;
            mesh.getWorldPosition(eWorldPos);
            const sq = raycaster.ray.distanceSqToPoint(eWorldPos);
            if (sq < bestRaySq) {
              bestRaySq = sq;
              bestElectron = {
                id: tid,
                obj: mesh,
                dist: raycaster.ray.origin.distanceTo(eWorldPos),
              };
            }
          });
          if (bestElectron) {
            const picked = bestElectron as { id: string; obj: any; dist: number };
            draggedObjRef.current = {
              kind: 'electron',
              id: picked.id,
              obj: picked.obj,
              inputSource: controller,
              distance: picked.dist,
            };
            return;
          }

          const aList = Array.from(atomGroupsRef.current.values());
          const aHits = raycaster.intersectObjects(aList, true);
          if (aHits.length > 0) {
            const aid = aHits[0].object.userData?.atomId;
            const grp = aid ? atomGroupsRef.current.get(aid) : null;
            if (grp) {
              draggedObjRef.current = {
                kind: 'atom',
                id: aid,
                obj: grp,
                inputSource: controller,
                distance: aHits[0].distance,
              };
            }
          }
        };

        const releaseController = () => {
          if (draggedObjRef.current && draggedObjRef.current.inputSource === controller) {
            const { kind, id, obj } = draggedObjRef.current;
            if (kind === 'electron' && !completedRef.current.includes(id)) {
              obj.position.set(obj.userData.homeX, obj.userData.homeY, obj.userData.homeZ);
            }
            draggedObjRef.current = null;
          }
        };

        controller.addEventListener('selectstart', grabController);
        controller.addEventListener('squeezestart', grabController);
        controller.addEventListener('selectend', releaseController);
        controller.addEventListener('squeezeend', releaseController);

        const hand = renderer.xr.getHand(i);
        hand.add(handModelFactory.createHandModel(hand, 'spheres'));
        scene.add(hand);

        hand.addEventListener('pinchstart', () => {
          const indexTip = (hand as any).joints?.['index-finger-tip'];
          if (!indexTip) return;
          const tipPos = new THREE.Vector3();
          indexTip.getWorldPosition(tipPos);

          let closestE: { id: string; obj: any } | null = null;
          let minD = 0.4;
          electronMeshesRef.current.forEach((mesh, id) => {
            if (completedRef.current.includes(id)) return;
            const mPos = new THREE.Vector3();
            mesh.getWorldPosition(mPos);
            const d = tipPos.distanceTo(mPos);
            if (d < minD) {
              minD = d;
              closestE = { id, obj: mesh };
            }
          });
          if (closestE) {
            const picked = closestE as { id: string; obj: any };
            draggedObjRef.current = {
              kind: 'electron',
              id: picked.id,
              obj: picked.obj,
              inputSource: indexTip,
              distance: 0,
            };
          }
        });

        hand.addEventListener('pinchend', () => {
          if (draggedObjRef.current) {
            const { kind, id, obj } = draggedObjRef.current;
            if (kind === 'electron' && !completedRef.current.includes(id)) {
              obj.position.set(obj.userData.homeX, obj.userData.homeY, obj.userData.homeZ);
            }
            draggedObjRef.current = null;
          }
        });
      }

      rebuildAtomicSceneRef.current();

      const handleResize = () => {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
          if (!container || !rendererRef.current || !cameraRef.current) return;
          if (rendererRef.current.xr?.isPresenting) return;
          const w = container.clientWidth || 640;
          const h = container.clientHeight || 440;
          cameraRef.current.aspect = w / h;
          cameraRef.current.updateProjectionMatrix();
          rendererRef.current.setSize(w, h);
        });
      };
      window.addEventListener('resize', handleResize);
      removeResize = () => window.removeEventListener('resize', handleResize);

      renderer.setAnimationLoop((timeMs: number) => {
        if (!mounted) return;
        const inXR = renderer.xr.isPresenting;

        particles.rotation.y = timeMs * 0.00005;

        if (vrBoardMeshRef.current) {
          vrBoardMeshRef.current.visible = inXR;
          if (inXR) {
            const yOffset = xrRefSpaceTypeRef.current === 'local' ? 0.95 : 2.35;
            vrBoardMeshRef.current.position.set(0, yOffset, -2.5);
          }
        }
        if (inXR) {
          const yWorld = xrRefSpaceTypeRef.current === 'local' ? 0.0 : 1.35;
          worldGroup.position.set(0, yWorld, -1.65);
          worldGroup.scale.setScalar(0.55);
        } else {
          worldGroup.position.set(0, 0, 0);
          worldGroup.scale.setScalar(1);
        }

        const pulse = 0.85 + Math.sin(timeMs * 0.006) * 0.2;
        targetSlotMeshesRef.current.forEach((slot) => {
          slot.scale.setScalar(pulse);
        });

        if (draggedObjRef.current && draggedObjRef.current.inputSource) {
          const { kind, id, obj, inputSource, distance } = draggedObjRef.current;
          const worldTarget = new THREE.Vector3();
          if (distance && distance > 0) {
            tempMatrix.identity().extractRotation(inputSource.matrixWorld);
            const origin = new THREE.Vector3().setFromMatrixPosition(inputSource.matrixWorld);
            const dir = new THREE.Vector3(0, 0, -1).applyMatrix4(tempMatrix);
            worldTarget.copy(origin).addScaledVector(dir, distance);
          } else {
            inputSource.getWorldPosition(worldTarget);
          }
          worldGroup.worldToLocal(worldTarget);
          obj.position.copy(worldTarget);

          if (kind === 'electron') {
            const slot = targetSlotMeshesRef.current.get(id);
            if (slot && obj.position.distanceTo(slot.position) < 0.65) {
              completeElectronTaskRef.current(id);
              draggedObjRef.current = null;
            }
          }
        }

        if (!inXR) {
          const { theta, phi, radius } = orbitRef.current;
          camera.position.x = radius * Math.sin(phi) * Math.sin(theta);
          camera.position.y = radius * Math.cos(phi);
          camera.position.z = radius * Math.sin(phi) * Math.cos(theta);
          camera.lookAt(0, 0, 0);
        }

        if (vrStereoRef.current && !inXR) {
          const w = renderer.domElement.clientWidth || 640;
          const h = renderer.domElement.clientHeight || 440;
          renderer.setScissorTest(true);
          const eyeOffset = 0.14;
          const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
          const origPos = camera.position.clone();

          camera.aspect = (w * 0.5) / h;
          camera.updateProjectionMatrix();
          camera.position.copy(origPos).addScaledVector(rightVec, -eyeOffset);
          renderer.setViewport(0, 0, w * 0.5, h);
          renderer.setScissor(0, 0, w * 0.5, h);
          renderer.render(scene, camera);

          camera.position.copy(origPos).addScaledVector(rightVec, eyeOffset);
          renderer.setViewport(w * 0.5, 0, w * 0.5, h);
          renderer.setScissor(w * 0.5, 0, w * 0.5, h);
          renderer.render(scene, camera);

          camera.position.copy(origPos);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setScissorTest(false);
        } else {
          renderer.render(scene, camera);
        }
      });

    };

    initThree();

    return () => {
      mounted = false;
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      removeResize?.();
      if (rendererRef.current) {
        const activeSession = rendererRef.current.xr?.getSession?.();
        if (activeSession) activeSession.end().catch(() => {});
        rendererRef.current.setAnimationLoop(null);
        rendererRef.current.dispose();
        rendererRef.current = null;
      }
    };
  }, [isOpen]);

  useEffect(() => {
    completeElectronTaskRef.current = completeElectronTask;
  }, [completeElectronTask]);

  useEffect(() => {
    rebuildAtomicSceneRef.current = rebuildAtomicScene;
    rebuildAtomicScene();
  }, [rebuildAtomicScene]);

  const handleEnterWebXR = async () => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    setWebXRError(null);
    try {
      if (webXRActive) {
        const session = renderer.xr.getSession();
        if (session) await session.end();
        setWebXRActive(false);
        return;
      }
      const { session, referenceSpaceType } = await startWebXRSession(renderer);
      xrRefSpaceTypeRef.current = referenceSpaceType;
      session.addEventListener('end', () => setWebXRActive(false));
      setWebXRActive(true);
      analytics.recordSimulationClick(SIM_ID, 3);
    } catch (err) {
      setWebXRActive(false);
      setWebXRError(formatWebXRError(err));
    }
  };

  const handlePointerDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const THREE = threeModRef.current;
    const camera = cameraRef.current;
    const container = containerRef.current;
    if (!THREE || !camera || !container) return;

    const rect = container.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera);

    const eList = Array.from(electronMeshesRef.current.values());
    const eHits = raycaster.intersectObjects(eList, false);
    if (eHits.length > 0) {
      const tid = eHits[0].object.userData.electronTaskId;
      if (!completedTaskIds.includes(tid)) {
        draggedObjRef.current = { kind: 'electron', id: tid, obj: eHits[0].object };
        setActiveHint('Seret elektron ke bulatan sasaran biru berkilau!');
        return;
      }
    }

    const aList = Array.from(atomGroupsRef.current.values());
    const aHits = raycaster.intersectObjects(aList, true);
    if (aHits.length > 0) {
      const aid = aHits[0].object.userData?.atomId;
      const grp = aid ? atomGroupsRef.current.get(aid) : null;
      if (grp) {
        draggedObjRef.current = { kind: 'atom', id: aid, obj: grp };
        return;
      }
    }

    isOrbitingRef.current = true;
    lastPtrRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const THREE = threeModRef.current;
    const camera = cameraRef.current;
    const container = containerRef.current;

    if (draggedObjRef.current && THREE && camera && container) {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      const targetPt = new THREE.Vector3();
      raycaster.ray.intersectPlane(planeZ, targetPt);

      const { kind, id, obj } = draggedObjRef.current;
      obj.position.set(
        Math.max(-4.5, Math.min(4.5, targetPt.x)),
        Math.max(-3.0, Math.min(3.0, targetPt.y)),
        0
      );

      if (kind === 'electron') {
        const slot = targetSlotMeshesRef.current.get(id);
        if (slot && obj.position.distanceTo(slot.position) < 0.65) {
          completeElectronTask(id);
          draggedObjRef.current = null;
        }
      }
      return;
    }

    if (isOrbitingRef.current) {
      const dx = e.clientX - lastPtrRef.current.x;
      const dy = e.clientY - lastPtrRef.current.y;
      lastPtrRef.current = { x: e.clientX, y: e.clientY };
      orbitRef.current.theta -= dx * 0.008;
      orbitRef.current.phi = Math.max(0.25, Math.min(2.8, orbitRef.current.phi - dy * 0.008));
    }
  };

  const handlePointerUp = () => {
    if (draggedObjRef.current) {
      const { kind, id, obj } = draggedObjRef.current;
      if (kind === 'electron' && !completedTaskIds.includes(id)) {
        obj.position.set(obj.userData.homeX, obj.userData.homeY, obj.userData.homeZ);
      }
      draggedObjRef.current = null;
    }
    isOrbitingRef.current = false;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-6xl max-h-[95vh] bg-slate-900 border border-slate-700/80 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col text-slate-100">
        {/* Top Bar */}
        <div className="px-4 sm:px-6 py-3 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-cyan-500 flex items-center justify-center shadow-lg">
              <AtomIcon className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-bold text-sm sm:text-base text-white">
                  Ruang Atomik VR: Pemindahan & Perkongsian Elektron
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30">
                  FORMAT BUKU TEKS KSSM
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Pertindihan petala & pasangan elektron berkongsi mengikut rajah rasmi buku teks Kimia KSSM
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleEnterWebXR}
              disabled={!webXRSupported && !webXRActive}
              title={
                webXRSupported
                  ? 'Lancarkan mod VR penuh (Pico Browser, Meta Quest, WebXR)'
                  : webXRReason || 'WebXR hanya tersedia pada pelayar VR (Pico / Quest)'
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md transition ${
                webXRSupported || webXRActive
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white cursor-pointer hover:brightness-110'
                  : 'bg-slate-800/80 text-slate-400 border border-slate-700 cursor-not-allowed'
              }`}
            >
              <Glasses className="w-3.5 h-3.5" />
              <span>{webXRActive ? 'Keluar VR' : 'Masuk VR (Pico / Headset)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setVrStereoMode((v) => !v)}
              title="Mod Stereo Cardboard (Skrin belah dua untuk telefon)"
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                vrStereoMode
                  ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <Glasses className="w-3.5 h-3.5" />
              <span>{vrStereoMode ? 'Stereo Aktif' : 'Mod Stereo'}</span>
            </button>

            <button
              type="button"
              onClick={() => setCompletedTaskIds([])}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Set Semula</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-rose-600/80 border border-slate-700 flex items-center justify-center text-slate-300 hover:text-white transition cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {webXRError && (
          <div className="px-4 sm:px-6 py-2 bg-rose-950/90 border-b border-rose-700/60 text-rose-200 text-xs flex items-center justify-between gap-2">
            <span>{webXRError}</span>
            <button
              type="button"
              onClick={() => setWebXRError(null)}
              className="text-rose-300 hover:text-white font-bold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* 5 Compound Selector Strip */}
        <div className="px-4 sm:px-6 py-2 bg-slate-900/70 border-b border-slate-800 flex flex-wrap items-center gap-2">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
            Ikatan Ion:
          </span>
          {(['nacl', 'mgcl2'] as CompoundKey[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => handleSelectScenario(k)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                scenarioKey === k
                  ? 'bg-amber-600 text-white border-amber-400'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {SCENARIOS[k].formula} · {SCENARIOS[k].title}
            </button>
          ))}

          <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 ml-2">
            Ikatan Kovalen:
          </span>
          {(['ch4', 'co2', 'n2'] as CompoundKey[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => handleSelectScenario(k)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                scenarioKey === k
                  ? 'bg-cyan-600 text-white border-cyan-400'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {SCENARIOS[k].formula} · {SCENARIOS[k].title}
            </button>
          ))}
        </div>

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT 8 COLS: 3D Atomic Space */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            <div className="relative rounded-2xl bg-slate-950 border border-slate-700/80 overflow-hidden min-h-[380px] sm:min-h-[440px]">
              {/* Top HUD */}
              <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                <div className="bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">
                    {scenario.bondLabel}
                  </div>
                  <div className="text-sm font-extrabold text-white mt-0.5">
                    {scenario.title} ({scenario.formula}) ·{' '}
                    <span className="text-cyan-300">
                      {completedTaskIds.length}/{scenario.tasks.length} elektron{' '}
                      {scenario.bondType === 'ion' ? 'dipindahkan' : 'dikongsikan'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    orbitRef.current = { theta: 0, phi: 1.42, radius: 6.8 };
                  }}
                  className="pointer-events-auto px-2.5 py-1.5 rounded-lg bg-slate-900/85 border border-slate-700 text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Reset Kamera</span>
                </button>
              </div>

              <div
                ref={containerRef}
                onMouseDown={handlePointerDown}
                onMouseMove={handlePointerMove}
                onMouseUp={handlePointerUp}
                onMouseLeave={handlePointerUp}
                onWheel={(e) => {
                  if (e.ctrlKey || e.metaKey) return;
                  e.stopPropagation();
                  orbitRef.current.radius = Math.max(
                    3.5,
                    Math.min(12, orbitRef.current.radius + e.deltaY * 0.005)
                  );
                }}
                className="w-full h-[380px] sm:h-[440px] cursor-grab active:cursor-grabbing"
              />

              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-900/85 border border-slate-700/70 text-[10px] text-slate-200 flex items-center gap-1.5 pointer-events-none whitespace-nowrap">
                <Move3d className="w-3 h-3 text-amber-400" />
                <span>{activeHint}</span>
              </div>
            </div>
          </div>

          {/* RIGHT 4 COLS */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3.5 space-y-2.5 text-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                <span>Cara Berinteraksi di Antara Zarah</span>
              </div>
              <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                <li>
                  <strong>Tarik Elektron Valens:</strong> Pegang elektron pada petala luar dan seret ke{' '}
                  <strong>bulatan sasaran biru berkilau</strong>.
                </li>
                <li>
                  <strong>Pertindihan Petala (Kovalen):</strong> Perhatikan petala luar atom bertindih dan mengandungi pasangan elektron daripada kedua-dua atom (warna kuning & biru).
                </li>
                <li>
                  <strong>Pusing 360°:</strong> Seret ruang latar untuk melihat susunan zarah dari pelbagai sudut.
                </li>
              </ul>

              {!isComplete && (
                <button
                  type="button"
                  onClick={() => setCompletedTaskIds(scenario.tasks.map((t) => t.id))}
                  className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-600 to-cyan-600 hover:from-amber-500 hover:to-cyan-500 text-white text-xs font-bold cursor-pointer"
                >
                  Simulasi Pantas ({scenario.bondType === 'ion' ? 'Pindah Elektron' : 'Kongsi Elektron'})
                </button>
              )}
            </div>

            <div
              className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
                isComplete
                  ? 'bg-emerald-950/45 border-emerald-500/60'
                  : 'bg-slate-800/50 border-slate-700/80'
              }`}
            >
              {isComplete ? (
                <>
                  <div className="flex items-center gap-1.5 text-emerald-300 font-extrabold text-sm">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Sebatian Stabil Terbentuk: {scenario.formula}</span>
                  </div>
                  <div className="bg-slate-900/75 rounded-xl p-2.5 border border-slate-700/60 font-mono text-[11px] text-cyan-200">
                    {scenario.equationText}
                  </div>
                  <p className="text-slate-200 leading-relaxed">{scenario.explanation}</p>
                </>
              ) : (
                <div className="flex items-start gap-2 text-slate-300">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Pindahkan atau kongsikan kesemua <strong>{scenario.tasks.length} elektron valens</strong> untuk melengkapkan pembentukan <strong>{scenario.formula}</strong>.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
