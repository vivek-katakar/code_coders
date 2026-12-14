import React, { useEffect, useState } from 'react';
import { Check, Download, Loader2, Save } from 'lucide-react';
import type { ProjectDetail, TbcBrief } from '../../shared/types.ts';
import { isFieldTbc } from '../../shared/scoring.ts';
import { exportProjectBriefPdf } from '../../lib/pdf-export.ts';

interface TbcBriefTabProps {
  project: ProjectDetail;
  saving: boolean;
  onSaveBrief: (brief: TbcBrief) => Promise<void>;
}

const BRIEF_FIELDS: Array<{ key: keyof TbcBrief; label: string; hint: string }> = [
  {
    key: 'projectOverview',
    label: '01. Project Overview',
    hint: 'High-level factual summary strictly reflecting client statements',
  },
  {
    key: 'projectObjectives',
    label: '02. Project Objectives',
    hint: 'Business goals or outcomes explicitly stated by the client',
  },
  {
    key: 'deliverables',
    label: '03. Deliverables',
    hint: 'Concrete pages, apps, components, or artifacts to be delivered',
  },
  {
    key: 'functionalRequirements',
    label: '04. Functional Requirements',
    hint: 'Specific workflows, user capabilities, and system features',
  },
  {
    key: 'designRequirements',
    label: '05. Design Requirements',
    hint: 'Brand guidelines, design system, wireframes, or reference URLs',
  },
  {
    key: 'technicalRequirements',
    label: '06. Technical Requirements',
    hint: 'Tech stack, CMS, hosting environment, performance, and security',
  },
  {
    key: 'timeline',
    label: '07. Timeline & Milestones',
    hint: 'Exact launch date, sprint milestones, and client review windows',
  },
  {
    key: 'budget',
    label: '08. Budget & Payment Terms',
    hint: 'Approved numeric budget range, currency, and deposit schedule',
  },
  {
    key: 'responsibilities',
    label: '09. Content & Client Responsibilities',
    hint: 'Who supplies copywriting, photography, legal pages, and approvals',
  },
  {
    key: 'dependencies',
    label: '10. External Dependencies',
    hint: 'Third-party APIs, payment gateways, merchant accounts, or domains',
  },
  {
    key: 'acceptanceCriteria',
    label: '11. Acceptance Criteria',
    hint: 'Objective sign-off checklist, browser matrix, and revision caps',
  },
  {
    key: 'outstandingQuestions',
    label: '12. Outstanding Questions',
    hint: 'Remaining open items that must be answered before final sign-off',
  },
];

export function TbcBriefTab({ project, saving, onSaveBrief }: TbcBriefTabProps) {
  const [draft, setDraft] = useState<TbcBrief>(project.brief);
  const [dirty, setDirty] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(project.brief);
    setDirty(false);
  }, [project.id, project.brief]);

  const tbcCount = BRIEF_FIELDS.filter((f) => isFieldTbc(draft[f.key])).length;

  const handleChange = (key: keyof TbcBrief, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setSavedNotice(false);
  };

  const handleSave = async () => {
    const normalized: TbcBrief = { ...draft };
    for (const field of BRIEF_FIELDS) {
      if (!normalized[field.key].trim()) {
        normalized[field.key] = 'TO BE CONFIRMED';
      }
    }
    await onSaveBrief(normalized);
    setDirty(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleExportPdf = () => {
    exportProjectBriefPdf({
      ...project,
      brief: draft,
    });
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-[#0A1022] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Structured TBC Project Brief
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            <span className="font-mono text-rose-400 tabular-nums">{tbcCount}</span> of 12
            sections currently marked TO BE CONFIRMED · Editing a field and saving updates your
            Readiness Gate automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={saving || !dirty}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : savedNotice ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            {saving ? 'Saving…' : savedNotice ? 'Saved to Database' : 'Save Changes'}
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:border-cyan-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            Export PDF Brief
          </button>
        </div>
      </div>

      {/* 12 Editable Sections */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {BRIEF_FIELDS.map((field) => {
          const val = draft[field.key] ?? '';
          const isTbc = isFieldTbc(val);
          return (
            <div
              key={field.key}
              className={`rounded-xl border p-5 transition-colors ${
                isTbc
                  ? 'border-rose-500/35 bg-[#100A16]'
                  : 'border-slate-800 bg-[#0A1022]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <label
                    htmlFor={`brief-${field.key}`}
                    className="font-display text-sm font-semibold text-white"
                  >
                    {field.label}
                  </label>
                  <p className="mt-0.5 text-[11px] text-slate-400">{field.hint}</p>
                </div>

                {isTbc ? (
                  <span className="font-mono text-[11px] font-semibold text-rose-400 whitespace-nowrap shrink-0">
                    TO BE CONFIRMED
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleChange(field.key, 'TO BE CONFIRMED')}
                    className="font-mono text-[11px] text-slate-500 hover:text-rose-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Mark TBC
                  </button>
                )}
              </div>

              <textarea
                id={`brief-${field.key}`}
                rows={4}
                value={val}
                onChange={(e) => handleChange(field.key, e.target.value)}
                className={`mt-3 w-full rounded-lg border bg-[#050814] p-3 text-xs leading-relaxed focus:border-cyan-500 focus:outline-none ${
                  isTbc
                    ? 'border-rose-500/30 font-mono text-rose-200'
                    : 'border-slate-800 text-slate-200'
                }`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
