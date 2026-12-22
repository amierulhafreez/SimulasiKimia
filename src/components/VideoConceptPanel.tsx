import React, { useEffect, useState } from 'react';
import { PlayCircle, Sparkles, BookOpen, Video } from 'lucide-react';
import { ConceptModule } from '../data/conceptModules';
import { ConceptSimulatorView } from './ConceptSimulatorView';

interface VideoConceptPanelProps {
  concept: ConceptModule;
}

export const VideoConceptPanel: React.FC<VideoConceptPanelProps> = ({ concept }) => {
  const [activeTab, setActiveTab] = useState<'penerangan' | 'simulasi'>('penerangan');

  useEffect(() => {
    setActiveTab('penerangan');
  }, [concept.id]);

  const hasVideo = Boolean(concept.videoUrl && concept.videoUrl.trim());
  const durationLabel = concept.videoDuration || '1–2 min';

  return (
    <div className="space-y-4">
      {/* Responsive Tab Bar: [ Penerangan (1–2 min) ] | [ Cuba Simulasi ] */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-slate-100 border border-slate-200/80 w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('penerangan')}
          className={`flex-1 sm:flex-initial px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'penerangan'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
          }`}
        >
          <PlayCircle className="w-3.5 h-3.5 text-rose-400" />
          <span>Penerangan ({durationLabel})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('simulasi')}
          className={`flex-1 sm:flex-initial px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'simulasi'
              ? 'bg-[#0071e3] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Cuba Simulasi</span>
        </button>
      </div>

      {activeTab === 'penerangan' ? (
        <div className="space-y-4">
          {/* Video Penerangan Rasmi Cikgu Hafreez */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-rose-600" />
                <span className="text-xs font-bold text-slate-900">Video Penerangan Rasmi</span>
              </div>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-slate-900 text-white font-semibold">
                Cikgu Hafreez · {concept.babCode}
              </span>
            </div>

            <div className="p-2.5 sm:p-4 bg-slate-950">
              {hasVideo ? (
                <video
                  key={concept.videoUrl}
                  src={concept.videoUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full max-h-[60dvh] aspect-video rounded-xl bg-black"
                />
              ) : (
                <div className="py-10 px-4 text-center space-y-2 text-slate-300">
                  <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center mx-auto text-rose-400">
                    <PlayCircle className="w-6 h-6" />
                  </div>
                  <div className="text-xs font-semibold text-white">
                    Video penerangan sedang disediakan
                  </div>
                  <p className="text-[11px] text-slate-400 max-w-md mx-auto">
                    Sementara video dimuat naik, klik tab <strong>Cuba Simulasi</strong> di atas untuk meneroka simulasi konsep secara interaktif.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Formula & Nota Padat SPM */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-emerald-900">
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <span>Formula &amp; Konsep Kunci SPM</span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-white border border-emerald-200 font-mono text-[11px] font-bold text-slate-800 overflow-x-auto">
              {concept.keyFormula}
            </div>
            <ul className="space-y-1 text-slate-700 list-disc pl-4">
              {concept.keyNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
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

          <div className="p-3.5 sm:p-4 space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">{concept.summary}</p>
            <ConceptSimulatorView concept={concept} />
          </div>
        </div>
      )}
    </div>
  );
};
