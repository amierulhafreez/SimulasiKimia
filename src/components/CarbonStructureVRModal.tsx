import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  X,
  Glasses,
  RotateCcw,
  Box,
  Sparkles,
  CheckCircle2,
  Atom as AtomIcon,
  Move3d,
  Plus,
  Link2,
  Trash2,
  Info,
  RefreshCw,
} from 'lucide-react';
import {
  ATOM_MAP,
  ATOM_PALETTE,
  BondOrder,
  CARBON_COMPOUNDS,
  CarbonCompound,
  ElementSymbol,
  EMPTY_COUNTS,
  AtomCounts,
  computeBondSignature,
  findExactCompounds,
  formatFormulaFromCounts,
} from '../data/carbonStructures';
import { analytics } from '../services/analytics';
import {
  checkWebXRSupport,
  startWebXRSession,
  formatWebXRError,
  XRRefSpaceType,
} from '../utils/webxr';

const SIM_ID = 'formula-struktur-karbon';

interface Node3D {
  id: number;
  element: ElementSymbol;
  x: number;
  y: number;
  z: number;
  isFunctional?: boolean;
}

interface Bond3D {
  from: number;
  to: number;
  order: BondOrder;
}

const ATOM_RADIUS: Record<ElementSymbol, number> = {
  C: 0.44,
  H: 0.27,
  O: 0.40,
  N: 0.41,
  Cl: 0.46,
  Br: 0.50,
  I: 0.54,
};

// Convert 2D KSSM compound coordinates (gx, gy) into chemically realistic 3D tetrahedral/planar positions
function compoundTo3D(compound: CarbonCompound): { nodes: Node3D[]; bonds: Bond3D[] } {
  const n = compound.nodes.length;
  if (n === 0) return { nodes: [], bonds: [] };

  let sumX = 0;
  let sumY = 0;
  for (const node of compound.nodes) {
    sumX += node.gx;
    sumY += node.gy;
  }
  const cx = sumX / n;
  const cy = sumY / n;

  const hasMultipleBond = new Set<number>();
  for (const b of compound.bonds) {
    if (b.order >= 2) {
      hasMultipleBond.add(b.from);
      hasMultipleBond.add(b.to);
    }
  }

  const scale = 1.35;
  const nodes: Node3D[] = compound.nodes.map((node, idx) => {
    const x = (node.gx - cx) * scale;
    const y = -(node.gy - cy) * scale;
    let z = 0;

    if (node.element === 'C' || node.element === 'N' || node.element === 'O') {
      if (!hasMultipleBond.has(idx)) {
        z = idx % 2 === 0 ? 0.28 : -0.28;
      }
    } else {
      const neighborBond = compound.bonds.find((b) => b.from === idx || b.to === idx);
      const parentIdx = neighborBond
        ? neighborBond.from === idx
          ? neighborBond.to
          : neighborBond.from
        : -1;
      if (parentIdx >= 0 && !hasMultipleBond.has(parentIdx)) {
        const parent = compound.nodes[parentIdx];
        const dx = node.gx - parent.gx;
        const dy = node.gy - parent.gy;
        if (Math.abs(dy) > Math.abs(dx)) {
          z = dy < 0 ? 0.52 : -0.52;
        } else {
          z = idx % 2 === 0 ? 0.45 : -0.45;
        }
      }
    }

    return {
      id: idx,
      element: node.element,
      x,
      y,
      z,
      isFunctional: node.isFunctional,
    };
  });

  const bonds: Bond3D[] = compound.bonds.map((b) => ({
    from: b.from,
    to: b.to,
    order: b.order,
  }));

  return { nodes, bonds };
}

