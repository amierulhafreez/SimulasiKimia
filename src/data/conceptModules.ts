export interface ConceptModule {
  id: string;
  title: string;
  form: 'Tingkatan 4' | 'Tingkatan 5';
  babCode: string;
  chapter: string;
  summary: string;
  keyFormula: string;
  keyNotes: string[];
  videoUrl: string; // Laluan video MP4 rasmi Cikgu Hafreez (cth: /videos/...)
  videoDuration?: string;
  relatedSimulationIds: string[];
  simulatorType:
    | 'atom'
    | 'mol'
    | 'periodic'
    | 'bonding'
    | 'acid-ph'
    | 'water-acid-alkali'
    | 'collision'
    | 'alloy'
    | 'redox'
    | 'e0-cell'
    | 'carbon'
    | 'thermo'
    | 'polymer-soap';
}

export function findConceptForSimulation(simId: string): ConceptModule | undefined {
  return CONCEPT_MODULES.find((c) => c.relatedSimulationIds.includes(simId));
}

export const CONCEPT_MODULES: ConceptModule[] = [
  // ===================== TINGKATAN 4 (22 TAJUK) =====================
  // Bab 2: Jirim dan Struktur Atom
  {
    id: 't4-b2-zarah-subatom',
    title: 'Zarah Subatom & Susunan Elektron (2.8.8.2)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 2',
    chapter: 'Bab 2: Jirim dan Struktur Atom',
    summary:
      'Kenali kedudukan dan cas zarah subatom (proton, neutron, elektron) serta cara menulis susunan elektron petala bagi 20 unsur pertama.',
    keyFormula: 'Muatan: p⁺ (+1) | n⁰ (0) | e⁻ (−1) · Petala maks: 2, 8, 8, 2',
    keyNotes: [
      'Atom neutral mempunyai bilangan proton = bilangan elektron.',
      'Elektron diisi bermula dari petala paling hampir dengan nukleus.',
      'Elektron valens pada petala paling luar menentukan sifat kimia unsur.',
    ],
    videoUrl: '/videos/t4-b2-zarah-subatom.mp4',
    videoDuration: '1:30',
    relatedSimulationIds: ['keadaan-zarah-jirim'],
    simulatorType: 'atom',
  },
  {
    id: 't4-b2-proton-nukleon-isotop',
    title: 'Nombor Proton, Nombor Nukleon & Isotop',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 2',
    chapter: 'Bab 2: Jirim dan Struktur Atom',
    summary:
      'Bezakan nombor proton (Z), nombor nukleon (A), serta mengapa isotop mempunyai sifat kimia sama tetapi sifat fizik berbeza.',
    keyFormula: 'Nombor Nukleon (A) = Bilangan Proton (Z) + Bilangan Neutron (N)',
    keyNotes: [
      'Isotop ialah atom unsur sama dengan bilangan proton sama tetapi bilangan neutron berbeza.',
      'Sifat kimia isotop adalah sama kerana bilangan elektron valens sama.',
      'Sifat fizik (ketumpatan, takat lebur, takat didih) berbeza kerana jisim atom berbeza.',
    ],
    videoUrl: '/videos/t4-b2-proton-nukleon-isotop.mp4',
    videoDuration: '1:06',
    relatedSimulationIds: [],
    simulatorType: 'atom',
  },
  {
    id: 't4-b2-lengkung-naftalena',
    title: 'Lengkung Pemanasan & Penyejukan Naftalena (Takat Lebur)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 2',
    chapter: 'Bab 2: Jirim dan Struktur Atom',
    summary:
      'Terangkan mengapa suhu kekal malar semasa peleburan dan pembekuan naftalena walaupun haba terus dibekalkan atau dibebaskan.',
    keyFormula: 'Suhu Malar = Haba diserap/dibebaskan untuk mengatasi/membentuk daya tarikan',
    keyNotes: [
      'Semasa peleburan, haba diserap untuk mengatasi daya tarikan antara zarah pepejal.',
      'Semasa pembekuan, haba dibebaskan apabila zarah membentuk semula daya tarikan (mengimbangi kehilangan haba ke persekitaran).',
      'Kukus air digunakan untuk memanaskan naftalena secara sekata dan selamat.',
    ],
    videoUrl: '/videos/t4-b2-lengkung-naftalena.mp4',
    videoDuration: '1:22',
    relatedSimulationIds: ['pemanasan-dan-penyejukkan-naftalena'],
    simulatorType: 'atom',
  },

  // Bab 3: Konsep Mol, Formula dan Persamaan Kimia
  {
    id: 't4-b3-jar-jmr-jfr',
    title: 'Konsep Mol: JAR, JMR dan JFR',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 3',
    chapter: 'Bab 3: Konsep Mol, Formula dan Persamaan Kimia',
    summary:
      'Fahami maksud Jisim Atom Relatif (JAR), Jisim Molekul Relatif (JMR), dan Jisim Formula Relatif (JFR) berdasarkan piawai karbon-12 serta cara mengiranya.',
    keyFormula: 'JMR = Σ JAR atom dalam molekul  |  JFR = Σ JAR ion/unsur dalam formula sebatian ion',
    keyNotes: [
      'Jisim Atom Relatif (JAR) membandingkan jisim purata satu atom unsur dengan 1/12 jisim satu atom karbon-12.',
      'Gunakan JMR untuk bahan kovalen (cth: H₂O, CO₂) dan JFR untuk sebatian ion (cth: NaCl, CaCO₃).',
      'Nilai JAR, JMR, dan JFR tidak mempunyai unit.',
    ],
    videoUrl: '/videos/t4-b3-jar-jmr-jfr.mp4',
    videoDuration: '1:27',
    relatedSimulationIds: [],
    simulatorType: 'mol',
  },
  {
    id: 't4-b3-mol-bilangan-zarah',
    title: 'Mol dan Bilangan Zarah',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 3',
    chapter: 'Bab 3: Konsep Mol, Formula dan Persamaan Kimia',
    summary:
      'Kuasai penukaran antara bilangan mol (n) dan bilangan zarah (atom, molekul, atau ion) menggunakan Pemalar Avogadro (Nₐ = 6.02 × 10²³ mol⁻¹).',
    keyFormula: 'Bilangan Zarah = n × Nₐ   (Nₐ = 6.02 × 10²³ mol⁻¹)',
    keyNotes: [
      '1 mol sebarang bahan mengandungi 6.02 × 10²³ zarah.',
      'Pastikan kenal pasti jenis zarah: atom (logam/gas adi), molekul (sebatian kovalen), atau ion (sebatian ion).',
    ],
    videoUrl: '/videos/t4-b3-mol-bilangan-zarah.mp4',
    videoDuration: '1:24',
    relatedSimulationIds: [],
    simulatorType: 'mol',
  },
  {
    id: 't4-b3-mol-jisim',
    title: 'Mol dan Jisim',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 3',
    chapter: 'Bab 3: Konsep Mol, Formula dan Persamaan Kimia',
    summary:
      'Tukar antara bilangan mol (n) dan jisim bahan (g) dengan tepat menggunakan nilai Jisim Molar (g mol⁻¹).',
    keyFormula: 'n = Jisim (g) / Jisim Molar (g mol⁻¹)',
    keyNotes: [
      'Nilai Jisim Molar (g mol⁻¹) adalah sama secara berangka dengan JAR, JMR, atau JFR bahan tersebut.',
      'Pastikan unit jisim dalam gram (g) sebelum membahagikan dengan Jisim Molar.',
    ],
    videoUrl: '/videos/t4-b3-mol-jisim.mp4',
    videoDuration: '1:14',
    relatedSimulationIds: [],
    simulatorType: 'mol',
  },
  {
    id: 't4-b3-mol-isipadu-gas',
    title: 'Mol dan Isi Padu Gas',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 3',
    chapter: 'Bab 3: Konsep Mol, Formula dan Persamaan Kimia',
    summary:
      'Fahami syarat menggunakan isi padu molar 24 dm³ mol⁻¹ (keadaan bilik) dan 22.4 dm³ mol⁻¹ (STP) untuk pengiraan gas sahaja.',
    keyFormula: 'n = Isi Padu Gas (dm³) / Vₘ   (Vₘ = 24 dm³ mol⁻¹ bilik | 22.4 dm³ mol⁻¹ STP)',
    keyNotes: [
      'Rumus ini hanya sah untuk bahan dalam keadaan GAS sahaja.',
      'Tukar unit cm³ kepada dm³ dengan membahagikan nilai dengan 1000.',
    ],
    videoUrl: '/videos/t4-b3-mol-isipadu-gas.mp4',
    videoDuration: '1:09',
    relatedSimulationIds: [],
    simulatorType: 'mol',
  },
  {
    id: 't4-b3-formula-empirik',
    title: 'Menentukan Formula Empirik (MgO vs CuO)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 3',
    chapter: 'Bab 3: Konsep Mol, Formula dan Persamaan Kimia',
    summary:
      'Bandingkan kaedah pemanasan terus dalam mangkuk pijar (untuk logam reaktif seperti Mg) dan penurunan oleh gas H₂ (untuk logam kurang reaktif seperti Cu).',
    keyFormula: 'Langkah: Jisim → Mol (÷ JAR) → Nisbah Teringkas (÷ mol terkecil)',
    keyNotes: [
      'MgO: Penutup mangkuk pijar dibuka sekali-sekala untuk benarkan O₂ masuk dan ditutup segera untuk elak wasap putih terlepas.',
      'CuO: Gas hidrogen dialirkan berterusan sehingga tiub sejuk untuk elak kuprum panas teroksida semula.',
    ],
    videoUrl: '/videos/t4-b3-formula-empirik.mp4',
    videoDuration: '1:07',
    relatedSimulationIds: ['formula-empirik-mgo', 'formula-empirik-cuo'],
    simulatorType: 'mol',
  },
  {
    id: 't4-b3-formula-ion-persamaan',
    title: 'Menulis Formula Sebatian Ion & Mengimbang Persamaan Kimia',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 3',
    chapter: 'Bab 3: Konsep Mol, Formula dan Persamaan Kimia',
    summary:
      'Gunakan kaedah silang cas untuk menulis formula kimia sebatian ion yang neutral dan seimbangkan bilangan atom di kiri dan kanan persamaan.',
    keyFormula: 'Jumlah cas positif (+) + Jumlah cas negatif (−) = 0',
    keyNotes: [
      'Gunakan kurungan apabila ion poliatomik (seperti OH⁻, NO₃⁻, SO₄²⁻, NH₄⁺) lebih daripada 1.',
      'Semasa mengimbang persamaan, hanya ubah pekali di hadapan formula — jangan ubah subskrip.',
    ],
    videoUrl: '/videos/t4-b3-formula-ion-persamaan.mp4',
    videoDuration: '1:04',
    relatedSimulationIds: ['penghasilan-formula-kimia', 'penyeimbangan-persamaan-kimia'],
    simulatorType: 'mol',
  },

  // Bab 4: Jadual Berkala Unsur
  {
    id: 't4-b4-kumpulan-1',
    title: 'Trend Kereaktifan Kumpulan 1 (Logam Alkali)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 4',
    chapter: 'Bab 4: Jadual Berkala Unsur',
    summary:
      'Ketahui mengapa kereaktifan Li → Na → K meningkat apabila menuruni Kumpulan 1 berdasarkan saiz atom dan tarikan nukleus terhadap elektron valens.',
    keyFormula: 'Menuruni K1: Petala ↑ → Saiz ↑ → Tarikan nukleus ↓ → Lebih mudah derma 1e⁻',
    keyNotes: [
      'Semua unsur Kumpulan 1 mempunyai 1 elektron valens.',
      'Tindak balas dengan air menghasilkan larutan alkali dan gas hidrogen.',
    ],
    videoUrl: '/videos/t4-b4-kumpulan-1.mp4',
    videoDuration: '0:55',
    relatedSimulationIds: ['kereaktifan-k1-dan-k17'],
    simulatorType: 'periodic',
  },
  {
    id: 't4-b4-kumpulan-17-18',
    title: 'Trend Kereaktifan Kumpulan 17 (Halogen) & Kumpulan 18',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 4',
    chapter: 'Bab 4: Jadual Berkala Unsur',
    summary:
      'Fahami mengapa gas adi (K18) lengai secara kimia serta mengapa kereaktifan halogen (K17) berkurang menuruni kumpulan (F → Cl → Br → I).',
    keyFormula: 'Menuruni K17: Saiz ↑ → Tarikan nukleus ↓ → Lebih sukar terima 1e⁻',
    keyNotes: [
      'Unsur K18 telah mencapai susunan elektron duplet (He) atau oktet yang stabil.',
      'Halogen mempunyai 7 elektron valens dan perlu menerima 1 elektron untuk menjadi stabil.',
    ],
    videoUrl: '/videos/t4-b4-kumpulan-17-18.mp4',
    videoDuration: '1:04',
    relatedSimulationIds: [],
    simulatorType: 'periodic',
  },
  {
    id: 't4-b4-kala-3',
    title: 'Trend Jejari Atom & Sifat Oksida Merentasi Kala 3',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 4',
    chapter: 'Bab 4: Jadual Berkala Unsur',
    summary:
      'Lihat bagaimana pertambahan bilangan proton merentasi Kala 3 (Na → Ar) mengecilkan saiz atom dan menukar sifat oksida daripada bes kepada amfoterik lalu asid.',
    keyFormula: 'Merentasi Kala 3: Bes (Na₂O, MgO) → Amfoterik (Al₂O₃) → Asid (SiO₂–Cl₂O₇)',
    keyNotes: [
      'Bilangan petala berisi elektron adalah sama (3 petala) bagi semua unsur Kala 3.',
      'Cas nukleus bertambah menarik elektron lebih rapat ke pusat atom.',
    ],
    videoUrl: '/videos/t4-b4-kala-3.mp4',
    videoDuration: '1:09',
    relatedSimulationIds: ['sifat-oksida-kala-3'],
    simulatorType: 'periodic',
  },
  {
    id: 't4-b4-unsur-peralihan',
    title: '4 Ciri Istimewa Unsur Peralihan (Warna, Mangkin & Ion Kompleks)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 4',
    chapter: 'Bab 4: Jadual Berkala Unsur',
    summary:
      'Kenali keistimewaan unsur peralihan (Kumpulan 3–12) dengan contoh berwarna (Cu²⁺, Fe²⁺, Fe³⁺, MnO₄⁻, Cr₂O₇²⁻), mangkin industri, dan kuiz kilat interaktif.',
    keyFormula: '4 Ciri: Ion berwarna · Pelbagai no. pengoksidaan · Mangkin · Ion kompleks',
    keyNotes: [
      'Mangkin industri SPM: Fe (Haber), V₂O₅ (Sentuh), Pt (Ostwald), Ni (Penghidrogenan).',
      'Contoh ion kompleks: [Cu(NH₃)₄]²⁺ (biru tua).',
    ],
    videoUrl: '/videos/t4-b4-unsur-peralihan.mp4',
    videoDuration: '1:24',
    relatedSimulationIds: [],
    simulatorType: 'periodic',
  },

  // Bab 5: Ikatan Kimia
  {
    id: 't4-b5-ikatan-ion',
    title: 'Pembentukan Ikatan Ion (Pemindahan Elektron)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 5',
    chapter: 'Bab 5: Ikatan Kimia',
    summary:
      'Tonton bagaimana atom logam menderma elektron kepada atom bukan logam untuk membentuk ion positif (kation) dan ion negatif (anion) yang saling menarik.',
    keyFormula: 'Logam (−e⁻ → kation) + Bukan Logam (+e⁻ → anion) → Daya elektrostatik',
    keyNotes: [
      'Contoh lazim SPM: NaCl (1e⁻ dipindahkan) dan MgCl₂ (2e⁻ dipindahkan kepada dua atom Cl).',
      'Petala luar yang telah kosong pada ion logam (Na⁺ / Mg²⁺) tidak lagi dilukis dalam rajah buku teks.',
    ],
    videoUrl: '/videos/t4-b5-ikatan-ion.mp4',
    videoDuration: '1:30',
    relatedSimulationIds: ['penghasilan-sebatian-kovalen'],
    simulatorType: 'bonding',
  },
  {
    id: 't4-b5-ikatan-kovalen',
    title: 'Pembentukan Ikatan Kovalen (Tunggal, Ganda Dua, Ganda Tiga)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 5',
    chapter: 'Bab 5: Ikatan Kimia',
    summary:
      'Fahami perkongsian pasangan elektron antara atom bukan logam dalam molekul seperti CH₄ (tunggal), CO₂ (ganda dua), dan N₂ (ganda tiga).',
    keyFormula: '1 pasang kongsi = Ikatan tunggal | 2 pasang = Ganda dua | 3 pasang = Ganda tiga',
    keyNotes: [
      'Petala luar kedua-dua atom bertindih dan berkongsi pasangan elektron bersama.',
      'Setiap atom mencapai susunan elektron duplet (H) atau oktet (C, N, O) yang stabil.',
    ],
    videoUrl: '/videos/t4-b5-ikatan-kovalen.mp4',
    videoDuration: '1:29',
    relatedSimulationIds: [],
    simulatorType: 'bonding',
  },
  {
    id: 't4-b5-sifat-ion-kovalen',
    title: 'Sifat Fizik Sebatian Ion vs Kovalen (Daya Tarikan)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 5',
    chapter: 'Bab 5: Ikatan Kimia',
    summary:
      'Terangkan perbezaan takat lebur, takat didih, kekonduksian elektrik dan keterlarutan antara sebatian ion dan sebatian kovalen ringkas.',
    keyFormula: 'Ion: Elektrostatik kuat (TL/TD tinggi) | Kovalen: van der Waals lemah (TL/TD rendah)',
    keyNotes: [
      'Sebatian ion mengkonduksikan elektrik dalam keadaan lebur/akueus sahaja (ion bebas bergerak).',
      'Sebatian kovalen ringkas terdiri daripada molekul neutral maka tidak mengkonduksikan elektrik.',
    ],
    videoUrl: '/videos/t4-b5-sifat-fizik.mp4',
    videoDuration: '2:05',
    relatedSimulationIds: ['daya-tarikan-zarah'],
    simulatorType: 'bonding',
  },
  {
    id: 't4-b5-ikatan-khas',
    title: 'Ikatan Datif, Ikatan Hidrogen & Ikatan Logam',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 5',
    chapter: 'Bab 5: Ikatan Kimia',
    summary:
      'Kuasai 3 ikatan khas SPM: ikatan datif (H₃O⁺, NH₄⁺), ikatan hidrogen (Hδ⁺···Oδ⁻ dalam air & ais), serta ikatan logam (lautan elektron dinyahsetempatkan).',
    keyFormula: 'Datif (→)  |  Hidrogen (Hδ⁺···N/O/Fδ⁻)  |  Logam (Ion⁺ + e⁻ bebas)',
    keyNotes: [
      'Ikatan datif: satu atom menyumbang kedua-dua elektron yang dikongsi (cth: O → H dalam [H₃O]⁺).',
      'Ikatan hidrogen menerangkan mengapa ais terapung dan air/etanol mempunyai takat didih tinggi.',
      'Lautan elektron bebas membolehkan logam mengkonduksikan elektrik dalam keadaan pepejal & leburan.',
    ],
    videoUrl: '/videos/t4-b5-ikatan-khas.mp4',
    videoDuration: '2:28',
    relatedSimulationIds: ['daya-tarikan-zarah'],
    simulatorType: 'bonding',
  },

  // Bab 6: Asid, Bes dan Garam
  {
    id: 'konsep-peranan-air-asid-alkali',
    title: 'Peranan Air dalam Menentukan Sifat Asid & Alkali',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 6',
    chapter: 'Bab 6: Asid, Bes dan Garam',
    summary:
      'Ketahui mengapa asid dan alkali hanya menunjukkan sifat keasidan atau kealkalian dengan kehadiran air — tanpa air, tiada pengionan berlaku untuk menghasilkan ion H⁺ atau ion OH⁻.',
    keyFormula: 'Dengan Air: HCl + H₂O → H₃O⁺ / H⁺(ak) + Cl⁻(ak)  |  Tanpa Air: Kekal molekul neutral',
    keyNotes: [
      'Asid etanoik glasial (kering) dan gas HCl dalam metilbenzena kekal sebagai molekul neutral dan tidak menukarkan kertas litmus biru.',
      'Dengan kehadiran air, asid mengion menghasilkan ion hidrogen (H⁺) yang menukarkan kertas litmus biru kepada merah.',
      'Alkali (seperti NaOH atau NH₃) hanya menunjukkan sifat alkali (litmus merah → biru) apabila larut dalam air untuk menghasilkan ion hidroksida (OH⁻).',
    ],
    videoUrl: '/videos/peranan-air-asid-alkali.mp4',
    videoDuration: '1:18',
    relatedSimulationIds: ['pentitratan-asid-alkali', 'penyediaan-larutan-piawai'],
    simulatorType: 'water-acid-alkali',
  },
  {
    id: 't4-b6-asid-kuat-lemah-ph',
    title: 'Asid Kuat vs Asid Lemah & Skala pH (0–14)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 6',
    chapter: 'Bab 6: Asid, Bes dan Garam',
    summary:
      'Bezakan darjah pengionan lengkap (asid/alkali kuat) dan separa (asid/alkali lemah) serta hubungan kepekatan ion H⁺ dengan nilai pH.',
    keyFormula: 'pH = −log₁₀[H⁺]   |   [H⁺] ↑ → pH ↓ (lebih berasid)',
    keyNotes: [
      'Asid kuat (HCl, H₂SO₄, HNO₃) mengion 100% dalam air.',
      'Asid lemah (CH₃COOH) mengion separa sahaja dalam air.',
    ],
    videoUrl: '/videos/t4-b6-nilai-ph-kekuatan.mp4',
    videoDuration: '1:44',
    relatedSimulationIds: [],
    simulatorType: 'acid-ph',
  },
  {
    id: 't4-b6-larutan-piawai-pencairan',
    title: 'Penyediaan Larutan Piawai & Pencairan (M₁V₁ = M₂V₂)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 6',
    chapter: 'Bab 6: Asid, Bes dan Garam',
    summary:
      'Ikuti langkah menyediakan larutan piawai berkepekatan tepat menggunakan kelalang volumetrik dan teknik pencairan larutan.',
    keyFormula: 'n = MV / 1000   |   Pencairan: M₁V₁ = M₂V₂',
    keyNotes: [
      'Semasa pencairan, bilangan mol zat terlarut kekal sama sebelum dan selepas air suling ditambah.',
      'Baca aras bawah meniskus sejajar dengan aras mata pada senggatan kelalang volumetrik.',
    ],
    videoUrl: '/videos/t4-b6-larutan-piawai-pencairan.mp4',
    videoDuration: '2:28',
    relatedSimulationIds: ['penyediaan-larutan-piawai'],
    simulatorType: 'acid-ph',
  },
  {
    id: 't4-b6-pentitratan',
    title: 'Pentitratan Asid–Alkali & Pengiraan Stoikiometri',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 6',
    chapter: 'Bab 6: Asid, Bes dan Garam',
    summary:
      'Kuasai cara menentukan takat akhir menggunakan penunjuk (fenolftalein/metil jingga) dan pengiraan kemolaran larutan yang tidak diketahui.',
    keyFormula: 'MₐVₐ / M_bV_b = a / b',
    keyNotes: [
      'Ulang pentitratan sekurang-kurangnya dua kali untuk mendapatkan bacaan purata isi padu yang tepat.',
      'Gunakan nisbah mol daripada persamaan kimia seimbang (a / b).',
    ],
    videoUrl: '/videos/t4-b6-pentitratan.mp4',
    videoDuration: '2:27',
    relatedSimulationIds: ['pentitratan-asid-alkali'],
    simulatorType: 'acid-ph',
  },
  {
    id: 't4-b6-keterlarutan-garam',
    title: 'Keterlarutan Garam & Penyediaan Garam Terlarut / Tak Terlarut',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 6',
    chapter: 'Bab 6: Asid, Bes dan Garam',
    summary:
      'Hafal jadual keterlarutan garam (NO₃⁻, Na⁺/K⁺/NH₄⁺, SO₄²⁻, Cl⁻, CO₃²⁻) serta kaedah tindak balas pemendakan ganda dua.',
    keyFormula: 'Garam Tak Terlarut: Larutan Akueus + Larutan Akueus → Mendakan + Larutan',
    keyNotes: [
      'Semua garam Nitrat (NO₃⁻), Natrium, Kalium dan Ammonium larut dalam air.',
      'Garam tak terlarut disediakan melalui tindak balas pemendakan (ganda dua).',
    ],
    videoUrl: '/videos/t4-b6-keterlarutan-garam.mp4',
    videoDuration: '2:15',
    relatedSimulationIds: ['keterlarutan-garam', 'garam-tak-terlarutkan'],
    simulatorType: 'acid-ph',
  },
  {
    id: 't4-b6-ujian-gas-kation-anion',
    title: 'Ujian Pengesahan Gas, Kation (NaOH / NH₃) & Anion',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 6',
    chapter: 'Bab 6: Asid, Bes dan Garam',
    summary:
      'Ringkasan pantas ujian gas makmal (O₂, H₂, CO₂, Cl₂, NH₃, HCl), ujian kation dengan NaOH & NH₃, serta ujian anion (CO₃²⁻, Cl⁻, SO₄²⁻, NO₃⁻).',
    keyFormula: 'CO₃²⁻ + asid → CO₂ | Cl⁻ + Ag⁺ → mendakan putih AgCl | SO₄²⁻ + Ba²⁺ → BaSO₄',
    keyNotes: [
      'Gunakan larutan NaOH dan NH₃ berlebihan untuk membezakan ion Zn²⁺, Al³⁺, Pb²⁺, Cu²⁺, Fe²⁺, Fe³⁺.',
      'Asid nitrik/hidroklorik ditambah sebelum AgNO₃ atau BaCl₂ untuk mengelakkan gangguan ion karbonat.',
    ],
    videoUrl: '/videos/t4-b6-ujian-gas-kation-anion.mp4',
    videoDuration: '1:39',
    relatedSimulationIds: ['ujian-gas', 'ujian-kation', 'ujian-anion'],
    simulatorType: 'acid-ph',
  },

  // Bab 7: Kadar Tindak Balas
  {
    id: 't4-b7-kadar-tindak-balas',
    title: 'Penentuan Kadar Tindak Balas (Bab 7.1): Purata & Tangen',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 7',
    chapter: 'Bab 7: Kadar Tindak Balas',
    summary:
      'Kuasai konsep kadar tindak balas, graf bahan vs hasil, unit lazim SPM, pengiraan kadar purata, serta kaedah tangen tepat pada lengkung.',
    keyFormula: 'Kadar = ΔKuantiti ÷ Masa | Tangen: Kecerunan = Δy ÷ Δx',
    keyNotes: [
      'Lengkung menjadi mendatar apabila tindak balas tamat (bahan tindak balas sudah habis).',
      'Lukis segi tiga tangen yang besar supaya pengiraan kecerunan lebih tepat.',
    ],
    videoUrl: '/videos/t4-b7-kadar-tindak-balas.mp4',
    videoDuration: '2:30',
    relatedSimulationIds: ['kadar-saiz', 'kadar-suhu'],
    simulatorType: 'collision',
  },
  {
    id: 't4-b7-suhu-saiz',
    title: 'Faktor Mempengaruhi Kadar Tindak Balas: Suhu & Saiz Bahan',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 7',
    chapter: 'Bab 7: Kadar Tindak Balas',
    summary:
      'Fahami bagaimana saiz bahan pepejal (CaCO₃) dan suhu (Na₂S₂O₃ + H₂SO₄) meningkatkan frekuensi perlanggaran berkesan serta kadar tindak balas.',
    keyFormula: 'Saiz ↓ → Luas permukaan ↑ | Suhu ↑ → Tenaga kinetik & 1/masa ↑',
    keyNotes: [
      'Jika bilangan mol bahan sama, kedua-dua graf mencapai isi padu gas maksimum yang sama.',
      'Graf suhu melawan 1/masa (s⁻¹) menghasilkan garis lurus menaik.',
    ],
    videoUrl: '/videos/t4-b7-suhu-saiz.mp4',
    videoDuration: '1:59',
    relatedSimulationIds: ['kadar-saiz', 'kadar-suhu'],
    simulatorType: 'collision',
  },
  {
    id: 't4-b7-kepekatan-mangkin',
    title: 'Faktor Mempengaruhi Kadar Tindak Balas: Kepekatan & Mangkin',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 7',
    chapter: 'Bab 7: Kadar Tindak Balas',
    summary:
      'Kuasai kesan kepekatan larutan (bilangan zarah per unit isi padu) dan mangkin (laluan alternatif bertenaga pengaktifan E\'ₐ lebih rendah) beserta graf profil tenaga.',
    keyFormula: 'Kepekatan ↑ → Bil. zarah/V ↑ | Mangkin: E\'ₐ < Eₐ (ΔH kekal sama)',
    keyNotes: [
      'Kepekatan hanya meningkatkan bilangan zarah per unit isi padu — bukan kelajuan zarah.',
      'Mangkin tidak berubah secara kimia pada akhir tindak balas dan tidak mengubah ΔH atau kuantiti hasil.',
    ],
    videoUrl: '/videos/t4-b7-kepekatan-mangkin.mp4',
    videoDuration: '2:07',
    relatedSimulationIds: ['kadar-kepekatan', 'kadar-mangkin'],
    simulatorType: 'collision',
  },
  {
    id: 't4-b7-teori-perlanggaran',
    title: 'Teori Perlanggaran & Tenaga Pengaktifan (Eₐ)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 7',
    chapter: 'Bab 7: Kadar Tindak Balas',
    summary:
      'Fahami dua syarat utama berlakunya perlanggaran berkesan dan maksud tenaga pengaktifan (Eₐ) dalam graf profil tenaga.',
    keyFormula: 'Perlanggaran berkesan = Tenaga ≥ Eₐ + Orientasi yang betul',
    keyNotes: [
      'Bukan semua perlanggaran antara zarah bahan tindak balas menghasilkan produk.',
      'Lebih tinggi frekuensi perlanggaran berkesan, lebih tinggi kadar tindak balas.',
    ],
    videoUrl: '/videos/t4-b7-teori-perlanggaran.mp4',
    videoDuration: '2:28',
    relatedSimulationIds: ['kadar-saiz', 'kadar-suhu', 'kadar-kepekatan', 'kadar-mangkin'],
    simulatorType: 'collision',
  },
  {
    id: 't4-b7-faktor-kadar',
    title: 'Faktor Saiz, Kepekatan, Suhu & Mangkin Terhadap Kadar',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 7',
    chapter: 'Bab 7: Kadar Tindak Balas',
    summary:
      'Hubungkan keempat-empat faktor kadar tindak balas dengan jumlah luas permukaan, bilangan zarah per unit isi padu, tenaga kinetik, dan Eₐ.',
    keyFormula: 'Saiz ↓ | Kepekatan ↑ | Suhu ↑ | Mangkin (Eₐ ↓) → Kadar ↑',
    keyNotes: [
      'Mangkin menyediakan laluan alternatif dengan tenaga pengaktifan (Eₐ) lebih rendah.',
      'Faktor ini hanya mempercepatkan masa tetapi tidak mengubah kuantiti maksimum hasil jika mol bahan sama.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['kadar-saiz', 'kadar-kepekatan', 'kadar-suhu', 'kadar-mangkin'],
    simulatorType: 'collision',
  },

  // Bab 8: Bahan Buatan dalam Industri
  {
    id: 't4-b8-aloi-vs-logam-tulen',
    title: 'Bahan Buatan dalam Industri: Aloi & Kaca (Bab 8.1 & 8.2)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 8',
    chapter: 'Bab 8: Bahan Buatan dalam Industri',
    summary:
      'Kuasai susunan atom logam tulen vs aloi (kesan atom asing menghalang gelinciran), struktur amorfus silika (SiO₂), serta 4 jenis kaca utama SPM.',
    keyFormula: 'Aloi: atom asing halang gelinciran | Kaca: SiO₂ (+B₂O₃ / +PbO)',
    keyNotes: [
      'Atom logam tulen sama saiz dan mudah tergelincir; atom asing berlainan saiz menghalang gelinciran.',
      'Kaca borosilikat (+B₂O₃, Al₂O₃) tahan haba tinggi; kaca plumbum (+PbO) berindeks biasan tinggi & berkilau.',
    ],
    videoUrl: '/videos/t4-b8-aloi-kaca.mp4',
    videoDuration: '2:24',
    relatedSimulationIds: ['kekerasan-aloi-vs-logam-tulen'],
    simulatorType: 'alloy',
  },
  {
    id: 't4-b8-seramik-komposit',
    title: 'Bahan Buatan dalam Industri: Seramik & Bahan Komposit (Bab 8.3 & 8.4)',
    form: 'Tingkatan 4',
    babCode: 'T4 · Bab 8',
    chapter: 'Bab 8: Bahan Buatan dalam Industri',
    summary:
      'Fahami kekisi ikatan kuat seramik (tradisional vs termaju: Al₂O₃, SiC, ZrO₂) serta konsep bahan matriks + bahan pengukuhan dalam 5 bahan komposit utama SPM.',
    keyFormula: 'Bahan Komposit = Bahan Matriks (pengikat) + Bahan Pengukuhan',
    keyNotes: [
      'Seramik tahan haba, keras, penebat & lengai kimia tetapi rapuh.',
      '5 contoh komposit SPM: Konkrit bertetulang, Fibreglass, Gentian optik, Kaca fotokromik (AgCl/AgBr) & Superkonduktor (YBCO).',
    ],
    videoUrl: '/videos/t4-b8-seramik-komposit.mp4',
    videoDuration: '2:23',
    relatedSimulationIds: ['kekerasan-aloi-vs-logam-tulen'],
    simulatorType: 'alloy',
  },

  // ===================== TINGKATAN 5 (14 TAJUK) =====================
  // Bab 1: Keseimbangan Redoks
  {
    id: 't5-b1-maksud-redoks',
    title: 'Maksud Redoks & Pengiraan Nombor Pengoksidaan',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 1',
    chapter: 'Bab 1: Keseimbangan Redoks',
    summary:
      'Kuasai empat definisi redoks (oksigen, hidrogen, elektron, nombor pengoksidaan) dan cara menentukan nombor pengoksidaan unsur dalam sebatian/ion.',
    keyFormula: 'Pengoksidaan: Hilang e⁻ (Nom. ↑)  |  Penurunan: Terima e⁻ (Nom. ↓)',
    keyNotes: [
      'Agen pengoksidaan mengalami penurunan (menerima e⁻).',
      'Agen penurunan mengalami pengoksidaan (menderma e⁻).',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['tiub-u-pemindahan-elektron'],
    simulatorType: 'redox',
  },
  {
    id: 't5-b1-ion-ferum',
    title: 'Penukaran Ion Fe²⁺ ↔ Fe³⁺ & Ujian Pengesahan',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 1',
    chapter: 'Bab 1: Keseimbangan Redoks',
    summary:
      'Tukar ion Fe²⁺ (hijau muda) kepada Fe³⁺ (perang) menggunakan agen pengoksidaan (Br₂ / KMnO₄ berasid) dan sebaliknya dengan serbuk Zn.',
    keyFormula: 'Fe²⁺ ⇄ Fe³⁺ + e⁻   |   Ujian Fe³⁺: KSCN → Merah darah',
    keyNotes: [
      'Dengan NaOH(ak): Fe²⁺ → mendakan hijau Fe(OH)₂; Fe³⁺ → mendakan perang Fe(OH)₃.',
      'KSCN hanya membentuk kompleks merah darah dengan ion Fe³⁺.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['penukaran-ion-ferum'],
    simulatorType: 'redox',
  },
  {
    id: 't5-b1-penyesaran',
    title: 'Tindak Balas Penyesaran Logam & Halogen',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 1',
    chapter: 'Bab 1: Keseimbangan Redoks',
    summary:
      'Ramalkan sama ada suatu logam atau halogen dapat menyesarkan unsur lain daripada larutan garam atau halidanya menggunakan nilai E°.',
    keyFormula: 'Logam lebih elektropositif menyesarkan logam kurang elektropositif',
    keyNotes: [
      'Halogen lebih elektronegatif (Cl₂ > Br₂ > I₂) menyesarkan ion halida di bawahnya.',
      'Lapisan 1,1,1-trikloroetana membantu mengenal pasti warna halogen dengan jelas (Br₂ perang, I₂ ungu).',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['penyesaran-logam', 'penyesaran-halogen'],
    simulatorType: 'redox',
  },
  {
    id: 't5-b1-sel-kimia-e0',
    title: 'Sel Kimia & Pengiraan Voltan Sel (E°sel)',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 1',
    chapter: 'Bab 1: Keseimbangan Redoks',
    summary:
      'Tentukan terminal negatif (anod) dan terminal positif (katod), arah aliran elektron, serta pengiraan voltan sel menggunakan Siri Keupayaan Elektrod Piawai.',
    keyFormula: 'E°sel = E°katod (lebih positif) − E°anod (lebih negatif)',
    keyNotes: [
      'Dalam sel kimia, elektrod dengan E° lebih negatif menjadi anod (pengoksidaan).',
      'Elektron mengalir dari anod ke katod melalui litar luar.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['sel-kimia-voltan'],
    simulatorType: 'e0-cell',
  },
  {
    id: 't5-b1-elektrolisis',
    title: 'Faktor Pemilihan Nyahcas Ion dalam Elektrolisis',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 1',
    chapter: 'Bab 1: Keseimbangan Redoks',
    summary:
      'Tentukan ion yang dipilih untuk dinyahcas di anod dan katod berdasarkan tiga faktor: nilai E°, kepekatan larutan, dan jenis elektrod.',
    keyFormula: 'Anod (+): Pengoksidaan  |  Katod (−): Penurunan',
    keyNotes: [
      'Elektrod aktif seperti kuprum mengion di anod (jisim anod berkurang).',
      'Dalam larutan pekat halida (cth: NaCl pekat), ion Cl⁻ dipilih dinyahcas berbanding OH⁻.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['elektrolisis', 'pengekstrakan-aluminium', 'pengekstrakan-besi'],
    simulatorType: 'e0-cell',
  },
  {
    id: 't5-b1-pengaratan-besi',
    title: 'Pengaratan Besi & Perlindungan Logam Korban',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 1',
    chapter: 'Bab 1: Keseimbangan Redoks',
    summary:
      'Fahami mengapa besi berkarat dengan kehadiran air dan oksigen serta bagaimana sentuhan dengan logam lebih elektropositif (Mg/Zn) mencegah pengaratan.',
    keyFormula: 'Fe → Fe²⁺ + 2e⁻ (anod)  |  O₂ + 2H₂O + 4e⁻ → 4OH⁻ (katod)',
    keyNotes: [
      'Ion Fe²⁺ dikesan dengan kalium heksasianoferat(III) membentuk warna biru tua.',
      'Sentuhan dengan logam kurang elektropositif (Cu, Sn) mempercepatkan pengaratan besi.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['pengaratan-besi'],
    simulatorType: 'redox',
  },

  // Bab 2: Sebatian Karbon
  {
    id: 't5-b2-siri-homolog',
    title: 'Siri Homolog, Formula Am & Kumpulan Berfungsi',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 2',
    chapter: 'Bab 2: Sebatian Karbon',
    summary:
      'Ringkasan visual Alkana, Alkena, Alkuna, Alkohol, Asid Karboksilik, dan Ester bersama formula am dan kumpulan berfungsi masing-masing.',
    keyFormula: 'Alkana CₙH₂ₙ₊₂ | Alkena CₙH₂ₙ | Alkohol CₙH₂ₙ₊₁OH | Asid CₙH₂ₙ₊₁COOH',
    keyNotes: [
      'Setiap ahli berturutan dalam siri homolog berbeza sebanyak –CH₂–.',
      'Kumpulan berfungsi menentukan sifat kimia siri homolog tersebut.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['formula-struktur-karbon', 'tindak-balas-alkena'],
    simulatorType: 'carbon',
  },
  {
    id: 't5-b2-isomer-iupac',
    title: 'Melukis & Menamakan Isomer IUPAC (Alkana, Alkena, Alkohol)',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 2',
    chapter: 'Bab 2: Sebatian Karbon',
    summary:
      'Langkah mudah mencari rantai karbon terpanjang, menombor cabang/kumpulan berfungsi dengan nombor terkecil, dan menamakan isomer mengikut sistem IUPAC.',
    keyFormula: 'Isomer = Formula molekul sama, formula struktur berbeza',
    keyNotes: [
      'Mulakan penomboran dari hujung yang paling hampir dengan ikatan ganda dua (C=C) atau kumpulan –OH.',
      'Kumpulan alkil seperti metil/etil dinamakan sebagai awalan mengikut urutan abjad.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['penentuan-isomer'],
    simulatorType: 'carbon',
  },
  {
    id: 't5-b2-alkana-vs-alkena',
    title: 'Ujian Kimia Membezakan Alkana vs Alkena',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 2',
    chapter: 'Bab 2: Sebatian Karbon',
    summary:
      'Gunakan air bromin (perang) dan larutan KMnO₄ berasid (ungu) untuk mengesahkan kehadiran ikatan ganda dua C=C pada alkena.',
    keyFormula: 'Alkena + Br₂(ak) → Perang dinyahwarnakan | Alkana → Tiada perubahan',
    keyNotes: [
      'Alkena ialah hidrokarbon tak tepu maka mengalami tindak balas penambahan.',
      'Alkena juga terbakar dengan nyalaan lebih berjelaga berbanding alkana kerana peratus karbon lebih tinggi.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['alkana-vs-alkena'],
    simulatorType: 'carbon',
  },
  {
    id: 't5-b2-alkohol-ester',
    title: 'Penapaian, Pengoksidaan Alkohol & Pengesteran',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 2',
    chapter: 'Bab 2: Sebatian Karbon',
    summary:
      'Rangkaian tindak balas penting alkohol: penapaian glukosa menghasilkan etanol, pengoksidaan menghasilkan asid etanoik, dan pengesteran menghasilkan ester berbau harum.',
    keyFormula: 'Alkohol + Asid Karboksilik ⇄ Ester + Air (mangkin: H₂SO₄ pekat)',
    keyNotes: [
      'Penapaian memerlukan yis (enzim zimase) pada suhu sekitar 30–35 °C tanpa oksigen.',
      'Pengoksidaan etanol menggunakan agen pengoksidaan seperti KMnO₄/K₂Cr₂O₇ berasid.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['penghasilan-alkohol-penapaian', 'pengoksidaan-alkohol', 'pengesteran'],
    simulatorType: 'carbon',
  },

  // Bab 3: Termokimia
  {
    id: 't5-b3-ekso-vs-endo',
    title: 'Tindak Balas Eksotermik vs Endotermik (Rajah Aras Tenaga)',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 3',
    chapter: 'Bab 3: Termokimia',
    summary:
      'Bandingkan perubahan suhu, rasa bekas, dan bentuk rajah aras tenaga antara tindak balas eksotermik (ΔH negatif) dan endotermik (ΔH positif).',
    keyFormula: 'Eksotermik: ΔH < 0 (Suhu ↑)  |  Endotermik: ΔH > 0 (Suhu ↓)',
    keyNotes: [
      'Dalam tindak balas eksotermik, tenaga hasil lebih rendah daripada tenaga bahan tindak balas.',
      'Dalam tindak balas endotermik, haba diserap dari persekitaran menjadikan bekas terasa sejuk.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['termokimia-ekso-endo'],
    simulatorType: 'thermo',
  },
  {
    id: 't5-b3-pengiraan-delta-h',
    title: 'Pengiraan ΔH Menggunakan Q = mcθ',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 3',
    chapter: 'Bab 3: Termokimia',
    summary:
      'Panduan langkah demi langkah mengira perubahan haba Q = mcθ, mencari bilangan mol (n), dan menghitung ΔH bagi pemendakan, penyesaran, peneutralan, dan pembakaran.',
    keyFormula: 'Q = m c θ   |   ΔH = ± (Q / n)  [unit: kJ mol⁻¹]',
    keyNotes: [
      'Gunakan c = 4.2 J g⁻¹ °C⁻¹ dan ketumpatan larutan 1 g cm⁻³.',
      'Tukar Joule (J) kepada kiloJoule (kJ) dengan membahagi 1000 sebelum menulis ΔH.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: [
      'haba-pemendakan',
      'haba-penyesaran',
      'haba-peneutralan',
      'haba-pembakaran',
      'nilai-bahan-api',
    ],
    simulatorType: 'thermo',
  },

  // Bab 4: Polimer
  {
    id: 't5-b4-lateks-pemvulkanan',
    title: 'Penggumpalan Lateks & Pemvulkanan Getah Asli',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 4',
    chapter: 'Bab 4: Kimia Polimer',
    summary:
      'Fahami bagaimana asid menggumpalkan lateks (neutralisasi cas negatif membran), bagaimana ammonia mencegah penggumpalan, dan kesan rangkai silang sulfur dalam getah tervulkan.',
    keyFormula: 'Getah Tervulkan = Getah Asli + Sulfur (rangkai silang S–S)',
    keyNotes: [
      'Asid (ion H⁺) meneutralkan cas negatif pada membran zarah getah lalu membolehkan zarah berlanggar dan menggumpal.',
      'Rangkai silang sulfur menghalang rantai polimer daripada menggelongsor lalu meningkatkan kekenyalan dan tahan haba.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['penggumpalan-lateks', 'kekenyalan-getah-tervulkan'],
    simulatorType: 'polymer-soap',
  },

  // Bab 5: Kimia Konsumer dan Industri
  {
    id: 't5-b5-sabun-vs-detergen',
    title: 'Tindakan Pencucian Sabun vs Detergen dalam Air Liat',
    form: 'Tingkatan 5',
    babCode: 'T5 · Bab 5',
    chapter: 'Bab 5: Kimia Konsumer dan Industri',
    summary:
      'Lihat struktur kepala hidrofilik dan ekor hidrofobik dalam menanggalkan kotoran gris serta mengapa detergen tidak membentuk kekat dalam air liat.',
    keyFormula: 'Sabun + Ca²⁺/Mg²⁺ → Kekat  |  Detergen + Ca²⁺/Mg²⁺ → Tiada kekat',
    keyNotes: [
      'Bahagian hidrofobik larut dalam gris/minyak manakala kepala hidrofilik larut dalam air.',
      'Detergen lebih berkesan daripada sabun dalam air liat kerana garam kalsium/magnesiumnya larut dalam air.',
    ],
    videoUrl: '',
    videoDuration: '≤ 90s',
    relatedSimulationIds: ['penyediaan-sabun', 'sabun-vs-detergen-air-liat'],
    simulatorType: 'polymer-soap',
  },
];
