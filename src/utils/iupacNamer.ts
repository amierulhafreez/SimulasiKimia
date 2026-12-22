export type BuilderElement = 'C' | 'H' | 'O' | 'Cl' | 'Br';

export interface GraphAtom {
  id: string;
  element: BuilderElement;
  x: number;
  y: number;
}

export interface GraphBond {
  id: string;
  from: string;
  to: string;
  order: 1 | 2 | 3;
}

export interface IupacAnalysisResult {
  formula: string;
  totalMass: number;
  carbonMassPct: number;
  openArms: number;
  name: string;
  series: string;
  generalFormula: string;
  compoundType: string;
  functionalGroup: string;
}

export const MAX_VALENCY: Record<BuilderElement, number> = {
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

const ROOTS = ['', 'met', 'et', 'prop', 'but', 'pent', 'heks', 'hept', 'okt', 'non', 'dek'];
const MULT_PREFIX = ['', '', 'di', 'tri', 'tetra', 'penta', 'heksa'];

const subNum = (num: number) =>
  num <= 1
    ? ''
    : String(num)
        .split('')
        .map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)])
        .join('');

const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function usedValencyOf(atomId: string, bonds: GraphBond[]): number {
  return bonds
    .filter((b) => b.from === atomId || b.to === atomId)
    .reduce((acc, b) => acc + b.order, 0);
}

interface AdjEdge {
  to: string;
  order: 1 | 2 | 3;
}

function buildAdj(atoms: GraphAtom[], bonds: GraphBond[]): Map<string, AdjEdge[]> {
  const adj = new Map<string, AdjEdge[]>();
  for (const a of atoms) adj.set(a.id, []);
  for (const b of bonds) {
    if (adj.has(b.from) && adj.has(b.to)) {
      adj.get(b.from)!.push({ to: b.to, order: b.order });
      adj.get(b.to)!.push({ to: b.from, order: b.order });
    }
  }
  return adj;
}

function getAllCarbonPaths(
  adj: Map<string, AdjEdge[]>,
  atomMap: Map<string, GraphAtom>,
  startIds?: string[]
): string[][] {
  const carbonIds = Array.from(atomMap.values())
    .filter((a) => a.element === 'C')
    .map((a) => a.id);

  if (carbonIds.length === 0) return [];
  const starts = startIds && startIds.length > 0 ? startIds : carbonIds;
  const results: string[][] = [];

  const dfs = (path: string[], visited: Set<string>) => {
    const curr = path[path.length - 1];
    let extended = false;
    for (const edge of adj.get(curr) || []) {
      const nextAtom = atomMap.get(edge.to);
      if (nextAtom?.element === 'C' && !visited.has(edge.to)) {
        extended = true;
        visited.add(edge.to);
        path.push(edge.to);
        dfs(path, visited);
        path.pop();
        visited.delete(edge.to);
      }
    }
    if (!extended) {
      results.push([...path]);
    }
  };

  for (const s of starts) {
    if (atomMap.get(s)?.element === 'C') {
      dfs([s], new Set([s]));
    }
  }
  return results;
}

function bondOrderBetween(adj: Map<string, AdjEdge[]>, a: string, b: string): number {
  const e = (adj.get(a) || []).find((x) => x.to === b);
  return e ? e.order : 0;
}

function countConnectedCarbons(
  startId: string,
  blockedId: string,
  adj: Map<string, AdjEdge[]>,
  atomMap: Map<string, GraphAtom>
): number {
  const visited = new Set<string>([blockedId, startId]);
  const queue = [startId];
  let count = 0;
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (atomMap.get(curr)?.element === 'C') count += 1;
    for (const edge of adj.get(curr) || []) {
      if (!visited.has(edge.to) && atomMap.get(edge.to)?.element === 'C') {
        visited.add(edge.to);
        queue.push(edge.to);
      }
    }
  }
  return count;
}

function rootOf(len: number): string {
  return ROOTS[len] || `C${len}`;
}

