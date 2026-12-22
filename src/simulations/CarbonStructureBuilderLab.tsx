import React, { useMemo, useState } from 'react';
import {
  Glasses,
  Minus,
  Plus,
  Flame,
  ClipboardList,
  BarChart3,
  CheckCircle2,
  Trash2,
  Eye,
  Wrench,
  Sparkles,
  Eraser,
  X,
} from 'lucide-react';
import { CarbonStructureVRModal } from '../components/CarbonStructureVRModal';
import { analytics } from '../services/analytics';
import {
  HomologousSeriesId,
  IupacPart,
  SERIES_META,
  SERIES_ORDER,
  StudioAtom,
  StudioBond,
  StudioCompound,
  getBoilingPointCurve,
  getCompoundsForSeriesAndN,
} from '../data/homologousStudioData';

const SIM_ID = 'formula-struktur-karbon';

type BuilderElement = 'C' | 'H' | 'O' | 'Cl' | 'Br';
type AttachChoice = 'H' | 'C' | 'OH' | 'DBL_O' | 'BRIDGE_O' | 'Cl' | 'Br';

interface BuilderAtom {
  id: string;
  element: BuilderElement;
  x: number;
  y: number;
}

interface BuilderBond {
  id: string;
  from: string;
  to: string;
  order: 1 | 2 | 3;
}

interface OpenSlot {
  atomId: string;
  x: number;
  y: number;
  angle: number;
}

interface LogEntry {
  id: string;
  seriesLabel: string;
  name: string;
  formula: string;
  bp: number;
  carbonPct: number;
  state: string;
}

const MAX_VALENCY: Record<BuilderElement, number> = {
  C: 4,
  O: 2,
  H: 1,
  Cl: 1,
  Br: 1,
};

const ATOM_MASS: Record<BuilderElement, number> = {
  C: 12,
  H: 1,
  O: 16,
  Cl: 35.5,
  Br: 80,
};

const ROLE_COLOR_MAP: Record<IupacPart['role'], string> = {
  alkyl: 'text-rose-600 bg-rose-50 border-rose-200',
  root: 'text-[#0071e3] bg-blue-50 border-blue-200',
  locant: 'text-amber-700 bg-amber-50 border-amber-200',
  suffix: 'text-emerald-700 bg-emerald-50 border-emerald-200',
};

const subNum = (num: number) =>
  num <= 1
    ? ''
    : String(num)
        .split('')
        .map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)])
        .join('');

function usedValencyOf(atomId: string, bonds: BuilderBond[]): number {
  return bonds
    .filter((b) => b.from === atomId || b.to === atomId)
    .reduce((acc, b) => acc + b.order, 0);
}

function getOpenSlots(atoms: BuilderAtom[], bonds: BuilderBond[]): OpenSlot[] {
  const slots: OpenSlot[] = [];
  const candidateAngles = [0, -Math.PI / 2, Math.PI / 2, Math.PI];

  for (const atom of atoms) {
    const need = MAX_VALENCY[atom.element] - usedValencyOf(atom.id, bonds);
    if (need <= 0) continue;

    // Find directions already occupied by existing neighbors
    const neighborAngles: number[] = [];
    for (const b of bonds) {
      if (b.from !== atom.id && b.to !== atom.id) continue;
      const otherId = b.from === atom.id ? b.to : b.from;
      const other = atoms.find((a) => a.id === otherId);
      if (other) {
        neighborAngles.push(Math.atan2(other.y - atom.y, other.x - atom.x));
      }
    }

    const freeAngles = candidateAngles.filter(
      (ang) =>
        !neighborAngles.some((na) => {
          let diff = Math.abs(ang - na);
          if (diff > Math.PI) diff = 2 * Math.PI - diff;
          return diff < 0.7;
        })
    );

    const dist = 50;
    for (let i = 0; i < need; i++) {
      const ang = freeAngles[i] ?? (i * Math.PI) / 2 + 0.6;
      const sx = Math.max(26, Math.min(534, atom.x + Math.cos(ang) * dist));
      const sy = Math.max(28, Math.min(252, atom.y + Math.sin(ang) * dist));
      slots.push({ atomId: atom.id, x: sx, y: sy, angle: ang });
    }
  }
  return slots;
}

