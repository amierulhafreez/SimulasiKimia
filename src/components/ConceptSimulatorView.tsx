import React, { useState, useMemo } from 'react';
import { ConceptModule } from '../data/conceptModules';

const ELEMENTS_20 = [
  { z: 1, sym: 'H', name: 'Hidrogen', n: 0 },
  { z: 2, sym: 'He', name: 'Helium', n: 2 },
  { z: 3, sym: 'Li', name: 'Litium', n: 4 },
  { z: 4, sym: 'Be', name: 'Berilium', n: 5 },
  { z: 5, sym: 'B', name: 'Boron', n: 6 },
  { z: 6, sym: 'C', name: 'Karbon', n: 6 },
  { z: 7, sym: 'N', name: 'Nitrogen', n: 7 },
  { z: 8, sym: 'O', name: 'Oksigen', n: 8 },
  { z: 9, sym: 'F', name: 'Fluorin', n: 10 },
  { z: 10, sym: 'Ne', name: 'Neon', n: 10 },
  { z: 11, sym: 'Na', name: 'Natrium', n: 12 },
  { z: 12, sym: 'Mg', name: 'Magnesium', n: 12 },
  { z: 13, sym: 'Al', name: 'Aluminium', n: 14 },
  { z: 14, sym: 'Si', name: 'Silikon', n: 14 },
  { z: 15, sym: 'P', name: 'Fosforus', n: 16 },
  { z: 16, sym: 'S', name: 'Sulfur', n: 16 },
  { z: 17, sym: 'Cl', name: 'Klorin', n: 18 },
  { z: 18, sym: 'Ar', name: 'Argon', n: 22 },
  { z: 19, sym: 'K', name: 'Kalium', n: 20 },
  { z: 20, sym: 'Ca', name: 'Kalsium', n: 20 },
];

function getShellConfig(z: number): number[] {
  const shells: number[] = [];
  let rem = z;
  for (const cap of [2, 8, 8, 2]) {
    if (rem <= 0) break;
    const take = Math.min(rem, cap);
    shells.push(take);
    rem -= take;
  }
  return shells;
}

