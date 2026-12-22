import React, { useEffect } from 'react';
import { X, Sparkles, ArrowUpRight, Eye } from 'lucide-react';
import { ConceptModule } from '../data/conceptModules';
import { SIMULATIONS_DATA } from '../data/simulations';
import { analytics } from '../services/analytics';
import { VideoConceptPanel } from './VideoConceptPanel';

interface ConceptModalProps {
  concept: ConceptModule | null;
  viewCount?: number;
  onClose: () => void;
  onLaunchSimulationById: (simId: string) => void;
}

export const ConceptModal: React.FC<ConceptModalProps> = ({
  concept,
  viewCount = 0,
  onClose,
  onLaunchSimulationById,
}) => {
  useEffect(() => {
    if (concept) {
      document.body.style.overflow = 'hidden';
      analytics.recordSimulationView(`video-${concept.id}`);
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [concept]);

  if (!concept) return null;

  const relatedSims = SIMULATIONS_DATA.filter((s) =>
    concept.relatedSimulationIds.includes(s.id)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/65 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl w-full max-w-5xl max-h-[92dvh] sm:max-h-[94dvh] flex flex-col shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                concept.form === 'Tingkatan 4'
                  ? 'bg-purple-100 text-purple-800 border border-purple-200'
                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
              }`}
            >
              {concept.babCode}
            </span>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-sm sm:text-lg text-slate-900 leading-tight truncate">
                {concept.title}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium truncate">
                {concept.chapter}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold tabular-nums">
              <Eye className="w-3.5 h-3.5" />
              {viewCount.toLocaleString()} tontonan
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup konsep"
              className="w-8 h-8 rounded-full bg-slate-200/80 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition border border-slate-300 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-3 sm:p-5 overflow-y-auto overflow-x-auto overscroll-contain space-y-5 bg-[#fcfdff] [-webkit-overflow-scrolling:touch]">
          <VideoConceptPanel concept={concept} />

          {relatedSims.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Sparkles className="w-3.5 h-3.5 text-[#0071e3]" />
                <span>Cuba Makmal Maya Berkaitan:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {relatedSims.map((sim) => (
                  <button
                    key={sim.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onLaunchSimulationById(sim.id);
                    }}
                    className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-[#0071e3] text-slate-800 hover:text-white text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                  >
                    <span>{sim.title}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
