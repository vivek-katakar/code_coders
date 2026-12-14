import React, { useState } from 'react';
import { AlertTriangle, FileText, GitCompare, Loader2 } from 'lucide-react';
import {
  SAMPLE_UPDATED_REQUEST,
  type ProjectDetail,
  type ScopeChangeItem,
  type ScopeRevisionRecord,
} from '../../shared/types.ts';

interface ScopeRadarTabProps {
  project: ProjectDetail;
  onCompareScope: (payload: { revisionLabel: string; updatedRequest: string }) => Promise<void>;
}

const CATEGORY_LABELS: Record<ScopeChangeItem['category'], string> = {
  added: 'Added Requirement',
  removed: 'Removed Requirement',
  deadline: 'Deadline Change',
  deliverables: 'Deliverables Change',
  responsibilities: 'Responsibilities Shift',
  budget: 'Budget Change',
  technical: 'Technical Expectation',
};

export function ScopeRadarTab({ project, onCompareScope }: ScopeRadarTabProps) {
  const [revisionLabel, setRevisionLabel] = useState(
    `Revision #${project.scopeRevisions.length + 1}`,
  );
  const [updatedRequest, setUpdatedRequest] = useState('');
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRevisionId, setSelectedRevisionId] = useState<number | null>(
    project.scopeRevisions[0]?.id ?? null,
  );

  const activeRevision: ScopeRevisionRecord | null =
    project.scopeRevisions.find((r) => r.id === selectedRevisionId) ??
    project.scopeRevisions[0] ??
    null;

  const handleLoadSampleUpdate = () => {
    setRevisionLabel(`Client Follow-Up #${project.scopeRevisions.length + 1}`);
    setUpdatedRequest(SAMPLE_UPDATED_REQUEST);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (updatedRequest.trim().length < 10) {
      setError('Please paste at least 10 characters of the updated client request.');
      return;
    }
    setComparing(true);
    try {
      await onCompareScope({
        revisionLabel: revisionLabel.trim() || `Revision #${project.scopeRevisions.length + 1}`,
        updatedRequest: updatedRequest.trim(),
      });
      setUpdatedRequest('');
      setRevisionLabel(`Revision #${project.scopeRevisions.length + 2}`);
      setSelectedRevisionId(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to compare scope revision.');
    } finally {
      setComparing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Input Panel */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-800 bg-[#0A1022] p-6 space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Scope Change Radar</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Paste a follow-up message or revised client brief to compare side-by-side against your
              saved baseline and surface potential scope changes objectively.
            </p>
          </div>
          <button
            type="button"
            disabled={comparing}
            onClick={handleLoadSampleUpdate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/25 px-3 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-950/50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            Load Sample Revision
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/25 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <label htmlFor="rev-label" className="block text-xs font-medium text-slate-300">
              Revision Label
            </label>
            <input
              id="rev-label"
              type="text"
              value={revisionLabel}
              onChange={(e) => setRevisionLabel(e.target.value)}
              placeholder="e.g., Week 2 Slack Update"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#050814] px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
            <div className="mt-4 rounded-lg border border-slate-800 bg-[#050814] p-4">
              <p className="text-[11px] font-semibold text-slate-400">Saved Original Baseline</p>
              <p className="mt-2 font-mono text-xs leading-relaxed text-slate-300 line-clamp-6">
                {project.originalRequest}
              </p>
            </div>
          </div>

          <div className="lg:col-span-8 flex flex-col">
            <label htmlFor="updated-request" className="block text-xs font-medium text-slate-300">
              Updated Client Request / Follow-Up Message
            </label>
            <textarea
              id="updated-request"
              rows={7}
              required
              disabled={comparing}
              value={updatedRequest}
              onChange={(e) => setUpdatedRequest(e.target.value)}
              placeholder="Paste the client's updated requirements, Slack follow-up, or revised scope here..."
              className="mt-1.5 flex-1 rounded-lg border border-slate-700 bg-[#050814] p-4 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                disabled={comparing || updatedRequest.trim().length < 10}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {comparing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Comparing Scope…
                  </>
                ) : (
                  <>
                    <GitCompare className="h-4 w-4" />
                    Compare Against Baseline
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Revision History & Active Side-by-Side Comparison */}
      {project.scopeRevisions.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#0A1022] px-6 py-12 text-center">
          <p className="font-display text-base font-semibold text-white">
            No scope revisions recorded yet
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">
            Whenever a client sends a follow-up message with additional features or adjusted
            timelines, compare it here to keep a clean, objective change history.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Revision selector bar */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-400 mr-1">Saved Revisions:</span>
            {project.scopeRevisions.map((rev) => {
              const active = activeRevision?.id === rev.id;
              return (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => setSelectedRevisionId(rev.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-cyan-500/60 bg-cyan-950/35 text-cyan-200'
                      : 'border-slate-800 bg-[#0A1022] text-slate-400 hover:text-white'
                  }`}
                >
                  {rev.revisionLabel} · {new Date(rev.createdAt).toLocaleDateString()}
                </button>
              );
            })}
          </div>

          {activeRevision && (
            <div className="space-y-6">
              {/* Summary Strip */}
              <div className="rounded-xl border border-slate-800 bg-[#0A1022] p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">
                      {activeRevision.revisionLabel} — Scope Diff Report
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {activeRevision.changesJson.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono shrink-0">
                    <span className="text-amber-400 tabular-nums">
                      {activeRevision.changesJson.scopeCreepFlagCount} potential scope change
                      {activeRevision.changesJson.scopeCreepFlagCount === 1 ? '' : 's'}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="capitalize text-slate-300">
                      Impact: {activeRevision.changesJson.overallImpact}
                    </span>
                  </div>
                </div>

                {/* Side-by-Side Text Comparison */}
                <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-lg border border-slate-800 bg-[#050814] p-4">
                    <p className="text-xs font-semibold text-slate-400">
                      Original Saved Baseline
                    </p>
                    <p className="mt-2 font-mono text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
                      {activeRevision.originalVersion}
                    </p>
                  </div>
                  <div className="rounded-lg border border-cyan-500/30 bg-[#070E20] p-4">
                    <p className="text-xs font-semibold text-cyan-300">Updated Client Message</p>
                    <p className="mt-2 font-mono text-xs leading-relaxed text-slate-100 whitespace-pre-wrap">
                      {activeRevision.updatedVersion}
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-xs text-slate-400">
                  <span className="font-semibold text-slate-200">Advisory note: </span>
                  {activeRevision.changesJson.advisoryNote}
                </p>
              </div>

              {/* Categorized Change List */}
              <div className="rounded-xl border border-slate-800 bg-[#0A1022] divide-y divide-slate-800">
                {activeRevision.changesJson.changes.map((change, idx) => (
                  <div key={`${change.title}-${idx}`} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-display text-sm font-semibold text-white">
                          {change.title}
                        </span>
                        <span className="text-xs text-slate-500">
                          · {CATEGORY_LABELS[change.category] ?? change.category}
                        </span>
                      </div>

                      {change.isPotentialScopeCreep && (
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-amber-400">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Potential Scope Change
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                      <div className="rounded-lg border border-slate-800 bg-[#050814] p-3">
                        <p className="text-[11px] font-medium text-slate-500">Original</p>
                        <p className="mt-1 text-slate-300">
                          {change.originalText || 'Not included in original baseline'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#050814] p-3">
                        <p className="text-[11px] font-medium text-cyan-400">Updated</p>
                        <p className="mt-1 text-slate-100">
                          {change.updatedText || 'Removed in updated request'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-slate-400">{change.impactAssessment}</p>
                      <p className="text-cyan-300 sm:text-right">
                        Next step: {change.recommendedNextStep}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