function identifyBuilderCompound(atoms: BuilderAtom[], bonds: BuilderBond[]) {
  const counts: Record<BuilderElement, number> = { C: 0, H: 0, O: 0, Cl: 0, Br: 0 };
  for (const a of atoms) counts[a.element] += 1;

  const totalMass =
    counts.C * ATOM_MASS.C +
    counts.H * ATOM_MASS.H +
    counts.O * ATOM_MASS.O +
    counts.Cl * ATOM_MASS.Cl +
    counts.Br * ATOM_MASS.Br;
  const carbonMassPct = totalMass > 0 ? +(((counts.C * 12) / totalMass) * 100).toFixed(1) : 0;

  const formula = [
    counts.C ? `C${subNum(counts.C)}` : '',
    counts.H ? `H${subNum(counts.H)}` : '',
    counts.O ? `O${subNum(counts.O)}` : '',
    counts.Cl ? `Cl${subNum(counts.Cl)}` : '',
    counts.Br ? `Br${subNum(counts.Br)}` : '',
  ].join('') || '—';

  const openArms = atoms.reduce(
    (sum, a) => sum + Math.max(0, MAX_VALENCY[a.element] - usedValencyOf(a.id, bonds)),
    0
  );

  // Simple recognition for common complete SPM compounds
  const hasDoubleCC = bonds.some((b) => {
    const a = atoms.find((x) => x.id === b.from);
    const c = atoms.find((x) => x.id === b.to);
    return b.order === 2 && a?.element === 'C' && c?.element === 'C';
  });
  const hasTripleCC = bonds.some((b) => {
    const a = atoms.find((x) => x.id === b.from);
    const c = atoms.find((x) => x.id === b.to);
    return b.order === 3 && a?.element === 'C' && c?.element === 'C';
  });
  const hasDoubleCO = bonds.some((b) => {
    const a = atoms.find((x) => x.id === b.from);
    const c = atoms.find((x) => x.id === b.to);
    return b.order === 2 && ((a?.element === 'C' && c?.element === 'O') || (a?.element === 'O' && c?.element === 'C'));
  });

  const roots = ['', 'Met', 'Et', 'Prop', 'But', 'Pent', 'Heks'];
  const root = roots[counts.C] || `C${counts.C}`;
  let guessedName = 'Struktur Tersuai';
  let guessedType = 'Binaan Bebas';

  if (atoms.length > 0 && openArms === 0 && counts.C >= 1) {
    if (counts.Cl + counts.Br > 0) {
      guessedName = counts.Cl > 0 ? `Kloro${root.toLowerCase()}ana` : `Bromo${root.toLowerCase()}ana`;
      guessedType = 'Sebatian Haloalkana';
    } else if (counts.O === 0) {
      if (hasTripleCC) {
        guessedName = `${root}una`;
        guessedType = 'Alkuna (Tak Tepu)';
      } else if (hasDoubleCC) {
        guessedName = `${root}ena`;
        guessedType = 'Alkena (Tak Tepu)';
      } else if (counts.H === 2 * counts.C + 2) {
        guessedName = `${root}ana`;
        guessedType = 'Alkana (Tepu)';
      }
    } else if (counts.O === 1 && !hasDoubleCO) {
      guessedName = `${root}anol`;
      guessedType = 'Alkohol (–OH)';
    } else if (counts.O === 2 && hasDoubleCO) {
      // Check if any O is bonded to 2 carbons (ester) vs C and H (acid)
      const isEster = atoms.some((a) => {
        if (a.element !== 'O') return false;
        const cNeighbors = bonds
          .filter((b) => b.from === a.id || b.to === a.id)
          .map((b) => atoms.find((x) => x.id === (b.from === a.id ? b.to : b.from)))
          .filter((n) => n?.element === 'C');
        return cNeighbors.length >= 2;
      });
      if (isEster) {
        guessedName = `Ester (${formula})`;
        guessedType = 'Ester (–COO–)';
      } else {
        guessedName = `Asid ${root.toLowerCase()}anoik`;
        guessedType = 'Asid Karboksilik (–COOH)';
      }
    }
  }

  return {
    formula,
    totalMass: +totalMass.toFixed(1),
    carbonMassPct,
    openArms,
    guessedName,
    guessedType,
  };
}

