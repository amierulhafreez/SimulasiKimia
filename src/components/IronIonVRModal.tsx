import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  X,
  Glasses,
  RotateCcw,
  Box,
  Sparkles,
  CheckCircle2,
  Move3d,
  FlaskConical,
  RefreshCw,
  ArrowLeftRight,
} from 'lucide-react';
import { analytics } from '../services/analytics';
import {
  checkWebXRSupport,
  startWebXRSession,
  formatWebXRError,
  XRRefSpaceType,
} from '../utils/webxr';

const SIM_ID = 'penukaran-ion-ferum';

type IonState = 'Fe2+' | 'Fe3+';
type ConfirmatoryResult = 'none' | 'naoh-fe2' | 'naoh-fe3' | 'kscn-fe2' | 'kscn-fe3';

interface BenchApparatusDef {
  id: 'br2' | 'kmno4' | 'zn' | 'naoh' | 'kscn';
  label: string;
  formula: string;
  role: 'oxidizing' | 'reducing' | 'confirm';
  kind: 'dropper-bottle' | 'spatula-dish';
  glassTint: string;
  liquidHex: string;
  liquidOpacity: number;
  benchX: number;
  benchZ: number;
  halfOx?: string;
  halfRed?: string;
  overallEq?: string;
  observation?: string;
  explanation?: string;
}

const BENCH_APPARATUS: BenchApparatusDef[] = [
  {
    id: 'br2',
    label: 'Air Bromin',
    formula: 'Br₂(ak)',
    role: 'oxidizing',
    kind: 'dropper-bottle',
    glassTint: '#fed7aa',
    liquidHex: '#c2410c',
    liquidOpacity: 0.88,
    benchX: -2.85,
    benchZ: 0.25,
    halfOx: 'Fe²⁺(ak) → Fe³⁺(ak) + e⁻',
    halfRed: 'Br₂(ak) + 2e⁻ → 2Br⁻(ak)',
    overallEq: '2Fe²⁺(ak) + Br₂(ak) → 2Fe³⁺(ak) + 2Br⁻(ak)',
    observation: 'Warna perang air bromin menyahwarna; larutan hijau muda bertukar menjadi perang (Fe³⁺).',
    explanation: 'Ion Fe²⁺ membebaskan 1 elektron (pengoksidaan) kepada molekul bromin (penurunan).',
  },
  {
    id: 'kmno4',
    label: 'KMnO₄ Berasid',
    formula: 'MnO₄⁻ / H⁺',
    role: 'oxidizing',
    kind: 'dropper-bottle',
    glassTint: '#e9d5ff',
    liquidHex: '#7e22ce',
    liquidOpacity: 0.92,
    benchX: -1.55,
    benchZ: 0.35,
    halfOx: 'Fe²⁺(ak) → Fe³⁺(ak) + e⁻',
    halfRed: 'MnO₄⁻(ak) + 8H⁺(ak) + 5e⁻ → Mn²⁺(ak) + 4H₂O(ce)',
    overallEq: 'MnO₄⁻(ak) + 5Fe²⁺(ak) + 8H⁺(ak) → Mn²⁺(ak) + 5Fe³⁺(ak) + 4H₂O(ce)',
    observation: 'Warna ungu KMnO₄ berasid menyahwarna; larutan hijau muda bertukar menjadi perang (Fe³⁺).',
    explanation: 'Lima ion Fe²⁺ membebaskan elektron kepada satu ion MnO₄⁻ dalam medium berasid.',
  },
  {
    id: 'zn',
    label: 'Serbuk Zink',
    formula: 'Zn(p)',
    role: 'reducing',
    kind: 'spatula-dish',
    glassTint: '#e2e8f0',
    liquidHex: '#94a3b8',
    liquidOpacity: 1.0,
    benchX: 1.55,
    benchZ: 0.35,
    halfOx: 'Zn(p) → Zn²⁺(ak) + 2e⁻',
    halfRed: 'Fe³⁺(ak) + e⁻ → Fe²⁺(ak)',
    overallEq: 'Zn(p) + 2Fe³⁺(ak) → Zn²⁺(ak) + 2Fe²⁺(ak)',
    observation: 'Serbuk zink kelabu melarut; larutan perang (Fe³⁺) bertukar menjadi hijau muda (Fe²⁺).',
    explanation: 'Atom zink membebaskan 2 elektron (pengoksidaan) kepada ion Fe³⁺ (penurunan).',
  },
  {
    id: 'naoh',
    label: 'Natrium Hidroksida',
    formula: 'NaOH(ak)',
    role: 'confirm',
    kind: 'dropper-bottle',
    glassTint: '#e0f2fe',
    liquidHex: '#bae6fd',
    liquidOpacity: 0.42,
    benchX: 2.75,
    benchZ: 0.25,
  },
  {
    id: 'kscn',
    label: 'Kalium Tiosianat',
    formula: 'KSCN(ak)',
    role: 'confirm',
    kind: 'dropper-bottle',
    glassTint: '#ffe4e6',
    liquidHex: '#fecdd3',
    liquidOpacity: 0.42,
    benchX: 3.9,
    benchZ: 0.15,
  },
];

// Helper: wrap text cleanly inside CanvasTexture so nothing ever clips!
function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  let line = '';
  let currY = y;
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, currY);
      line = words[n] + ' ';
      currY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line.trim()) ctx.fillText(line.trim(), x, currY);
}

