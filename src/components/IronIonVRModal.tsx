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

const SIM_ID = 'penukaran-ion-ferum';

type IonState = 'Fe2+' | 'Fe3+';
type ConfirmatoryResult = 'none' | 'naoh-fe2' | 'naoh-fe3' | 'kscn-fe2' | 'kscn-fe3';

interface BenchApparatusDef {
  id: 'br2' | 'kmno4' | 'zn' | 'naoh' | 'kscn';
  label: string;
  formula: string;
  role: 'oxidizing' | 'reducing' | 'confirm';
  kind: 'bottle' | 'spatula';
  colorHex: string;
  liquidHex: string;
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
    kind: 'bottle',
    colorHex: '#9a3412',
    liquidHex: '#ea580c',
    benchX: -2.6,
    benchZ: 0.4,
    halfOx: 'Fe²⁺(ak) → Fe³⁺(ak) + e⁻',
    halfRed: 'Br₂(ak) + 2e⁻ → 2Br⁻(ak)',
    overallEq: '2Fe²⁺(ak) + Br₂(ak) → 2Fe³⁺(ak) + 2Br⁻(ak)',
    observation: 'Warna perang air bromin menyahwarna; larutan hijau muda bertukar menjadi perang (Fe³⁺).',
    explanation: 'Ion Fe²⁺ membebaskan 1 elektron (pengoksidaan) kepada molekul bromin (penurunan).',
  },
  {
    id: 'kmno4',
    label: 'KMnO₄ Berasid',
    formula: 'MnO₄⁻/H⁺',
    role: 'oxidizing',
    kind: 'bottle',
    colorHex: '#6b21a8',
    liquidHex: '#9333ea',
    benchX: -1.5,
    benchZ: 0.5,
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
    kind: 'spatula',
    colorHex: '#94a3b8',
    liquidHex: '#cbd5e1',
    benchX: 1.5,
    benchZ: 0.5,
    halfOx: 'Zn(p) → Zn²⁺(ak) + 2e⁻',
    halfRed: 'Fe³⁺(ak) + e⁻ → Fe²⁺(ak)',
    overallEq: 'Zn(p) + 2Fe³⁺(ak) → Zn²⁺(ak) + 2Fe²⁺(ak)',
    observation: 'Serbuk zink kelabu melarut; larutan perang (Fe³⁺) bertukar menjadi hijau muda (Fe²⁺).',
    explanation: 'Atom zink membebaskan 2 elektron (pengoksidaan) kepada ion Fe³⁺ (penurunan).',
  },
  {
    id: 'naoh',
    label: 'Larutan NaOH',
    formula: 'NaOH(ak)',
    role: 'confirm',
    kind: 'bottle',
    colorHex: '#0284c7',
    liquidHex: '#e0f2fe',
    benchX: 2.5,
    benchZ: 0.4,
  },
  {
    id: 'kscn',
    label: 'Larutan KSCN',
    formula: 'KSCN(ak)',
    role: 'confirm',
    kind: 'bottle',
    colorHex: '#be123c',
    liquidHex: '#ffe4e6',
    benchX: 3.4,
    benchZ: 0.2,
  },
];

