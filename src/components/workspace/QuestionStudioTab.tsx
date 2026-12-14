import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Loader2, RefreshCw } from 'lucide-react';
import type { ProjectDetail, QuestionPriority } from '../../shared/types.ts';

interface QuestionStudioTabProps {
  project: ProjectDetail;
  saving: boolean;
  onToggleQuestion: (questionId: number, resolved: boolean) => Promise<void>;
  onRegenerateQuestions: () => Promise<void>;
}

const PRIORITY_GROUPS: Array<{
  priority: QuestionPriority;
  heading: string;
  subtitle: string;
  tone: string;
}> = [
  {
    priority: 'critical',
    heading: '1. Critical — Must Clarify Before Quoting',
    subtitle: 'Answers here directly govern price, timeline, and core deliverables.',
    tone: 'text-rose-400',
  },
  {
    priority: 'important',
    heading: '2. Important — Must Clarify Before Development',
    subtitle: 'Needed before kickoff to prevent architectural rework or content stalls.',
    tone: 'text-amber-400',
  },
  {
    priority: 'optional',
    heading: '3. Optional — Useful Additional Information',
    subtitle: 'Helpful context to refine UX, brand voice, or long-term growth.',
    tone: 'text-cyan-400',
  },
];

function buildDefaultEmailBody(project: ProjectDetail): string {
  const unresolved = project.questions.filter((q) => !q.resolved);
  const critical = unresolved.filter((q) => q.priority === 'critical');
  const important = unresolved.filter((q) => q.priority === 'important');
  const optional = unresolved.filter((q) => q.priority === 'optional');

  const lines: string[] = [];
  lines.push(project.analysis.emailDraft.greeting || 'Hi there,');
  lines.push('');
  lines.push(
    project.analysis.emailDraft.intro ||
      `Thank you for reaching out about ${project.projectName}. To make sure my estimate and timeline reflect exactly what you need, could you clarify a few quick points?`,
  );

  if (critical.length > 0) {
    lines.push('');
    lines.push('Before preparing a quote:');
    critical.forEach((q, idx) => lines.push(`${idx + 1}. ${q.question}`));
  }
  if (important.length > 0) {
    lines.push('');
    lines.push('Before development starts:');
    important.forEach((q, idx) => lines.push(`${idx + 1}. ${q.question}`));
  }
  if (optional.length > 0) {
    lines.push('');
    lines.push('Helpful extras (optional):');
    optional.forEach((q, idx) => lines.push(`${idx + 1}. ${q.question}`));
  }

  lines.push('');
  lines.push(
    project.analysis.emailDraft.closing ||
      'Once we confirm these details, I will prepare an accurate quote and milestone schedule for your review.\n\nBest regards,',
  );

  return lines.join('\n');
}

export function QuestionStudioTab({
  project,
  saving,
  onToggleQuestion,
  onRegenerateQuestions,
}: QuestionStudioTabProps) {
  const [subject, setSubject] = useState(
    project.analysis.emailDraft.subject || `Quick questions regarding ${project.projectName}`,
  );
  const [emailBody, setEmailBody] = useState(() => buildDefaultEmailBody(project));
  const [regenerating, setRegenerating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unresolvedSignature = useMemo(
    () =>
      project.questions
        .map((q) => `${q.id}:${q.resolved}:${q.question}`)
        .join('|'),
    [project.questions],
  );

  useEffect(() => {
    setSubject(
      project.analysis.emailDraft.subject || `Quick questions regarding ${project.projectName}`,
    );
    setEmailBody(buildDefaultEmailBody(project));
  }, [project.id, unresolvedSignature, project.analysis.emailDraft.subject]);

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setError('Clipboard access was blocked by your browser. Please select and copy manually.');
    }
  };

  const handleRegenerate = async () => {
    setError(null);
    setRegenerating(true);
    try {
      await onRegenerateQuestions();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to regenerate questions right now.');
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Prioritized Questions */}
      <div className="space-y-5 lg:col-span-6">
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#0A1022] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Prioritized Clarification Questions
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Only asks about genuinely missing or ambiguous requirements.
            </p>
          </div>
          <button
            type="button"
            disabled={regenerating || saving}
            onClick={handleRegenerate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:border-cyan-500/60 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {regenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
            )}
            {regenerating ? 'Regenerating…' : 'Regenerate'}
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/25 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {PRIORITY_GROUPS.map((group) => {
          const items = project.questions.filter((q) => q.priority === group.priority);
          return (
            <div
              key={group.priority}
              className="rounded-xl border border-slate-800 bg-[#0A1022] p-5"
            >
              <div className="border-b border-slate-800 pb-3">
                <h3 className={`font-display text-sm font-semibold ${group.tone}`}>
                  {group.heading}
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">{group.subtitle}</p>
              </div>

              {items.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">
                  No questions currently assigned to this tier.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-800/70">
                  {items.map((q) => (
                    <li key={q.id ?? q.question} className="py-3.5 first:pt-1 last:pb-0">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={q.resolved}
                          disabled={saving || !q.id}
                          onChange={() => q.id && onToggleQuestion(q.id, !q.resolved)}
                          aria-label={`Mark question resolved: ${q.question}`}
                          className="mt-1 h-4 w-4 rounded border-slate-600 accent-emerald-500 cursor-pointer"
                        />
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm leading-snug ${
                              q.resolved ? 'line-through text-slate-500' : 'text-slate-100'
                            }`}
                          >
                            {q.question}
                          </p>
                          {q.rationale && (
                            <p className="mt-1 text-xs text-slate-400">{q.rationale}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(q.question, `q-${q.id}`)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-800 px-2 py-1 text-[11px] text-slate-400 hover:border-slate-600 hover:text-white shrink-0 cursor-pointer"
                        >
                          {copiedKey === `q-${q.id}` ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* Right Column: Editable Professional Email Composer */}
      <div className="lg:col-span-6">
        <div className="sticky top-20 rounded-xl border border-slate-800 bg-[#0A1022] p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Client Clarification Email
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Edit freely before copying—automatically omits resolved questions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText(`Subject: ${subject}\n\n${emailBody}`, 'full-email')}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'full-email' ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Email Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Email
                </>
              )}
            </button>
          </div>

          <div>
            <label htmlFor="email-subject" className="block text-xs font-medium text-slate-400">
              Subject Line
            </label>
            <input
              id="email-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#050814] px-3.5 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="email-body" className="block text-xs font-medium text-slate-400">
              Email Body
            </label>
            <textarea
              id="email-body"
              rows={18}
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#050814] p-4 font-mono text-xs leading-relaxed text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
