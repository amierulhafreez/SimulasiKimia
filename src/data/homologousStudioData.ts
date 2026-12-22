export type HomologousSeriesId =
  | 'alkana'
  | 'alkena'
  | 'alkuna'
  | 'alkohol'
  | 'asid'
  | 'ester';

export interface IupacPart {
  text: string;
  role: 'alkyl' | 'root' | 'locant' | 'suffix';
  hint: string;
}

export interface StudioAtom {
  id: string;
  element: 'C' | 'H' | 'O';
  x: number;
  y: number;
  cNumber?: number; // Proper IUPAC numbering (for esters: acyl starts C1 at C=O)
  isFunctional?: boolean;
}

export interface StudioBond {
  from: string;
  to: string;
  order: 1 | 2 | 3;
  isFunctional?: boolean;
}

export interface StudioCompound {
  id: string;
  series: HomologousSeriesId;
  n: number;
  name: string;
  iupacParts: IupacPart[];
  molecularFormula: string;
  condensedFormula: string;
  molarMass: number;
  carbonMassPct: number;
  boilingPointC: number;
  state25C: 'Gas' | 'Cecair' | 'Pepejal';
  isomerLabel?: string;
  atoms: StudioAtom[];
  bonds: StudioBond[];
}

export interface SeriesMeta {
  id: HomologousSeriesId;
  label: string;
  generalFormula: string;
  functionalGroup: string;
  compoundType: string;
  minN: number;
  maxN: number;
  accent: string;
  spmNotes: string[];
}

export const SERIES_META: Record<HomologousSeriesId, SeriesMeta> = {
  alkana: {
    id: 'alkana',
    label: 'Alkana',
    generalFormula: 'CₙH₂ₙ₊₂',
    functionalGroup: 'Ikatan tunggal C–C',
    compoundType: 'Hidrokarbon tepu',
    minN: 1,
    maxN: 6,
    accent: '#0071e3',
    spmNotes: [
      'Tidak menyahwarnakan air bromin perang atau larutan KMnO₄ berasid ungu.',
      'Mengalami tindak balas penukargantian dengan Cl₂ di bawah cahaya matahari (UV).',
      'Terbakar dengan nyalaan kurang berjelaga berbanding alkena (peratus C lebih rendah).',
    ],
  },
  alkena: {
    id: 'alkena',
    label: 'Alkena',
    generalFormula: 'CₙH₂ₙ',
    functionalGroup: 'Ikatan ganda dua C=C',
    compoundType: 'Hidrokarbon tak tepu',
    minN: 2,
    maxN: 6,
    accent: '#7c3aed',
    spmNotes: [
      'Menyahwarnakan warna perang air bromin, Br₂(ak) dan ungu KMnO₄ berasid.',
      'Mengalami tindak balas penambahan (H₂, Cl₂/Br₂, H₂O/stim, HX) & pempolimeran.',
      'Peratus jisim karbon (% C) lebih tinggi → nyalaan lebih berjelaga.',
    ],
  },
  alkuna: {
    id: 'alkuna',
    label: 'Alkuna',
    generalFormula: 'CₙH₂ₙ₋₂',
    functionalGroup: 'Ikatan ganda tiga C≡C',
    compoundType: 'Hidrokarbon tak tepu',
    minN: 2,
    maxN: 6,
    accent: '#db2777',
    spmNotes: [
      'Menyahwarnakan air bromin perang dan KMnO₄ berasid dengan pantas.',
      'Mempunyai ikatan ganda tiga C≡C dan peratus karbon (% C) paling tinggi.',
      'Terbakar dengan nyalaan sangat berjelaga dalam udara.',
    ],
  },
  alkohol: {
    id: 'alkohol',
    label: 'Alkohol',
    generalFormula: 'CₙH₂ₙ₊₁OH',
    functionalGroup: 'Kumpulan hidroksil (–OH)',
    compoundType: 'Bukan hidrokarbon',
    minN: 1,
    maxN: 6,
    accent: '#059669',
    spmNotes: [
      'Pengoksidaan oleh KMnO₄ / K₂Cr₂O₇ berasid menghasilkan asid karboksilik.',
      'Pendehidratan (serpihan porselin panas) menghasilkan alkena + air.',
      'Pengesteran bersama asid karboksilik (mangkin H₂SO₄ pekat) menghasilkan ester berbau harum.',
    ],
  },
  asid: {
    id: 'asid',
    label: 'Asid Karboksilik',
    generalFormula: 'CₙH₂ₙ₊₁COOH',
    functionalGroup: 'Kumpulan karboksil (–COOH)',
    compoundType: 'Bukan hidrokarbon',
    minN: 1,
    maxN: 6,
    accent: '#d97706',
    spmNotes: [
      'Asid lemah: menukarkan kertas litmus biru lembap kepada merah.',
      'Bertindak balas dengan logam reaktif (→ gas H₂), karbonat (→ CO₂), dan alkali (→ garam + air).',
      'Pengesteran dengan alkohol + H₂SO₄ pekat menghasilkan ester.',
    ],
  },
  ester: {
    id: 'ester',
    label: 'Ester',
    generalFormula: 'CₘH₂ₘ₊₁COOCₚH₂ₚ₊₁',
    functionalGroup: 'Kumpulan karboksilat (–COO–)',
    compoundType: 'Bukan hidrokarbon',
    minN: 2,
    maxN: 6,
    accent: '#e11d48',
    spmNotes: [
      'Terbentuk daripada tindak balas pengesteran (Alkohol + Asid Karboksilik ⇄ Ester + Air).',
      'Cecair meruap berbau harum buah-buahan dan tidak larut dalam air.',
      'Penamaan IUPAC: bahagian alkil (daripada alkohol) + nama asid berakhir “-oat”.',
    ],
  },
};