function createLabBoardTexture(
  THREE: any,
  title: string,
  line1: string,
  line2: string,
  bgHex = '#0f172a',
  borderHex = '#38bdf8'
) {
  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 190;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 760, 190);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 754, 184);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 380, 48);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(line1, 380, 102);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(line2.slice(0, 68), 380, 152);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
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
  const [webXRActive, setWebXRActive] = useState<boolean>(false);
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

  // Orbit & Drag state
  const orbitRef = useRef<{ theta: number; phi: number; radius: number }>({
    theta: 0.0,
    phi: 1.15,
    radius: 7.2,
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

  useEffect(() => {
    vrStereoRef.current = vrStereoMode;
  }, [vrStereoMode]);

  useEffect(() => {
    currentIonRef.current = currentIon;
  }, [currentIon]);

  // Check WebXR support
  useEffect(() => {
    if (!isOpen) return;
    const navAny = navigator as any;
    if (navAny?.xr?.isSessionSupported) {
      navAny.xr
        .isSessionSupported('immersive-vr')
        .then((supported: boolean) => setWebXRSupported(supported))
        .catch(() => setWebXRSupported(false));
    }
  }, [isOpen]);

  // Execute chemical reaction when an apparatus is poured over the test tube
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
          title: `Pengoksidaan: Fe²⁺ → Fe³⁺ menggunakan ${def.label}`,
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
          observation: 'Larutan kekal berwarna perang. Gunakan Agen Penurunan (Serbuk Zink) untuk menukar Fe³⁺ → Fe²⁺.',
          explanation: 'Agen pengoksidaan tidak boleh mengoksidakan lagi ion Fe³⁺.',
        });
      }
    } else if (def.role === 'reducing') {
      if (ionNow === 'Fe3+') {
        setCurrentIon('Fe2+');
        setConfirmState('none');
        setLastReaction({
          title: `Penurunan: Fe³⁺ → Fe²⁺ menggunakan ${def.label}`,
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
          observation: 'Larutan kekal hijau muda. Gunakan Agen Pengoksidaan (Br₂ atau KMnO₄) untuk menukar Fe²⁺ → Fe³⁺.',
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

  // Update 3D liquid & precipitate colors whenever ion or confirmatory test changes
  useEffect(() => {
    const liq = tubeLiquidMeshRef.current;
    const prec = precipitateMeshRef.current;
    const THREE = threeModRef.current;
    if (!liq || !prec || !THREE) return;

    if (confirmState === 'kscn-fe3') {
      liq.material.color.set('#b91c1c');
      liq.material.opacity = 0.88;
      prec.visible = false;
    } else if (currentIon === 'Fe2+') {
      liq.material.color.set('#4ade80');
      liq.material.opacity = 0.68;
      if (confirmState === 'naoh-fe2') {
        prec.material.color.set('#15803d');
        prec.visible = true;
      } else {
        prec.visible = false;
      }
    } else {
      liq.material.color.set('#d97706');
      liq.material.opacity = 0.78;
      if (confirmState === 'naoh-fe3') {
        prec.material.color.set('#7c2d12');
        prec.visible = true;
      } else {
        prec.visible = false;
      }
    }

    // Update VR floating board
    const board = vrBoardMeshRef.current;
    if (board) {
      const oldMat = board.material;
      const title =
        lastReaction?.title ||
        (currentIon === 'Fe2+'
          ? 'Tabung Uji: Larutan Ion Fe²⁺ (Hijau Muda)'
          : 'Tabung Uji: Larutan Ion Fe³⁺ (Perang)');
      const line1 = lastReaction?.overallEq || 'Angkat botol/spatula & bawa ke mulut tabung uji untuk tuang';
      const line2 = lastReaction?.observation || 'Guna Br₂/KMnO₄ untuk Fe²⁺→Fe³⁺ atau Zn untuk Fe³⁺→Fe²⁺';
      const tex = createLabBoardTexture(THREE, title, line1, line2);
      board.material = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      if (oldMat?.map) oldMat.map.dispose();
      if (oldMat) oldMat.dispose();
    }
  }, [currentIon, confirmState, lastReaction]);

  // Initialize Three.js + WebXR Interactive Lab Bench
  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;

    const initThree = async () => {
      const container = containerRef.current;
      if (!container) return;

      const THREE = await import('three');
      const { XRHandModelFactory } = await import('three/examples/jsm/webxr/XRHandModelFactory.js');
      if (!mounted) return;
      threeModRef.current = THREE;

      const width = container.clientWidth || 640;
      const height = container.clientHeight || 430;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#020617');
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      rendererRef.current = renderer;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Lighting
      scene.add(new THREE.AmbientLight('#e2e8f0', 0.95));
      const keyLight = new THREE.DirectionalLight('#ffffff', 1.35);
      keyLight.position.set(4, 8, 6);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight('#38bdf8', 0.7);
      rimLight.position.set(-5, 3, -5);
      scene.add(rimLight);

      // Bench Group (centered at y = 0 on desktop, y = 0.85, z = -1.6 in WebXR VR)
      const benchGroup = new THREE.Group();
      scene.add(benchGroup);
      benchGroupRef.current = benchGroup;

      // Lab Table Surface
      const tableMesh = new THREE.Mesh(
        new THREE.BoxGeometry(8.5, 0.25, 3.2),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6, metalness: 0.2 })
      );
      tableMesh.position.set(0, -1.15, 0);
      benchGroup.add(tableMesh);

      // Test Tube Stand + Main Test Tube at center (0, 0, 0)
      const standBase = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.14, 0.9),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.5 })
      );
      standBase.position.set(0, -0.96, 0);
      benchGroup.add(standBase);

      const tubeGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 2.1, 32, 1, true),
        new THREE.MeshPhysicalMaterial({
          color: '#e0f2fe',
          transparent: true,
          opacity: 0.28,
          roughness: 0.1,
          side: THREE.DoubleSide,
        })
      );
      tubeGlass.position.set(0, 0.12, 0);
      benchGroup.add(tubeGlass);

      // Tube Liquid
      const tubeLiquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.29, 0.29, 1.25, 32),
        new THREE.MeshStandardMaterial({
          color: '#4ade80',
          transparent: true,
          opacity: 0.68,
          roughness: 0.2,
        })
      );
      tubeLiquid.position.set(0, -0.25, 0);
      benchGroup.add(tubeLiquid);
      tubeLiquidMeshRef.current = tubeLiquid;

      // Precipitate Layer at bottom of test tube
      const precipitate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.26, 24),
        new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.85 })
      );
      precipitate.position.set(0, -0.74, 0);
      precipitate.visible = false;
      benchGroup.add(precipitate);
      precipitateMeshRef.current = precipitate;

      // Pour Target Ring above Test Tube mouth
      const pourRing = new THREE.Mesh(
        new THREE.RingGeometry(0.38, 0.48, 32),
        new THREE.MeshBasicMaterial({
          color: '#22d3ee',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.0,
        })
      );
      pourRing.rotation.x = Math.PI / 2;
      pourRing.position.set(0, 1.35, 0);
      benchGroup.add(pourRing);
      pourZoneRingRef.current = pourRing;

      // Animated Falling Droplets Group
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

      // Build 5 Interactive 3D Apparatus (Bottles & Spatula)
      apparatusMeshesRef.current.clear();
      for (const item of BENCH_APPARATUS) {
        const itemGroup = new THREE.Group();
        itemGroup.position.set(item.benchX, -0.65, item.benchZ);
        itemGroup.userData = { apparatusId: item.id, homeX: item.benchX, homeY: -0.65, homeZ: item.benchZ };

        if (item.kind === 'bottle') {
          const body = new THREE.Mesh(
            new THREE.CylinderGeometry(0.26, 0.28, 0.72, 24),
            new THREE.MeshStandardMaterial({ color: item.colorHex, roughness: 0.3 })
          );
          body.userData = { apparatusId: item.id };
          itemGroup.add(body);

          const neck = new THREE.Mesh(
            new THREE.CylinderGeometry(0.10, 0.13, 0.26, 16),
            new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.2 })
          );
          neck.position.y = 0.48;
          neck.userData = { apparatusId: item.id };
          itemGroup.add(neck);
        } else {
          // Spatula with metal powder heap
          const handle = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.75, 0.06),
            new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.6, roughness: 0.3 })
          );
          handle.rotation.z = -0.35;
          handle.userData = { apparatusId: item.id };
          itemGroup.add(handle);

          const powder = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 16, 12),
            new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.9 })
          );
          powder.scale.set(1.2, 0.65, 1);
          powder.position.set(-0.18, 0.35, 0);
          powder.userData = { apparatusId: item.id };
          itemGroup.add(powder);
        }

        // Crisp floating label on bottle/spatula
        const lblCanvas = document.createElement('canvas');
        lblCanvas.width = 256;
        lblCanvas.height = 96;
        const lctx = lblCanvas.getContext('2d')!;
        lctx.fillStyle = '#0f172a';
        lctx.fillRect(0, 0, 256, 96);
        lctx.strokeStyle = item.liquidHex;
        lctx.lineWidth = 6;
        lctx.strokeRect(3, 3, 250, 90);
        lctx.fillStyle = '#ffffff';
        lctx.font = 'bold 34px system-ui, sans-serif';
        lctx.textAlign = 'center';
        lctx.fillText(item.formula, 128, 44);
        lctx.fillStyle = '#cbd5e1';
        lctx.font = '600 22px system-ui, sans-serif';
        lctx.fillText(item.label, 128, 78);

        const lblTex = new THREE.CanvasTexture(lblCanvas);
        const lblPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(0.82, 0.30),
          new THREE.MeshBasicMaterial({ map: lblTex, side: THREE.DoubleSide })
        );
        lblPlane.position.set(0, -0.45, 0.35);
        lblPlane.userData = { apparatusId: item.id };
        itemGroup.add(lblPlane);

        benchGroup.add(itemGroup);
        apparatusMeshesRef.current.set(item.id, itemGroup);
      }

      // Floating VR Info Board behind the Test Tube
      const boardTex = createLabBoardTexture(
        THREE,
        'Tabung Uji: Larutan Ion Fe²⁺ (Hijau Muda)',
        'Angkat botol/spatula & bawa ke mulut tabung uji untuk tuang',
        'Guna Br₂/KMnO₄ untuk Fe²⁺→Fe³⁺ atau Zn untuk Fe³⁺→Fe²⁺'
      );
      const vrBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 0.95),
        new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide })
      );
      vrBoard.position.set(0, 2.15, -0.8);
      benchGroup.add(vrBoard);
      vrBoardMeshRef.current = vrBoard;

      // Setup WebXR Controllers + Bare-Hand Tracking for Any Headset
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
          new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.75 })
        );
        controller.add(line);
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

        // Bare-Hand Tracking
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
        if (!container || !rendererRef.current || !cameraRef.current) return;
        const w = container.clientWidth || 640;
        const h = container.clientHeight || 430;
        cameraRef.current.aspect = w / h;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      renderer.setAnimationLoop((timeMs: number) => {
        if (!mounted) return;
        const inXR = renderer.xr.isPresenting;

        if (inXR) {
          benchGroup.position.set(0, 1.05, -1.65);
          benchGroup.scale.setScalar(0.48);
        } else {
          benchGroup.position.set(0, 0, 0);
          benchGroup.scale.setScalar(1);
        }

        // Update dragged apparatus in WebXR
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

          // Check if over test tube mouth (x ~ 0, z ~ 0, y > 0.6)
          const overMouth = Math.hypot(group.position.x, group.position.z) < 0.75 && group.position.y > 0.5;
          group.rotation.z = overMouth ? (group.position.x >= 0 ? 0.65 : -0.65) : 0;
          if (pourZoneRingRef.current) {
            pourZoneRingRef.current.material.opacity = overMouth ? 0.95 : 0.4;
          }
          if (overMouth && !pourTriggeredRef.current) {
            pourTriggeredRef.current = true;
            triggerPourReaction(id);
          }
        } else if (pourZoneRingRef.current) {
          pourZoneRingRef.current.material.opacity = draggedApparatusRef.current ? 0.45 : 0.0;
        }

        // Animate droplets when pouring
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
          camera.lookAt(0, 0.2, 0);
        }

        if (vrStereoRef.current && !inXR) {
          const w = renderer.domElement.clientWidth || 640;
          const h = renderer.domElement.clientHeight || 430;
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

      return () => window.removeEventListener('resize', handleResize);
    };

    initThree();

    return () => {
      mounted = false;
      if (rendererRef.current) {
        rendererRef.current.setAnimationLoop(null);
        rendererRef.current.dispose();
        rendererRef.current = null;
      }
    };
  }, [isOpen, triggerPourReaction]);

  // Toggle droplet visibility
  useEffect(() => {
    if (dropletGroupRef.current) {
      dropletGroupRef.current.visible = Boolean(pouringApparatusId);
    }
  }, [pouringApparatusId]);

  const handleEnterWebXR = async () => {
    const renderer = rendererRef.current;
    const navAny = navigator as any;
    if (!renderer || !navAny?.xr) return;
    try {
      if (webXRActive) {
        const session = renderer.xr.getSession();
        if (session) await session.end();
        setWebXRActive(false);
        return;
      }
      renderer.xr.enabled = true;
      const session = await navAny.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      session.addEventListener('end', () => setWebXRActive(false));
      await renderer.xr.setSession(session);
      setWebXRActive(true);
      analytics.recordSimulationClick(SIM_ID, 3);
    } catch {
      setWebXRActive(false);
    }
  };

  // Desktop / iPad 3D Mouse/Pointer Drag & Drop for Apparatus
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
        Math.max(-3.6, Math.min(3.6, targetPt.x)),
        Math.max(-0.5, Math.min(2.1, targetPt.y)),
        0
      );

      const overMouth = Math.hypot(group.position.x, group.position.z) < 0.72 && group.position.y > 0.65;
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
      orbitRef.current.phi = Math.max(0.35, Math.min(1.5, orbitRef.current.phi - dy * 0.006));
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
                  ANGKAT & TUANG RADAS
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Angkat botol reagen / spatula di atas meja 3D dan bawa ke mulut tabung uji untuk menuang
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {webXRSupported && (
              <button
                type="button"
                onClick={handleEnterWebXR}
                className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Glasses className="w-3.5 h-3.5" />
                <span>{webXRActive ? 'Keluar WebXR' : 'Masuk VR (WebXR)'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setVrStereoMode((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                vrStereoMode
                  ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <Glasses className="w-3.5 h-3.5" />
              <span>{vrStereoMode ? 'Mod VR Aktif' : 'Mod VR'}</span>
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
                      orbitRef.current = { theta: 0, phi: 1.15, radius: 7.2 };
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
                    : 'Klik & seret botol/spatula ke mulut tabung uji · Seret latar untuk pusing 360°'}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT 4 COLS: Quick Actions & Live Equations */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            {/* Quick Apparatus Actions */}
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

            {/* Reaction Equations & Observations */}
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
                    Angkat mana-mana botol atau spatula di atas meja 3D dan tuang ke dalam tabung uji untuk melihat tindak balas redoks dan ujian pengesahan.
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
