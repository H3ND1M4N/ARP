import React from 'react';
import { Sparkles, Layers, GitMerge, BrainCircuit } from 'lucide-react';
import {
  RaporIndicator,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from '../utils/petaMutuMath';
import { RootCauseTab } from './RootCauseTab';
import { SoarAnalysisTab } from './SoarAnalysisTab';
import { AiThinkingAssistantTab } from './AiThinkingAssistantTab';

export type AnalysisSubView = 'ai-choice' | 'matrices' | 'rootcause' | 'ai-thinking';

interface UnifiedAnalysisTabProps {
  school: SchoolProfile;
  standards: SnpStandardData[];
  raporIndicators: RaporIndicator[];
  rktItems: RktActionItem[];
  subView: AnalysisSubView;
  onChangeSubView: (next: AnalysisSubView) => void;
  aiFocusPrompt: string;
  onLaunchAiThinking: (promptText: string) => void;
  onSelectActionToArkas: () => void;
  onOpenRktGenerator: () => void;
  onOpenOfficialRktOutput: () => void;
}

export const UnifiedAnalysisTab: React.FC<UnifiedAnalysisTabProps> = ({
  school,
  standards,
  raporIndicators,
  rktItems,
  subView,
  onChangeSubView,
  aiFocusPrompt,
  onLaunchAiThinking,
  onSelectActionToArkas,
  onOpenRktGenerator,
  onOpenOfficialRktOutput,
}) => {
  return (
    <div className="space-y-6">
      {/* Compact Unified Analysis Header & Single Sub-Menu Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            {school.name} · NPSN {school.npsn} · PBD, SOAR, IRB, SWOT &amp; Rekomendasi AI
          </p>
          <h2 className="text-lg font-bold text-slate-900 mt-0.5">
            Analisis Mutu, Strategi &amp; Rekomendasi AI
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Sub-Menu Analisis Mutu"
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'ai-choice'}
            onClick={() => onChangeSubView('ai-choice')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              subView === 'ai-choice'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Pilihan Terbaik AI</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'matrices'}
            onClick={() => onChangeSubView('matrices')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              subView === 'matrices'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            <span>SOAR, IRB &amp; SWOT</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'rootcause'}
            onClick={() => onChangeSubView('rootcause')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              subView === 'rootcause'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GitMerge className="w-3.5 h-3.5 text-orange-400" />
            <span>Akar Masalah (PBD)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'ai-thinking'}
            onClick={() => onChangeSubView('ai-thinking')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              subView === 'ai-thinking'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BrainCircuit className="w-3.5 h-3.5 text-amber-400" />
            <span>Konsultasi AI</span>
          </button>
        </div>
      </div>

      {/* Active Sub-View */}
      {subView === 'ai-choice' && (
        <SoarAnalysisTab
          school={school}
          standards={standards}
          raporIndicators={raporIndicators}
          rktItems={rktItems}
          onOpenRktGenerator={onOpenRktGenerator}
          onOpenOfficialRktOutput={onOpenOfficialRktOutput}
          onLaunchAiThinking={onLaunchAiThinking}
          embeddedView="ai-choice"
        />
      )}

      {subView === 'matrices' && (
        <SoarAnalysisTab
          school={school}
          standards={standards}
          raporIndicators={raporIndicators}
          rktItems={rktItems}
          onOpenRktGenerator={onOpenRktGenerator}
          onOpenOfficialRktOutput={onOpenOfficialRktOutput}
          onLaunchAiThinking={onLaunchAiThinking}
          embeddedView="matrices"
        />
      )}

      {subView === 'rootcause' && (
        <RootCauseTab
          school={school}
          standards={standards}
          raporIndicators={raporIndicators}
          onSelectActionToArkas={() => onSelectActionToArkas()}
          onLaunchAiThinking={(focus) =>
            onLaunchAiThinking(
              `Lakukan analisis berpikir tingkat tinggi (High Thinking) mengenai ${focus} ${school.name} dan rekomendasikan langkah taktis RKT serta ARKAS.`
            )
          }
        />
      )}

      {subView === 'ai-thinking' && (
        <AiThinkingAssistantTab
          school={school}
          standards={standards}
          raporIndicators={raporIndicators}
          initialQuery={aiFocusPrompt}
        />
      )}
    </div>
  );
};