// Helper to draw crisp 3D CanvasTexture buttons & status boards for WebXR VR mode
function createVRLabelTexture(
  THREE: any,
  title: string,
  subtitle: string,
  bgHex: string,
  borderHex: string,
  width = 320,
  height = 110
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, width - 6, height - 6);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width / 2, subtitle ? height * 0.38 : height / 2);

  if (subtitle) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, width / 2, height * 0.72);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const CarbonStructureVRModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [vrModeTab, setVrModeTab] = useState<'teroka' | 'bina'>('teroka');
  const [selectedCompoundId, setSelectedCompoundId] = useState<string>('etanol');
  const [vrStereoMode, setVrStereoMode] = useState<boolean>(false);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [webXRSupported, setWebXRSupported] = useState<boolean>(false);
  const [webXRReason, setWebXRReason] = useState<string>('');
  const [webXRActive, setWebXRActive] = useState<boolean>(false);
  const [webXRError, setWebXRError] = useState<string | null>(null);
  const [selectedAtomInfo, setSelectedAtomInfo] = useState<{
    id: number;
    element: ElementSymbol;
    isFunctional?: boolean;
  } | null>(null);

  // 3D Builder state (Mod Bina 3D)
  const [builderNodes, setBuilderNodes] = useState<Node3D[]>([
    { id: 1, element: 'C', x: -0.68, y: 0, z: 0 },
    { id: 2, element: 'C', x: 0.68, y: 0, z: 0 },
  ]);
  const [builderBonds, setBuilderBonds] = useState<Bond3D[]>([{ from: 1, to: 2, order: 1 }]);
  const [nextNodeId, setNextNodeId] = useState<number>(3);
  const [activeBondOrder, setActiveBondOrder] = useState<BondOrder>(1);
  const [bondStartNodeId, setBondStartNodeId] = useState<number | null>(null);
  const [builderCelebratedId, setBuilderCelebratedId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<any>(null);
  const sceneRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const moleculeGroupRef = useRef<any>(null);
  const vrPanelGroupRef = useRef<any>(null);
  const vrStatusMeshRef = useRef<any>(null);
  const vrButtonMeshesRef = useRef<any[]>([]);
  const atomMeshesRef = useRef<any[]>([]);
  const threeModRef = useRef<any>(null);

  // WebXR grab state (for moving atoms in 3D space with any VR controller or bare hand)
  const grabbedAtomRef = useRef<{
    nodeId: number;
    inputSourceObj: any;
    distance: number;
    mesh: any;
  } | null>(null);

  // Orbit camera spherical coordinates
  const orbitRef = useRef<{ theta: number; phi: number; radius: number }>({
    theta: 0.4,
    phi: 1.25,
    radius: 7.5,
  });
  const isDraggingRef = useRef<boolean>(false);
  const dragMovedRef = useRef<boolean>(false);
  const lastPtrRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const autoRotateRef = useRef<boolean>(autoRotate);
  const vrStereoRef = useRef<boolean>(vrStereoMode);

  // Refs for latest React callbacks inside WebXR animation/event loop
  const vrModeTabRef = useRef(vrModeTab);
  const bondStartRef = useRef(bondStartNodeId);
  const activeBondOrderRef = useRef(activeBondOrder);
  const xrRefSpaceTypeRef = useRef<XRRefSpaceType>('local-floor');
  const rebuildMoleculeMeshesRef = useRef<() => void>(() => {});
  const handleAddBuilderAtomRef = useRef<(el: ElementSymbol) => void>(() => {});
  const handleResetBuilderRef = useRef<() => void>(() => {});
  const handleAtomInteractRef = useRef<(nodeId: number, element: ElementSymbol, isFunctional?: boolean) => void>(() => {});

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    vrStereoRef.current = vrStereoMode;
  }, [vrStereoMode]);

  useEffect(() => {
    vrModeTabRef.current = vrModeTab;
  }, [vrModeTab]);

  useEffect(() => {
    bondStartRef.current = bondStartNodeId;
  }, [bondStartNodeId]);

  useEffect(() => {
    activeBondOrderRef.current = activeBondOrder;
  }, [activeBondOrder]);

  const selectedCompound = useMemo(
    () => CARBON_COMPOUNDS.find((c) => c.id === selectedCompoundId) || CARBON_COMPOUNDS[0],
    [selectedCompoundId]
  );

  const builderCounts = useMemo<AtomCounts>(() => {
    const counts: AtomCounts = { ...EMPTY_COUNTS };
    for (const n of builderNodes) counts[n.element] += 1;
    return counts;
  }, [builderNodes]);

  const builderFormula = useMemo(() => formatFormulaFromCounts(builderCounts), [builderCounts]);

  const builderMatches = useMemo(() => {
    if (builderNodes.length === 0) return [];
    const candidates = findExactCompounds(builderCounts);
    if (candidates.length === 0) return [];
    const idxMap = new Map<number, number>();
    builderNodes.forEach((n, idx) => idxMap.set(n.id, idx));
    const userElements = builderNodes.map((n) => n.element);
    const userBonds = builderBonds
      .map((b) => ({
        from: idxMap.get(b.from) ?? -1,
        to: idxMap.get(b.to) ?? -1,
        order: b.order,
      }))
      .filter((b) => b.from >= 0 && b.to >= 0);
    const userSig = computeBondSignature(userElements, userBonds);
    return candidates.filter((comp) => {
      const compSig = computeBondSignature(
        comp.nodes.map((n) => n.element),
        comp.bonds
      );
      return compSig === userSig;
    });
  }, [builderNodes, builderBonds, builderCounts]);

  useEffect(() => {
    if (vrModeTab === 'bina' && builderMatches.length > 0) {
      const top = builderMatches[0];
      if (builderCelebratedId !== top.id) {
        setBuilderCelebratedId(top.id);
        analytics.recordSimulationClick(SIM_ID, 2);
        confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
      }
    }
  }, [vrModeTab, builderMatches, builderCelebratedId]);

  // Check WebXR support (works on Pico, Meta Quest, Apple Vision Pro, SteamVR, etc.)
  useEffect(() => {
    if (!isOpen) return;
    setWebXRError(null);
    checkWebXRSupport().then(({ supported, reason }) => {
      setWebXRSupported(supported);
      setWebXRReason(reason || '');
    });
  }, [isOpen]);

  // Add atom in 3D Builder
  const handleAddBuilderAtom = useCallback((el: ElementSymbol) => {
    setNextNodeId((prevId) => {
      const angle = prevId * 1.15;
      const dist = 1.4 + (prevId % 3) * 0.55;
      const z = (prevId % 2 === 0 ? 1 : -1) * 0.55;
      const newNode: Node3D = {
        id: prevId,
        element: el,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * (dist * 0.75),
        z,
      };
      setBuilderNodes((prev) => [...prev, newNode]);
      return prevId + 1;
    });
  }, []);

  const handleResetBuilder = useCallback(() => {
    setBuilderNodes([
      { id: 1, element: 'C', x: -0.68, y: 0, z: 0 },
      { id: 2, element: 'C', x: 0.68, y: 0, z: 0 },
    ]);
    setBuilderBonds([{ from: 1, to: 2, order: 1 }]);
    setNextNodeId(3);
    setBondStartNodeId(null);
    setBuilderCelebratedId(null);
  }, []);

  // Update floating in-VR status board texture
  useEffect(() => {
    const THREE = threeModRef.current;
    const statusMesh = vrStatusMeshRef.current;
    if (!THREE || !statusMesh) return;

    let title = '';
    let sub = '';
    if (vrModeTab === 'teroka') {
      title = `${selectedCompound.name} (${selectedCompound.molecularFormula})`;
      sub = `${selectedCompound.homologousSeries} · ${selectedCompound.functionalGroupNotation}`;
    } else if (builderMatches.length > 0) {
      title = `✓ Sah KSSM: ${builderMatches[0].name}`;
      sub = `${builderMatches[0].molecularFormula} · ${builderMatches[0].homologousSeries}`;
    } else {
      title = `Bina 3D: ${builderFormula}`;
      sub = 'Cubit/Grip atom untuk gerak · Trigger 2 atom untuk ikatan';
    }

    const oldMat = statusMesh.material;
    const tex = createVRLabelTexture(
      THREE,
      title,
      sub,
      builderMatches.length > 0 && vrModeTab === 'bina' ? '#064e3b' : '#0f172a',
      builderMatches.length > 0 && vrModeTab === 'bina' ? '#10b981' : '#38bdf8',
      700,
      140
    );
    statusMesh.material = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    if (oldMat?.map) oldMat.map.dispose();
    if (oldMat) oldMat.dispose();
  }, [vrModeTab, selectedCompound, builderFormula, builderMatches]);

  // Rebuild 3D Molecule Mesh inside Three.js Group whenever compound or builder changes
  const rebuildMoleculeMeshes = useCallback(() => {
    const THREE = threeModRef.current;
    const group = moleculeGroupRef.current;
    if (!THREE || !group) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m: any) => m.dispose());
        else child.material.dispose();
      }
    }
    atomMeshesRef.current = [];

    const data =
      vrModeTab === 'teroka'
        ? compoundTo3D(selectedCompound)
        : { nodes: builderNodes, bonds: builderBonds };

    const nodeById = new Map<number, Node3D>();
    data.nodes.forEach((n) => nodeById.set(n.id, n));

    for (const node of data.nodes) {
      const def = ATOM_MAP[node.element];
      const radius = ATOM_RADIUS[node.element] || 0.35;
      const geo = new THREE.SphereGeometry(radius, 32, 24);
      const isSelectedStart = vrModeTab === 'bina' && bondStartNodeId === node.id;
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(def.fill),
        roughness: node.element === 'H' ? 0.25 : 0.3,
        metalness: node.element === 'C' ? 0.25 : 0.1,
        emissive: isSelectedStart
          ? new THREE.Color('#22d3ee')
          : node.isFunctional
          ? new THREE.Color('#6366f1')
          : new THREE.Color('#000000'),
        emissiveIntensity: isSelectedStart ? 0.65 : node.isFunctional ? 0.25 : 0,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(node.x, node.y, node.z);
      mesh.userData = { nodeId: node.id, element: node.element, isFunctional: node.isFunctional };
      group.add(mesh);
      atomMeshesRef.current.push(mesh);

      if (node.isFunctional || isSelectedStart) {
        const ringGeo = new THREE.RingGeometry(radius + 0.06, radius + 0.11, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: isSelectedStart ? '#22d3ee' : '#fbbf24',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(node.x, node.y, node.z);
        ring.lookAt(cameraRef.current?.position || new THREE.Vector3(0, 0, 8));
        group.add(ring);
      }
    }

    const upVec = new THREE.Vector3(0, 1, 0);
    for (const bond of data.bonds) {
      const a = nodeById.get(bond.from);
      const b = nodeById.get(bond.to);
      if (!a || !b) continue;

      const start = new THREE.Vector3(a.x, a.y, a.z);
      const end = new THREE.Vector3(b.x, b.y, b.z);
      const dir = new THREE.Vector3().subVectors(end, start);
      const len = dir.length();
      if (len < 0.01) continue;

      const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(upVec, dir.clone().normalize());

      const perp = new THREE.Vector3(0, 0, 1);
      if (Math.abs(dir.clone().normalize().dot(perp)) > 0.9) {
        perp.set(1, 0, 0);
      }
      perp.crossVectors(dir, perp).normalize();

      const offsets =
        bond.order === 1 ? [0] : bond.order === 2 ? [-0.09, 0.09] : [-0.14, 0, 0.14];
      const cylRadius = bond.order === 1 ? 0.075 : 0.055;

      for (const off of offsets) {
        const cylGeo = new THREE.CylinderGeometry(cylRadius, cylRadius, len, 16);
        const cylMat = new THREE.MeshStandardMaterial({
          color: bond.order >= 2 ? '#38bdf8' : '#cbd5e1',
          roughness: 0.35,
          metalness: 0.3,
        });
        const cyl = new THREE.Mesh(cylGeo, cylMat);
        cyl.position.copy(mid).addScaledVector(perp, off);
        cyl.quaternion.copy(quat);
        group.add(cyl);
      }
    }
  }, [vrModeTab, selectedCompound, builderNodes, builderBonds, bondStartNodeId]);

  // Handle clicking an atom (desktop or VR trigger/pinch)
  const handleAtomInteract = useCallback((nodeId: number, element: ElementSymbol, isFunctional?: boolean) => {
    setSelectedAtomInfo({ id: nodeId, element, isFunctional });
    if (vrModeTabRef.current === 'bina') {
      const currentStart = bondStartRef.current;
      if (currentStart === null) {
        setBondStartNodeId(nodeId);
      } else if (currentStart === nodeId) {
        setBondStartNodeId(null);
      } else {
        const orderToUse = activeBondOrderRef.current;
        setBuilderBonds((prev) => {
          const exists = prev.find(
            (b) =>
              (b.from === currentStart && b.to === nodeId) ||
              (b.from === nodeId && b.to === currentStart)
          );
          if (exists) {
            return prev.map((b) => (b === exists ? { ...b, order: orderToUse } : b));
          }
          return [...prev, { from: currentStart, to: nodeId, order: orderToUse }];
        });
        setBondStartNodeId(null);
      }
    }
  }, []);

  // Lazy-load Three.js + Universal WebXR Controllers & Hand-Tracking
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
      const height = container.clientHeight || 420;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#020617');
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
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

      const ambient = new THREE.AmbientLight('#e2e8f0', 0.9);
      scene.add(ambient);
      const keyLight = new THREE.DirectionalLight('#ffffff', 1.4);
      keyLight.position.set(5, 8, 6);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight('#38bdf8', 0.75);
      rimLight.position.set(-6, -3, -5);
      scene.add(rimLight);

      const grid = new THREE.GridHelper(18, 24, '#0ea5e9', '#1e293b');
      grid.position.y = -3.2;
      scene.add(grid);

      const group = new THREE.Group();
      scene.add(group);
      moleculeGroupRef.current = group;

      // In-VR Floating 3D Control Panel (visible ONLY inside WebXR headset session)
      const vrPanel = new THREE.Group();
      vrPanel.visible = false;
      vrPanel.position.set(-1.65, 1.35, -1.75);
      vrPanel.rotation.y = 0.45;
      scene.add(vrPanel);
      vrPanelGroupRef.current = vrPanel;

      const panelActions: Array<{
        id: string;
        label: string;
        sub: string;
        bg: string;
        border: string;
        col: number;
        row: number;
      }> = [
        { id: 'add:C', label: '+C', sub: 'Karbon', bg: '#1e293b', border: '#64748b', col: 0, row: 0 },
        { id: 'add:H', label: '+H', sub: 'Hidrogen', bg: '#334155', border: '#e2e8f0', col: 1, row: 0 },
        { id: 'add:O', label: '+O', sub: 'Oksigen', bg: '#7f1d1d', border: '#ef4444', col: 0, row: 1 },
        { id: 'add:N', label: '+N', sub: 'Nitrogen', bg: '#1e3a8a', border: '#3b82f6', col: 1, row: 1 },
        { id: 'add:Cl', label: '+Cl', sub: 'Klorin', bg: '#14532d', border: '#22c55e', col: 0, row: 2 },
        { id: 'add:Br', label: '+Br', sub: 'Bromin', bg: '#78350f', border: '#f59e0b', col: 1, row: 2 },
        { id: 'bond:1', label: 'Ikatan 1', sub: 'Tunggal —', bg: '#0f172a', border: '#38bdf8', col: 0, row: 3 },
        { id: 'bond:2', label: 'Ikatan 2', sub: 'Ganda ═', bg: '#0f172a', border: '#38bdf8', col: 1, row: 3 },
        { id: 'mode:toggle', label: 'Tukar Mod', sub: 'Teroka / Bina', bg: '#312e81', border: '#818cf8', col: 0, row: 4 },
        { id: 'reset', label: 'Reset', sub: 'Mula Semula', bg: '#4c0519', border: '#f43f5e', col: 1, row: 4 },
      ];

      vrButtonMeshesRef.current = [];
      for (const act of panelActions) {
        const tex = createVRLabelTexture(THREE, act.label, act.sub, act.bg, act.border);
        const btnGeo = new THREE.PlaneGeometry(0.46, 0.16);
        const btnMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
        const btnMesh = new THREE.Mesh(btnGeo, btnMat);
        btnMesh.position.set(act.col * 0.50 - 0.25, 0.45 - act.row * 0.20, 0);
        btnMesh.userData = { vrAction: act.id };
        vrPanel.add(btnMesh);
        vrButtonMeshesRef.current.push(btnMesh);
      }

      // Floating Status Board above the molecule inside WebXR
      const statusTex = createVRLabelTexture(
        THREE,
        'Sebatian Karbon 3D VR',
        'Cubit/Grip atom untuk gerak · Trigger 2 atom untuk ikatan',
        '#0f172a',
        '#38bdf8',
        700,
        140
      );
      const statusMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 0.35),
        new THREE.MeshBasicMaterial({ map: statusTex, side: THREE.DoubleSide })
      );
      statusMesh.position.set(0, 2.25, -2.05);
      statusMesh.visible = false;
      scene.add(statusMesh);
      vrStatusMeshRef.current = statusMesh;

      // Setup Universal WebXR Controllers (Laser Pointer) + Bare-Hand Tracking (XRHand)
      const raycaster = new THREE.Raycaster();
      const tempMatrix = new THREE.Matrix4();

      const getRayHits = (obj: any, targets: any[]) => {
        tempMatrix.identity().extractRotation(obj.matrixWorld);
        raycaster.ray.origin.setFromMatrixPosition(obj.matrixWorld);
        raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
        return raycaster.intersectObjects(targets, false);
      };

      const executeVRAction = (action: string) => {
        if (action.startsWith('add:')) {
          setVrModeTab('bina');
          handleAddBuilderAtomRef.current(action.replace('add:', '') as ElementSymbol);
        } else if (action.startsWith('bond:')) {
          setActiveBondOrder(Number(action.replace('bond:', '')) as BondOrder);
        } else if (action === 'mode:toggle') {
          setVrModeTab((m) => (m === 'teroka' ? 'bina' : 'teroka'));
        } else if (action === 'reset') {
          handleResetBuilderRef.current();
        }
      };

      const handModelFactory = new XRHandModelFactory();

      for (let i = 0; i < 2; i++) {
        // 1. Controller with laser ray (Meta Quest, Pico, Vive, SteamVR, etc.)
        const controller = renderer.xr.getController(i);
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0, -4),
        ]);
        const lineMat = new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.8 });
        controller.add(new THREE.Line(lineGeo, lineMat));
        const reticle = new THREE.Mesh(
          new THREE.SphereGeometry(0.016, 10, 10),
          new THREE.MeshBasicMaterial({ color: '#facc15' })
        );
        reticle.position.set(0, 0, -2.0);
        controller.add(reticle);
        scene.add(controller);

        controller.addEventListener('selectstart', () => {
          const panelHits = getRayHits(controller, vrButtonMeshesRef.current);
          if (panelHits.length > 0) {
            const action = panelHits[0].object.userData?.vrAction;
            if (action) executeVRAction(action);
            return;
          }
          const atomHits = getRayHits(controller, atomMeshesRef.current);
          if (atomHits.length > 0) {
            const { nodeId, element, isFunctional } = atomHits[0].object.userData;
            handleAtomInteractRef.current(nodeId, element, isFunctional);
          }
        });

        controller.addEventListener('squeezestart', () => {
          if (vrModeTabRef.current !== 'bina') return;
          const atomHits = getRayHits(controller, atomMeshesRef.current);
          if (atomHits.length > 0) {
            const hit = atomHits[0];
            grabbedAtomRef.current = {
              nodeId: hit.object.userData.nodeId,
              inputSourceObj: controller,
              distance: hit.distance,
              mesh: hit.object,
            };
          }
        });

        controller.addEventListener('squeezeend', () => {
          if (grabbedAtomRef.current && grabbedAtomRef.current.inputSourceObj === controller) {
            const { nodeId, mesh } = grabbedAtomRef.current;
            const pos = mesh.position;
            setBuilderNodes((prev) =>
              prev.map((n) => (n.id === nodeId ? { ...n, x: pos.x, y: pos.y, z: pos.z } : n))
            );
            grabbedAtomRef.current = null;
          }
        });

        // 2. Bare-Hand Tracking (XRHand — Pico 4, Quest 2/3, Vision Pro, etc.)
        const hand = renderer.xr.getHand(i);
        hand.add(handModelFactory.createHandModel(hand, 'spheres'));
        scene.add(hand);

        hand.addEventListener('pinchstart', () => {
          // Check proximity to VR Panel buttons or atoms using index tip joint
          const indexTip = (hand as any).joints?.['index-finger-tip'];
          if (!indexTip) return;
          const tipPos = new THREE.Vector3();
          indexTip.getWorldPosition(tipPos);

          // Check VR panel buttons within 0.25m
          for (const btn of vrButtonMeshesRef.current) {
            const btnPos = new THREE.Vector3();
            btn.getWorldPosition(btnPos);
            if (tipPos.distanceTo(btnPos) < 0.26) {
              const action = btn.userData?.vrAction;
              if (action) executeVRAction(action);
              return;
            }
          }

          // Check nearest atom within 0.35m to grab & move in 3D
          let closestAtom: any = null;
          let minD = 0.35;
          for (const atomMesh of atomMeshesRef.current) {
            const aPos = new THREE.Vector3();
            atomMesh.getWorldPosition(aPos);
            const d = tipPos.distanceTo(aPos);
            if (d < minD) {
              minD = d;
              closestAtom = atomMesh;
            }
          }
          if (closestAtom) {
            if (vrModeTabRef.current === 'bina') {
              grabbedAtomRef.current = {
                nodeId: closestAtom.userData.nodeId,
                inputSourceObj: indexTip,
                distance: 0,
                mesh: closestAtom,
              };
            }
            handleAtomInteractRef.current(
              closestAtom.userData.nodeId,
              closestAtom.userData.element,
              closestAtom.userData.isFunctional
            );
          }
        });

        hand.addEventListener('pinchend', () => {
          if (grabbedAtomRef.current) {
            const { nodeId, mesh } = grabbedAtomRef.current;
            const pos = mesh.position;
            setBuilderNodes((prev) =>
              prev.map((n) => (n.id === nodeId ? { ...n, x: pos.x, y: pos.y, z: pos.z } : n))
            );
            grabbedAtomRef.current = null;
          }
        });
      }

      rebuildMoleculeMeshesRef.current();

      const handleResize = () => {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
          if (!container || !rendererRef.current || !cameraRef.current) return;
          if (rendererRef.current.xr?.isPresenting) return;
          const w = container.clientWidth || 640;
          const h = container.clientHeight || 420;
          cameraRef.current.aspect = w / h;
          cameraRef.current.updateProjectionMatrix();
          rendererRef.current.setSize(w, h);
        });
      };
      window.addEventListener('resize', handleResize);
      removeResize = () => window.removeEventListener('resize', handleResize);

      renderer.setAnimationLoop(() => {
        if (!mounted) return;
        const inXR = renderer.xr.isPresenting;

        // Toggle VR panel & tabletop placement automatically when inside WebXR
        const isLocalRef = xrRefSpaceTypeRef.current === 'local';
        if (vrPanelGroupRef.current) {
          vrPanelGroupRef.current.visible = inXR;
          if (inXR) vrPanelGroupRef.current.position.set(-1.65, isLocalRef ? 0.0 : 1.35, -1.75);
        }
        if (vrStatusMeshRef.current) {
          vrStatusMeshRef.current.visible = inXR;
          if (inXR) vrStatusMeshRef.current.position.set(0, isLocalRef ? 0.9 : 2.25, -2.05);
        }
        if (inXR) {
          group.position.set(0, isLocalRef ? 0.0 : 1.35, -2.0);
          group.scale.setScalar(0.55);
          grid.position.y = isLocalRef ? -1.35 : 0;

          // Update grabbed atom position smoothly in 3D space
          if (grabbedAtomRef.current) {
            const { inputSourceObj, distance, mesh } = grabbedAtomRef.current;
            const worldTarget = new THREE.Vector3();
            if (distance > 0) {
              tempMatrix.identity().extractRotation(inputSourceObj.matrixWorld);
              const origin = new THREE.Vector3().setFromMatrixPosition(inputSourceObj.matrixWorld);
              const dir = new THREE.Vector3(0, 0, -1).applyMatrix4(tempMatrix);
              worldTarget.copy(origin).addScaledVector(dir, distance);
            } else {
              inputSourceObj.getWorldPosition(worldTarget);
            }
            group.worldToLocal(worldTarget);
            mesh.position.copy(worldTarget);
          }
        } else {
          group.position.set(0, 0, 0);
          group.scale.setScalar(1);
          grid.position.y = -3.2;
        }

        if (autoRotateRef.current && !isDraggingRef.current && !inXR) {
          orbitRef.current.theta += 0.0045;
        }

        const { theta, phi, radius } = orbitRef.current;
        if (!inXR) {
          camera.position.x = radius * Math.sin(phi) * Math.sin(theta);
          camera.position.y = radius * Math.cos(phi);
          camera.position.z = radius * Math.sin(phi) * Math.cos(theta);
          camera.lookAt(0, 0, 0);
        }

        if (vrStereoRef.current && !inXR) {
          const w = renderer.domElement.clientWidth || 640;
          const h = renderer.domElement.clientHeight || 420;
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
        } else if (!inXR) {
          const w = renderer.domElement.clientWidth || 640;
          const h = renderer.domElement.clientHeight || 420;
          renderer.setViewport(0, 0, w, h);
          renderer.render(scene, camera);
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
    handleAddBuilderAtomRef.current = handleAddBuilderAtom;
  }, [handleAddBuilderAtom]);

  useEffect(() => {
    handleResetBuilderRef.current = handleResetBuilder;
  }, [handleResetBuilder]);

  useEffect(() => {
    handleAtomInteractRef.current = handleAtomInteract;
  }, [handleAtomInteract]);

  useEffect(() => {
    rebuildMoleculeMeshesRef.current = rebuildMoleculeMeshes;
    rebuildMoleculeMeshes();
  }, [rebuildMoleculeMeshes]);

  useEffect(() => {
    if (!isOpen || !vrStereoMode) return;
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.alpha !== null && e.beta !== null) {
        orbitRef.current.theta = (e.alpha * Math.PI) / 180;
        orbitRef.current.phi = Math.max(0.35, Math.min(2.7, (e.beta * Math.PI) / 180));
      }
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [isOpen, vrStereoMode]);

  // Enter universal WebXR Immersive VR Session (Pico, Meta Quest, Vision Pro, Vive, SteamVR)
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

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragMovedRef.current) return;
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
    const hits = raycaster.intersectObjects(atomMeshesRef.current, false);

    if (hits.length > 0) {
      const { nodeId, element, isFunctional } = hits[0].object.userData as {
        nodeId: number;
        element: ElementSymbol;
        isFunctional?: boolean;
      };
      handleAtomInteract(nodeId, element, isFunctional);
    } else {
      setSelectedAtomInfo(null);
      if (vrModeTab === 'bina') setBondStartNodeId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-6xl max-h-[95vh] bg-slate-900 border border-slate-700/80 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col text-slate-100">
        {/* Top Bar */}
        <div className="px-4 sm:px-6 py-3 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-600 flex items-center justify-center shadow-lg">
              <Box className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-bold text-sm sm:text-base text-white">
                  Sebatian Karbon 3D & VR Explorer
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                  WEBXR + HAND TRACKING
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Sokong semua headset VR (Pico, Meta Quest, Vision Pro, PCVR) & pelayar 3D 360°
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
              <button
                type="button"
                onClick={() => setVrModeTab('teroka')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                  vrModeTab === 'teroka' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Teroka Molekul 3D
              </button>
              <button
                type="button"
                onClick={() => setVrModeTab('bina')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                  vrModeTab === 'bina' ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Bina Struktur 3D
              </button>
            </div>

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
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                vrStereoMode
                  ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
              title="Mod Stereo Cardboard (Skrin belah dua untuk telefon)"
            >
              <Glasses className="w-3.5 h-3.5" />
              <span>{vrStereoMode ? 'Stereo Aktif' : 'Mod Stereo'}</span>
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

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT 8 COLS: Three.js 3D / VR Viewport */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            <div className="relative rounded-2xl bg-slate-950 border border-slate-700/80 overflow-hidden min-h-[380px] sm:min-h-[450px]">
              {/* Top Overlay HUD */}
              <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                <div className="bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-3 py-2">
                  {vrModeTab === 'teroka' ? (
                    <>
                      <div className="text-[10px] uppercase tracking-wider text-indigo-400 font-bold">
                        {selectedCompound.homologousSeries} · {selectedCompound.categoryType}
                      </div>
                      <div className="text-sm font-extrabold text-white mt-0.5">
                        {selectedCompound.name} ({selectedCompound.molecularFormula})
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-[10px] uppercase tracking-wider text-cyan-400 font-bold">
                        Pembina Molekul 3D (Klik 2 Atom untuk Ikatan)
                      </div>
                      <div className="text-sm font-extrabold text-white mt-0.5">
                        Formula: <span className="font-mono text-cyan-300">{builderFormula}</span>{' '}
                        {builderMatches.length > 0 && (
                          <span className="ml-1 text-emerald-300">· ✓ {builderMatches[0].name}</span>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => setAutoRotate((r) => !r)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                      autoRotate
                        ? 'bg-indigo-600/80 border-indigo-400 text-white'
                        : 'bg-slate-900/80 border-slate-700 text-slate-300'
                    }`}
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Auto-Pusing</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      orbitRef.current = { theta: 0.4, phi: 1.25, radius: 7.5 };
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white text-[11px] font-bold cursor-pointer"
                  >
                    Reset Kamera
                  </button>
                </div>
              </div>

              <div
                ref={containerRef}
                onMouseDown={(e) => {
                  isDraggingRef.current = true;
                  dragMovedRef.current = false;
                  lastPtrRef.current = { x: e.clientX, y: e.clientY };
                }}
                onMouseMove={(e) => {
                  if (!isDraggingRef.current) return;
                  const dx = e.clientX - lastPtrRef.current.x;
                  const dy = e.clientY - lastPtrRef.current.y;
                  if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMovedRef.current = true;
                  lastPtrRef.current = { x: e.clientX, y: e.clientY };
                  orbitRef.current.theta -= dx * 0.008;
                  orbitRef.current.phi = Math.max(
                    0.25,
                    Math.min(2.85, orbitRef.current.phi - dy * 0.008)
                  );
                }}
                onMouseUp={() => {
                  isDraggingRef.current = false;
                }}
                onMouseLeave={() => {
                  isDraggingRef.current = false;
                }}
                onWheel={(e) => {
                  if (e.ctrlKey || e.metaKey) return;
                  e.stopPropagation();
                  orbitRef.current.radius = Math.max(
                    3.5,
                    Math.min(14, orbitRef.current.radius + e.deltaY * 0.006)
                  );
                }}
                onClick={handleStageClick}
                className="w-full h-[380px] sm:h-[450px] cursor-grab active:cursor-grabbing"
              />

              {selectedAtomInfo && (
                <div className="absolute bottom-10 left-3 z-20 bg-slate-900/90 backdrop-blur-md border border-cyan-500/50 rounded-xl px-3 py-2 text-xs">
                  <span className="font-bold text-cyan-300">
                    Atom {ATOM_MAP[selectedAtomInfo.element].name} ({selectedAtomInfo.element})
                  </span>{' '}
                  · Valensi: <strong>{ATOM_MAP[selectedAtomInfo.element].valency} ikatan</strong>
                  {selectedAtomInfo.isFunctional && (
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                      Kumpulan Berfungsi
                    </span>
                  )}
                </div>
              )}

              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-900/80 border border-slate-700/70 text-[10px] text-slate-300 flex items-center gap-1.5 pointer-events-none whitespace-nowrap">
                <Move3d className="w-3 h-3 text-indigo-400" />
                <span>Seret untuk pusing 360° · Skrol untuk zum · Dalam VR: Cubit/Grip untuk gerak atom</span>
              </div>
            </div>

            {/* CPK Color Legend */}
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">
                Kod Warna Atom 3D (CPK):
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {ATOM_PALETTE.map((a) => (
                  <span key={a.symbol} className="inline-flex items-center gap-1.5 text-slate-200 font-semibold">
                    <span
                      className="w-3 h-3 rounded-full border border-white/40"
                      style={{ backgroundColor: a.fill }}
                    />
                    {a.symbol} ({a.name})
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT 4 COLS */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            {vrModeTab === 'teroka' ? (
              <>
                <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                    <AtomIcon className="w-3.5 h-3.5" />
                    <span>Pilih Sebatian Karbon KSSM ({CARBON_COMPOUNDS.length})</span>
                  </div>
                  <div className="max-h-48 overflow-y-auto pr-1 grid grid-cols-1 gap-1.5">
                    {CARBON_COMPOUNDS.map((c) => {
                      const active = c.id === selectedCompoundId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCompoundId(c.id);
                            setSelectedAtomInfo(null);
                          }}
                          className={`px-3 py-2 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                            active
                              ? 'bg-indigo-600/30 border-indigo-400 text-white'
                              : 'bg-slate-900/60 border-slate-700/70 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-bold">{c.name}</div>
                            <div className="text-[10px] text-slate-400">{c.homologousSeries}</div>
                          </div>
                          <span className="font-mono text-xs font-bold text-cyan-300">
                            {c.molecularFormula}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3.5 space-y-2.5 text-xs">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5" />
                    <span>Maklumat Sebatian & Sifat Fizik</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="bg-slate-900/70 rounded-xl p-2 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">Formula Am</div>
                      <div className="font-mono font-bold text-white mt-0.5">{selectedCompound.generalFormula}</div>
                    </div>
                    <div className="bg-slate-900/70 rounded-xl p-2 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">Kumpulan Berfungsi</div>
                      <div className="font-bold text-amber-300 mt-0.5">{selectedCompound.functionalGroupNotation}</div>
                    </div>
                    <div className="bg-slate-900/70 rounded-xl p-2 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">Keadaan & Takat Didih</div>
                      <div className="font-semibold text-white mt-0.5">
                        {selectedCompound.physical.stateAtRoomTemp} · {selectedCompound.physical.boilingPoint}
                      </div>
                    </div>
                    <div className="bg-slate-900/70 rounded-xl p-2 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">Keterlarutan Air</div>
                      <div className="font-semibold text-white mt-0.5">{selectedCompound.physical.solubilityWater}</div>
                    </div>
                  </div>

                  <p className="text-[11.5px] text-slate-200 leading-relaxed bg-slate-900/60 rounded-xl p-2.5 border border-slate-700/60">
                    {selectedCompound.kssmNote}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                      <Plus className="w-3.5 h-3.5" />
                      <span>1. Tambah Atom ke Ruang 3D</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleResetBuilder}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] font-bold text-slate-300 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {ATOM_PALETTE.map((a) => (
                      <button
                        key={a.symbol}
                        type="button"
                        onClick={() => handleAddBuilderAtom(a.symbol)}
                        className="py-1.5 px-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700 flex items-center justify-center gap-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/40"
                          style={{ backgroundColor: a.fill }}
                        />
                        <span>+{a.symbol}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5" />
                    <span>2. Jenis Ikatan Kovalen</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([1, 2, 3] as BondOrder[]).map((order) => (
                      <button
                        key={order}
                        type="button"
                        onClick={() => setActiveBondOrder(order)}
                        className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          activeBondOrder === order
                            ? 'bg-cyan-600 border-cyan-400 text-white'
                            : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {order === 1 ? 'Tunggal (—)' : order === 2 ? 'Ganda 2 (═)' : 'Ganda 3 (≡)'}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Klik <strong>atom pertama</strong> kemudian klik <strong>atom kedua</strong> di dalam paparan 3D untuk membentuk atau menukar ikatan.
                  </p>
                  {builderNodes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const lastId = builderNodes[builderNodes.length - 1].id;
                        setBuilderNodes((prev) => prev.slice(0, -1));
                        setBuilderBonds((prev) => prev.filter((b) => b.from !== lastId && b.to !== lastId));
                      }}
                      className="w-full py-1.5 rounded-xl bg-slate-900/80 hover:bg-rose-950/60 border border-slate-700 text-[11px] font-bold text-rose-300 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Buang Atom Terakhir</span>
                    </button>
                  )}
                </div>

                <div
                  className={`rounded-2xl border p-3 text-xs ${
                    builderMatches.length > 0
                      ? 'bg-emerald-950/40 border-emerald-500/50'
                      : 'bg-slate-800/50 border-slate-700/80'
                  }`}
                >
                  {builderMatches.length > 0 ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-emerald-300 font-extrabold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Sah KSSM: {builderMatches[0].name} ({builderMatches[0].molecularFormula})</span>
                      </div>
                      <p className="text-[11px] text-slate-200">{builderMatches[0].kssmNote}</p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-slate-300">
                      <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>
                        Teruskan menyambung atom mengikut valensi (C=4, H=1, O=2, N=3) untuk mengesahkan sebatian KSSM.
                      </span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
