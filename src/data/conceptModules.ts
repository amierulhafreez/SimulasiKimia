export interface ConceptModule {
  id: string;
  title: string;
  form: 'Tingkatan 4' | 'Tingkatan 5';
  babCode: string;
  chapter: string;
  summary: string;
  keyFormula: string;
  keyNotes: string[];
  videoUrl: string; // Boleh diisi pautan YouTube, Google Drive, atau MP4
  videoDuration?: string;
  relatedSimulationIds: string[];
  simulatorType:
    | 'atom'
    | 'mol'
    | 'periodic'
    | 'bonding'
    | 'acid-ph'
    | 'collision'
    | 'alloy'
    | 'redox'
    | 'e0-cell'
    | 'carbon'
    | 'thermo'
    | 'polymer-soap';
}

export interface ParsedVideoSource {
  kind: 'youtube' | 'gdrive' | 'mp4' | 'external' | 'none';
  embedUrl: string;
  rawUrl: string;
}

const STORAGE_KEY = 'simulasi_kimia_concept_videos_v1';

export function parseVideoUrl(rawUrl?: string): ParsedVideoSource {
  const url = (rawUrl || '').trim();
  if (!url) {
    return { kind: 'none', embedUrl: '', rawUrl: '' };
  }

  // YouTube (watch, youtu.be, shorts, embed)
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/
  );
  if (ytMatch && ytMatch[1]) {
    return {
      kind: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0`,
      rawUrl: url,
    };
  }

  // Google Drive (/file/d/<ID>/view or ?id=<ID>)
  const gdFileMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  const gdOpenMatch = url.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  const gdId = gdFileMatch?.[1] || gdOpenMatch?.[1];
  if (gdId) {
    return {
      kind: 'gdrive',
      embedUrl: `https://drive.google.com/file/d/${gdId}/preview`,
      rawUrl: url,
    };
  }

  // Direct HTML5 video
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    return { kind: 'mp4', embedUrl: url, rawUrl: url };
  }

  return { kind: 'external', embedUrl: url, rawUrl: url };
}