const BoilingPointChart: React.FC<{
  series: HomologousSeriesId;
  activeN: number;
  activeBp: number;
}> = ({ series, activeN, activeBp }) => {
  const curve = getBoilingPointCurve(series);
  const w = 230;
  const h = 128;
  const padL = 32;
  const padR = 12;
  const padT = 12;
  const padB = 22;
  const minY = -170;
  const maxY = 220;
  const meta = SERIES_META[series];

  const xOf = (n: number) => {
    if (meta.maxN === meta.minN) return (padL + w - padR) / 2;
    return padL + ((n - meta.minN) / (meta.maxN - meta.minN)) * (w - padL - padR);
  };
  const yOf = (bp: number) =>
    padT + ((maxY - Math.max(minY, Math.min(maxY, bp))) / (maxY - minY)) * (h - padT - padB);

  const polyline = curve.map((p) => `${xOf(p.n).toFixed(1)},${yOf(p.bp).toFixed(1)}`).join(' ');
  const y25 = yOf(25);

  return (
    <div className="rounded-xl bg-white border border-slate-200 p-2.5">
      <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 mb-1">
        <span>Trend Takat Didih (°C)</span>
        <span className="text-rose-500">--- 25 °C</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-32">
        {[-100, 0, 100, 200].map((v) => (
          <g key={v}>
            <line x1={padL} y1={yOf(v)} x2={w - padR} y2={yOf(v)} stroke="#e2e8f0" strokeWidth={1} />
            <text x={padL - 4} y={yOf(v) + 3} textAnchor="end" fontSize={7.5} fill="#64748b">
              {v}
            </text>
          </g>
        ))}
        <line x1={padL} y1={y25} x2={w - padR} y2={y25} stroke="#f43f5e" strokeWidth={1.1} strokeDasharray="3 2" />
        <polyline fill="none" stroke={meta.accent} strokeWidth={2} points={polyline} />
        {curve.map((p) => {
          const isActive = p.n === activeN;
          return (
            <g key={p.n}>
              <circle
                cx={xOf(p.n)}
                cy={yOf(isActive ? activeBp : p.bp)}
                r={isActive ? 4.8 : 2.8}
                fill={isActive ? '#f59e0b' : meta.accent}
                stroke="#ffffff"
                strokeWidth={1.3}
              />
              <text
                x={xOf(p.n)}
                y={h - 6}
                textAnchor="middle"
                fontSize={8}
                fontWeight={isActive ? 'bold' : 'normal'}
                fill={isActive ? '#0f172a' : '#64748b'}
              >
                C{p.n}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

const StructuralCanvasSVG: React.FC<{
  compound: StudioCompound;
  showH: boolean;
  showNumbering: boolean;
  highlightFunc: boolean;
  showCondensed: boolean;
}> = ({ compound, showH, showNumbering, highlightFunc, showCondensed }) => {
  const atomMap = useMemo(() => {
    const m = new Map<string, StudioAtom>();
    compound.atoms.forEach((a) => m.set(a.id, a));
    return m;
  }, [compound.atoms]);

  const visibleAtoms = showH
    ? compound.atoms
    : compound.atoms.filter((a) => a.element !== 'H' || a.isFunctional);

  const visibleAtomIds = useMemo(() => new Set(visibleAtoms.map((a) => a.id)), [visibleAtoms]);

  const visibleBonds = compound.bonds.filter(
    (b) => visibleAtomIds.has(b.from) && visibleAtomIds.has(b.to)
  );

  const renderBondLines = (bond: StudioBond, idx: number) => {
    const a = atomMap.get(bond.from);
    const b = atomMap.get(bond.to);
    if (!a || !b) return null;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const offsets = bond.order === 1 ? [0] : bond.order === 2 ? [-4, 4] : [-6, 0, 6];
    const stroke = highlightFunc && bond.isFunctional ? '#e11d48' : '#334155';

    return (
      <g key={`${bond.from}-${bond.to}-${idx}`}>
        {offsets.map((off, oi) => (
          <line
            key={oi}
            x1={a.x + nx * off}
            y1={a.y + ny * off}
            x2={b.x + nx * off}
            y2={b.y + ny * off}
            stroke={stroke}
            strokeWidth={bond.order > 1 ? 2.4 : 2.2}
            strokeLinecap="round"
          />
        ))}
      </g>
    );
  };

  return (
    <div className="relative rounded-2xl border border-slate-200 bg-white overflow-hidden">
      <div
        className="w-full"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white/85">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-bold">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Lengkap · Valensi Karbon = 4</span>
          </div>
          <div className="flex items-center gap-1.5 text-[10.5px] font-mono font-bold">
            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#0071e3] border border-blue-200">
              {SERIES_META[compound.series].generalFormula}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              {compound.carbonMassPct}% C
            </span>
          </div>
        </div>

        <div className="px-3 pt-3 pb-1 text-center space-y-1">
          <div className="inline-flex flex-wrap items-center justify-center gap-0.5">
            {compound.iupacParts.map((part, idx) => (
              <span
                key={idx}
                title={part.hint}
                className={`px-1.5 py-0.5 rounded-md border text-sm sm:text-base font-display font-bold ${ROLE_COLOR_MAP[part.role]}`}
              >
                {part.text}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 text-[9.5px] text-slate-500">
            {compound.iupacParts.map((part, idx) => (
              <span key={idx}>• {part.hint}</span>
            ))}
          </div>
        </div>

        <svg viewBox="0 0 560 280" className="w-full h-56 sm:h-64 select-none">
          {visibleBonds.map((b, i) => renderBondLines(b, i))}
          {visibleAtoms.map((atom) => {
            const isC = atom.element === 'C';
            const isO = atom.element === 'O';
            const isFuncHighlight = highlightFunc && atom.isFunctional;
            const r = isC ? 16 : isO ? 15 : 11;
            const fill = isC ? (isFuncHighlight ? '#fef08a' : '#fde68a') : isO ? '#fee2e2' : '#f1f5f9';
            const stroke = isFuncHighlight ? '#e11d48' : isC ? '#d97706' : isO ? '#ef4444' : '#94a3b8';

            return (
              <g key={atom.id}>
                <circle cx={atom.x} cy={atom.y} r={r} fill={fill} stroke={stroke} strokeWidth={isFuncHighlight ? 2.4 : 1.6} />
                <text x={atom.x} y={atom.y + 4} textAnchor="middle" fontSize={isC ? 12 : isO ? 12 : 10} fontWeight="bold" fill={isO ? '#b91c1c' : '#0f172a'}>
                  {atom.element}
                </text>
                {showNumbering && atom.cNumber && (
                  <g>
                    <circle cx={atom.x + 13} cy={atom.y - 13} r={7.5} fill="#0f172a" />
                    <text x={atom.x + 13} y={atom.y - 10} textAnchor="middle" fontSize={8} fontWeight="bold" fill="#38bdf8">
                      {atom.cNumber}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {showCondensed && (
          <div className="px-4 py-2 bg-slate-950 text-white text-center border-t border-slate-800">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-2 font-bold">
              Formula Mampat:
            </span>
            <span className="font-mono text-sm font-bold text-amber-300">
              {compound.condensedFormula}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export const CarbonStructureBuilderLab: React.FC = () => {
  const [workspaceMode, setWorkspaceMode] = useState<'explore' | 'build'>('explore');
  const [series, setSeries] = useState<HomologousSeriesId>('alkohol');
  const [n, setN] = useState<number>(3);
  const [isomerIdx, setIsomerIdx] = useState<number>(0);

  // Display options
  const [highlightFunc, setHighlightFunc] = useState<boolean>(true);
  const [showH, setShowH] = useState<boolean>(true);
  const [showCondensed, setShowCondensed] = useState<boolean>(true);
  const [showNumbering, setShowNumbering] = useState<boolean>(true);

  const [leftTab, setLeftTab] = useState<'analisis' | 'log'>('analisis');
  const [logEntries, setLogEntries] = useState<LogEntry[]>([]);
  const [showVRModal, setShowVRModal] = useState<boolean>(false);

  // Interactive Atom Builder state
  const [bAtoms, setBAtoms] = useState<BuilderAtom[]>([
    { id: 'b1', element: 'C', x: 245, y: 145 },
    { id: 'b2', element: 'C', x: 315, y: 145 },
  ]);
  const [bBonds, setBBonds] = useState<BuilderBond[]>([
    { id: 'bb1', from: 'b1', to: 'b2', order: 1 },
  ]);
  const [bNextId, setBNextId] = useState<number>(3);
  const [eraseMode, setEraseMode] = useState<boolean>(false);
  const [selectedSlot, setSelectedSlot] = useState<OpenSlot | null>(null);

  const meta = SERIES_META[series];
  const compounds = useMemo(() => getCompoundsForSeriesAndN(series, n), [series, n]);
  const activeCompound = compounds[Math.min(isomerIdx, compounds.length - 1)] || compounds[0];

  const openSlots = useMemo(() => getOpenSlots(bAtoms, bBonds), [bAtoms, bBonds]);
  const builderInfo = useMemo(() => identifyBuilderCompound(bAtoms, bBonds), [bAtoms, bBonds]);

  const handleSelectSeries = (nextSeries: HomologousSeriesId) => {
    const nextMeta = SERIES_META[nextSeries];
    setWorkspaceMode('explore');
    setSeries(nextSeries);
    setN((prev) => Math.max(nextMeta.minN, Math.min(nextMeta.maxN, prev)));
    setIsomerIdx(0);
    analytics.recordSimulationClick(SIM_ID, 1);
  };

  const handleSetN = (nextN: number) => {
    setWorkspaceMode('explore');
    const clamped = Math.max(meta.minN, Math.min(meta.maxN, nextN));
    setN(clamped);
    setIsomerIdx(0);
  };

  const handleEditPresetInBuilder = () => {
    const nextAtoms: BuilderAtom[] = activeCompound.atoms.map((a) => ({
      id: a.id,
      element: a.element,
      x: a.x,
      y: a.y,
    }));
    const nextBonds: BuilderBond[] = activeCompound.bonds.map((b, i) => ({
      id: `eb_${i}_${Date.now()}`,
      from: b.from,
      to: b.to,
      order: b.order,
    }));
    setBAtoms(nextAtoms);
    setBBonds(nextBonds);
    setBNextId(nextAtoms.length + 10);
    setSelectedSlot(null);
    setEraseMode(false);
    setWorkspaceMode('build');
  };

  const handleStartSingleC = () => {
    setBAtoms([{ id: 'b1', element: 'C', x: 280, y: 145 }]);
    setBBonds([]);
    setBNextId(2);
    setSelectedSlot(null);
    setEraseMode(false);
    setWorkspaceMode('build');
  };

  const handleStartCC = () => {
    setBAtoms([
      { id: 'b1', element: 'C', x: 245, y: 145 },
      { id: 'b2', element: 'C', x: 315, y: 145 },
    ]);
    setBBonds([{ id: 'bb1', from: 'b1', to: 'b2', order: 1 }]);
    setBNextId(3);
    setSelectedSlot(null);
    setEraseMode(false);
    setWorkspaceMode('build');
  };

  const handleFillH = () => {
    const slots = getOpenSlots(bAtoms, bBonds);
    if (slots.length === 0) return;
    let idCounter = bNextId;
    const addAtoms: BuilderAtom[] = [];
    const addBonds: BuilderBond[] = [];
    for (const sl of slots) {
      const hid = `bh_${idCounter++}`;
      addAtoms.push({ id: hid, element: 'H', x: sl.x, y: sl.y });
      addBonds.push({ id: `bbh_${idCounter++}`, from: sl.atomId, to: hid, order: 1 });
    }
    setBAtoms((prev) => [...prev, ...addAtoms]);
    setBBonds((prev) => [...prev, ...addBonds]);
    setBNextId(idCounter);
    setSelectedSlot(null);
  };

  const handleAttachToSlot = (choice: AttachChoice) => {
    if (!selectedSlot) return;
    const parent = bAtoms.find((a) => a.id === selectedSlot.atomId);
    if (!parent) return;

    const free = MAX_VALENCY[parent.element] - usedValencyOf(parent.id, bBonds);
    const needOrder: 1 | 2 = choice === 'DBL_O' ? 2 : 1;
    if (free < needOrder) {
      setSelectedSlot(null);
      return;
    }

    let idCounter = bNextId;
    const newId = `ba_${idCounter++}`;
    const newAtoms: BuilderAtom[] = [];
    const newBonds: BuilderBond[] = [];

    if (choice === 'OH') {
      newAtoms.push({ id: newId, element: 'O', x: selectedSlot.x, y: selectedSlot.y });
      newBonds.push({ id: `bb_${idCounter++}`, from: parent.id, to: newId, order: 1 });
      const hx = Math.max(22, Math.min(538, selectedSlot.x + Math.cos(selectedSlot.angle) * 38));
      const hy = Math.max(24, Math.min(256, selectedSlot.y + Math.sin(selectedSlot.angle) * 38));
      const hid = `ba_${idCounter++}`;
      newAtoms.push({ id: hid, element: 'H', x: hx, y: hy });
      newBonds.push({ id: `bb_${idCounter++}`, from: newId, to: hid, order: 1 });
    } else if (choice === 'DBL_O') {
      newAtoms.push({ id: newId, element: 'O', x: selectedSlot.x, y: selectedSlot.y });
      newBonds.push({ id: `bb_${idCounter++}`, from: parent.id, to: newId, order: 2 });
    } else if (choice === 'BRIDGE_O') {
      newAtoms.push({ id: newId, element: 'O', x: selectedSlot.x, y: selectedSlot.y });
      newBonds.push({ id: `bb_${idCounter++}`, from: parent.id, to: newId, order: 1 });
    } else {
      newAtoms.push({ id: newId, element: choice, x: selectedSlot.x, y: selectedSlot.y });
      newBonds.push({ id: `bb_${idCounter++}`, from: parent.id, to: newId, order: 1 });
    }

    setBAtoms((prev) => [...prev, ...newAtoms]);
    setBBonds((prev) => [...prev, ...newBonds]);
    setBNextId(idCounter);
    setSelectedSlot(null);
  };

  const handleRemoveAtom = (atomId: string) => {
    setBAtoms((prev) => prev.filter((a) => a.id !== atomId));
    setBBonds((prev) => prev.filter((b) => b.from !== atomId && b.to !== atomId));
    setSelectedSlot(null);
  };

  const handleCycleBond = (bondId: string) => {
    const bond = bBonds.find((b) => b.id === bondId);
    if (!bond) return;
    const a = bAtoms.find((x) => x.id === bond.from);
    const b = bAtoms.find((x) => x.id === bond.to);
    if (!a || !b || a.element !== 'C' || b.element !== 'C') return;

    const usedAWithout = usedValencyOf(a.id, bBonds) - bond.order;
    const usedBWithout = usedValencyOf(b.id, bBonds) - bond.order;
    const maxOrder = Math.min(3, 4 - usedAWithout, 4 - usedBWithout);
    const nextOrder = (bond.order >= maxOrder ? 1 : bond.order + 1) as 1 | 2 | 3;

    setBBonds((prev) => prev.map((x) => (x.id === bondId ? { ...x, order: nextOrder } : x)));
  };

  const handleRecordLog = () => {
    const entry: LogEntry =
      workspaceMode === 'explore'
        ? {
            id: activeCompound.id,
            seriesLabel: meta.label,
            name: activeCompound.name,
            formula: activeCompound.molecularFormula,
            bp: activeCompound.boilingPointC,
            carbonPct: activeCompound.carbonMassPct,
            state: activeCompound.state25C,
          }
        : {
            id: `build_${Date.now()}`,
            seriesLabel: 'Binaan',
            name: builderInfo.guessedName,
            formula: builderInfo.formula,
            bp: 0,
            carbonPct: builderInfo.carbonMassPct,
            state: builderInfo.openArms === 0 ? 'Lengkap' : `${builderInfo.openArms} terbuka`,
          };
    setLogEntries((prev) => (prev.some((e) => e.id === entry.id) ? prev : [entry, ...prev]));
    setLeftTab('log');
    analytics.recordSimulationClick(SIM_ID, 2);
  };

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div>
          <h4 className="font-display font-bold text-sm sm:text-base text-slate-900">
            Studio Siri Homolog &amp; Formula Struktur Sebatian Karbon
          </h4>
          <p className="text-[11px] text-slate-500">
            Teroka 6 siri homolog atau bina/ubah struktur sendiri — tambah atom pada lengan <strong>+</strong>, klik ikatan C–C untuk ganda dua/tiga, atau buang atom.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setWorkspaceMode('explore')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                workspaceMode === 'explore' ? 'bg-slate-900 text-white shadow-2xs' : 'text-slate-600'
              }`}
            >
              Teroka Siri
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceMode('build')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                workspaceMode === 'build' ? 'bg-[#0071e3] text-white shadow-2xs' : 'text-slate-600'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Bina / Ubah Atom</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowVRModal(true)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:brightness-110 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Glasses className="w-4 h-4" />
            <span>Explore VR 3D</span>
          </button>
        </div>
      </div>

      {/* 3-Column Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN (3): Live Readings + Analysis / Lab Log */}
        <div className="lg:col-span-3 space-y-3 order-3 lg:order-1">
          <div className="rounded-2xl bg-slate-950 text-white p-3.5 space-y-2 shadow-sm">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
              Bacaan Langsung
            </div>
            {workspaceMode === 'explore' ? (
              <>
                <div className="text-base font-display font-bold text-white leading-tight">
                  {activeCompound.name}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                  <span className="px-2 py-0.5 rounded-lg bg-white/10 text-sky-300 font-bold">
                    {activeCompound.molecularFormula}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 font-bold">
                    {activeCompound.state25C} (25 °C)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10.5px]">
                  <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-slate-400">Jisim Molar</div>
                    <div className="font-mono font-bold text-white">{activeCompound.molarMass} g mol⁻¹</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-slate-400">Takat Didih</div>
                    <div className="font-mono font-bold text-emerald-300">{activeCompound.boilingPointC} °C</div>
                  </div>
                </div>
                <div className="pt-1 space-y-1">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="inline-flex items-center gap-1 text-slate-300 font-semibold">
                      <Flame className="w-3 h-3 text-amber-400" />% Jisim Karbon (Jelaga)
                    </span>
                    <span className="font-mono font-bold text-amber-300">{activeCompound.carbonMassPct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, activeCompound.carbonMassPct)}%` }}
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="text-base font-display font-bold text-white leading-tight">
                  {builderInfo.guessedName}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                  <span className="px-2 py-0.5 rounded-lg bg-white/10 text-sky-300 font-bold">
                    {builderInfo.formula}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-lg font-bold ${
                      builderInfo.openArms === 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {builderInfo.openArms === 0 ? 'Lengkap ✓' : `${builderInfo.openArms} tangan terbuka`}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10.5px]">
                  <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-slate-400">Jisim Molar</div>
                    <div className="font-mono font-bold text-white">{builderInfo.totalMass} g mol⁻¹</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-slate-400">Kategori</div>
                    <div className="font-bold text-sky-300 truncate">{builderInfo.guessedType}</div>
                  </div>
                </div>
                <div className="pt-1 space-y-1">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="inline-flex items-center gap-1 text-slate-300 font-semibold">
                      <Flame className="w-3 h-3 text-amber-400" />% Jisim Karbon
                    </span>
                    <span className="font-mono font-bold text-amber-300">{builderInfo.carbonMassPct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, builderInfo.carbonMassPct)}%` }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-2.5 space-y-2.5">
            <div className="flex gap-1 p-1 rounded-xl bg-slate-200/70">
              <button
                type="button"
                onClick={() => setLeftTab('analisis')}
                className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  leftTab === 'analisis' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                <BarChart3 className="w-3 h-3" />
                <span>Analisis</span>
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('log')}
                className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  leftTab === 'log' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                <ClipboardList className="w-3 h-3" />
                <span>Log ({logEntries.length})</span>
              </button>
            </div>

            {leftTab === 'analisis' ? (
              <div className="space-y-2">
                <BoilingPointChart series={series} activeN={n} activeBp={activeCompound.boilingPointC} />
                <ul className="space-y-1 text-[10.5px] text-slate-700 list-disc pl-4">
                  {meta.spmNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {logEntries.length === 0 ? (
                  <p className="text-[11px] text-slate-500 text-center py-4">
                    Tekan <strong>Rekod Bacaan</strong> untuk membandingkan sebatian.
                  </p>
                ) : (
                  logEntries.map((entry) => (
                    <div key={entry.id} className="p-2 rounded-xl bg-white border border-slate-200 text-[10.5px] flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">{entry.name}</div>
                        <div className="font-mono text-slate-500">
                          {entry.formula} · {entry.carbonPct}% C · {entry.state}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLogEntries((prev) => prev.filter((x) => x.id !== entry.id))}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleRecordLog}
              className="w-full py-2 rounded-xl bg-slate-900 hover:bg-[#0071e3] text-white text-xs font-bold transition cursor-pointer"
            >
              + Rekod Bacaan ke Log
            </button>
          </div>
        </div>

        {/* CENTER COLUMN (6): Explore 2D OR Interactive Atom Builder */}
        <div className="lg:col-span-6 space-y-3 order-1 lg:order-2">
          {workspaceMode === 'explore' ? (
            <>
              <StructuralCanvasSVG
                compound={activeCompound}
                showH={showH}
                showNumbering={showNumbering}
                highlightFunc={highlightFunc}
                showCondensed={showCondensed}
              />

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="inline-flex items-center gap-1 font-bold text-slate-700 text-[11px]">
                    <Eye className="w-3.5 h-3.5 text-[#0071e3]" />
                    Paparan:
                  </span>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-slate-700">
                    <input type="checkbox" checked={highlightFunc} onChange={(e) => setHighlightFunc(e.target.checked)} className="accent-rose-600" />
                    Sorot kumpulan
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-slate-700">
                    <input type="checkbox" checked={showH} onChange={(e) => setShowH(e.target.checked)} className="accent-[#0071e3]" />
                    Papar H
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-slate-700">
                    <input type="checkbox" checked={showCondensed} onChange={(e) => setShowCondensed(e.target.checked)} className="accent-amber-600" />
                    Formula mampat
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-slate-700">
                    <input type="checkbox" checked={showNumbering} onChange={(e) => setShowNumbering(e.target.checked)} className="accent-slate-900" />
                    Nombor C
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleEditPresetInBuilder}
                  className="px-3 py-1.5 rounded-xl bg-[#0071e3] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Wrench className="w-3 h-3" />
                  <span>Ubah Atom Ini</span>
                </button>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              {/* Builder Quick Toolbar */}
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={handleStartSingleC} className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#0071e3] text-[11px] font-bold cursor-pointer">
                    Mula C
                  </button>
                  <button type="button" onClick={handleStartCC} className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#0071e3] text-[11px] font-bold cursor-pointer">
                    Mula C–C
                  </button>
                  <button type="button" onClick={handleFillH} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer">
                    <Sparkles className="w-3 h-3" />
                    <span>Isi H ({openSlots.length})</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEraseMode((m) => !m);
                    setSelectedSlot(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer ${
                    eraseMode
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-rose-600 border-rose-200 hover:bg-rose-50'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>{eraseMode ? 'Mod Buang Aktif' : 'Buang Atom'}</span>
                </button>
              </div>

              {/* Interactive SVG Canvas with Open + Arms */}
              <div
                className="relative"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              >
                <svg viewBox="0 0 560 280" className="w-full h-64 sm:h-72 select-none">
                  {/* Bonds (click C–C bond to cycle single/double/triple!) */}
                  {bBonds.map((bond) => {
                    const a = bAtoms.find((x) => x.id === bond.from);
                    const b = bAtoms.find((x) => x.id === bond.to);
                    if (!a || !b) return null;
                    const dx = b.x - a.x;
                    const dy = b.y - a.y;
                    const len = Math.hypot(dx, dy) || 1;
                    const nx = -dy / len;
                    const ny = dx / len;
                    const offsets = bond.order === 1 ? [0] : bond.order === 2 ? [-4, 4] : [-6, 0, 6];
                    const isCC = a.element === 'C' && b.element === 'C';
                    return (
                      <g
                        key={bond.id}
                        onClick={() => isCC && !eraseMode && handleCycleBond(bond.id)}
                        className={isCC && !eraseMode ? 'cursor-pointer' : ''}
                      >
                        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={14} />
                        {offsets.map((off, oi) => (
                          <line
                            key={oi}
                            x1={a.x + nx * off}
                            y1={a.y + ny * off}
                            x2={b.x + nx * off}
                            y2={b.y + ny * off}
                            stroke={bond.order > 1 ? '#0071e3' : '#334155'}
                            strokeWidth={2.5}
                            strokeLinecap="round"
                          />
                        ))}
                      </g>
                    );
                  })}

                  {/* Open + Valency Arms */}
                  {!eraseMode &&
                    openSlots.map((slot, idx) => {
                      const parent = bAtoms.find((a) => a.id === slot.atomId);
                      if (!parent) return null;
                      const isSel =
                        selectedSlot?.atomId === slot.atomId &&
                        selectedSlot?.x === slot.x &&
                        selectedSlot?.y === slot.y;
                      return (
                        <g
                          key={`${slot.atomId}-slot-${idx}`}
                          onClick={() => setSelectedSlot(isSel ? null : slot)}
                          className="cursor-pointer"
                        >
                          <line
                            x1={parent.x}
                            y1={parent.y}
                            x2={slot.x}
                            y2={slot.y}
                            stroke="#94a3b8"
                            strokeWidth={1.6}
                            strokeDasharray="3 2"
                          />
                          <circle
                            cx={slot.x}
                            cy={slot.y}
                            r={12}
                            fill={isSel ? '#0071e3' : '#eff6ff'}
                            stroke={isSel ? '#1d4ed8' : '#3b82f6'}
                            strokeWidth={1.6}
                          />
                          <text
                            x={slot.x}
                            y={slot.y + 4}
                            textAnchor="middle"
                            fontSize={13}
                            fontWeight="bold"
                            fill={isSel ? '#ffffff' : '#0071e3'}
                          >
                            +
                          </text>
                        </g>
                      );
                    })}

                  {/* Placed Atoms (click to delete in Buang Atom mode!) */}
                  {bAtoms.map((atom) => {
                    const isC = atom.element === 'C';
                    const isO = atom.element === 'O';
                    const isHal = atom.element === 'Cl' || atom.element === 'Br';
                    const r = isC ? 16 : isO || isHal ? 15 : 11;
                    const fill = isC ? '#fde68a' : isO ? '#fee2e2' : isHal ? '#dcfce7' : '#f1f5f9';
                    const stroke = eraseMode ? '#e11d48' : isC ? '#d97706' : isO ? '#ef4444' : isHal ? '#16a34a' : '#94a3b8';

                    return (
                      <g
                        key={atom.id}
                        onClick={() => eraseMode && handleRemoveAtom(atom.id)}
                        className={eraseMode ? 'cursor-pointer hover:opacity-75' : ''}
                      >
                        <circle cx={atom.x} cy={atom.y} r={r} fill={fill} stroke={stroke} strokeWidth={eraseMode ? 2.4 : 1.7} />
                        <text x={atom.x} y={atom.y + 4} textAnchor="middle" fontSize={isC || isO || isHal ? 11.5 : 10} fontWeight="bold" fill="#0f172a">
                          {atom.element}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Inline "Sambung ke Lengan" Choice Bar */}
                {selectedSlot && (
                  <div className="px-3 py-2.5 bg-slate-950 text-white flex flex-wrap items-center justify-between gap-2 border-t border-slate-800">
                    <span className="text-[11px] font-bold text-sky-300">Sambung ke lengan + :</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'H', label: 'H' },
                          { id: 'C', label: 'C' },
                          { id: 'OH', label: '–OH' },
                          { id: 'DBL_O', label: '=O' },
                          { id: 'BRIDGE_O', label: '–O–' },
                          { id: 'Cl', label: 'Cl' },
                          { id: 'Br', label: 'Br' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleAttachToSlot(opt.id)}
                          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-[#0071e3] text-white text-xs font-bold cursor-pointer transition"
                        >
                          {opt.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setSelectedSlot(null)}
                        className="p-1 rounded-lg bg-white/10 hover:bg-rose-600 text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {!selectedSlot && (
                  <div className="px-3 py-2 bg-slate-900 text-slate-200 text-[11px] text-center">
                    {eraseMode
                      ? 'Mod Buang Aktif: Klik mana-mana atom pada kanvas untuk membuangnya.'
                      : 'Klik lengan (+) untuk tambah atom (H, C, –OH, =O, –O–, Cl, Br) · Klik ikatan C–C untuk tukar tunggal / ganda dua / ganda tiga.'}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (3): Control Panel */}
        <div className="lg:col-span-3 space-y-3 order-2 lg:order-3">
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              1. Pilih Siri Homolog
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SERIES_ORDER.map((sid) => {
                const sm = SERIES_META[sid];
                const isActive = workspaceMode === 'explore' && sid === series;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => handleSelectSeries(sid)}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-bold transition text-left cursor-pointer border ${
                      isActive
                        ? 'text-white border-transparent shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                    style={isActive ? { backgroundColor: sm.accent } : undefined}
                  >
                    {sm.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                2. Atom Karbon (n)
              </span>
              <span className="font-mono text-sm font-extrabold text-[#0071e3]">n = {n}</span>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => handleSetN(n - 1)} disabled={n <= meta.minN} className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 disabled:opacity-40 cursor-pointer">
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input type="range" min={meta.minN} max={meta.maxN} value={n} onChange={(e) => handleSetN(Number(e.target.value))} className="flex-1 accent-[#0071e3] cursor-pointer" />
              <button type="button" onClick={() => handleSetN(n + 1)} disabled={n >= meta.maxN} className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 disabled:opacity-40 cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              3. Isomer Struktur
            </div>
            {compounds.length <= 1 ? (
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-[11px] text-slate-500 text-center">
                Tiada isomer kedudukan tambahan untuk <strong>{activeCompound.name}</strong>.
              </div>
            ) : (
              <div className="space-y-1.5">
                {compounds.map((comp, idx) => (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => {
                      setWorkspaceMode('explore');
                      setIsomerIdx(idx);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold border transition cursor-pointer ${
                      workspaceMode === 'explore' && idx === Math.min(isomerIdx, compounds.length - 1)
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-[#0071e3]'
                    }`}
                  >
                    {comp.isomerLabel || comp.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <CarbonStructureVRModal isOpen={showVRModal} onClose={() => setShowVRModal(false)} />
    </div>
  );
};