export function analyzeBuiltCompound(atoms: GraphAtom[], bonds: GraphBond[]): IupacAnalysisResult {
  const counts: Record<BuilderElement, number> = { C: 0, H: 0, O: 0, Cl: 0, Br: 0 };
  for (const a of atoms) counts[a.element] += 1;

  const totalMass = +(
    counts.C * ATOM_MASS.C +
    counts.H * ATOM_MASS.H +
    counts.O * ATOM_MASS.O +
    counts.Cl * ATOM_MASS.Cl +
    counts.Br * ATOM_MASS.Br
  ).toFixed(1);
  const carbonMassPct = totalMass > 0 ? +(((counts.C * 12) / totalMass) * 100).toFixed(1) : 0;

  const formula =
    [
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

  if (atoms.length === 0) {
    return {
      formula,
      totalMass,
      carbonMassPct,
      openArms,
      name: 'Tiada Atom',
      series: '—',
      generalFormula: '—',
      compoundType: '—',
      functionalGroup: '—',
    };
  }

  if (counts.C === 0) {
    return {
      formula,
      totalMass,
      carbonMassPct,
      openArms,
      name: openArms === 0 ? `Molekul Tak Organik (${formula})` : 'Belum Lengkap',
      series: 'Bukan Sebatian Karbon',
      generalFormula: '—',
      compoundType: 'Tak organik',
      functionalGroup: 'Tiada atom karbon',
    };
  }

  if (openArms > 0) {
    return {
      formula,
      totalMass,
      carbonMassPct,
      openArms,
      name: `Belum Lengkap (${openArms} tangan terbuka)`,
      series: 'Sedang Dibina',
      generalFormula: 'Tekan "Isi H" untuk lengkapkan',
      compoundType: '—',
      functionalGroup: '—',
    };
  }

  const atomMap = new Map<string, GraphAtom>();
  atoms.forEach((a) => atomMap.set(a.id, a));
  const adj = buildAdj(atoms, bonds);

  // Detect key functional groups on carbon atoms
  const isOHGroup = (cId: string): boolean => {
    for (const e of adj.get(cId) || []) {
      const nb = atomMap.get(e.to);
      if (nb?.element === 'O' && e.order === 1) {
        const oEdges = adj.get(nb.id) || [];
        const hasH = oEdges.some((oe) => oe.to !== cId && atomMap.get(oe.to)?.element === 'H');
        if (hasH && oEdges.length === 2) return true;
      }
    }
    return false;
  };

  const hasCarbonylO = (cId: string): boolean =>
    (adj.get(cId) || []).some((e) => e.order === 2 && atomMap.get(e.to)?.element === 'O');

  const isCarboxylC = (cId: string): boolean => hasCarbonylO(cId) && isOHGroup(cId);

  // 1. ESTER (-COO-)
  for (const a of atoms) {
    if (a.element !== 'O') continue;
    const edges = adj.get(a.id) || [];
    if (edges.length !== 2) continue;
    const n1 = atomMap.get(edges[0].to);
    const n2 = atomMap.get(edges[1].to);
    if (n1?.element === 'C' && n2?.element === 'C' && edges[0].order === 1 && edges[1].order === 1) {
      const n1Carb = hasCarbonylO(n1.id);
      const n2Carb = hasCarbonylO(n2.id);
      if (n1Carb !== n2Carb) {
        const acylC = n1Carb ? n1.id : n2.id;
        const alkylC = n1Carb ? n2.id : n1.id;
        const acylCount = countConnectedCarbons(acylC, a.id, adj, atomMap);
        const alkylCount = countConnectedCarbons(alkylC, a.id, adj, atomMap);
        return {
          formula,
          totalMass,
          carbonMassPct,
          openArms,
          name: `${capitalize(rootOf(alkylCount))}il ${rootOf(acylCount)}anoat`,
          series: 'Ester',
          generalFormula: 'CₘH₂ₘ₊₁COOCₚH₂ₚ₊₁',
          compoundType: 'Bukan hidrokarbon',
          functionalGroup: 'Kumpulan karboksilat (–COO–)',
        };
      }
    }
  }

  // 2. CARBOXYLIC ACID (-COOH)
  const carboxylCs = atoms.filter((a) => a.element === 'C' && isCarboxylC(a.id)).map((a) => a.id);
  if (carboxylCs.length > 0) {
    const paths = getAllCarbonPaths(adj, atomMap, carboxylCs);
    paths.sort((p1, p2) => p2.length - p1.length);
    const main = paths[0] || [carboxylCs[0]];
    const subs = findSubstituents(main, adj, atomMap, true);
    const prefix = formatSubstituents(subs);
    const baseName = `${prefix}${rootOf(main.length)}anoik`;
    return {
      formula,
      totalMass,
      carbonMassPct,
      openArms,
      name: `Asid ${baseName}`,
      series: 'Asid Karboksilik',
      generalFormula: 'CₙH₂ₙ₊₁COOH',
      compoundType: 'Bukan hidrokarbon',
      functionalGroup: 'Kumpulan karboksil (–COOH)',
    };
  }

  // 3. ALDEHYDE (-CHO) & KETONE (C-CO-C)
  const carbonylCs = atoms.filter((a) => a.element === 'C' && hasCarbonylO(a.id)).map((a) => a.id);
  if (carbonylCs.length > 0) {
    const cId = carbonylCs[0];
    const cNeighbors = (adj.get(cId) || []).filter((e) => atomMap.get(e.to)?.element === 'C');
    const paths = getAllCarbonPaths(adj, atomMap).filter((p) => p.includes(cId));
    paths.sort((p1, p2) => p2.length - p1.length);
    const main = paths[0] || [cId];
    if (cNeighbors.length <= 1) {
      return {
        formula,
        totalMass,
        carbonMassPct,
        openArms,
        name: `${capitalize(rootOf(main.length))}anal`,
        series: 'Aldehid',
        generalFormula: 'CₙH₂ₙ₊₁CHO',
        compoundType: 'Bukan hidrokarbon',
        functionalGroup: 'Kumpulan karbonil terminal (–CHO)',
      };
    } else {
      const idx = main.indexOf(cId) + 1;
      const revIdx = main.length - main.indexOf(cId);
      const loc = Math.min(idx, revIdx);
      const name =
        main.length <= 4
          ? `${capitalize(rootOf(main.length))}anon`
          : `${capitalize(rootOf(main.length))}an-${loc}-on`;
      return {
        formula,
        totalMass,
        carbonMassPct,
        openArms,
        name,
        series: 'Keton',
        generalFormula: 'R–CO–R′',
        compoundType: 'Bukan hidrokarbon',
        functionalGroup: 'Kumpulan karbonil (–CO–)',
      };
    }
  }

  // 4. ALCOHOL (-OH)
  const ohCarbons = atoms.filter((a) => a.element === 'C' && isOHGroup(a.id)).map((a) => a.id);
  if (ohCarbons.length > 0) {
    const paths = getAllCarbonPaths(adj, atomMap).filter((p) => ohCarbons.every((oc) => p.includes(oc)));
    const candidatePaths = paths.length > 0 ? paths : getAllCarbonPaths(adj, atomMap);
    const best = pickBestChain(candidatePaths, adj, atomMap, ohCarbons, 'alcohol');
    const loc = ohCarbons.map((oc) => best.indexOf(oc) + 1).sort((a, b) => a - b);
    const subs = findSubstituents(best, adj, atomMap, false);
    const prefix = formatSubstituents(subs);
    const needsLocant = best.length >= 3 || loc.length > 1;
    const suffix =
      loc.length > 1
        ? `-${loc.join(',')}-${MULT_PREFIX[loc.length] || ''}ol`
        : needsLocant
        ? `-${loc[0]}-ol`
        : 'ol';
    return {
      formula,
      totalMass,
      carbonMassPct,
      openArms,
      name: capitalize(`${prefix}${rootOf(best.length)}an${suffix}`),
      series: 'Alkohol',
      generalFormula: 'CₙH₂ₙ₊₁OH',
      compoundType: 'Bukan hidrokarbon',
      functionalGroup: 'Kumpulan hidroksil (–OH)',
    };
  }

  // 5. ETHER (C-O-C without C=O)
  for (const a of atoms) {
    if (a.element !== 'O') continue;
    const edges = adj.get(a.id) || [];
    if (edges.length === 2) {
      const n1 = atomMap.get(edges[0].to);
      const n2 = atomMap.get(edges[1].to);
      if (n1?.element === 'C' && n2?.element === 'C') {
        const c1 = countConnectedCarbons(n1.id, a.id, adj, atomMap);
        const c2 = countConnectedCarbons(n2.id, a.id, adj, atomMap);
        const small = Math.min(c1, c2);
        const big = Math.max(c1, c2);
        return {
          formula,
          totalMass,
          carbonMassPct,
          openArms,
          name: `${capitalize(rootOf(small))}oksi${rootOf(big)}ana`,
          series: 'Eter',
          generalFormula: 'R–O–R′',
          compoundType: 'Bukan hidrokarbon',
          functionalGroup: 'Kumpulan eter (–O–)',
        };
      }
    }
  }

  // 6. ALKYNE / ALKENE / HALOALKANE / ALKANE
  const allPaths = getAllCarbonPaths(adj, atomMap);
  const hasMultipleCC = (p: string[]) => {
    let dbl = 0;
    let trp = 0;
    for (let i = 0; i < p.length - 1; i++) {
      const ord = bondOrderBetween(adj, p[i], p[i + 1]);
      if (ord === 2) dbl += 1;
      if (ord === 3) trp += 1;
    }
    return { dbl, trp };
  };

  let best = allPaths[0] || [];
  let bestScore = -Infinity;
  for (const p of allPaths) {
    const { dbl, trp } = hasMultipleCC(p);
    const score = (trp > 0 ? 1000 : 0) + (dbl > 0 ? 500 : 0) + p.length * 10;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }

  const { dbl, trp } = hasMultipleCC(best);
  if (trp > 0 || dbl > 0) {
    const targetOrder = trp > 0 ? 3 : 2;
    const rev = [...best].reverse();
    const locFwd = best.findIndex((id, i) => i < best.length - 1 && bondOrderBetween(adj, id, best[i + 1]) === targetOrder) + 1;
    const locRev = rev.findIndex((id, i) => i < rev.length - 1 && bondOrderBetween(adj, id, rev[i + 1]) === targetOrder) + 1;
    if (locRev < locFwd) best = rev;

    const locs: number[] = [];
    for (let i = 0; i < best.length - 1; i++) {
      if (bondOrderBetween(adj, best[i], best[i + 1]) === targetOrder) locs.push(i + 1);
    }
    const subs = findSubstituents(best, adj, atomMap, false);
    const prefix = formatSubstituents(subs);
    const ends = trp > 0 ? 'una' : 'ena';
    const needsLocant = best.length >= 4 || locs.length > 1;
    const name = needsLocant
      ? `${prefix}${rootOf(best.length)}-${locs.join(',')}-${MULT_PREFIX[locs.length] || ''}${ends}`
      : `${prefix}${rootOf(best.length)}${ends}`;

    return {
      formula,
      totalMass,
      carbonMassPct,
      openArms,
      name: capitalize(name),
      series: trp > 0 ? 'Alkuna' : 'Alkena',
      generalFormula: trp > 0 ? 'CₙH₂ₙ₋₂' : 'CₙH₂ₙ',
      compoundType: 'Hidrokarbon tak tepu',
      functionalGroup: trp > 0 ? 'Ikatan ganda tiga C≡C' : 'Ikatan ganda dua C=C',
    };
  }

  // Haloalkane or Alkane (choose numbering with lowest substituent locants)
  const rev = [...best].reverse();
  const subsFwd = findSubstituents(best, adj, atomMap, false);
  const subsRev = findSubstituents(rev, adj, atomMap, false);
  const sumFwd = subsFwd.reduce((s, x) => s + x.loc, 0);
  const sumRev = subsRev.reduce((s, x) => s + x.loc, 0);
  const chosenSubs = sumRev < sumFwd ? subsRev : subsFwd;
  const prefix = formatSubstituents(chosenSubs);
  const hasHalogen = counts.Cl + counts.Br > 0;

  return {
    formula,
    totalMass,
    carbonMassPct,
    openArms,
    name: capitalize(`${prefix}${rootOf(best.length)}ana`),
    series: hasHalogen ? 'Haloalkana' : 'Alkana',
    generalFormula: hasHalogen ? 'CₙH₂ₙ₊₁X (X = Cl, Br)' : 'CₙH₂ₙ₊₂',
    compoundType: hasHalogen ? 'Bukan hidrokarbon (Haloalkana)' : 'Hidrokarbon tepu',
    functionalGroup: hasHalogen ? 'Atom halogen (–Cl / –Br)' : 'Ikatan tunggal C–C',
  };
}

interface Substituent {
  loc: number;
  label: string;
}

function pickBestChain(
  paths: string[][],
  adj: Map<string, AdjEdge[]>,
  atomMap: Map<string, GraphAtom>,
  priorityIds: string[],
  mode: 'alcohol'
): string[] {
  let best = paths[0] || [];
  let bestKey = -Infinity;
  for (const p of paths) {
    const rev = [...p].reverse();
    for (const candidate of [p, rev]) {
      const locSum = priorityIds.reduce((s, id) => {
        const idx = candidate.indexOf(id);
        return s + (idx >= 0 ? idx + 1 : 99);
      }, 0);
      const subCount = findSubstituents(candidate, adj, atomMap, false).length;
      const key = (mode === 'alcohol' ? 1000 : 0) + candidate.length * 100 - locSum * 10 - subCount;
      if (key > bestKey) {
        bestKey = key;
        best = candidate;
      }
    }
  }
  return best;
}

function findSubstituents(
  mainChain: string[],
  adj: Map<string, AdjEdge[]>,
  atomMap: Map<string, GraphAtom>,
  skipFirstC: boolean
): Substituent[] {
  const mainSet = new Set(mainChain);
  const subs: Substituent[] = [];
  for (let i = 0; i < mainChain.length; i++) {
    if (skipFirstC && i === 0) continue;
    const cid = mainChain[i];
    for (const edge of adj.get(cid) || []) {
      if (mainSet.has(edge.to)) continue;
      const nb = atomMap.get(edge.to);
      if (!nb) continue;
      if (nb.element === 'Cl') subs.push({ loc: i + 1, label: 'kloro' });
      else if (nb.element === 'Br') subs.push({ loc: i + 1, label: 'bromo' });
      else if (nb.element === 'C') {
        const cLen = countConnectedCarbons(nb.id, cid, adj, atomMap);
        subs.push({ loc: i + 1, label: `${rootOf(cLen)}il` });
      }
    }
  }
  return subs;
}

function formatSubstituents(subs: Substituent[]): string {
  if (subs.length === 0) return '';
  const grouped = new Map<string, number[]>();
  for (const s of subs) {
    if (!grouped.has(s.label)) grouped.set(s.label, []);
    grouped.get(s.label)!.push(s.loc);
  }
  const labels = Array.from(grouped.keys()).sort((a, b) => a.localeCompare(b));
  return (
    labels
      .map((label) => {
        const locs = grouped.get(label)!.sort((a, b) => a - b);
        const mult = MULT_PREFIX[locs.length] || '';
        return `${locs.join(',')}-${mult}${label}`;
      })
      .join('-') + (labels.length > 0 ? '' : '')
  );
}
