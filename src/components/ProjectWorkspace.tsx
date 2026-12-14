import React, { useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileText,
  GitCompare,
  Mail,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  MandatoryFieldKey,
  ProjectDetail,
  RequirementItem,
  TbcBrief,
} from '../shared/types.ts';
import { exportProjectBriefPdf } from '../lib/pdf-export.ts';
import { TrafficLightTab } from './workspace/TrafficLightTab.tsx';
import { RiskReadinessTab } from './workspace/RiskReadinessTab.tsx';
import { TbcBriefTab } from './workspace/TbcBriefTab.tsx';
import { QuestionStudioTab } from './workspace/QuestionStudioTab.tsx';
import { ScopeRadarTab } from './workspace/ScopeRadarTab.tsx';

type WorkspaceTab = 'traffic' | 'risk' | 'brief' | 'questions' | 'scope';

interface ProjectWorkspaceProps {
  project: ProjectDetail;
  saving: boolean;
  onBack: () => void;
  onUpdateProject: (patch: {
    projectName?: string;
    clientName?: string;
    brief?: TbcBrief;
    mandatoryFields?: MandatoryFieldKey[];
    customAmbiguityTerms?: string[];
  }) => Promise<void>;
  onAddRequirement: (req: Omit<RequirementItem, 'id'>) => Promise<void>;
  onUpdateRequirement: (
    reqId: number,
    patch: Partial<
      Pick<
        RequirementItem,
        'requirementName' | 'description' | 'status' | 'resolved' | 'notes' | 'category'
      >
    >,
  ) => Promise<void>;
  onDeleteRequirement: (reqId: number) => Promise<void>;
  onToggleQuestion: (questionId: number, resolved: boolean) => Promise<void>;
  onRegenerateQuestions: () => Promise<void>;
  onCompareScope: (payload: { revisionLabel: string; updatedRequest: string }) => Promise<void>;
}

export function ProjectWorkspace({
  project,
  saving,
  onBack,
  onUpdateProject,
  onAddRequirement,
  onUpdateRequirement,
  onDeleteRequirement,
  onToggleQuestion,
  onRegenerateQuestions,
  onCompareScope,
}: ProjectWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('traffic');

  const readinessLabel =
    project.overallStatus === 'ready_for_quotation'
      ? { text: 'Ready for Quotation', cls: 'text-emerald-400' }
      : project.overallStatus === 'needs_clarification'
        ? { text: 'Needs Clarification', cls: 'text-amber-400' }
        : { text: 'High Uncertainty', cls: 'text-rose-400' };

  const tabs: Array<{ id: WorkspaceTab; label: string; icon: React.ElementType }> = [
    { id: 'traffic', label: 'Traffic Light & Ambiguity', icon: SlidersHorizontal },
    { id: 'risk', label: 'Risk & Readiness Gate', icon: ShieldAlert },
    { id: 'brief', label: 'TBC Brief & PDF', icon: FileText },
    { id: 'questions', label: 'Client Question Studio', icon: Mail },
    { id: 'scope', label: 'Scope Change Radar', icon: GitCompare },
  ];

  return (
    <div className="space-y-6">
      {/* Contextual Top Header */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Projects
          </button>

          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {project.projectName}
          </h1>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
            <span>{project.clientName || 'Unnamed Client'}</span>
            <span aria-hidden="true">·</span>
            <span>{project.sourceChannel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-white tabular-nums">
              Clarity {project.analysis.clarityScore}/100
            </span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${readinessLabel.cls}`}>{readinessLabel.text}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => exportProjectBriefPdf(project)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:border-cyan-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Workspace Sub-Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-800 bg-[#0A1022] p-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Workspace View */}
      <div>
        {activeTab === 'traffic' && (
          <TrafficLightTab
            project={project}
            saving={saving}
            onAddRequirement={onAddRequirement}
            onUpdateRequirement={onUpdateRequirement}
            onDeleteRequirement={onDeleteRequirement}
            onUpdateVocabulary={(terms) => onUpdateProject({ customAmbiguityTerms: terms })}
          />
        )}

        {activeTab === 'risk' && (
          <RiskReadinessTab
            project={project}
            saving={saving}
            onUpdateMandatoryFields={(mandatoryFields) => onUpdateProject({ mandatoryFields })}
          />
        )}

        {activeTab === 'brief' && (
          <TbcBriefTab
            project={project}
            saving={saving}
            onSaveBrief={(brief) => onUpdateProject({ brief })}
          />
        )}

        {activeTab === 'questions' && (
          <QuestionStudioTab
            project={project}
            saving={saving}
            onToggleQuestion={onToggleQuestion}
            onRegenerateQuestions={onRegenerateQuestions}
          />
        )}

        {activeTab === 'scope' && (
          <ScopeRadarTab project={project} onCompareScope={onCompareScope} />
        )}
      </div>
    </div>
  );
}
