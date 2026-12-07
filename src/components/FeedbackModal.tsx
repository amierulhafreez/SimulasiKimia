import React, { useState } from 'react';
import {
  X,
  MessageSquareQuote,
  Star,
  Send,
  CheckCircle2,
  Sparkles,
  School,
  UserCheck,
  GraduationCap,
  BookOpen,
  AlertCircle,
} from 'lucide-react';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type UserRole = 'guru' | 'pelajar';

export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose }) => {
  const [nama, setNama] = useState('');
  const [role, setRole] = useState<UserRole>('pelajar');
  const [tingkatan, setTingkatan] = useState('5');
  const [sekolah, setSekolah] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [pendapat, setPendapat] = useState('');
  const [cadangan, setCadangan] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!nama.trim()) {
      setErrorMessage('Sila masukkan nama anda.');
      return;
    }
    if (!sekolah.trim()) {
      setErrorMessage('Sila masukkan nama sekolah atau institusi.');
      return;
    }
    if (!pendapat.trim()) {
      setErrorMessage('Sila kongsikan sedikit pendapat anda tentang simulasi ini.');
      return;
    }

    setIsSubmitting(true);

    const trimmedNama = nama.trim();
    const trimmedSekolah = sekolah.trim();
    const trimmedPendapat = pendapat.trim();
    const trimmedCadangan = cadangan.trim() || 'Tiada cadangan tambahan.';
    const payload = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      nama: trimmedNama,
      role,
      tingkatan: role === 'pelajar' ? tingkatan : 'Guru',
      sekolah: trimmedSekolah,
      rating,
      pendapat: trimmedPendapat,
      cadangan: trimmedCadangan,
      sourceUrl: typeof window !== 'undefined' ? window.location.origin : 'Simulasi Kimia',
    };

    // Backup to localStorage
    try {
      const existing = JSON.parse(localStorage.getItem('simulasi_feedback_submissions') || '[]');
      existing.push(payload);
      localStorage.setItem('simulasi_feedback_submissions', JSON.stringify(existing));
    } catch {
      // Ignore local storage error
    }

    const feedbackEndpoint =
      (import.meta.env.VITE_FEEDBACK_WEBHOOK_URL || '').trim() ||
      'https://mytutorkimia.cikguhafreez.my/api/feedback';

    const combinedMessage =
      trimmedCadangan !== 'Tiada cadangan tambahan.'
        ? `${trimmedPendapat}\n\nCadangan Penambahbaikan:\n${trimmedCadangan}`
        : trimmedPendapat;

    try {
      const res = await fetch(feedbackEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appName: 'Simulasi Kimia',
          category: role === 'guru' ? 'Maklum Balas Guru' : 'Maklum Balas Pelajar',
          senderName: trimmedNama,
          school: trimmedSekolah,
          formLevel: role === 'guru' ? 'Guru' : `Tingkatan ${tingkatan}`,
          rating,
          chapterLabel: 'Simulasi Kimia SPM',
          message: combinedMessage,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        setErrorMessage(data?.error || 'Gagal menghantar maklum balas. Sila cuba sebentar lagi.');
        setIsSubmitting(false);
        return;
      }

      setIsSubmitting(false);
      setIsSubmitted(true);
    } catch (err) {
      console.warn('Feedback submission notice:', err);
      setErrorMessage('Ralat rangkaian semasa menghantar maklum balas. Sila cuba semula.');
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setNama('');
    setRole('pelajar');
    setTingkatan('5');
    setSekolah('');
    setRating(5);
    setPendapat('');
    setCadangan('');
    setIsSubmitted(false);
    setErrorMessage(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-xl bg-white rounded-[28px] shadow-2xl border border-black/[0.08] overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-pink-100 text-pink-600 flex items-center justify-center shadow-xs">
              <MessageSquareQuote className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 tracking-tight">
                Borang Maklum Balas & Cadangan
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Kongsikan pandangan anda untuk penambahbaikan simulasi Kimia SPM
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body or Success State */}
        <div className="p-6 overflow-y-auto space-y-5">
          {isSubmitted ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h4 className="font-display font-bold text-xl text-slate-900">
                  Terima Kasih, {nama || 'Pendidik / Pelajar'}!
                </h4>
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  Maklum balas dan penilaian anda telah berjaya dihantar kepada Cikgu Hafreez.
                  Pandangan anda amat berharga dalam memperkasa kualiti simulasi Kimia SPM!
                </p>
              </div>

              <div className="pt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer shadow-sm"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
                >
                  Hantar Maklum Balas Lain
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4.5">
              {errorMessage && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-rose-700 text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* 1. Nama */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Nama Penuh <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Muhammad Ali / Puan Siti Rohana"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0071e3] text-xs text-slate-900 bg-white placeholder:text-slate-400 transition"
                />
              </div>

              {/* 2. Peranan: Guru atau Pelajar */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Peranan Anda <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('guru')}
                    className={`p-3 rounded-xl border flex items-center gap-2.5 transition text-left cursor-pointer ${
                      role === 'guru'
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 ring-1 ring-indigo-600'
                        : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        role === 'guru' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-xs">Guru Kimia / Pendidik</div>
                      <div className="text-[10px] text-slate-500">Tenaga pengajar sekolah / kolej</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('pelajar')}
                    className={`p-3 rounded-xl border flex items-center gap-2.5 transition text-left cursor-pointer ${
                      role === 'pelajar'
                        ? 'border-[#0071e3] bg-blue-50/70 text-blue-900 ring-1 ring-[#0071e3]'
                        : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        role === 'pelajar' ? 'bg-[#0071e3] text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <GraduationCap className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-xs">Pelajar</div>
                      <div className="text-[10px] text-slate-500">Calon SPM / Pra-U</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* 3. Tingkatan (Jika Pelajar) */}
              {role === 'pelajar' && (
                <div className="space-y-1.5 p-3 rounded-xl bg-blue-50/40 border border-blue-100">
                  <label className="block text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>Tingkatan <span className="text-rose-500">*</span></span>
                    <span className="text-[10.5px] font-semibold text-[#0071e3]">Silibus Kimia SPM KSSM</span>
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {['1', '2', '3', '4', '5'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTingkatan(t)}
                        className={`py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          tingkatan === t
                            ? 'bg-[#0071e3] text-white border-[#0071e3] shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        T{t}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Sekolah / Institusi */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Nama Sekolah / Institusi <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <School className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: MRSM Bagan Datuk / SMK Aminuddin Baki"
                    value={sekolah}
                    onChange={(e) => setSekolah(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0071e3] text-xs text-slate-900 bg-white placeholder:text-slate-400 transition"
                  />
                </div>
              </div>

              {/* 5. Penilaian Bintang */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Penilaian Keseluruhan
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(star)}
                      className="p-1 text-amber-400 hover:scale-110 transition cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          (hoverRating || rating) >= star ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-slate-600 ml-2">
                    {rating === 5
                      ? '⭐⭐⭐⭐⭐ Cemerlang & Sangat Membantu'
                      : rating === 4
                      ? '⭐⭐⭐⭐ Baik & Menarik'
                      : rating === 3
                      ? '⭐⭐⭐ Memuaskan'
                      : 'Perlu Penambahbaikan'}
                  </span>
                </div>
              </div>

              {/* 6. Pendapat tentang simulasi */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Apa pendapat anda tentang simulasi ini? <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Kongsikan pengalaman anda menggunakan makmal maya ini..."
                  value={pendapat}
                  onChange={(e) => setPendapat(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0071e3] text-xs text-slate-900 bg-white placeholder:text-slate-400 transition resize-none"
                />
              </div>

              {/* 7. Cadangan Penambahbaikan */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Apakah yang boleh ditambah baik atau topik baharu yang diinginkan?
                </label>
                <textarea
                  rows={2}
                  placeholder="Cadangan penambahbaikan grafik, topik amali seterusnya, dsb..."
                  value={cadangan}
                  onChange={(e) => setCadangan(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0071e3] text-xs text-slate-900 bg-white placeholder:text-slate-400 transition resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-full bg-[#0071e3] hover:bg-blue-600 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-sm"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Menghantar...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Hantar Maklum Balas</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