const AtomConceptSim: React.FC = () => {
  const [z, setZ] = useState(11);
  const [extraNeutron, setExtraNeutron] = useState(0);
  const el = ELEMENTS_20[z - 1];
  const neutrons = el.n + extraNeutron;
  const nucleon = z + neutrons;
  const shells = getShellConfig(z);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
      <div className="bg-slate-950 rounded-2xl p-4 flex flex-col items-center justify-center border border-slate-800">
        <svg viewBox="0 0 220 220" className="w-48 h-48">
          {shells.map((count, sIdx) => {
            const r = 34 + sIdx * 20;
            return (
              <g key={sIdx}>
                <circle cx={110} cy={110} r={r} fill="none" stroke="#334155" strokeWidth={1.4} strokeDasharray="3 2" />
                {Array.from({ length: count }).map((_, eIdx) => {
                  const angle = (eIdx / count) * Math.PI * 2 - Math.PI / 2;
                  const cx = 110 + r * Math.cos(angle);
                  const cy = 110 + r * Math.sin(angle);
                  const isValence = sIdx === shells.length - 1;
                  return (
                    <circle
                      key={eIdx}
                      cx={cx}
                      cy={cy}
                      r={4.2}
                      fill={isValence ? '#38bdf8' : '#94a3b8'}
                    />
                  );
                })}
              </g>
            );
          })}
          <circle cx={110} cy={110} r={17} fill="#f59e0b" />
          <text x={110} y={114} textAnchor="middle" fill="#0f172a" fontSize={11} fontWeight="bold">
            {el.sym}
          </text>
        </svg>
        <div className="text-xs font-mono text-sky-300 mt-1">
          Susunan e⁻: <span className="font-bold text-white">{shells.join('.')}</span> · Notasi:{' '}
          <span className="font-bold text-amber-300">
            <sup>{nucleon}</sup>
            <sub>{z}</sub>
            {el.sym}
          </span>
        </div>
      </div>

      <div className="space-y-3 text-xs">
        <div>
          <div className="flex justify-between font-semibold text-slate-700 mb-1">
            <span>Nombor Proton (Z): {z} ({el.name})</span>
            <span className="text-[#0071e3]">{el.sym}</span>
          </div>
          <input
            type="range"
            min={1}
            max={20}
            value={z}
            onChange={(e) => {
              setZ(Number(e.target.value));
              setExtraNeutron(0);
            }}
            className="w-full accent-[#0071e3] cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between font-semibold text-slate-700 mb-1">
            <span>Ubah Neutron (Isotop): {neutrons} n⁰</span>
            <span className="text-amber-600">{extraNeutron === 0 ? 'Normal' : `Isotop (${extraNeutron > 0 ? '+' : ''}${extraNeutron})`}</span>
          </div>
          <input
            type="range"
            min={-1}
            max={2}
            value={extraNeutron}
            onChange={(e) => setExtraNeutron(Number(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 text-center">
          <div className="p-2 rounded-xl bg-blue-50 border border-blue-100">
            <div className="text-[10px] text-blue-600 font-bold">PROTON (p⁺)</div>
            <div className="text-base font-extrabold text-blue-900">{z}</div>
          </div>
          <div className="p-2 rounded-xl bg-amber-50 border border-amber-100">
            <div className="text-[10px] text-amber-600 font-bold">NEUTRON (n⁰)</div>
            <div className="text-base font-extrabold text-amber-900">{neutrons}</div>
          </div>
          <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-100">
            <div className="text-[10px] text-emerald-600 font-bold">NUKLEON (A)</div>
            <div className="text-base font-extrabold text-emerald-900">{nucleon}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

const MolConceptSim: React.FC = () => {
  const [moles, setMoles] = useState(0.5);
  const [substance, setSubstance] = useState<'CO2' | 'H2O' | 'NaCl' | 'O2'>('CO2');
  const molarMassMap = { CO2: 44, H2O: 18, NaCl: 58.5, O2: 32 };
  const mm = molarMassMap[substance];
  const mass = (moles * mm).toFixed(2);
  const particles = (moles * 6.02).toFixed(2);
  const volRoom = (moles * 24).toFixed(2);

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap gap-1.5">
        {(['CO2', 'H2O', 'NaCl', 'O2'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSubstance(s)}
            className={`px-3 py-1.5 rounded-full font-bold transition cursor-pointer ${
              substance === s
                ? 'bg-[#0071e3] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {s} (Jisim Molar = {molarMassMap[s]} g mol⁻¹)
          </button>
        ))}
      </div>

      <div>
        <div className="flex justify-between font-semibold text-slate-700 mb-1">
          <span>Bilangan Mol (n)</span>
          <span className="font-mono text-[#0071e3] font-bold">{moles.toFixed(2)} mol</span>
        </div>
        <input
          type="range"
          min={0.1}
          max={5}
          step={0.1}
          value={moles}
          onChange={(e) => setMoles(Number(e.target.value))}
          className="w-full accent-[#0071e3] cursor-pointer"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
          <div className="text-[10px] font-bold text-blue-700 uppercase">Jisim Bahan (n × JMR)</div>
          <div className="text-lg font-extrabold text-blue-950 font-mono mt-0.5">{mass} g</div>
        </div>
        <div className="p-3 rounded-xl bg-purple-50 border border-purple-200">
          <div className="text-[10px] font-bold text-purple-700 uppercase">Bilangan Zarah (n × Nₐ)</div>
          <div className="text-lg font-extrabold text-purple-950 font-mono mt-0.5">{particles} × 10²³</div>
        </div>
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
          <div className="text-[10px] font-bold text-emerald-700 uppercase">Isi Padu Gas (Keadaan Bilik)</div>
          <div className="text-lg font-extrabold text-emerald-950 font-mono mt-0.5">
            {substance === 'NaCl' ? 'Pepejal (bukan gas)' : `${volRoom} dm³`}
          </div>
        </div>
      </div>
    </div>
  );
};

const PeriodicConceptSim: React.FC = () => {
  const [group, setGroup] = useState<'g1' | 'g17' | 'p3'>('g1');
  const data = {
    g1: [
      { sym: 'Li', label: 'Litium (2.1)', r: 16, note: 'Kurang reaktif · tarikan nukleus masih kuat' },
      { sym: 'Na', label: 'Natrium (2.8.1)', r: 22, note: 'Lebih reaktif · e⁻ valens lebih jauh' },
      { sym: 'K', label: 'Kalium (2.8.8.1)', r: 28, note: 'Sangat reaktif · paling mudah derma 1 e⁻' },
    ],
    g17: [
      { sym: 'F', label: 'Fluorin (2.7)', r: 15, note: 'Paling reaktif · tarikan nukleus terkuat' },
      { sym: 'Cl', label: 'Klorin (2.8.7)', r: 20, note: 'Sederhana reaktif · saiz atom sederhana' },
      { sym: 'Br', label: 'Bromin (2.8.18.7)', r: 25, note: 'Kurang reaktif · e⁻ valens sukar ditarik' },
    ],
    p3: [
      { sym: 'Na', label: 'Natrium (Z=11)', r: 26, note: 'Jejari besar · Oksida bes' },
      { sym: 'Al', label: 'Aluminium (Z=13)', r: 20, note: 'Jejari mengecil · Oksida amfoterik' },
      { sym: 'Cl', label: 'Klorin (Z=17)', r: 14, note: 'Jejari paling kecil · Oksida asid' },
    ],
  }[group];

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => setGroup('g1')} className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${group === 'g1' ? 'bg-[#0071e3] text-white' : 'bg-slate-100 text-slate-700'}`}>
          Kumpulan 1 (Logam Alkali)
        </button>
        <button type="button" onClick={() => setGroup('g17')} className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${group === 'g17' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
          Kumpulan 17 (Halogen)
        </button>
        <button type="button" onClick={() => setGroup('p3')} className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${group === 'p3' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
          Merentasi Kala 3
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {data.map((item) => (
          <div key={item.sym} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center text-center gap-2">
            <div className="h-16 flex items-center justify-center">
              <div
                style={{ width: item.r * 2, height: item.r * 2 }}
                className="rounded-full bg-gradient-to-br from-sky-400 to-indigo-600 text-white font-extrabold flex items-center justify-center shadow-sm"
              >
                {item.sym}
              </div>
            </div>
            <div className="font-bold text-slate-900">{item.label}</div>
            <div className="text-[11px] text-slate-600">{item.note}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const BondingConceptSim: React.FC = () => {
  const [mode, setMode] = useState<'ion' | 'kovalen'>('ion');
  return (
    <div className="space-y-3 text-xs">
      <div className="flex gap-2">
        <button type="button" onClick={() => setMode('ion')} className={`px-3.5 py-1.5 rounded-full font-bold cursor-pointer ${mode === 'ion' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
          Ikatan Ion (NaCl)
        </button>
        <button type="button" onClick={() => setMode('kovalen')} className={`px-3.5 py-1.5 rounded-full font-bold cursor-pointer ${mode === 'kovalen' ? 'bg-[#0071e3] text-white' : 'bg-slate-100 text-slate-700'}`}>
          Ikatan Kovalen (CH₄)
        </button>
      </div>
      <div className="p-4 rounded-2xl bg-slate-950 text-slate-100 border border-slate-800 space-y-2">
        {mode === 'ion' ? (
          <>
            <div className="font-bold text-amber-300">Pemindahan Elektron: Logam (Na) → Bukan Logam (Cl)</div>
            <div className="flex items-center justify-around py-2 font-mono text-sm">
              <div className="px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-center">
                <div className="font-bold text-amber-300">Na (2.8.1)</div>
                <div className="text-[11px] text-slate-300">Derma 1e⁻ → Na⁺ (2.8)</div>
              </div>
              <span className="text-xl text-cyan-400 font-bold">── 1e⁻ ──▶</span>
              <div className="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-center">
                <div className="font-bold text-emerald-300">Cl (2.8.7)</div>
                <div className="text-[11px] text-slate-300">Terima 1e⁻ → Cl⁻ (2.8.8)</div>
              </div>
            </div>
            <p className="text-[11px] text-slate-300">Daya tarikan elektrostatik kuat antara ion berlainan cas menghasilkan takat lebur & didih yang tinggi.</p>
          </>
        ) : (
          <>
            <div className="font-bold text-sky-300">Perkongsian Elektron: Bukan Logam (C) + Bukan Logam (4H)</div>
            <div className="flex items-center justify-around py-2 font-mono text-sm">
              <div className="px-3 py-2 rounded-xl bg-sky-500/20 border border-sky-400/40 text-center">
                <div className="font-bold text-sky-300">C (2.4)</div>
                <div className="text-[11px] text-slate-300">Perlukan 4e⁻ lagi → Oktet</div>
              </div>
              <span className="text-xl text-sky-400 font-bold">⇄ Kongsi 4 Pasang ⇄</span>
              <div className="px-3 py-2 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-center">
                <div className="font-bold text-indigo-300">4 × H (1)</div>
                <div className="text-[11px] text-slate-300">Setiap H capai Duplet (2)</div>
              </div>
            </div>
            <p className="text-[11px] text-slate-300">Tiada ion terbentuk (molekul neutral); tidak mengkonduksikan elektrik dalam semua keadaan.</p>
          </>
        )}
      </div>
    </div>
  );
};

const AcidPhConceptSim: React.FC = () => {
  const [ph, setPh] = useState(2);
  const category =
    ph < 3 ? 'Asid Kuat (Kepekatan ion H⁺ sangat tinggi)' :
    ph < 7 ? 'Asid Lemah (Pengionan separa)' :
    ph === 7 ? 'Neutral ([H⁺] = [OH⁻])' :
    ph <= 11 ? 'Alkali Lemah (Pengionan separa)' :
    'Alkali Kuat (Kepekatan ion OH⁻ sangat tinggi)';
  const colorMap = [
    '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#10b981',
    '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#7e22ce',
  ];

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-bold text-slate-700">Skala pH Interaktif (0 – 14)</span>
        <span className="px-3 py-1 rounded-full font-bold text-white" style={{ backgroundColor: colorMap[ph] }}>
          pH {ph} · {category}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={14}
        value={ph}
        onChange={(e) => setPh(Number(e.target.value))}
        className="w-full accent-[#0071e3] cursor-pointer"
      />
      <div className="grid grid-cols-15 gap-0.5 h-4 rounded-lg overflow-hidden">
        {colorMap.map((c, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setPh(i)}
            style={{ backgroundColor: c }}
            className={`h-full cursor-pointer ${ph === i ? 'ring-2 ring-slate-900 scale-y-125' : 'opacity-80'}`}
            aria-label={`pH ${i}`}
          />
        ))}
      </div>
      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap justify-between gap-2 font-mono">
        <span>[H⁺] = 10⁻{ph} mol dm⁻³</span>
        <span>[OH⁻] = 10⁻{14 - ph} mol dm⁻³</span>
        <span>Kertas Litmus: {ph < 7 ? 'Biru → Merah' : ph > 7 ? 'Merah → Biru' : 'Tiada Perubahan'}</span>
      </div>
    </div>
  );
};

const CollisionConceptSim: React.FC = () => {
  const [temp, setTemp] = useState(40);
  const [catalyst, setCatalyst] = useState(false);
  const ea = catalyst ? 35 : 65;
  const effectivePct = Math.min(98, Math.max(8, Math.round((temp / 100) * (catalyst ? 125 : 80))));

  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div className="flex justify-between font-semibold mb-1">
            <span>Suhu Tindak Balas: {temp} °C</span>
            <span className="text-[#0071e3]">Tenaga Kinetik Zarah</span>
          </div>
          <input type="range" min={10} max={95} value={temp} onChange={(e) => setTemp(Number(e.target.value))} className="w-full accent-[#0071e3] cursor-pointer" />
        </div>
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span className="font-semibold text-slate-700">Tambah Mangkin (Rendahkan Eₐ)</span>
          <button
            type="button"
            onClick={() => setCatalyst((c) => !c)}
            className={`px-3 py-1 rounded-full font-bold cursor-pointer ${catalyst ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'}`}
          >
            {catalyst ? 'Aktif (Eₐ Rendah)' : 'Tiada Mangkin'}
          </button>
        </div>
      </div>
      <div className="p-3 rounded-xl bg-slate-950 text-white space-y-2">
        <div className="flex justify-between text-[11px]">
          <span>Tenaga Pengaktifan (Eₐ): <strong className="text-amber-300">{ea} kJ</strong></span>
          <span>Perlanggaran Berkesan: <strong className="text-emerald-400">{effectivePct}%</strong></span>
        </div>
        <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden">
          <div className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-300" style={{ width: `${effectivePct}%` }} />
        </div>
      </div>
    </div>
  );
};

const AlloyConceptSim: React.FC = () => {
  const [isAlloy, setIsAlloy] = useState(false);
  const [force, setForce] = useState(0);
  const slideOffset = isAlloy ? Math.min(4, force * 0.4) : force * 2.4;

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setIsAlloy(false)} className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${!isAlloy ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
            Logam Tulen (Tulen)
          </button>
          <button type="button" onClick={() => setIsAlloy(true)} className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${isAlloy ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
            Aloi (Atom Asing)
          </button>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-semibold">Daya Ketukan:</span>
          <input type="range" min={0} max={10} value={force} onChange={(e) => setForce(Number(e.target.value))} className="accent-amber-600 cursor-pointer" />
        </div>
      </div>
      <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 flex flex-col items-center">
        <svg viewBox="0 0 260 110" className="w-64 h-24">
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3, 4, 5].map((col) => {
              const isForeign = isAlloy && row === 1 && col === 3;
              const x = 40 + col * 32 + (row === 0 ? slideOffset : 0);
              const y = 26 + row * 28;
              return (
                <circle
                  key={`${row}-${col}`}
                  cx={x}
                  cy={y}
                  r={isForeign ? 14 : 11}
                  fill={isForeign ? '#d97706' : '#64748b'}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              );
            })
          )}
        </svg>
        <p className="text-[11px] text-slate-700 font-medium text-center">
          {isAlloy
            ? 'Atom asing (oren) lebih besar mengganggu susunan teratur → lapisan atom sukar menggelongsor (lebih keras!).'
            : 'Atom sama saiz tersusun teratur → lapisan atom mudah menggelongsor apabila dikenakan daya.'}
        </p>
      </div>
    </div>
  );
};

const RedoxConceptSim: React.FC = () => {
  const [step, setStep] = useState<'ox' | 'red'>('ox');
  return (
    <div className="space-y-3 text-xs">
      <div className="flex gap-2">
        <button type="button" onClick={() => setStep('ox')} className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${step === 'ox' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
          Pengoksidaan (Fe²⁺ → Fe³⁺)
        </button>
        <button type="button" onClick={() => setStep('red')} className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${step === 'red' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
          Penurunan (Fe³⁺ → Fe²⁺)
        </button>
      </div>
      <div className="p-4 rounded-2xl bg-slate-950 text-white space-y-1.5">
        {step === 'ox' ? (
          <>
            <div className="font-bold text-amber-300">Fe²⁺(ak) → Fe³⁺(ak) + e⁻</div>
            <div>• Nombor pengoksidaan Fe meningkat daripada <strong>+2 kepada +3</strong>.</div>
            <div>• Ion Fe²⁺ <strong>menderma 1 elektron</strong> (mengalami pengoksidaan) → bertindak sebagai <strong>agen penurunan</strong>.</div>
            <div>• Pemerhatian: Larutan hijau muda bertukar menjadi <strong>perang</strong>.</div>
          </>
        ) : (
          <>
            <div className="font-bold text-emerald-300">Fe³⁺(ak) + e⁻ → Fe²⁺(ak)</div>
            <div>• Nombor pengoksidaan Fe menurun daripada <strong>+3 kepada +2</strong>.</div>
            <div>• Ion Fe³⁺ <strong>menerima 1 elektron</strong> (mengalami penurunan) → bertindak sebagai <strong>agen pengoksidaan</strong>.</div>
            <div>• Pemerhatian: Larutan perang bertukar menjadi <strong>hijau muda</strong>.</div>
          </>
        )}
      </div>
    </div>
  );
};

const E0CellConceptSim: React.FC = () => {
  const halfCells = [
    { label: 'Mg²⁺ / Mg', e0: -2.38 },
    { label: 'Zn²⁺ / Zn', e0: -0.76 },
    { label: 'Fe²⁺ / Fe', e0: -0.44 },
    { label: 'Cu²⁺ / Cu', e0: +0.34 },
    { label: 'Ag⁺ / Ag', e0: +0.80 },
  ];
  const [aIdx, setAIdx] = useState(1);
  const [bIdx, setBIdx] = useState(3);
  const a = halfCells[aIdx];
  const b = halfCells[bIdx];
  const anode = a.e0 <= b.e0 ? a : b;
  const cathode = a.e0 <= b.e0 ? b : a;
  const eCell = (cathode.e0 - anode.e0).toFixed(2);

  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block font-bold text-slate-700 mb-1">Setengah Sel 1:</label>
          <select value={aIdx} onChange={(e) => setAIdx(Number(e.target.value))} className="w-full p-2 rounded-xl border border-slate-200 bg-white font-semibold">
            {halfCells.map((h, i) => (
              <option key={h.label} value={i}>{h.label} (E° = {h.e0 > 0 ? `+${h.e0}` : h.e0} V)</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Setengah Sel 2:</label>
          <select value={bIdx} onChange={(e) => setBIdx(Number(e.target.value))} className="w-full p-2 rounded-xl border border-slate-200 bg-white font-semibold">
            {halfCells.map((h, i) => (
              <option key={h.label} value={i}>{h.label} (E° = {h.e0 > 0 ? `+${h.e0}` : h.e0} V)</option>
            ))}
          </select>
        </div>
      </div>
      <div className="p-3.5 rounded-xl bg-slate-950 text-white grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-[10px] text-rose-300 font-bold">ANOD (−) · PENGOKSIDAAN</div>
          <div className="font-bold text-sm">{anode.label} ({anode.e0} V)</div>
        </div>
        <div>
          <div className="text-[10px] text-emerald-300 font-bold">KATOD (+) · PENURUNAN</div>
          <div className="font-bold text-sm">{cathode.label} ({cathode.e0 > 0 ? `+${cathode.e0}` : cathode.e0} V)</div>
        </div>
        <div>
          <div className="text-[10px] text-sky-300 font-bold">VOLTAN SEL (E°sel)</div>
          <div className="font-extrabold text-base text-amber-300">+{eCell} V</div>
        </div>
      </div>
    </div>
  );
};

const CarbonConceptSim: React.FC = () => {
  const [nC, setNC] = useState(2);
  const [series, setSeries] = useState<'alkana' | 'alkena' | 'alkohol' | 'asid'>('alkena');
  const prefixes = ['', 'Met', 'Et', 'Prop', 'But', 'Pent', 'Heks'];
  const actualN = series === 'alkena' && nC < 2 ? 2 : nC;
  const info = useMemo(() => {
    const p = prefixes[actualN];
    if (series === 'alkana') return { name: `${p}ana`, formula: `C${actualN}H${2 * actualN + 2}`, fg: 'Ikatan tunggal C–C' };
    if (series === 'alkena') return { name: `${p}ena`, formula: `C${actualN}H${2 * actualN}`, fg: 'Ikatan ganda dua C=C' };
    if (series === 'alkohol') return { name: `${p}anol`, formula: `C${actualN}H${2 * actualN + 1}OH`, fg: 'Kumpulan hidroksil (–OH)' };
    return { name: `Asid ${p.toLowerCase()}anoik`, formula: actualN === 1 ? 'HCOOH' : `C${actualN - 1}H${2 * actualN - 1}COOH`, fg: 'Kumpulan karboksil (–COOH)' };
  }, [actualN, series]);

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap gap-1.5">
        {(['alkana', 'alkena', 'alkohol', 'asid'] as const).map((s) => (
          <button key={s} type="button" onClick={() => setSeries(s)} className={`px-3 py-1.5 rounded-full font-bold capitalize cursor-pointer ${series === s ? 'bg-[#0071e3] text-white' : 'bg-slate-100 text-slate-700'}`}>
            {s === 'asid' ? 'Asid Karboksilik' : s}
          </button>
        ))}
      </div>
      <div>
        <div className="flex justify-between font-semibold mb-1">
          <span>Bilangan Atom Karbon (n): {actualN}</span>
          <span className="text-[#0071e3] font-bold">{info.name}</span>
        </div>
        <input type="range" min={series === 'alkena' ? 2 : 1} max={6} value={actualN} onChange={(e) => setNC(Number(e.target.value))} className="w-full accent-[#0071e3] cursor-pointer" />
      </div>
      <div className="p-3 rounded-xl bg-slate-950 text-white flex flex-wrap justify-between gap-2">
        <span>Nama IUPAC: <strong className="text-amber-300">{info.name}</strong></span>
        <span>Formula: <strong className="font-mono text-sky-300">{info.formula}</strong></span>
        <span>Kumpulan Berfungsi: <strong className="text-emerald-300">{info.fg}</strong></span>
      </div>
    </div>
  );
};

const ThermoConceptSim: React.FC = () => {
  const [exo, setExo] = useState(true);
  return (
    <div className="space-y-3 text-xs">
      <div className="flex gap-2">
        <button type="button" onClick={() => setExo(true)} className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${exo ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
          Eksotermik (ΔH Negatif)
        </button>
        <button type="button" onClick={() => setExo(false)} className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${!exo ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
          Endotermik (ΔH Positif)
        </button>
      </div>
      <div className="p-4 rounded-2xl bg-slate-950 text-white flex flex-col sm:flex-row items-center gap-4">
        <svg viewBox="0 0 200 110" className="w-48 h-28 shrink-0">
          <line x1={25} y1={10} x2={25} y2={95} stroke="#94a3b8" strokeWidth={1.5} />
          <line x1={25} y1={95} x2={190} y2={95} stroke="#94a3b8" strokeWidth={1.5} />
          <line x1={40} y1={exo ? 32 : 72} x2={95} y2={exo ? 32 : 72} stroke="#38bdf8" strokeWidth={3} />
          <line x1={120} y1={exo ? 72 : 32} x2={175} y2={exo ? 72 : 32} stroke="#34d399" strokeWidth={3} />
          <line x1={108} y1={exo ? 32 : 72} x2={108} y2={exo ? 72 : 32} stroke="#fbbf24" strokeWidth={2} strokeDasharray="3 2" />
          <text x={67} y={exo ? 25 : 86} textAnchor="middle" fill="#38bdf8" fontSize={9}>Bahan</text>
          <text x={147} y={exo ? 86 : 25} textAnchor="middle" fill="#34d399" fontSize={9}>Hasil</text>
          <text x={108} y={56} textAnchor="middle" fill="#fbbf24" fontSize={9}>ΔH</text>
        </svg>
        <div className="space-y-1">
          <div className="font-bold text-sm">{exo ? 'Haba Dibebaskan ke Persekitaran' : 'Haba Diserap daripada Persekitaran'}</div>
          <p className="text-slate-300">
            {exo
              ? 'Suhu larutan meningkat (bekas terasa panas). Jumlah tenaga hasil < tenaga bahan tindak balas (ΔH < 0).'
              : 'Suhu larutan menurun (bekas terasa sejuk). Jumlah tenaga hasil > tenaga bahan tindak balas (ΔH > 0).'}
          </p>
        </div>
      </div>
    </div>
  );
};

const PolymerSoapConceptSim: React.FC = () => {
  const [water, setWater] = useState<'soft' | 'hard'>('soft');
  const [agent, setAgent] = useState<'soap' | 'detergent'>('soap');
  const formsScum = water === 'hard' && agent === 'soap';

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setAgent('soap')} className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${agent === 'soap' ? 'bg-[#0071e3] text-white' : 'bg-slate-100 text-slate-700'}`}>Sabun (RCOO⁻)</button>
        <button type="button" onClick={() => setAgent('detergent')} className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${agent === 'detergent' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`}>Detergen (R-OSO₃⁻)</button>
        <button type="button" onClick={() => setWater(water === 'soft' ? 'hard' : 'soft')} className="px-3 py-1.5 rounded-full font-bold bg-amber-100 text-amber-900 cursor-pointer">
          Air: {water === 'soft' ? 'Air Lembut' : 'Air Liat (Ada Ca²⁺/Mg²⁺)'}
        </button>
      </div>
      <div className={`p-3.5 rounded-xl border ${formsScum ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
        <div className="font-bold">
          {formsScum
            ? '⚠️ Kekat Terbentuk — Sabun Kurang Berkesan dalam Air Liat'
            : '✓ Buih Banyak & Kotoran Gris Ditanggalkan'}
        </div>
        <p className="text-[11px] mt-1">
          {formsScum
            ? 'Anion sabun bertindak balas dengan ion Ca²⁺/Mg²⁺ membentuk mendakan tidak larut (kekat).'
            : agent === 'detergent' && water === 'hard'
            ? 'Anion detergen membentuk garam kalsium/magnesium yang larut dalam air — tiada kekat!'
            : 'Bahagian hidrofobik melarut dalam gris manakala kepala hidrofilik tertarik ke molekul air untuk menanggalkan kotoran.'}
        </p>
      </div>
    </div>
  );
};

const WaterAcidAlkaliConceptSim: React.FC = () => {
  const [substance, setSubstance] = useState<'acid' | 'alkali'>('acid');
  const [solvent, setSolvent] = useState<'water' | 'dry'>('water');

  const isIonised = solvent === 'water';
  const litmusColor =
    !isIonised
      ? substance === 'acid'
        ? '#3b82f6' // kekal biru
        : '#ef4444' // kekal merah
      : substance === 'acid'
      ? '#ef4444' // biru -> merah
      : '#3b82f6'; // merah -> biru

  return (
    <div className="space-y-3.5 text-xs">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubstance('acid')}
          className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${
            substance === 'acid' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          Asid (HCl / CH₃COOH)
        </button>
        <button
          type="button"
          onClick={() => setSubstance('alkali')}
          className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${
            substance === 'alkali' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          Alkali (NH₃ / NaOH)
        </button>
        <button
          type="button"
          onClick={() => setSolvent(solvent === 'water' ? 'dry' : 'water')}
          className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${
            solvent === 'water'
              ? 'bg-emerald-600 text-white'
              : 'bg-amber-100 text-amber-900 border border-amber-300'
          }`}
        >
          Pelarut: {solvent === 'water' ? 'Air (H₂O)' : 'Tanpa Air / Metilbenzena'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center p-4 rounded-2xl bg-slate-950 text-white border border-slate-800">
        <div className="flex flex-col items-center">
          <svg viewBox="0 0 180 140" className="w-44 h-36">
            {/* Beaker */}
            <path d="M40 25 L40 120 Q40 128 48 128 L132 128 Q140 128 140 120 L140 25" fill="none" stroke="#94a3b8" strokeWidth={2.5} />
            <rect x={42} y={55} width={96} height={71} rx={4} fill={isIonised ? '#0ea5e933' : '#f59e0b22'} />
            {/* Litmus Strip */}
            <rect x={83} y={15} width={14} height={72} rx={2} fill={litmusColor} stroke="#ffffff" strokeWidth={1} />
            {/* Particles: ions vs neutral molecules */}
            {isIonised ? (
              <>
                <circle cx={60} cy={80} r={8} fill={substance === 'acid' ? '#f43f5e' : '#38bdf8'} />
                <text x={60} y={83} textAnchor="middle" fill="#fff" fontSize={7} fontWeight="bold">
                  {substance === 'acid' ? 'H⁺' : 'OH⁻'}
                </text>
                <circle cx={120} cy={95} r={8} fill={substance === 'acid' ? '#f43f5e' : '#38bdf8'} />
                <text x={120} y={98} textAnchor="middle" fill="#fff" fontSize={7} fontWeight="bold">
                  {substance === 'acid' ? 'H⁺' : 'OH⁻'}
                </text>
                <circle cx={72} cy={112} r={8} fill="#64748b" />
                <text x={72} y={115} textAnchor="middle" fill="#fff" fontSize={7} fontWeight="bold">
                  {substance === 'acid' ? 'Cl⁻' : 'Na⁺'}
                </text>
              </>
            ) : (
              <>
                <rect x={50} y={76} width={28} height={14} rx={7} fill="#94a3b8" />
                <text x={64} y={86} textAnchor="middle" fill="#0f172a" fontSize={7} fontWeight="bold">
                  {substance === 'acid' ? 'HCl' : 'NH₃'}
                </text>
                <rect x={102} y={98} width={28} height={14} rx={7} fill="#94a3b8" />
                <text x={116} y={108} textAnchor="middle" fill="#0f172a" fontSize={7} fontWeight="bold">
                  {substance === 'acid' ? 'HCl' : 'NH₃'}
                </text>
              </>
            )}
          </svg>
          <span className="text-[11px] font-mono text-slate-300">
            Kertas Litmus {substance === 'acid' ? 'Biru' : 'Merah'}:{' '}
            <strong className={isIonised ? 'text-emerald-400' : 'text-amber-300'}>
              {!isIonised
                ? 'Tiada perubahan warna'
                : substance === 'acid'
                ? 'Biru → Merah'
                : 'Merah → Biru'}
            </strong>
          </span>
        </div>

        <div className="space-y-2">
          <div className="font-bold text-sm text-sky-300">
            {isIonised
              ? substance === 'acid'
                ? '✓ Pengionan Berlaku: Ion H⁺ Terhasil'
                : '✓ Pengionan Berlaku: Ion OH⁻ Terhasil'
              : '✗ Tiada Air: Kekal Sebagai Molekul Neutral'}
          </div>
          <p className="text-slate-300 leading-relaxed">
            {isIonised
              ? substance === 'acid'
                ? 'Air membolehkan molekul asid mengion untuk menghasilkan ion hidrogen (H⁺) yang bebas bergerak — inilah yang menukarkan kertas litmus biru kepada merah.'
                : 'Air membolehkan alkali mengion untuk menghasilkan ion hidroksida (OH⁻) — inilah yang menukarkan kertas litmus merah kepada biru.'
              : 'Tanpa air (atau dalam pelarut organik seperti metilbenzena/propanon), tiada pengionan berlaku. Tiada ion H⁺ atau OH⁻ dihasilkan, maka sifat asid/alkali tidak ditunjukkan.'}
          </p>
        </div>
      </div>
    </div>
  );
};

export const ConceptSimulatorView: React.FC<{ concept: ConceptModule }> = ({ concept }) => {
  switch (concept.simulatorType) {
    case 'atom':
      return <AtomConceptSim />;
    case 'mol':
      return <MolConceptSim />;
    case 'periodic':
      return <PeriodicConceptSim />;
    case 'bonding':
      return <BondingConceptSim />;
    case 'acid-ph':
      return <AcidPhConceptSim />;
    case 'water-acid-alkali':
      return <WaterAcidAlkaliConceptSim />;
    case 'collision':
      return <CollisionConceptSim />;
    case 'alloy':
      return <AlloyConceptSim />;
    case 'redox':
      return <RedoxConceptSim />;
    case 'e0-cell':
      return <E0CellConceptSim />;
    case 'carbon':
      return <CarbonConceptSim />;
    case 'thermo':
      return <ThermoConceptSim />;
    case 'polymer-soap':
      return <PolymerSoapConceptSim />;
    default:
      return null;
  }
};
