import React, { useState } from 'react';
import { PlayCircle, Sparkles, BookOpen, Link2, Check, X, ExternalLink } from 'lucide-react';
import {
  ConceptModule,
  parseVideoUrl,
  getEffectiveVideoUrl,
  saveConceptVideoOverride,
  getSavedVideoOverrides,
} from '../data/conceptModules';
import { ConceptSimulatorView } from './ConceptSimulatorView';

interface VideoConceptPanelProps {
  concept: ConceptModule;
}

export const VideoConceptPanel: React.FC<VideoConceptPanelProps> = ({ concept }) => {
  const [overrides, setOverrides] = useState<Record<string, string>>(() => getSavedVideoOverrides());
  const [isEditingVideo, setIsEditingVideo] = useState(false);
  const effectiveUrl = getEffectiveVideoUrl(concept, overrides);
  const [draftUrl, setDraftUrl] = useState(effectiveUrl);
  const parsed = parseVideoUrl(effectiveUrl);

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = saveConceptVideoOverride(concept.id, draftUrl);
    setOverrides(updated);
    setIsEditingVideo(false);
  };

  return (
    <div className="space-y-5">
      {/* 1. Video Penerangan Section */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PlayCircle className="w-4 h-4 text-rose-600" />
            <span className="text-xs font-bold text-slate-900">Video Penerangan Guru</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
              YouTube / Google Drive / MP4
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setDraftUrl(effectiveUrl);
              setIsEditingVideo((v) => !v);
            }}
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white border border-slate-200 hover:border-[#0071e3] text-slate-700 hover:text-[#0071e3] flex items-center gap-1 transition cursor-pointer"
          >
            <Link2 className="w-3 h-3" />
            <span>{effectiveUrl ? 'Tukar Pautan Video' : 'Tambah Pautan Video'}</span>
          </button>
        </div>

        {isEditingVideo && (
          <form onSubmit={handleSaveUrl} className="p-3 sm:p-4 bg-blue-50/60 border-b border-blue-100 flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              placeholder="Tampal pautan YouTube, Google Drive (/view), atau fail .mp4..."
              className="flex-1 px-3 py-2 rounded-xl border border-blue-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0071e3]"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-[#0071e3] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Simpan</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditingVideo(false)}
                className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        <div className="p-3 sm:p-4 bg-slate-950">
          {parsed.kind === 'youtube' || parsed.kind === 'gdrive' ? (
            <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black">
              <iframe
                src={parsed.embedUrl}
                title={`Video Penerangan: ${concept.title}`}
                className="absolute inset-0 w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
              />
            </div>
          ) : parsed.kind === 'mp4' ? (
            <video
              src={parsed.embedUrl}
              controls
              playsInline
              className="w-full aspect-video rounded-xl bg-black"
            />
          ) : parsed.kind === 'external' ? (
            <div className="py-10 text-center space-y-3 text-slate-200">
              <p className="text-xs">Pautan video luaran telah ditetapkan:</p>
              <a
                href={parsed.rawUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0071e3] text-white text-xs font-semibold"
              >
                <span>Buka Video Penerangan</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : (
            <div className="py-10 px-4 text-center space-y-2.5 text-slate-300">
              <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center mx-auto text-rose-400">
                <PlayCircle className="w-6 h-6" />
              </div>
              <div className="text-xs font-semibold text-white">
                Video penerangan untuk topik ini sedia untuk dimasukkan
              </div>
              <p className="text-[11px] text-slate-400 max-w-md mx-auto">
                Klik butang <strong>Tambah Pautan Video</strong> di atas untuk menampal pautan YouTube, Google Drive, atau fail MP4 cikgu bagi topik <strong>{concept.title}</strong>.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 2. Simulasi Konsep Kimia Interaktif */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#0071e3]" />
            <span className="text-xs font-bold text-slate-900">Simulasi Konsep Interaktif</span>
          </div>
          <span className="text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0071e3] border border-blue-200">
            {concept.babCode}
          </span>
        </div>

        <div className="p-4 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">{concept.summary}</p>
          <ConceptSimulatorView concept={concept} />
        </div>
      </div>

      {/* 3. Formula & Nota Padat SPM */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2.5 text-xs">
        <div className="flex items-center gap-2 font-bold text-emerald-900">
          <BookOpen className="w-4 h-4 text-emerald-600" />
          <span>Formula & Konsep Kunci SPM</span>
        </div>
        <div className="px-3 py-2 rounded-xl bg-white border border-emerald-200 font-mono text-[11px] font-bold text-slate-800">
          {concept.keyFormula}
        </div>
        <ul className="space-y-1 text-slate-700 list-disc pl-4">
          {concept.keyNotes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};