export function getSavedVideoOverrides(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveConceptVideoOverride(conceptId: string, url: string): Record<string, string> {
  const current = getSavedVideoOverrides();
  const trimmed = url.trim();
  if (trimmed) {
    current[conceptId] = trimmed;
  } else {
    delete current[conceptId];
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
  return current;
}

export function getEffectiveVideoUrl(concept: ConceptModule, overrides?: Record<string, string>): string {
  const map = overrides || getSavedVideoOverrides();
  return (map[concept.id] !== undefined ? map[concept.id] : concept.videoUrl) || '';
}

export function findConceptForSimulation(simId: string): ConceptModule | undefined {
  return CONCEPT_MODULES.find((c) => c.relatedSimulationIds.includes(simId));
}

export const CONCEPT_MODULES: ConceptModule[] = [
  {
    id: 'konsep-zarah-isotop',
    title: 'Struktur Atom, Susunan Elektron & Isotop',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 2',
    chapter: 'Bab 2: Jirim dan Struktur Atom',
    summary:
      'Fahami bilangan proton, neutron dan elektron, penulisan susunan elektron petala (2.8.8.2), serta konsep isotop yang mempunyai bilangan proton sama tetapi bilangan neutron berbeza.',
    keyFormula: 'Nombor Nukleon (A) = Bilangan Proton (Z) + Bilangan Neutron (N)',
    keyNotes: [
      'Atom neutral mempunyai bilangan proton = bilangan elektron.',
      'Elektron valens berada di petala paling luar dan menentukan sifat kimia unsur.',
      'Isotop mempunyai sifat kimia yang sama (bilangan e⁻ valens sama) tetapi sifat fizik berbeza.',
    ],
    videoUrl: '',
    relatedSimulationIds: ['keadaan-zarah-jirim', 'pemanasan-dan-penyejukkan-naftalena'],
    simulatorType: 'atom',
  },
  {
    id: 'konsep-mol-stoikiometri',
    title: 'Konsep Mol, Jisim Molar & Isi Padu Gas',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 3',
    chapter: 'Bab 3: Konsep Mol, Formula dan Persamaan Kimia',
    summary:
      'Kuasai penukaran antara Jisim (g), Bilangan Mol (mol), Bilangan Zarah (Nₐ = 6.02 × 10²³), dan Isi Padu Gas pada keadaan bilik (24 dm³) atau STP (22.4 dm³).',
    keyFormula: 'n = Jisim / Jisim Molar  |  n = Bil. Zarah / Nₐ  |  n = V / Vₘ',
    keyNotes: [
      '1 mol sebarang bahan mengandungi 6.02 × 10²³ zarah (Pemalar Avogadro, Nₐ).',
      'Isi padu molar gas ialah 24 dm³ mol⁻¹ pada keadaan bilik dan 22.4 dm³ mol⁻¹ pada STP.',
      'Formula empirik menunjukkan nisbah teringkas atom dalam suatu sebatian.',
    ],
    videoUrl: '',
    relatedSimulationIds: [
      'penghasilan-formula-kimia',
      'penyeimbangan-persamaan-kimia',
      'formula-empirik-mgo',
      'formula-empirik-cuo',
    ],
    simulatorType: 'mol',
  },
  {
    id: 'konsep-jadual-berkala',
    title: 'Trend Jadual Berkala: Kumpulan 1, 17, 18 & Kala 3',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 4',
    chapter: 'Bab 4: Jadual Berkala Unsur',
    summary:
      'Terokai perubahan saiz atom, kekuatan tarikan nukleus terhadap elektron valens, dan mengapa Kumpulan 1 semakin reaktif menuruni kumpulan manakala Kumpulan 17 semakin kurang reaktif.',
    keyFormula: 'Menuruni Kumpulan: Bilangan petala ↑ → Saiz atom ↑ → Tarikan nukleus ↓',
    keyNotes: [
      'Kumpulan 1 (Logam Alkali): Mudah menderma 1 elektron; kereaktifan meningkat menuruni kumpulan.',
      'Kumpulan 17 (Halogen): Mudah menerima 1 elektron; kereaktifan menurun menuruni kumpulan.',
      'Merentasi Kala 3 (Na → Ar): Jejari atom berkurang kerana cas nukleus bertambah dengan bilangan petala sama.',
    ],
    videoUrl: '',
    relatedSimulationIds: ['kereaktifan-k1-dan-k17', 'sifat-oksida-kala-3'],
    simulatorType: 'periodic',
  },
  {
    id: 'konsep-ikatan-kimia',
    title: 'Ikatan Ion vs Ikatan Kovalen & Daya Antara Molekul',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 5',
    chapter: 'Bab 5: Ikatan Kimia',
    summary:
      'Bandingkan pemindahan elektron antara logam dan bukan logam (Ikatan Ion) dengan perkongsian elektron antara atom bukan logam (Ikatan Kovalen) untuk mencapai susunan elektron duplet atau oktet stabil.',
    keyFormula: 'Ikatan Ion: Logam (−e⁻ → kation) + Bukan Logam (+e⁻ → anion)  |  Kovalen: Kongsi e⁻',
    keyNotes: [
      'Sebatian ion mempunyai takat lebur/didih tinggi kerana daya tarikan elektrostatik yang kuat.',
      'Sebatian kovalen ringkas mempunyai takat lebur/didih rendah kerana daya tarikan van der Waals lemah.',
      'Sebatian ion mengkonduksikan elektrik dalam keadaan lebur atau akueus sahaja (ion bebas bergerak).',
    ],
    videoUrl: '',
    relatedSimulationIds: ['penghasilan-sebatian-kovalen', 'daya-tarikan-zarah'],
    simulatorType: 'bonding',
  },
  {
    id: 'konsep-asid-bes-ph',
    title: 'Asid, Bes, Alkali, Skala pH & Pentitratan',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 6',
    chapter: 'Bab 6: Asid, Bes dan Garam',
    summary:
      'Visualisasikan kepekatan ion hidrogen (H⁺) dan ion hidroksida (OH⁻), perbezaan asid kuat dan asid lemah, serta hubungan antara kemolaran dan nilai pH.',
    keyFormula: 'pH = −log₁₀[H⁺]  |  M₁V₁ = M₂V₂  |  MₐVₐ / M_bV_b = a / b',
    keyNotes: [
      'Asid mengion dalam air menghasilkan ion H⁺; alkali mengion dalam air menghasilkan ion OH⁻.',
      'Asid kuat mengion lengkap (100%) dalam air; asid lemah mengion separa sahaja.',
      'Semakin tinggi kepekatan ion H⁺, semakin rendah nilai pH larutan.',
    ],
    videoUrl: '',
    relatedSimulationIds: [
      'penyediaan-larutan-piawai',
      'pentitratan-asid-alkali',
      'keterlarutan-garam',
      'ujian-gas',
      'ujian-kation',
      'ujian-anion',
      'garam-tak-terlarutkan',
    ],
    simulatorType: 'acid-ph',
  },
  {
    id: 'konsep-kadar-perlanggaran',
    title: 'Kadar Tindak Balas & Teori Perlanggaran',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 7',
    chapter: 'Bab 7: Kadar Tindak Balas',
    summary:
      'Fahami bagaimana saiz bahan pepejal, kepekatan larutan, suhu, dan mangkin mengubah frekuensi perlanggaran berkesan dan tenaga pengaktifan (Eₐ).',
    keyFormula: 'Kadar Purata = Perubahan Kuantiti Bahan / Masa  |  Mangkin: Laluan alternatif Eₐ lebih rendah',
    keyNotes: [
      'Zarah mesti berlanggar dengan tenaga ≥ tenaga pengaktifan (Eₐ) dan orientasi yang betul.',
      'Suhu ↑ meningkatkan tenaga kinetik zarah; lebih ramai zarah mencapai Eₐ.',
      'Mangkin merendahkan tenaga pengaktifan (Eₐ) tanpa mengubah hasil atau kuantiti akhir tindak balas.',
    ],
    videoUrl: '',
    relatedSimulationIds: [
      'kadar-saiz',
      'kadar-kepekatan',
      'kadar-suhu',
      'kadar-mangkin',
    ],
    simulatorType: 'collision',
  },
  {
    id: 'konsep-aloi-kaca-seramik',
    title: 'Aloi, Logam Tulen, Kaca & Seramik',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 8',
    chapter: 'Bab 8: Bahan Buatan dalam Industri',
    summary:
      'Lihat mengapa lapisan atom logam tulen mudah menggelongsor apabila dikenakan daya, berbanding aloi yang mempunyai atom asing bersaiz berbeza yang menghalang gelongsoran.',
    keyFormula: 'Aloi = Logam Tulen + Unsur Asing (saiz atom berbeza → ganggu susunan teratur)',
    keyNotes: [
      'Dalam logam tulen, atom sama saiz tersusun teratur dan mudah menggelongsor bila diketuk.',
      'Kehadiran atom asing dalam aloi mengganggu susunan teratur dan menyukarkan lapisan menggelongsor.',
      'Contoh aloi: Keluli (Fe + C), Gangsa (Cu + Sn), Loyang (Cu + Zn), Duralumin (Al + Cu + Mg + Mn).',
    ],
    videoUrl: '',
    relatedSimulationIds: ['kekerasan-aloi-vs-logam-tulen'],
    simulatorType: 'alloy',
  },
  {
    id: 'konsep-redoks-e',
    title: 'Keseimbangan Redoks & Nombor Pengoksidaan',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 1',
    chapter: 'Bab 1: Keseimbangan Redoks',
    summary:
      'Kuasai empat definisi pengoksidaan dan penurunan (oksigen, hidrogen, elektron, nombor pengoksidaan) serta penukaran ion Fe²⁺ ↔ Fe³⁺ dan tindak balas penyesaran halogen/logam.',
    keyFormula: 'Pengoksidaan: Hilang e⁻ (Nom. Pengoksidaan ↑)  |  Penurunan: Terima e⁻ (Nom. Pengoksidaan ↓)',
    keyNotes: [
      'Pengoksidaan dan penurunan berlaku serentak dalam tindak balas redoks.',
      'Agen pengoksidaan mengalami penurunan (menerima elektron); agen penurunan mengalami pengoksidaan (menderma elektron).',
      'Ion Fe²⁺ (hijau) dioksidakan kepada Fe³⁺ (perang) oleh air bromin / KMnO₄ berasid.',
    ],
    videoUrl: '',
    relatedSimulationIds: [
      'penukaran-ion-ferum',
      'penyesaran-logam',
      'penyesaran-halogen',
      'tiub-u-pemindahan-elektron',
      'pengaratan-besi',
    ],
    simulatorType: 'redox',
  },
  {
    id: 'konsep-sel-keupayaan-elektrod',
    title: 'Sel Kimia, Elektrolisis & Keupayaan Elektrod Piawai (E°)',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 1',
    chapter: 'Bab 1: Keseimbangan Redoks (Elektrokimia)',
    summary:
      'Kira voltan sel (E°sel), tentukan terminal negatif (anod) dan terminal positif (katod), serta ramalkan arah aliran elektron menggunakan nilai E°.',
    keyFormula: 'E°sel = E°katod (lebih positif) − E°anod (lebih negatif)',
    keyNotes: [
      'Dalam sel kimia, elektrod dengan nilai E° lebih negatif menjadi anod (terminal negatif, pengoksidaan berlaku).',
      'Elektron mengalir dari anod ke katod melalui litar luar.',
      'Dalam elektrolisis, ion yang dipilih untuk dinyahcas bergantung pada nilai E°, kepekatan, dan jenis elektrod.',
    ],
    videoUrl: '',
    relatedSimulationIds: [
      'sel-kimia-voltan',
      'elektrolisis',
      'pengekstrakan-aluminium',
      'pengekstrakan-besi',
    ],
    simulatorType: 'e0-cell',
  },
  {
    id: 'konsep-karbon-homolog',
    title: 'Sebatian Karbon, Siri Homolog & Isomer IUPAC',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 2',
    chapter: 'Bab 2: Sebatian Karbon',
    summary:
      'Bezakan formula am dan kumpulan berfungsi bagi Alkana, Alkena, Alkuna, Alkohol, Asid Karboksilik, dan Ester serta cara menamakan isomer mengikut sistem IUPAC.',
    keyFormula: 'Alkana CₙH₂ₙ₊₂ | Alkena CₙH₂ₙ | Alkohol CₙH₂ₙ₊₁OH | Asid CₙH₂ₙ₊₁COOH',
    keyNotes: [
      'Alkena mempunyai ikatan ganda dua C=C dan menyahwarnakan warna perang air bromin serta ungu KMnO₄ berasid.',
      'Penapaian glukosa menghasilkan etanol; pengoksidaan etanol menghasilkan asid etanoik.',
      'Pengesteran (Alkohol + Asid Karboksilik + H₂SO₄ pekat) menghasilkan ester berbau harum.',
    ],
    videoUrl: '',
    relatedSimulationIds: [
      'alkana-vs-alkena',
      'penghasilan-alkohol-penapaian',
      'pengoksidaan-alkohol',
      'pengesteran',
      'formula-struktur-karbon',
      'penentuan-isomer',
      'tindak-balas-alkena',
    ],
    simulatorType: 'carbon',
  },
  {
    id: 'konsep-termokimia-tenaga',
    title: 'Termokimia: Rajah Aras Tenaga & Pengiraan ΔH',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 3',
    chapter: 'Bab 3: Termokimia',
    summary:
      'Bandingkan tindak balas eksotermik (membebaskan haba, ΔH negatif) dan endotermik (menyerap haba, ΔH positif), serta pengiraan haba tindak balas Q = mcθ.',
    keyFormula: 'Q = m c θ  |  ΔH = −Q / n (eksotermik) atau +Q / n (endotermik)',
    keyNotes: [
      'Eksotermik: Suhu campuran meningkat; aras tenaga hasil lebih rendah daripada bahan tindak balas.',
      'Endotermik: Suhu campuran menurun; aras tenaga hasil lebih tinggi daripada bahan tindak balas.',
      'Nilai haba peneutralan antara asid kuat dan alkali kuat ialah sekitar −57.3 kJ mol⁻¹.',
    ],
    videoUrl: '',
    relatedSimulationIds: [
      'termokimia-ekso-endo',
      'haba-pemendakan',
      'haba-penyesaran',
      'haba-peneutralan',
      'haba-pembakaran',
      'nilai-bahan-api',
    ],
    simulatorType: 'thermo',
  },
  {
    id: 'konsep-polimer-sabun',
    title: 'Polimer, Getah Asli, Sabun & Detergen',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 4 & 5',
    chapter: 'Bab 4: Polimer & Bab 5: Kimia Konsumer dan Industri',
    summary:
      'Fahami proses pempolimeran, penggumpalan lateks vs pemvulkanan getah, serta tindakan pencucian anion sabun/detergen terhadap kotoran gris dalam air lembut dan air liat.',
    keyFormula: 'Sabun + Ca²⁺/Mg²⁺ → Kekat (mendakan tidak larut)  |  Detergen + Ca²⁺/Mg²⁺ → Tiada kekat',
    keyNotes: [
      'Ion H⁺ daripada asid meneutralkan cas negatif pada membran zarah getah lalu menyebabkan lateks menggumpal.',
      'Pemvulkanan menambah rangkai silang sulfur antara rantai polimer getah supaya lebih kenyal dan tahan haba.',
      'Anion sabun/detergen mempunyai bahagian hidrofilik (larut air) dan ekor hidrofobik (larut gris).',
    ],
    videoUrl: '',
    relatedSimulationIds: [
      'penggumpalan-lateks',
      'kekenyalan-getah-tervulkan',
      'penyediaan-sabun',
      'sabun-vs-detergen-air-liat',
    ],
    simulatorType: 'polymer-soap',
  },
];