export const SERIES_ORDER: HomologousSeriesId[] = [
  'alkana',
  'alkena',
  'alkuna',
  'alkohol',
  'asid',
  'ester',
];

const ROOTS = ['', 'Met', 'Et', 'Prop', 'But', 'Pent', 'Heks'];

function calcFormulaMetrics(c: number, h: number, o: number) {
  const molarMass = +(c * 12 + h * 1 + o * 16).toFixed(1);
  const carbonMassPct = +(((c * 12) / molarMass) * 100).toFixed(1);
  const sub = (num: number) =>
    num === 1
      ? ''
      : String(num)
          .split('')
          .map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)])
          .join('');
  const molecularFormula = `C${sub(c)}H${sub(h)}${o > 0 ? `O${sub(o)}` : ''}`;
  return { molarMass, carbonMassPct, molecularFormula };
}

function buildLinearLayout(
  series: HomologousSeriesId,
  n: number,
  functionalPos = 1
): { atoms: StudioAtom[]; bonds: StudioBond[]; condensed: string } {
  const atoms: StudioAtom[] = [];
  const bonds: StudioBond[] = [];
  const dx = 64;
  const startX = 280 - ((n - 1) * dx) / 2;
  const cy = 155;

  const sub = (num: number) =>
    num <= 1
      ? ''
      : String(num)
          .split('')
          .map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)])
          .join('');

  // Create carbon backbone
  for (let i = 1; i <= n; i++) {
    const x = startX + (i - 1) * dx;
    const isFuncC =
      (series === 'alkena' && (i === functionalPos || i === functionalPos + 1)) ||
      (series === 'alkuna' && (i === functionalPos || i === functionalPos + 1)) ||
      (series === 'alkohol' && i === functionalPos) ||
      (series === 'asid' && i === 1);
    atoms.push({
      id: `C${i}`,
      element: 'C',
      x,
      y: cy,
      cNumber: i,
      isFunctional: isFuncC,
    });
  }

  // Bonds between carbons
  for (let i = 1; i < n; i++) {
    let order: 1 | 2 | 3 = 1;
    let isFunc = false;
    if (series === 'alkena' && i === functionalPos) {
      order = 2;
      isFunc = true;
    } else if (series === 'alkuna' && i === functionalPos) {
      order = 3;
      isFunc = true;
    }
    bonds.push({ from: `C${i}`, to: `C${i + 1}`, order, isFunctional: isFunc });
  }

  // Attach functional O atoms for alcohol & carboxylic acid
  if (series === 'alkohol') {
    const fc = atoms.find((a) => a.id === `C${functionalPos}`)!;
    const ox = functionalPos === n ? fc.x + dx * 0.72 : fc.x;
    const oy = functionalPos === n ? cy : cy - 58;
    atoms.push({ id: 'O1', element: 'O', x: ox, y: oy, isFunctional: true });
    bonds.push({ from: fc.id, to: 'O1', order: 1, isFunctional: true });
    atoms.push({
      id: 'HO1',
      element: 'H',
      x: functionalPos === n ? ox + 36 : ox + 36,
      y: oy,
      isFunctional: true,
    });
    bonds.push({ from: 'O1', to: 'HO1', order: 1, isFunctional: true });
  } else if (series === 'asid') {
    const c1 = atoms[0];
    atoms.push({ id: 'O_dbl', element: 'O', x: c1.x, y: cy - 58, isFunctional: true });
    bonds.push({ from: 'C1', to: 'O_dbl', order: 2, isFunctional: true });
    atoms.push({ id: 'O_oh', element: 'O', x: c1.x - 46, y: cy + 38, isFunctional: true });
    bonds.push({ from: 'C1', to: 'O_oh', order: 1, isFunctional: true });
    atoms.push({ id: 'H_oh', element: 'H', x: c1.x - 84, y: cy + 38, isFunctional: true });
    bonds.push({ from: 'O_oh', to: 'H_oh', order: 1, isFunctional: true });
  }

  // Fill remaining valency on each C with H
  const hCounts: number[] = [];
  for (let i = 1; i <= n; i++) {
    const cid = `C${i}`;
    const cAtom = atoms.find((a) => a.id === cid)!;
    const used = bonds
      .filter((b) => b.from === cid || b.to === cid)
      .reduce((acc, b) => acc + b.order, 0);
    const need = Math.max(0, 4 - used);
    hCounts.push(need);

    const occupiedTop =
      (series === 'asid' && i === 1) ||
      (series === 'alkohol' && i === functionalPos && functionalPos !== n);
    const occupiedLeft = i > 1 || (series === 'asid' && i === 1);
    const occupiedRight = i < n || (series === 'alkohol' && i === n && functionalPos === n);

    const slots: Array<{ dx: number; dy: number }> = [];
    if (!occupiedTop) slots.push({ dx: 0, dy: -46 });
    slots.push({ dx: 0, dy: 46 });
    if (!occupiedLeft) slots.push({ dx: -44, dy: 0 });
    if (!occupiedRight) slots.push({ dx: 44, dy: 0 });

    for (let k = 0; k < need; k++) {
      const slot = slots[k] || { dx: (k % 2 ? 1 : -1) * 28, dy: k < 2 ? -46 : 46 };
      const hid = `H_${i}_${k}`;
      atoms.push({ id: hid, element: 'H', x: cAtom.x + slot.dx, y: cAtom.y + slot.dy });
      bonds.push({ from: cid, to: hid, order: 1 });
    }
  }

  // Build accurate condensed formula
  let condensed = '';
  if (series === 'asid') {
    const tail = hCounts
      .slice(1)
      .reverse()
      .map((hc) => (hc === 0 ? 'C' : `CH${sub(hc)}`))
      .join('');
    condensed = `${tail}COOH`;
  } else {
    condensed = hCounts
      .map((hc, idx) => {
        const cStr = hc === 0 ? 'C' : `CH${sub(hc)}`;
        const isFuncOH = series === 'alkohol' && idx + 1 === functionalPos;
        if (isFuncOH) {
          return functionalPos === n ? `${cStr}OH` : `${cStr}(OH)`;
        }
        if (series === 'alkena' && idx + 1 === functionalPos) return `${cStr}=`;
        if (series === 'alkuna' && idx + 1 === functionalPos) return `${cStr}≡`;
        return cStr;
      })
      .join('');
  }

  return { atoms, bonds, condensed };
}