function createLabBoardTexture(
  THREE: any,
  title: string,
  equation: string,
  observation: string,
  bgHex = '#0f172a',
  borderHex = '#38bdf8'
) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 280;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 280);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 1016, 272);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 512, 54);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(equation, 512, 114);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '500 24px system-ui, -apple-system, sans-serif';
  drawWrappedText(ctx, observation, 512, 174, 920, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createStandingPlaqueTexture(
  THREE: any,
  formula: string,
  label: string,
  accentHex: string
) {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 140;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 360, 140);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 352, 132);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(formula, 180, 56);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(label, 180, 106);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createBottlePaperLabelTexture(THREE: any, formula: string, name: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(formula, 128, 56);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(name, 128, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Build a full 3D School Chemistry Laboratory Room around the bench
function buildChemistryLabEnvironment(THREE: any, scene: any) {
  const roomGroup = new THREE.Group();

  // Tiled Lab Floor Texture
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fctx = floorCanvas.getContext('2d')!;
  fctx.fillStyle = '#cbd5e1';
  fctx.fillRect(0, 0, 512, 512);
  fctx.strokeStyle = '#94a3b8';
  fctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 64) {
    fctx.beginPath();
    fctx.moveTo(i, 0);
    fctx.lineTo(i, 512);
    fctx.stroke();
    fctx.beginPath();
    fctx.moveTo(0, i);
    fctx.lineTo(512, i);
    fctx.stroke();
  }
  const floorTex = new THREE.CanvasTexture(floorCanvas);
  floorTex.wrapS = THREE.RepeatWrapping;
  floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(6, 6);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.4;
  roomGroup.add(floor);

  // Lab Walls (Clean light slate-blue school lab walls)
  const wallMat = new THREE.MeshStandardMaterial({ color: '#dbe4ee', roughness: 0.85 });
  const wainscotMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.75 });

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 11), wallMat);
  backWall.position.set(0, 2.0, -7.2);
  roomGroup.add(backWall);

  const backTrim = new THREE.Mesh(new THREE.BoxGeometry(24, 2.2, 0.08), wainscotMat);
  backTrim.position.set(0, -2.3, -7.16);
  roomGroup.add(backTrim);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(20, 11), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-9.5, 2.0, 0);
  roomGroup.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(20, 11), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(9.5, 2.0, 0);
  roomGroup.add(rightWall);

  // Ceiling & Glowing Fluorescent Lab Lights
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.9 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 7.2;
  roomGroup.add(ceiling);

  for (const lx of [-3.5, 3.5]) {
    const lightFixture = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.12, 0.8),
      new THREE.MeshBasicMaterial({ color: '#ffffff' })
    );
    lightFixture.position.set(lx, 7.1, -1.5);
    roomGroup.add(lightFixture);
  }

  // Lab Windows on Left & Right Walls (Daylight vibe)
  const winGlassMat = new THREE.MeshBasicMaterial({ color: '#bae6fd' });
  const winFrameMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.4 });
  for (const side of [-1, 1]) {
    const wx = side * 9.42;
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.2, 5.4), winFrameMat);
    winFrame.position.set(wx, 2.2, -1.5);
    roomGroup.add(winFrame);

    const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.9, 5.1), winGlassMat);
    winPane.position.set(wx, 2.2, -1.5);
    roomGroup.add(winPane);
  }

  // Periodic Table Poster on Back Wall (Left)
  const ptCanvas = document.createElement('canvas');
  ptCanvas.width = 512;
  ptCanvas.height = 280;
  const pctx = ptCanvas.getContext('2d')!;
  pctx.fillStyle = '#ffffff';
  pctx.fillRect(0, 0, 512, 280);
  pctx.strokeStyle = '#1e293b';
  pctx.lineWidth = 8;
  pctx.strokeRect(4, 4, 504, 272);
  pctx.fillStyle = '#0f172a';
  pctx.font = 'bold 24px system-ui, sans-serif';
  pctx.textAlign = 'center';
  pctx.fillText('JADUAL BERKALA UNSUR KSSM', 256, 36);
  const colsColors = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#818cf8', '#c084fc'];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 14; c++) {
      if (r === 0 && c > 0 && c < 13) continue;
      if (r === 1 && c > 1 && c < 8) continue;
      pctx.fillStyle = colsColors[(c + r) % colsColors.length];
      pctx.fillRect(26 + c * 33, 56 + r * 38, 29, 34);
    }
  }
  const ptPoster = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 2.3),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ptCanvas) })
  );
  ptPoster.position.set(-4.5, 2.4, -7.1);
  roomGroup.add(ptPoster);

  // Lab Safety Poster on Back Wall (Right)
  const safeCanvas = document.createElement('canvas');
  safeCanvas.width = 360;
  safeCanvas.height = 260;
  const sctx = safeCanvas.getContext('2d')!;
  sctx.fillStyle = '#fef3c7';
  sctx.fillRect(0, 0, 360, 260);
  sctx.strokeStyle = '#d97706';
  sctx.lineWidth = 10;
  sctx.strokeRect(5, 5, 350, 250);
  sctx.fillStyle = '#92400e';
  sctx.font = 'bold 26px system-ui, sans-serif';
  sctx.textAlign = 'center';
  sctx.fillText('KESELAMATAN MAKMAL', 180, 52);
  sctx.fillStyle = '#1e293b';
  sctx.font = '600 20px system-ui, sans-serif';
  sctx.fillText('• Pakai gogel keselamatan', 180, 110);
  sctx.fillText('• Kendalikan radas kaca', 180, 150);
  sctx.fillText('  dengan cermat', 180, 180);
  sctx.fillText('• Cuci tangan selepas amali', 180, 222);

  const safePoster = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 2.1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(safeCanvas) })
  );
  safePoster.position.set(4.8, 2.4, -7.1);
  roomGroup.add(safePoster);

  // Back Wall Reagent Shelf with Decorative Amber Bottles & Flasks
  const shelf = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 0.16, 0.9),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.5 })
  );
  shelf.position.set(0, -0.35, -6.7);
  roomGroup.add(shelf);

  const decoColors = ['#b45309', '#0ea5e9', '#10b981', '#a855f7', '#eab308', '#ef4444'];
  for (let i = 0; i < 6; i++) {
    const bx = -4.2 + i * 1.65;
    const decoFlask = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.30, 0.68, 16),
      new THREE.MeshPhysicalMaterial({
        color: decoColors[i],
        transparent: true,
        opacity: 0.72,
        roughness: 0.15,
      })
    );
    decoFlask.position.set(bx, 0.08, -6.7);
    roomGroup.add(decoFlask);
  }

  scene.add(roomGroup);
  return roomGroup;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const IronIonVRModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [currentIon, setCurrentIon] = useState<IonState>('Fe2+');
  const [confirmState, setConfirmState] = useState<ConfirmatoryResult>('none');
  const [lastReaction, setLastReaction] = useState<{
    title: string;
    halfOx: string;
    halfRed: string;
    overallEq: string;
    observation: string;
    explanation: string;
  } | null>(null);
  const [pouringApparatusId, setPouringApparatusId] = useState<string | null>(null);
  const [vrStereoMode, setVrStereoMode] = useState<boolean>(false);
  const [webXRSupported, setWebXRSupported] = useState<boolean>(false);
  const [webXRReason, setWebXRReason] = useState<string>('');
  const [webXRActive, setWebXRActive] = useState<boolean>(false);
  const [webXRError, setWebXRError] = useState<string | null>(null);
  const [hoveredApparatus, setHoveredApparatus] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<any>(null);
  const sceneRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const benchGroupRef = useRef<any>(null);
  const apparatusMeshesRef = useRef<Map<string, any>>(new Map());
  const tubeLiquidMeshRef = useRef<any>(null);
  const precipitateMeshRef = useRef<any>(null);
  const pourZoneRingRef = useRef<any>(null);
  const dropletGroupRef = useRef<any>(null);
  const vrBoardMeshRef = useRef<any>(null);
  const threeModRef = useRef<any>(null);

  const orbitRef = useRef<{ theta: number; phi: number; radius: number }>({
    theta: 0.0,
    phi: 1.12,
    radius: 7.4,
  });
  const isOrbitingRef = useRef<boolean>(false);
  const draggedApparatusRef = useRef<{
    id: string;
    group: any;
    inputSource?: any;
    distance?: number;
  } | null>(null);
  const lastPtrRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const vrStereoRef = useRef<boolean>(vrStereoMode);
  const currentIonRef = useRef<IonState>(currentIon);
  const pourTriggeredRef = useRef<boolean>(false);
  const xrRefSpaceTypeRef = useRef<XRRefSpaceType>('local-floor');
  const triggerPourReactionRef = useRef<(appId: string) => void>(() => {});

  useEffect(() => {
    vrStereoRef.current = vrStereoMode;
  }, [vrStereoMode]);

  useEffect(() => {
    currentIonRef.current = currentIon;
  }, [currentIon]);

  useEffect(() => {
    if (!isOpen) return;
    setWebXRError(null);
    checkWebXRSupport().then(({ supported, reason }) => {
      setWebXRSupported(supported);
      setWebXRReason(reason || '');
    });
  }, [isOpen]);

  const triggerPourReaction = useCallback((appId: string) => {
    const def = BENCH_APPARATUS.find((a) => a.id === appId);
    if (!def) return;

    setPouringApparatusId(appId);
    setTimeout(() => setPouringApparatusId(null), 950);
    analytics.recordSimulationClick(SIM_ID, 2);

    const ionNow = currentIonRef.current;

    if (def.role === 'oxidizing') {
      if (ionNow === 'Fe2+') {
        setCurrentIon('Fe3+');
        setConfirmState('none');
        setLastReaction({
          title: `Pengoksidaan: Fe²⁺ → Fe³⁺ (${def.label})`,
          halfOx: def.halfOx!,
          halfRed: def.halfRed!,
          overallEq: def.overallEq!,
          observation: def.observation!,
          explanation: def.explanation!,
        });
        confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
      } else {
        setLastReaction({
          title: `Tiada Tindak Balas (${def.label} + Fe³⁺)`,
          halfOx: '—',
          halfRed: '—',
          overallEq: 'Ion sudah berada dalam keadaan Fe³⁺',
          observation: 'Larutan kekal perang. Gunakan Serbuk Zink (Zn) untuk menurunkan Fe³⁺ → Fe²⁺.',
          explanation: 'Agen pengoksidaan tidak boleh mengoksidakan lagi ion Fe³⁺.',
        });
      }
    } else if (def.role === 'reducing') {
      if (ionNow === 'Fe3+') {
        setCurrentIon('Fe2+');
        setConfirmState('none');
        setLastReaction({
          title: `Penurunan: Fe³⁺ → Fe²⁺ (${def.label})`,
          halfOx: def.halfOx!,
          halfRed: def.halfRed!,
          overallEq: def.overallEq!,
          observation: def.observation!,
          explanation: def.explanation!,
        });
        confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
      } else {
        setLastReaction({
          title: `Tiada Tindak Balas (${def.label} + Fe²⁺)`,
          halfOx: '—',
          halfRed: '—',
          overallEq: 'Ion sudah berada dalam keadaan Fe²⁺',
          observation: 'Larutan kekal hijau muda. Gunakan Air Bromin atau KMnO₄ untuk mengoksidakan Fe²⁺ → Fe³⁺.',
          explanation: 'Serbuk zink tidak menurunkan Fe²⁺ dalam eksperimen penukaran ion ferum ini.',
        });
      }
    } else if (def.id === 'naoh') {
      if (ionNow === 'Fe2+') {
        setConfirmState('naoh-fe2');
        setLastReaction({
          title: 'Ujian Pengesahan NaOH(ak) — Sah Ion Fe²⁺!',
          halfOx: 'Ujian Kation',
          halfRed: 'Mendakan Hijau',
          overallEq: 'Fe²⁺(ak) + 2OH⁻(ak) → Fe(OH)₂(p)',
          observation: 'Mendakan hijau terbentuk dan tidak larut dalam NaOH berlebihan.',
          explanation: 'Kehadiran mendakan hijau ferum(II) hidroksida mengesahkan ion Fe²⁺.',
        });
      } else {
        setConfirmState('naoh-fe3');
        setLastReaction({
          title: 'Ujian Pengesahan NaOH(ak) — Sah Ion Fe³⁺!',
          halfOx: 'Ujian Kation',
          halfRed: 'Mendakan Perang',
          overallEq: 'Fe³⁺(ak) + 3OH⁻(ak) → Fe(OH)₃(p)',
          observation: 'Mendakan perang terbentuk dan tidak larut dalam NaOH berlebihan.',
          explanation: 'Kehadiran mendakan perang ferum(III) hidroksida mengesahkan ion Fe³⁺.',
        });
      }
    } else if (def.id === 'kscn') {
      if (ionNow === 'Fe3+') {
        setConfirmState('kscn-fe3');
        setLastReaction({
          title: 'Ujian Pengesahan KSCN(ak) — Sah Ion Fe³⁺!',
          halfOx: 'Ujian Khusus Fe³⁺',
          halfRed: 'Kompleks Merah Darah',
          overallEq: 'Fe³⁺(ak) + SCN⁻(ak) → [Fe(SCN)]²⁺(ak)',
          observation: 'Larutan bertukar menjadi warna MERAH DARAH yang sangat jelas.',
          explanation: 'Ion tiosianat, SCN⁻ bertindak balas secara spesifik dengan Fe³⁺ membentuk kompleks merah darah.',
        });
        confetti({ particleCount: 50, spread: 55, origin: { y: 0.6 } });
      } else {
        setConfirmState('kscn-fe2');
        setLastReaction({
          title: 'Ujian Pengesahan KSCN(ak) — Tiada Ion Fe³⁺',
          halfOx: 'Ujian Khusus Fe³⁺',
          halfRed: 'Tiada Perubahan',
          overallEq: 'Fe²⁺(ak) + SCN⁻(ak) → Tiada larutan merah darah',
          observation: 'Larutan kekal hijau muda (tiada warna merah darah terbentuk).',
          explanation: 'KSCN hanya membentuk kompleks merah darah dengan ion Fe³⁺, bukan Fe²⁺.',
        });
      }
    }
  }, []);

  useEffect(() => {
    const liq = tubeLiquidMeshRef.current;
    const prec = precipitateMeshRef.current;
    const THREE = threeModRef.current;
    if (!liq || !prec || !THREE) return;

    if (confirmState === 'kscn-fe3') {
      liq.material.color.set('#b91c1c');
      liq.material.opacity = 0.90;
      prec.visible = false;
    } else if (currentIon === 'Fe2+') {
      liq.material.color.set('#4ade80');
      liq.material.opacity = 0.70;
      if (confirmState === 'naoh-fe2') {
        prec.material.color.set('#15803d');
        prec.visible = true;
      } else {
        prec.visible = false;
      }
    } else {
      liq.material.color.set('#d97706');
      liq.material.opacity = 0.80;
      if (confirmState === 'naoh-fe3') {
        prec.material.color.set('#7c2d12');
        prec.visible = true;
      } else {
        prec.visible = false;
      }
    }

    const board = vrBoardMeshRef.current;
    if (board) {
      const oldMat = board.material;
      const title =
        lastReaction?.title ||
        (currentIon === 'Fe2+'
          ? 'Tabung Uji: Larutan Ion Fe²⁺ (Hijau Muda)'
          : 'Tabung Uji: Larutan Ion Fe³⁺ (Perang)');
      const eq = lastReaction?.overallEq || 'Seret botol reagen / spatula ke mulut tabung uji untuk tuang';
      const obs =
        lastReaction?.observation ||
        'Gunakan Br₂(ak) atau KMnO₄ berasid untuk Fe²⁺→Fe³⁺, atau Serbuk Zn(p) untuk Fe³⁺→Fe²⁺.';
      const tex = createLabBoardTexture(THREE, title, eq, obs);
      board.material = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      if (oldMat?.map) oldMat.map.dispose();
      if (oldMat) oldMat.dispose();
    }
  }, [currentIon, confirmState, lastReaction]);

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
      scene.background = new THREE.Color('#dbe4ee');
      sceneRef.current = scene;
      buildChemistryLabEnvironment(THREE, scene);

      const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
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

      // Studio Lab Lighting for realistic glass specular highlights
      scene.add(new THREE.AmbientLight('#f1f5f9', 0.95));
      const keyLight = new THREE.DirectionalLight('#ffffff', 1.6);
      keyLight.position.set(5, 9, 7);
      scene.add(keyLight);
      const fillLight = new THREE.DirectionalLight('#38bdf8', 0.85);
      fillLight.position.set(-6, 4, 4);
      scene.add(fillLight);
      const backLight = new THREE.DirectionalLight('#f8fafc', 0.7);
      backLight.position.set(0, 5, -6);
      scene.add(backLight);

      const benchGroup = new THREE.Group();
      scene.add(benchGroup);
      benchGroupRef.current = benchGroup;

      // Epoxy Lab Bench + Steel Rim
      const tableTop = new THREE.Mesh(
        new THREE.BoxGeometry(9.6, 0.24, 3.6),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.2 })
      );
      tableTop.position.set(0, -1.25, 0);
      benchGroup.add(tableTop);

      const tableEdge = new THREE.Mesh(
        new THREE.BoxGeometry(9.66, 0.08, 3.66),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35, metalness: 0.5 })
      );
      tableEdge.position.set(0, -1.12, 0);
      benchGroup.add(tableEdge);

      // Realistic Wooden/Steel Test Tube Rack at Center
      const rackMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.55 });
      const rackBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.95), rackMat);
      rackBase.position.set(0, -1.03, 0);
      benchGroup.add(rackBase);

      const rackTopPlate = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.95), rackMat);
      rackTopPlate.position.set(0, 0.12, 0);
      benchGroup.add(rackTopPlate);

      const postGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.15, 12);
      for (const px of [-0.52, 0.52]) {
        for (const pz of [-0.34, 0.34]) {
          const post = new THREE.Mesh(postGeo, rackMat);
          post.position.set(px, -0.45, pz);
          benchGroup.add(post);
        }
      }

      // Realistic LatheGeometry Borosilicate Test Tube (rounded bottom + flared rim!)
      const tubeProfile = [
        new THREE.Vector2(0.0, -0.92),
        new THREE.Vector2(0.14, -0.89),
        new THREE.Vector2(0.26, -0.80),
        new THREE.Vector2(0.30, -0.65),
        new THREE.Vector2(0.30, 1.05),
        new THREE.Vector2(0.36, 1.12),
        new THREE.Vector2(0.33, 1.13),
        new THREE.Vector2(0.27, 1.05),
      ];
      const tubeGlass = new THREE.Mesh(
        new THREE.LatheGeometry(tubeProfile, 36),
        new THREE.MeshPhysicalMaterial({
          color: '#e0f2fe',
          transparent: true,
          opacity: 0.30,
          roughness: 0.08,
          metalness: 0.05,
          clearcoat: 1.0,
          side: THREE.DoubleSide,
        })
      );
      tubeGlass.position.set(0, 0, 0);
      benchGroup.add(tubeGlass);

      // Liquid inside Test Tube (LatheGeometry matching rounded bottom!)
      const liqProfile = [
        new THREE.Vector2(0.0, -0.88),
        new THREE.Vector2(0.13, -0.85),
        new THREE.Vector2(0.24, -0.77),
        new THREE.Vector2(0.275, -0.64),
        new THREE.Vector2(0.275, 0.35),
        new THREE.Vector2(0.0, 0.35),
      ];
      const tubeLiquid = new THREE.Mesh(
        new THREE.LatheGeometry(liqProfile, 32),
        new THREE.MeshPhysicalMaterial({
          color: '#4ade80',
          transparent: true,
          opacity: 0.72,
          roughness: 0.15,
          clearcoat: 0.6,
        })
      );
      benchGroup.add(tubeLiquid);
      tubeLiquidMeshRef.current = tubeLiquid;

      // Precipitate Layer matching rounded bottom
      const precProfile = [
        new THREE.Vector2(0.0, -0.88),
        new THREE.Vector2(0.13, -0.85),
        new THREE.Vector2(0.24, -0.77),
        new THREE.Vector2(0.27, -0.64),
        new THREE.Vector2(0.27, -0.52),
        new THREE.Vector2(0.0, -0.52),
      ];
      const precipitate = new THREE.Mesh(
        new THREE.LatheGeometry(precProfile, 28),
        new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.85 })
      );
      precipitate.visible = false;
      benchGroup.add(precipitate);
      precipitateMeshRef.current = precipitate;

      // Pour Target Ring above Test Tube mouth
      const pourRing = new THREE.Mesh(
        new THREE.RingGeometry(0.40, 0.52, 32),
        new THREE.MeshBasicMaterial({
          color: '#22d3ee',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.0,
        })
      );
      pourRing.rotation.x = Math.PI / 2;
      pourRing.position.set(0, 1.38, 0);
      benchGroup.add(pourRing);
      pourZoneRingRef.current = pourRing;

      // Animated Falling Droplets
      const dropGroup = new THREE.Group();
      dropGroup.visible = false;
      benchGroup.add(dropGroup);
      dropletGroupRef.current = dropGroup;
      for (let i = 0; i < 4; i++) {
        const drop = new THREE.Mesh(
          new THREE.SphereGeometry(0.06, 12, 12),
          new THREE.MeshStandardMaterial({ color: '#38bdf8' })
        );
        drop.position.set(0, 1.2 - i * 0.3, 0);
        dropGroup.add(drop);
      }

      // Build Realistic 3D Glass Dropper Bottles & Watch-Glass/Spatula + Standing Plaques
      apparatusMeshesRef.current.clear();
      const bottleProfile = [
        new THREE.Vector2(0.0, -0.45),
        new THREE.Vector2(0.32, -0.45),
        new THREE.Vector2(0.34, -0.40),
        new THREE.Vector2(0.34, 0.12),
        new THREE.Vector2(0.26, 0.28),
        new THREE.Vector2(0.13, 0.36),
        new THREE.Vector2(0.13, 0.52),
        new THREE.Vector2(0.16, 0.54),
      ];

      for (const item of BENCH_APPARATUS) {
        const itemGroup = new THREE.Group();
        itemGroup.position.set(item.benchX, -0.62, item.benchZ);
        itemGroup.userData = {
          apparatusId: item.id,
          homeX: item.benchX,
          homeY: -0.62,
          homeZ: item.benchZ,
        };

        if (item.kind === 'dropper-bottle') {
          // Outer Glass Bottle
          const glassMesh = new THREE.Mesh(
            new THREE.LatheGeometry(bottleProfile, 28),
            new THREE.MeshPhysicalMaterial({
              color: item.glassTint,
              transparent: true,
              opacity: 0.38,
              roughness: 0.08,
              clearcoat: 1.0,
              side: THREE.DoubleSide,
            })
          );
          glassMesh.userData = { apparatusId: item.id };
          itemGroup.add(glassMesh);

          // Inner Reagent Liquid
          const innerLiq = new THREE.Mesh(
            new THREE.CylinderGeometry(0.30, 0.30, 0.48, 24),
            new THREE.MeshStandardMaterial({
              color: item.liquidHex,
              transparent: true,
              opacity: item.liquidOpacity,
              roughness: 0.2,
            })
          );
          innerLiq.position.y = -0.17;
          innerLiq.userData = { apparatusId: item.id };
          itemGroup.add(innerLiq);

          // Screw Cap + Rubber Dropper Bulb on top
          const cap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.15, 0.15, 0.16, 20),
            new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 })
          );
          cap.position.y = 0.56;
          cap.userData = { apparatusId: item.id };
          itemGroup.add(cap);

          const bulb = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.08, 0.14, 8, 16),
            new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.65 })
          );
          bulb.position.y = 0.72;
          bulb.userData = { apparatusId: item.id };
          itemGroup.add(bulb);

          // Curved Paper Label wrapped on front of bottle
          const paperTex = createBottlePaperLabelTexture(THREE, item.formula, item.label);
          const labelArc = new THREE.Mesh(
            new THREE.CylinderGeometry(0.348, 0.348, 0.30, 24, 1, true, -Math.PI * 0.4, Math.PI * 0.8),
            new THREE.MeshBasicMaterial({ map: paperTex, side: THREE.DoubleSide })
          );
          labelArc.position.y = -0.14;
          labelArc.userData = { apparatusId: item.id };
          itemGroup.add(labelArc);
        } else {
          // Watch Glass + Zinc Powder Heap + Stainless Steel Lab Spatula
          const dishProfile = [
            new THREE.Vector2(0.0, -0.45),
            new THREE.Vector2(0.25, -0.42),
            new THREE.Vector2(0.45, -0.34),
          ];
          const watchGlass = new THREE.Mesh(
            new THREE.LatheGeometry(dishProfile, 28),
            new THREE.MeshPhysicalMaterial({
              color: '#e0f2fe',
              transparent: true,
              opacity: 0.45,
              roughness: 0.1,
              clearcoat: 1.0,
              side: THREE.DoubleSide,
            })
          );
          watchGlass.userData = { apparatusId: item.id };
          itemGroup.add(watchGlass);

          const powderMound = new THREE.Mesh(
            new THREE.ConeGeometry(0.24, 0.18, 20),
            new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85, metalness: 0.35 })
          );
          powderMound.position.y = -0.34;
          powderMound.userData = { apparatusId: item.id };
          itemGroup.add(powderMound);

          // Stainless steel spatula resting at angle
          const spatHandle = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.032, 0.85, 12),
            new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.85, roughness: 0.2 })
          );
          spatHandle.position.set(0.18, -0.10, 0.06);
          spatHandle.rotation.z = -0.55;
          spatHandle.userData = { apparatusId: item.id };
          itemGroup.add(spatHandle);

          const spatSpoon = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 0.025, 0.24),
            new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.85, roughness: 0.2 })
          );
          spatSpoon.position.set(-0.08, -0.34, 0.06);
          spatSpoon.rotation.z = -0.55;
          spatSpoon.userData = { apparatusId: item.id };
          itemGroup.add(spatSpoon);
        }

        benchGroup.add(itemGroup);
        apparatusMeshesRef.current.set(item.id, itemGroup);

        // Standing Name Plaque on the bench right in front of each apparatus (never sinks!)
        const plaqueTex = createStandingPlaqueTexture(THREE, item.formula, item.label, item.liquidHex);
        const plaque = new THREE.Mesh(
          new THREE.PlaneGeometry(1.05, 0.40),
          new THREE.MeshBasicMaterial({ map: plaqueTex, side: THREE.DoubleSide })
        );
        plaque.position.set(item.benchX, -0.92, item.benchZ + 0.68);
        plaque.rotation.x = -0.35;
        benchGroup.add(plaque);
      }

      // Large, Crisp Lab Info Board behind Test Tube
      const boardTex = createLabBoardTexture(
        THREE,
        'Tabung Uji: Larutan Ion Fe²⁺ (Hijau Muda)',
        'Seret botol reagen / spatula ke mulut tabung uji untuk tuang',
        'Gunakan Br₂(ak) atau KMnO₄ berasid untuk Fe²⁺→Fe³⁺, atau Serbuk Zn(p) untuk Fe³⁺→Fe²⁺.'
      );
      const vrBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(4.6, 1.25),
        new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide })
      );
      vrBoard.position.set(0, 2.25, -0.85);
      benchGroup.add(vrBoard);
      vrBoardMeshRef.current = vrBoard;

      // Setup WebXR Controllers + Bare-Hand Tracking
      const raycaster = new THREE.Raycaster();
      const tempMatrix = new THREE.Matrix4();
      const handModelFactory = new XRHandModelFactory();

      const getAllInteractiveChildren = () => {
        const list: any[] = [];
        apparatusMeshesRef.current.forEach((grp) => {
          grp.traverse((child: any) => {
            if (child.isMesh) list.push(child);
          });
        });
        return list;
      };

      for (let i = 0; i < 2; i++) {
        const controller = renderer.xr.getController(i);
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0, -4),
          ]),
          new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.8 })
        );
        controller.add(line);
        const reticle = new THREE.Mesh(
          new THREE.SphereGeometry(0.016, 10, 10),
          new THREE.MeshBasicMaterial({ color: '#facc15' })
        );
        reticle.position.set(0, 0, -1.65);
        controller.add(reticle);
        scene.add(controller);

        const tryGrabWithController = () => {
          tempMatrix.identity().extractRotation(controller.matrixWorld);
          raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
          raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
          const hits = raycaster.intersectObjects(getAllInteractiveChildren(), false);
          if (hits.length > 0) {
            const appId = hits[0].object.userData?.apparatusId;
            const grp = appId ? apparatusMeshesRef.current.get(appId) : null;
            if (grp) {
              pourTriggeredRef.current = false;
              draggedApparatusRef.current = {
                id: appId,
                group: grp,
                inputSource: controller,
                distance: hits[0].distance,
              };
            }
          }
        };

        const releaseController = () => {
          if (draggedApparatusRef.current && draggedApparatusRef.current.inputSource === controller) {
            const { group } = draggedApparatusRef.current;
            group.position.set(group.userData.homeX, group.userData.homeY, group.userData.homeZ);
            group.rotation.z = 0;
            draggedApparatusRef.current = null;
          }
        };

        controller.addEventListener('selectstart', tryGrabWithController);
        controller.addEventListener('squeezestart', tryGrabWithController);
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

          let closestId: string | null = null;
          let minD = 0.45;
          apparatusMeshesRef.current.forEach((grp, id) => {
            const gPos = new THREE.Vector3();
            grp.getWorldPosition(gPos);
            const d = tipPos.distanceTo(gPos);
            if (d < minD) {
              minD = d;
              closestId = id;
            }
          });
          if (closestId) {
            const grp = apparatusMeshesRef.current.get(closestId);
            pourTriggeredRef.current = false;
            draggedApparatusRef.current = {
              id: closestId,
              group: grp,
              inputSource: indexTip,
              distance: 0,
            };
          }
        });

        hand.addEventListener('pinchend', () => {
          if (draggedApparatusRef.current) {
            const { group } = draggedApparatusRef.current;
            group.position.set(group.userData.homeX, group.userData.homeY, group.userData.homeZ);
            group.rotation.z = 0;
            draggedApparatusRef.current = null;
          }
        });
      }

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

        if (inXR) {
          const yBench = xrRefSpaceTypeRef.current === 'local' ? -0.30 : 1.05;
          benchGroup.position.set(0, yBench, -1.65);
          benchGroup.scale.setScalar(0.46);
        } else {
          benchGroup.position.set(0, 0, 0);
          benchGroup.scale.setScalar(1);
        }

        if (draggedApparatusRef.current && draggedApparatusRef.current.inputSource) {
          const { id, group, inputSource, distance } = draggedApparatusRef.current;
          const worldTarget = new THREE.Vector3();
          if (distance && distance > 0) {
            tempMatrix.identity().extractRotation(inputSource.matrixWorld);
            const origin = new THREE.Vector3().setFromMatrixPosition(inputSource.matrixWorld);
            const dir = new THREE.Vector3(0, 0, -1).applyMatrix4(tempMatrix);
            worldTarget.copy(origin).addScaledVector(dir, distance);
          } else {
            inputSource.getWorldPosition(worldTarget);
          }
          benchGroup.worldToLocal(worldTarget);
          group.position.copy(worldTarget);

          const overMouth = Math.hypot(group.position.x, group.position.z) < 0.78 && group.position.y > 0.55;
          group.rotation.z = overMouth ? (group.position.x >= 0 ? 0.65 : -0.65) : 0;
          if (pourZoneRingRef.current) {
            pourZoneRingRef.current.material.opacity = overMouth ? 0.95 : 0.4;
          }
          if (overMouth && !pourTriggeredRef.current) {
            pourTriggeredRef.current = true;
            triggerPourReactionRef.current(id);
          }
        } else if (pourZoneRingRef.current && !draggedApparatusRef.current) {
          pourZoneRingRef.current.material.opacity = 0.0;
        }

        if (dropletGroupRef.current) {
          const t = (timeMs * 0.004) % 1;
          dropletGroupRef.current.children.forEach((d: any, idx: number) => {
            const phase = (t + idx * 0.25) % 1;
            d.position.y = 1.35 - phase * 1.35;
          });
        }

        if (!inXR) {
          const { theta, phi, radius } = orbitRef.current;
          camera.position.x = radius * Math.sin(phi) * Math.sin(theta);
          camera.position.y = radius * Math.cos(phi);
          camera.position.z = radius * Math.sin(phi) * Math.cos(theta);
          camera.lookAt(0, 0.25, 0);
        }

        if (vrStereoRef.current && !inXR) {
          const w = renderer.domElement.clientWidth || 640;
          const h = renderer.domElement.clientHeight || 440;
          renderer.setScissorTest(true);
          const eyeOffset = 0.12;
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
    triggerPourReactionRef.current = triggerPourReaction;
  }, [triggerPourReaction]);

  useEffect(() => {
    if (dropletGroupRef.current) {
      dropletGroupRef.current.visible = Boolean(pouringApparatusId);
    }
  }, [pouringApparatusId]);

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

    const interactive: any[] = [];
    apparatusMeshesRef.current.forEach((grp) => {
      grp.traverse((c: any) => {
        if (c.isMesh) interactive.push(c);
      });
    });

    const hits = raycaster.intersectObjects(interactive, false);
    if (hits.length > 0) {
      const appId = hits[0].object.userData?.apparatusId;
      const grp = appId ? apparatusMeshesRef.current.get(appId) : null;
      if (grp) {
        pourTriggeredRef.current = false;
        draggedApparatusRef.current = { id: appId, group: grp };
        setHoveredApparatus(appId);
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

    if (draggedApparatusRef.current && THREE && camera && container) {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      const targetPt = new THREE.Vector3();
      raycaster.ray.intersectPlane(planeZ, targetPt);

      const { id, group } = draggedApparatusRef.current;
      group.position.set(
        Math.max(-4.2, Math.min(4.2, targetPt.x)),
        Math.max(-0.5, Math.min(2.1, targetPt.y)),
        0
      );

      const overMouth = Math.hypot(group.position.x, group.position.z) < 0.78 && group.position.y > 0.65;
      group.rotation.z = overMouth ? (group.position.x >= 0 ? 0.65 : -0.65) : 0;
      if (pourZoneRingRef.current) {
        pourZoneRingRef.current.material.opacity = overMouth ? 0.95 : 0.4;
      }
      if (overMouth && !pourTriggeredRef.current) {
        pourTriggeredRef.current = true;
        triggerPourReaction(id);
      }
      return;
    }

    if (isOrbitingRef.current) {
      const dx = e.clientX - lastPtrRef.current.x;
      const dy = e.clientY - lastPtrRef.current.y;
      lastPtrRef.current = { x: e.clientX, y: e.clientY };
      orbitRef.current.theta -= dx * 0.008;
      orbitRef.current.phi = Math.max(0.35, Math.min(1.48, orbitRef.current.phi - dy * 0.006));
    }
  };

  const handlePointerUp = () => {
    if (draggedApparatusRef.current) {
      const { group } = draggedApparatusRef.current;
      group.position.set(group.userData.homeX, group.userData.homeY, group.userData.homeZ);
      group.rotation.z = 0;
      draggedApparatusRef.current = null;
      setHoveredApparatus(null);
      if (pourZoneRingRef.current) pourZoneRingRef.current.material.opacity = 0;
    }
    isOrbitingRef.current = false;
  };

  const handleReset = () => {
    setCurrentIon('Fe2+');
    setConfirmState('none');
    setLastReaction(null);
    setPouringApparatusId(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-6xl max-h-[95vh] bg-slate-900 border border-slate-700/80 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col text-slate-100">
        {/* Top Bar */}
        <div className="px-4 sm:px-6 py-3 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-amber-500 flex items-center justify-center shadow-lg">
              <FlaskConical className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-bold text-sm sm:text-base text-white">
                  Makmal Maya 3D & VR: Penukaran Ion Fe²⁺ ↔ Fe³⁺
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  RADAS KACA 3D SEBENAR
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Angkat botol penitis kaca / spatula di atas meja 3D dan bawa ke mulut tabung uji untuk menuang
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
              onClick={handleReset}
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

        {/* Main Content Grid */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT 8 COLS: 3D Lab Bench */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            <div className="relative rounded-2xl bg-slate-950 border border-slate-700/80 overflow-hidden min-h-[380px] sm:min-h-[440px]">
              {/* Top HUD */}
              <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                <div className="bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                    Keadaan Semasa Tabung Uji
                  </div>
                  <div className="text-sm font-extrabold text-white mt-0.5 flex items-center gap-2">
                    <span
                      className={`w-3 h-3 rounded-full ${
                        currentIon === 'Fe2+' ? 'bg-emerald-400' : 'bg-amber-500'
                      }`}
                    />
                    <span>
                      {currentIon === 'Fe2+'
                        ? 'Ion Ferum(II), Fe²⁺(ak) — Hijau Muda'
                        : 'Ion Ferum(III), Fe³⁺(ak) — Perang'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentIon((prev) => (prev === 'Fe2+' ? 'Fe3+' : 'Fe2+'));
                      setConfirmState('none');
                      setLastReaction(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900/85 border border-slate-700 text-xs font-bold text-cyan-300 hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Tukar Larutan Permulaan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      orbitRef.current = { theta: 0, phi: 1.12, radius: 7.4 };
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900/85 border border-slate-700 text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Reset Kamera</span>
                  </button>
                </div>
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
                    4.2,
                    Math.min(11, orbitRef.current.radius + e.deltaY * 0.005)
                  );
                }}
                className="w-full h-[380px] sm:h-[440px] cursor-grab active:cursor-grabbing"
              />

              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-900/80 border border-slate-700/70 text-[10px] text-slate-300 flex items-center gap-1.5 pointer-events-none whitespace-nowrap">
                <Move3d className="w-3 h-3 text-emerald-400" />
                <span>
                  {hoveredApparatus
                    ? 'Seret ke atas mulut tabung uji untuk menuang!'
                    : 'Klik & seret botol penitis / spatula ke mulut tabung uji · Seret latar untuk pusing 360°'}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT 4 COLS */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <Box className="w-3.5 h-3.5" />
                <span>Radas Atas Meja (Atau Klik Tuang Pantas)</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {BENCH_APPARATUS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => triggerPourReaction(item.id)}
                    className="px-3 py-2 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-slate-700/80 flex items-center justify-between text-left transition cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        {item.label} <span className="font-mono text-cyan-300">({item.formula})</span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {item.role === 'oxidizing'
                          ? 'Agen Pengoksidaan (Fe²⁺ → Fe³⁺)'
                          : item.role === 'reducing'
                          ? 'Agen Penurunan (Fe³⁺ → Fe²⁺)'
                          : 'Ujian Pengesahan Ion'}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-600 text-[10px] font-bold text-slate-200">
                      Tuang
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3.5 space-y-2.5 text-xs">
              {lastReaction ? (
                <>
                  <div className="flex items-center gap-1.5 text-emerald-300 font-extrabold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{lastReaction.title}</span>
                  </div>
                  <div className="bg-slate-900/75 rounded-xl p-2.5 border border-slate-700/60 space-y-1 font-mono text-[11px]">
                    <div className="text-amber-300">Pengoksidaan: {lastReaction.halfOx}</div>
                    <div className="text-cyan-300">Penurunan: {lastReaction.halfRed}</div>
                    <div className="text-white font-bold pt-1 border-t border-slate-700/60">
                      {lastReaction.overallEq}
                    </div>
                  </div>
                  <p className="text-[11.5px] text-slate-200 leading-relaxed">
                    <strong>Pemerhatian:</strong> {lastReaction.observation}
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{lastReaction.explanation}</p>
                </>
              ) : (
                <div className="flex items-start gap-2 text-slate-300">
                  <Sparkles className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>
                    Angkat mana-mana botol penitis kaca atau spatula di atas meja 3D dan tuang ke dalam tabung uji untuk melihat tindak balas redoks dan ujian pengesahan.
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
