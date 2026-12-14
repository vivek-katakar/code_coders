import React from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react';
import {
  MANDATORY_FIELD_OPTIONS,
  type MandatoryFieldKey,
  type ProjectDetail,
  type RiskLevel,
} from '../../shared/types.ts';
import { computeDeterministicAssessment } from '../../shared/scoring.ts';

interface RiskReadinessTabProps {
  project: ProjectDetail;
  saving: boolean;
  onUpdateMandatoryFields: (fields: MandatoryFieldKey[]) => Promise<void>;
}

function severityColor(level: RiskLevel): string {
  switch (level) {
    case 'critical':
      return 'text-rose-400';
    case 'high':
      return 'text-amber-400';
    case 'medium':
      return 'text-cyan-400';
    case 'low':
      return 'text-emerald-400';
  }
}

export function RiskReadinessTab({
  project,
  saving,
  onUpdateMandatoryFields,
}: RiskReadinessTabProps) {
  const assessment = computeDeterministicAssessment({
    requirements: project.requirements,
    ambiguities: project.analysis.ambiguities,
    brief: project.brief,
    questions: project.questions,
    mandatoryFields: project.mandatoryFields,
  });

  const toggleMandatory = async (key: MandatoryFieldKey) => {
    const exists = project.mandatoryFields.includes(key);
    const next = exists
      ? project.mandatoryFields.filter((k) => k !== key)
      : [...project.mandatoryFields, key];
    if (next.length === 0) return; // Keep at least 1 mandatory gate criterion
    await onUpdateMandatoryFields(next);
  };

  const unresolvedCriticalQuestions = project.questions.filter(
    (q) => q.priority === 'critical' && !q.resolved,
  ).length;

  const readinessConfig =
    assessment.readinessStatus === 'ready_for_quotation'
      ? {
          title: 'Ready for Quotation',
          summary:
            'All selected mandatory requirements and critical clarification questions are resolved.',
          border: 'border-emerald-500/40',
          bg: 'bg-emerald-950/20',
          accent: 'text-emerald-300',
          Icon: ShieldCheck,
        }
      : assessment.readinessStatus === 'needs_clarification'
        ? {
            title: 'Needs Clarification',
            summary:
              'Quotation is blocked until the remaining mandatory fields or critical client questions are confirmed.',
            border: 'border-amber-500/40',
            bg: 'bg-amber-950/20',
            accent: 'text-amber-300',
            Icon: ShieldAlert,
          }
        : {
            title: 'High Uncertainty',
            summary:
              'Multiple core commercial, timeline, or scope pillars are missing. Do not issue a fixed quote yet.',
            border: 'border-rose-500/40',
            bg: 'bg-rose-950/20',
            accent: 'text-rose-300',
            Icon: ShieldX,
          };

  const ReadinessIcon = readinessConfig.Icon;
  const strokeDashoffset = 251.2 - (251.2 * assessment.clarityScore) / 100;
  const gaugeStroke =
    assessment.clarityScore >= 80
      ? '#10b981'
      : assessment.clarityScore >= 60
        ? '#22d3ee'
        : assessment.clarityScore >= 40
          ? '#f59e0b'
          : '#f43f5e';

  return (
    <div className="space-y-6">
      {/* Top Row: Deterministic Score Gauge + Readiness Gate */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Deterministic Clarity Score */}
        <div className="rounded-xl border border-slate-800 bg-[#0A1022] p-6 lg:col-span-5">
          <p className="text-xs font-medium text-cyan-400">Deterministic Clarity Index</p>
          <div className="mt-5 flex items-center gap-6">
            <div className="relative h-28 w-28 shrink-0">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke={gaugeStroke}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray="251.2"
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-2xl font-bold text-white tabular-nums">
                  {assessment.clarityScore}
                </span>
                <span className="font-mono text-[10px] text-slate-400">/ 100</span>
              </div>
            </div>

            <div>
              <p className="text-xs text-slate-400">Overall Risk Level</p>
              <p
                className={`mt-1 font-display text-2xl font-bold capitalize ${severityColor(
                  assessment.riskLevel,
                )}`}
              >
                {assessment.riskLevel} Risk
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Computed strictly from weighted specification completeness—not an arbitrary failure
                probability.
              </p>
            </div>
          </div>
        </div>

        {/* Project Readiness Gate */}
        <div
          className={`rounded-xl border ${readinessConfig.border} ${readinessConfig.bg} p-6 lg:col-span-7`}
        >
          <div className="flex items-start gap-3">
            <ReadinessIcon className={`h-6 w-6 shrink-0 mt-0.5 ${readinessConfig.accent}`} />
            <div>
              <p className="text-xs font-medium text-slate-300">Project Readiness Gate</p>
              <h2 className={`mt-0.5 font-display text-xl font-bold ${readinessConfig.accent}`}>
                {readinessConfig.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {readinessConfig.summary}
              </p>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-800/80 pt-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-200">
                Mandatory Quotation Gate Criteria
              </p>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {assessment.unresolvedMandatoryKeys.length} unresolved ·{' '}
                {unresolvedCriticalQuestions} critical Qs open
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {MANDATORY_FIELD_OPTIONS.map((opt) => {
                const isMandatory = project.mandatoryFields.includes(opt.key);
                const isUnresolved = assessment.unresolvedMandatoryKeys.includes(opt.key);
                return (
                  <label
                    key={opt.key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#050814]/80 px-3 py-2 text-xs cursor-pointer hover:border-slate-700"
                  >
                    <span className="flex items-center gap-2 text-slate-200">
                      <input
                        type="checkbox"
                        disabled={saving}
                        checked={isMandatory}
                        onChange={() => toggleMandatory(opt.key)}
                        className="h-3.5 w-3.5 rounded border-slate-600 accent-cyan-500"
                      />
                      <span>{opt.label}</span>
                    </span>
                    {isMandatory && (
                      <span
                        className={`font-mono text-[11px] font-medium ${
                          isUnresolved ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {isUnresolved ? 'TBC' : 'Clear'}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Deterministic Score Breakdown Table */}
      <div className="rounded-xl border border-slate-800 bg-[#0A1022]">
        <div className="border-b border-slate-800 p-5">
          <h3 className="font-display text-base font-semibold text-white">
            Transparent Deterministic Scoring Formula
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Every clarity point is earned by confirming explicit brief sections or resolving
            requirements.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="px-5 py-3 font-medium">Dimension</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Evaluation Detail</th>
                <th className="px-5 py-3 text-right font-medium">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {assessment.scoreBreakdown.map((row) => (
                <tr key={row.dimension}>
                  <td className="px-5 py-3.5 font-medium text-white">{row.dimension}</td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`font-semibold capitalize ${
                        row.status === 'clear'
                          ? 'text-emerald-400'
                          : row.status === 'partial'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-slate-400">{row.detail}</td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold text-white tabular-nums">
                    {row.earned} / {row.maxPoints}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Risk Factors */}
      <div className="rounded-xl border border-slate-800 bg-[#0A1022] p-6">
        <h3 className="font-display text-base font-semibold text-white">
          Individual Risk Factors &amp; Clarification Actions
        </h3>
        <p className="mt-0.5 text-xs text-slate-400">
          Resolve risks by confirming missing details in the Traffic Light or TBC Brief tabs.
        </p>

        <div className="mt-5 divide-y divide-slate-800/70">
          {assessment.risks.map((risk) => (
            <div
              key={risk.id}
              className="grid grid-cols-1 gap-4 py-4 first:pt-0 last:pb-0 lg:grid-cols-12"
            >
              <div className="lg:col-span-4">
                <div className="flex items-center gap-2">
                  {risk.resolved && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  )}
                  <p className="text-sm font-semibold text-white">{risk.title}</p>
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs">
                  <span className="text-slate-500">{risk.category}</span>
                  <span aria-hidden="true" className="text-slate-700">
                    ·
                  </span>
                  <span className={`font-semibold capitalize ${severityColor(risk.severity)}`}>
                    {risk.resolved ? 'Mitigated' : `${risk.severity} severity`}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-4 text-xs leading-relaxed text-slate-400">
                {risk.explanation}
              </div>

              <div className="lg:col-span-4 text-xs leading-relaxed text-cyan-300">
                <span className="font-semibold text-slate-300">Recommended action: </span>
                {risk.recommendedAction}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