function buildEsterLayout(acylN: number, alkylN: number): {
  atoms: StudioAtom[];
  bonds: StudioBond[];
  condensed: string;
} {
  const atoms: StudioAtom[] = [];
  const bonds: StudioBond[] = [];
  const totalCols = acylN + 1 + alkylN;
  const dx = Math.min(62, 460 / Math.max(totalCols - 1, 1));
  const startX = 280 - ((totalCols - 1) * dx) / 2;
  const cy = 158;

  const sub = (num: number) =>
    num <= 1
      ? ''
      : String(num)
          .split('')
          .map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)])
          .join('');

  // Acyl chain: numbered from C=O as C1 leftward (proper IUPAC!)
  for (let i = acylN; i >= 1; i--) {
    const col = acylN - i;
    atoms.push({
      id: `AC${i}`,
      element: 'C',
      x: startX + col * dx,
      y: cy,
      cNumber: i,
      isFunctional: i === 1,
    });
    if (i < acylN) {
      bonds.push({ from: `AC${i + 1}`, to: `AC${i}`, order: 1 });
    }
  }

  // Carbonyl O= on AC1
  const ac1 = atoms.find((a) => a.id === 'AC1')!;
  atoms.push({ id: 'O_dbl', element: 'O', x: ac1.x, y: cy - 58, isFunctional: true });
  bonds.push({ from: 'AC1', to: 'O_dbl', order: 2, isFunctional: true });

  // Ester bridge -O-
  const oBridgeX = startX + acylN * dx;
  atoms.push({ id: 'O_br', element: 'O', x: oBridgeX, y: cy, isFunctional: true });
  bonds.push({ from: 'AC1', to: 'O_br', order: 1, isFunctional: true });

  // Alkyl chain: numbered C1..C_p rightward from O_br (proper IUPAC!)
  for (let j = 1; j <= alkylN; j++) {
    const col = acylN + j;
    atoms.push({
      id: `AL${j}`,
      element: 'C',
      x: startX + col * dx,
      y: cy,
      cNumber: j,
    });
    if (j === 1) {
      bonds.push({ from: 'O_br', to: 'AL1', order: 1, isFunctional: true });
    } else {
      bonds.push({ from: `AL${j - 1}`, to: `AL${j}`, order: 1 });
    }
  }

  // Fill H atoms
  const acH: string[] = [];
  for (let i = acylN; i >= 1; i--) {
    const cid = `AC${i}`;
    const cAtom = atoms.find((a) => a.id === cid)!;
    const used = bonds.filter((b) => b.from === cid || b.to === cid).reduce((s, b) => s + b.order, 0);
    const need = Math.max(0, 4 - used);
    if (i > 1) acH.push(`CH${sub(need)}`);
    const slots: Array<{ dx: number; dy: number }> = [];
    if (i !== 1) slots.push({ dx: 0, dy: -46 });
    slots.push({ dx: 0, dy: 46 });
    if (i === acylN) slots.push({ dx: -44, dy: 0 });
    for (let k = 0; k < need; k++) {
      const s = slots[k] || { dx: -28, dy: 46 };
      atoms.push({ id: `HAC_${i}_${k}`, element: 'H', x: cAtom.x + s.dx, y: cAtom.y + s.dy });
      bonds.push({ from: cid, to: `HAC_${i}_${k}`, order: 1 });
    }
  }

  const alH: string[] = [];
  for (let j = 1; j <= alkylN; j++) {
    const cid = `AL${j}`;
    const cAtom = atoms.find((a) => a.id === cid)!;
    const used = bonds.filter((b) => b.from === cid || b.to === cid).reduce((s, b) => s + b.order, 0);
    const need = Math.max(0, 4 - used);
    alH.push(`CH${sub(need)}`);
    const slots = [
      { dx: 0, dy: -46 },
      { dx: 0, dy: 46 },
      ...(j === alkylN ? [{ dx: 44, dy: 0 }] : []),
    ];
    for (let k = 0; k < need; k++) {
      const s = slots[k] || { dx: 28, dy: 46 };
      atoms.push({ id: `HAL_${j}_${k}`, element: 'H', x: cAtom.x + s.dx, y: cAtom.y + s.dy });
      bonds.push({ from: cid, to: `HAL_${j}_${k}`, order: 1 });
    }
  }

  const condensed = `${acylN === 1 ? 'H' : acH.join('')}COO${alH.join('')}`;
  return { atoms, bonds, condensed };
}

