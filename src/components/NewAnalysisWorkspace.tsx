import React, { useState } from 'react';
import { ArrowRight, Eraser, FileText, Loader2, Plus, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_AMBIGUITY_VOCABULARY,
  SAMPLE_CLIENT_REQUEST,
  type ProjectDetail,
} from '../shared/types.ts';
import { projectsApi } from '../lib/api.ts';

interface NewAnalysisWorkspaceProps {
  onAnalysisComplete: (project: ProjectDetail) => void;
}

const CHANNELS = ['Email', 'WhatsApp', 'Slack', 'Upwork', 'Fiverr', 'Discovery Call', 'Other'];
const MAX_CHARS = 12000;

export function NewAnalysisWorkspace({ onAnalysisComplete }: NewAnalysisWorkspaceProps) {
  const [projectName, setProjectName] = useState('');
  const [clientName, setClientName] = useState('');
  const [sourceChannel, setSourceChannel] = useState('Email');
  const [requestText, setRequestText] = useState('');
  const [customTerms, setCustomTerms] = useState<string[]>([...DEFAULT_AMBIGUITY_VOCABULARY]);
  const [newTerm, setNewTerm] = useState('');
  const [showVocab, setShowVocab] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoadSample = () => {
    setProjectName('E-Commerce Storefront & Admin Portal');
    setClientName('Maya Lin (Retail Founder)');
    setSourceChannel('Upwork');
    setRequestText(SAMPLE_CLIENT_REQUEST);
    setError(null);
  };

  const handleClear = () => {
    setProjectName('');
    setClientName('');
    setRequestText('');
    setError(null);
  };

  const handleAddTerm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTerm.trim().toLowerCase();
    if (!cleaned || customTerms.includes(cleaned)) return;
    setCustomTerms((prev) => [...prev, cleaned]);
    setNewTerm('');
  };

  const handleRemoveTerm = (term: string) => {
    setCustomTerms((prev) => prev.filter((t) => t !== term));
  };

  const runAnalysis = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    if (projectName.trim().length < 2) {
      setError('Please enter a project title (at least 2 characters).');
      return;
    }
    if (requestText.trim().length < 15) {
      setError('Please paste at least 15 characters of the client request to analyze.');
      return;
    }

    setAnalyzing(true);
    try {
      const res = await projectsApi.analyze({
        projectName: projectName.trim(),
        clientName: clientName.trim(),
        sourceChannel,
        requestText: requestText.trim(),
        customTerms,
      });
      onAnalysisComplete(res.project);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete AI analysis right now. Please retry.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            New Request Analysis
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Paste a raw message from Email, WhatsApp, Slack, or Upwork. BriefReady extracts verbatim
            facts and surfaces every missing or ambiguous detail.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={analyzing}
            onClick={handleLoadSample}
            className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-950/25 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-950/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            Load Example Request
          </button>
          <button
            type="button"
            disabled={analyzing}
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-rose-500/40 bg-rose-950/25 p-4 text-sm text-rose-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => runAnalysis()}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-rose-400/40 bg-rose-900/40 px-3 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-900/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry Analysis
          </button>
        </div>
      )}

      <form
        onSubmit={runAnalysis}
        className="rounded-xl border border-slate-800 bg-[#0A1022] p-6 sm:p-7 space-y-6"
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="md:col-span-1">
            <label htmlFor="project-title" className="block text-xs font-semibold text-slate-300">
              Project Title <span className="text-rose-400">*</span>
            </label>
            <input
              id="project-title"
              type="text"
              required
              maxLength={140}
              disabled={analyzing}
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g., E-Commerce Redesign"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#050814] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-1">
            <label htmlFor="client-name" className="block text-xs font-semibold text-slate-300">
              Client Name <span className="text-slate-500 font-normal">(Optional)</span>
            </label>
            <input
              id="client-name"
              type="text"
              maxLength={120}
              disabled={analyzing}
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., Jordan Lee"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#050814] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-1">
            <label htmlFor="source-channel" className="block text-xs font-semibold text-slate-300">
              Message Channel
            </label>
            <select
              id="source-channel"
              disabled={analyzing}
              value={sourceChannel}
              onChange={(e) => setSourceChannel(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#050814] px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
            >
              {CHANNELS.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Client Request Console */}
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="client-request" className="block text-xs font-semibold text-slate-300">
              Raw Client Message <span className="text-rose-400">*</span>
            </label>
            <span
              className={`font-mono text-xs tabular-nums ${
                requestText.length > MAX_CHARS * 0.9 ? 'text-amber-400' : 'text-slate-500'
              }`}
            >
              {requestText.length.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
            </span>
          </div>
          <textarea
            id="client-request"
            required
            rows={9}
            maxLength={MAX_CHARS}
            disabled={analyzing}
            value={requestText}
            onChange={(e) => setRequestText(e.target.value)}
            placeholder="Paste the client's exact email, WhatsApp thread, Slack message, or Upwork job brief here..."
            className="mt-2 w-full rounded-lg border border-slate-700 bg-[#050814] p-4 font-mono text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
          <p className="mt-2 text-xs text-slate-500">
            Zero-assumption guarantee: confirmed items require exact quotes from your pasted text;
            absent details are marked TO BE CONFIRMED.
          </p>
        </div>

        {/* Collapsible Custom Ambiguity Watchlist */}
        <div className="border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={() => setShowVocab((v) => !v)}
            className="text-xs font-semibold text-slate-300 hover:text-cyan-400 transition-colors cursor-pointer"
          >
            {showVocab
              ? 'Hide Ambiguity Vocabulary Watchlist'
              : `Customize Ambiguity Vocabulary (${customTerms.length} watched terms)`}
          </button>

          {showVocab && (
            <div className="mt-4 space-y-3 rounded-lg border border-slate-800 bg-[#050814] p-4">
              <p className="text-xs text-slate-400">
                Terms below are monitored contextually—flagged only if not objectively defined
                elsewhere in the client&apos;s message.
              </p>
              <div className="flex flex-wrap gap-2">
                {customTerms.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => handleRemoveTerm(term)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 hover:border-rose-500/50 hover:text-rose-300 transition-colors cursor-pointer"
                    title="Remove term"
                  >
                    <span>{term}</span>
                    <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTerm}
                  onChange={(e) => setNewTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleAddTerm(e);
                    }
                  }}
                  placeholder="Add custom vague term (e.g., scalable, sleek)..."
                  className="flex-1 rounded-lg border border-slate-700 bg-[#0A1022] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddTerm}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Term
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Submit Row */}
        <div className="flex flex-col gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-400">
            {analyzing ? (
              <span className="inline-flex items-center gap-2 text-cyan-300">
                <Loader2 className="h-4 w-4 animate-spin" />
                Auditing 13 requirement categories, verifying verbatim evidence, and scoring risk…
              </span>
            ) : (
              <span>Results are validated against a strict JSON schema and saved automatically.</span>
            )}
          </div>

          <button
            type="submit"
            disabled={analyzing || requestText.trim().length < 15 || projectName.trim().length < 2}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing Request…
              </>
            ) : (
              <>
                Analyze Request
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