const BOILING_POINTS: Record<HomologousSeriesId, Record<number, number>> = {
  alkana: { 1: -162, 2: -89, 3: -42, 4: -1, 5: 36, 6: 69 },
  alkena: { 2: -104, 3: -48, 4: -6, 5: 30, 6: 63 },
  alkuna: { 2: -84, 3: -23, 4: 8, 5: 40, 6: 71 },
  alkohol: { 1: 65, 2: 78, 3: 97, 4: 118, 5: 138, 6: 157 },
  asid: { 1: 101, 2: 118, 3: 141, 4: 164, 5: 186, 6: 205 },
  ester: { 2: 32, 3: 54, 4: 77, 5: 102, 6: 126 },
};

function getState25(bp: number): 'Gas' | 'Cecair' | 'Pepejal' {
  if (bp < 25) return 'Gas';
  return 'Cecair';
}

export function getCompoundsForSeriesAndN(
  series: HomologousSeriesId,
  n: number
): StudioCompound[] {
  const bp = BOILING_POINTS[series][n] ?? 60;
  const list: StudioCompound[] = [];

  if (series === 'alkana') {
    const { molarMass, carbonMassPct, molecularFormula } = calcFormulaMetrics(n, 2 * n + 2, 0);
    const { atoms, bonds, condensed } = buildLinearLayout('alkana', n);
    list.push({
      id: `alkana-${n}`,
      series,
      n,
      name: `${ROOTS[n]}ana`,
      iupacParts: [
        { text: ROOTS[n], role: 'root', hint: `${n} atom karbon` },
        { text: 'ana', role: 'suffix', hint: 'Siri alkana (C–C)' },
      ],
      molecularFormula,
      condensedFormula: condensed,
      molarMass,
      carbonMassPct,
      boilingPointC: bp,
      state25C: getState25(bp),
      isomerLabel: n >= 4 ? `Rantai lurus (${ROOTS[n]}ana)` : undefined,
      atoms,
      bonds,
    });
  } else if (series === 'alkena') {
    const { molarMass, carbonMassPct, molecularFormula } = calcFormulaMetrics(n, 2 * n, 0);
    const maxPos = n >= 4 ? Math.floor(n / 2) : 1;
    for (let pos = 1; pos <= maxPos; pos++) {
      const { atoms, bonds, condensed } = buildLinearLayout('alkena', n, pos);
      const needsLocant = n >= 4;
      list.push({
        id: `alkena-${n}-${pos}`,
        series,
        n,
        name: needsLocant ? `${ROOTS[n]}-${pos}-ena` : `${ROOTS[n]}ena`,
        iupacParts: needsLocant
          ? [
              { text: ROOTS[n], role: 'root', hint: `${n} atom karbon` },
              { text: `-${pos}-`, role: 'locant', hint: `Kedudukan C=C pada C${pos}` },
              { text: 'ena', role: 'suffix', hint: 'Siri alkena (C=C)' },
            ]
          : [
              { text: ROOTS[n], role: 'root', hint: `${n} atom karbon` },
              { text: 'ena', role: 'suffix', hint: 'Siri alkena (C=C)' },
            ],
        molecularFormula,
        condensedFormula: condensed,
        molarMass,
        carbonMassPct,
        boilingPointC: bp + (pos - 1) * 3,
        state25C: getState25(bp + (pos - 1) * 3),
        isomerLabel: needsLocant ? `${ROOTS[n]}-${pos}-ena` : undefined,
        atoms,
        bonds,
      });
    }
  } else if (series === 'alkuna') {
    const { molarMass, carbonMassPct, molecularFormula } = calcFormulaMetrics(n, 2 * n - 2, 0);
    const maxPos = n >= 4 ? Math.floor(n / 2) : 1;
    for (let pos = 1; pos <= maxPos; pos++) {
      const { atoms, bonds, condensed } = buildLinearLayout('alkuna', n, pos);
      const needsLocant = n >= 4;
      list.push({
        id: `alkuna-${n}-${pos}`,
        series,
        n,
        name: needsLocant ? `${ROOTS[n]}-${pos}-una` : `${ROOTS[n]}una`,
        iupacParts: needsLocant
          ? [
              { text: ROOTS[n], role: 'root', hint: `${n} atom karbon` },
              { text: `-${pos}-`, role: 'locant', hint: `Kedudukan C≡C pada C${pos}` },
              { text: 'una', role: 'suffix', hint: 'Siri alkuna (C≡C)' },
            ]
          : [
              { text: ROOTS[n], role: 'root', hint: `${n} atom karbon` },
              { text: 'una', role: 'suffix', hint: 'Siri alkuna (C≡C)' },
            ],
        molecularFormula,
        condensedFormula: condensed,
        molarMass,
        carbonMassPct,
        boilingPointC: bp + (pos - 1) * 6,
        state25C: getState25(bp + (pos - 1) * 6),
        isomerLabel: needsLocant ? `${ROOTS[n]}-${pos}-una` : undefined,
        atoms,
        bonds,
      });
    }
  } else if (series === 'alkohol') {
    const { molarMass, carbonMassPct, molecularFormula } = calcFormulaMetrics(n, 2 * n + 2, 1);
    const maxPos = n >= 3 ? Math.ceil(n / 2) : 1;
    for (let pos = 1; pos <= maxPos; pos++) {
      const { atoms, bonds, condensed } = buildLinearLayout('alkohol', n, pos);
      const needsLocant = n >= 3;
      list.push({
        id: `alkohol-${n}-${pos}`,
        series,
        n,
        name: needsLocant ? `${ROOTS[n]}an-${pos}-ol` : `${ROOTS[n]}anol`,
        iupacParts: needsLocant
          ? [
              { text: `${ROOTS[n]}an`, role: 'root', hint: `${n} atom karbon` },
              { text: `-${pos}-`, role: 'locant', hint: `Kedudukan –OH pada C${pos}` },
              { text: 'ol', role: 'suffix', hint: 'Kumpulan hidroksil (–OH)' },
            ]
          : [
              { text: `${ROOTS[n]}an`, role: 'root', hint: `${n} atom karbon` },
              { text: 'ol', role: 'suffix', hint: 'Kumpulan hidroksil (–OH)' },
            ],
        molecularFormula,
        condensedFormula: condensed,
        molarMass,
        carbonMassPct,
        boilingPointC: bp - (pos - 1) * 12,
        state25C: getState25(bp - (pos - 1) * 12),
        isomerLabel: needsLocant ? `${ROOTS[n]}an-${pos}-ol` : undefined,
        atoms,
        bonds,
      });
    }
  } else if (series === 'asid') {
    const { molarMass, carbonMassPct, molecularFormula } = calcFormulaMetrics(n, 2 * n, 2);
    const { atoms, bonds, condensed } = buildLinearLayout('asid', n);
    list.push({
      id: `asid-${n}`,
      series,
      n,
      name: `Asid ${ROOTS[n].toLowerCase()}anoik`,
      iupacParts: [
        { text: 'Asid ', role: 'locant', hint: 'Pengenalan asid' },
        { text: `${ROOTS[n].toLowerCase()}an`, role: 'root', hint: `${n} atom karbon` },
        { text: 'oik', role: 'suffix', hint: 'Kumpulan karboksil (–COOH)' },
      ],
      molecularFormula,
      condensedFormula: condensed,
      molarMass,
      carbonMassPct,
      boilingPointC: bp,
      state25C: getState25(bp),
      atoms,
      bonds,
    });
  } else if (series === 'ester') {
    const { molarMass, carbonMassPct, molecularFormula } = calcFormulaMetrics(n, 2 * n, 2);
    for (let alkylN = 1; alkylN < n; alkylN++) {
      const acylN = n - alkylN;
      if (acylN < 1 || alkylN > 5 || acylN > 5) continue;
      const { atoms, bonds, condensed } = buildEsterLayout(acylN, alkylN);
      const name = `${ROOTS[alkylN]}il ${ROOTS[acylN].toLowerCase()}anoat`;
      list.push({
        id: `ester-${acylN}-${alkylN}`,
        series,
        n,
        name,
        iupacParts: [
          { text: `${ROOTS[alkylN]}il `, role: 'alkyl', hint: `Bahagian alkohol (${alkylN}C)` },
          { text: `${ROOTS[acylN].toLowerCase()}an`, role: 'root', hint: `Bahagian asid (${acylN}C)` },
          { text: 'oat', role: 'suffix', hint: 'Kumpulan ester (–COO–)' },
        ],
        molecularFormula,
        condensedFormula: condensed,
        molarMass,
        carbonMassPct,
        boilingPointC: bp + (acylN - alkylN) * 2,
        state25C: getState25(bp + (acylN - alkylN) * 2),
        isomerLabel: name,
        atoms,
        bonds,
      });
    }
  }

  return list;
}

export function getBoilingPointCurve(series: HomologousSeriesId): Array<{ n: number; bp: number }> {
  const meta = SERIES_META[series];
  const pts: Array<{ n: number; bp: number }> = [];
  for (let n = meta.minN; n <= meta.maxN; n++) {
    pts.push({ n, bp: BOILING_POINTS[series][n] ?? 0 });
  }
  return pts;
}
