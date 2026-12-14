import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Plus, Search, Trash2 } from 'lucide-react';
import type { ProjectSummary, RiskLevel } from '../shared/types.ts';

interface DashboardHomeProps {
  projects: ProjectSummary[];
  loading: boolean;
  onNewAnalysis: () => void;
  onOpenProject: (projectId: number) => void;
  onDeleteProject: (projectId: number) => Promise<void>;
}

const RISK_FILTERS: Array<{ value: 'all' | RiskLevel; label: string }> = [
  { value: 'all', label: 'All Risks' },
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

function formatReadiness(status: ProjectSummary['overallStatus']): {
  label: string;
  colorClass: string;
} {
  if (status === 'ready_for_quotation') {
    return { label: 'Ready for Quotation', colorClass: 'text-emerald-400' };
  }
  if (status === 'needs_clarification') {
    return { label: 'Needs Clarification', colorClass: 'text-amber-400' };
  }
  return { label: 'High Uncertainty', colorClass: 'text-rose-400' };
}

function riskColorClass(level: RiskLevel): string {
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

function scoreBarHex(score: number): string {
  if (score >= 80) return '#10b981';
  if (score >= 60) return '#22d3ee';
  if (score >= 40) return '#f59e0b';
  return '#f43f5e';
}

export function DashboardHome({
  projects,
  loading,
  onNewAnalysis,
  onOpenProject,
  onDeleteProject,
}: DashboardHomeProps) {
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<'all' | RiskLevel>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const stats = useMemo(() => {
    const total = projects.length;
    const needingClarification = projects.filter(
      (p) => p.overallStatus !== 'ready_for_quotation',
    ).length;
    const highRisk = projects.filter(
      (p) => p.riskLevel === 'high' || p.riskLevel === 'critical',
    ).length;
    const completedBriefs = projects.filter(
      (p) => p.overallStatus === 'ready_for_quotation',
    ).length;
    const avgClarity =
      total > 0
        ? Math.round(projects.reduce((sum, p) => sum + p.clarityScore, 0) / total)
        : 0;
    return { total, needingClarification, highRisk, completedBriefs, avgClarity };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesRisk = riskFilter === 'all' || p.riskLevel === riskFilter;
      const matchesQuery =
        !query ||
        p.projectName.toLowerCase().includes(query) ||
        p.clientName.toLowerCase().includes(query) ||
        p.sourceChannel.toLowerCase().includes(query);
      return matchesRisk && matchesQuery;
    });
  }, [projects, search, riskFilter]);

  const clarityChartData = useMemo(() => {
    return projects
      .slice(0, 8)
      .reverse()
      .map((p) => ({
        name: p.projectName.length > 16 ? `${p.projectName.slice(0, 15)}…` : p.projectName,
        fullName: p.projectName,
        clarity: p.clarityScore,
        missing: p.missingCount,
        ambiguous: p.ambiguousCount,
      }));
  }, [projects]);

  const riskDistribution = useMemo(() => {
    const counts: Record<RiskLevel, number> = { low: 0, medium: 0, high: 0, critical: 0 };
    for (const p of projects) {
      counts[p.riskLevel] = (counts[p.riskLevel] || 0) + 1;
    }
    return [
      { label: 'Low Risk', key: 'low', count: counts.low, color: '#10b981' },
      { label: 'Medium Risk', key: 'medium', count: counts.medium, color: '#22d3ee' },
      { label: 'High Risk', key: 'high', count: counts.high, color: '#f59e0b' },
      { label: 'Critical Risk', key: 'critical', count: counts.critical, color: '#f43f5e' },
    ];
  }, [projects]);

  const handleConfirmDelete = async (projectId: number) => {
    setDeletingId(projectId);
    try {
      await onDeleteProject(projectId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Command Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track clarity readiness across active client inquiries before sending quotes.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewAnalysis}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Quick Analyze Request
        </button>
      </div>

      {/* 4 KPI Strip — Clean Single-Elevation Panels */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0A1022] p-5">
          <p className="text-xs font-medium text-slate-400">Total Analyzed Projects</p>
          <p className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {loading ? '—' : stats.total}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            Avg clarity: {stats.avgClarity}/100
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0A1022] p-5">
          <p className="text-xs font-medium text-slate-400">Requiring Clarification</p>
          <p className="mt-2 font-mono text-3xl font-bold text-amber-400 tabular-nums">
            {loading ? '—' : stats.needingClarification}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Unresolved mandatory fields</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0A1022] p-5">
          <p className="text-xs font-medium text-slate-400">High &amp; Critical Risk</p>
          <p className="mt-2 font-mono text-3xl font-bold text-rose-400 tabular-nums">
            {loading ? '—' : stats.highRisk}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Missing deadline, budget, or scope</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0A1022] p-5">
          <p className="text-xs font-medium text-slate-400">Completed Briefs</p>
          <p className="mt-2 font-mono text-3xl font-bold text-emerald-400 tabular-nums">
            {loading ? '—' : stats.completedBriefs}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Passed Readiness Gate</p>
        </div>
      </div>

      {/* Analytics Row (Recharts) */}
      {!loading && projects.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-800 bg-[#0A1022] p-6 lg:col-span-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Project Clarity Analytics
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Deterministic clarity score (0–100) across your most recent briefs
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                Last {clarityChartData.length} projects
              </span>
            </div>

            <div className="mt-6 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={clarityChartData}
                  margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    axisLine={{ stroke: '#1e293b' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                    contentStyle={{
                      backgroundColor: '#070b18',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    formatter={(value: unknown) => [`${value} / 100`, 'Clarity Score']}
                  />
                  <Bar dataKey="clarity" radius={[4, 4, 0, 0]} maxBarSize={42}>
                    {clarityChartData.map((entry, idx) => (
                      <Cell key={`bar-${idx}`} fill={scoreBarHex(entry.clarity)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0A1022] p-6 lg:col-span-4">
            <h2 className="font-display text-base font-semibold text-white">
              Risk Distribution
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Breakdown by deterministic risk classification
            </p>

            <div className="mt-6 space-y-4">
              {riskDistribution.map((item) => {
                const pct =
                  stats.total > 0 ? Math.round((item.count / stats.total) * 100) : 0;
                return (
                  <div key={item.key}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-300">{item.label}</span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-900">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Recent Analysis History & Search/Filter */}
      <div className="rounded-xl border border-slate-800 bg-[#0A1022]">
        <div className="flex flex-col gap-4 border-b border-slate-800 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Saved Project Briefs
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              All analyzed requests, edits, questions, and scope revisions are stored securely in PostgreSQL.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search project or client..."
                aria-label="Search projects"
                className="w-full rounded-lg border border-slate-700 bg-[#050814] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none sm:w-56"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#050814] p-1 overflow-x-auto">
              {RISK_FILTERS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRiskFilter(opt.value)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    riskFilter === opt.value
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-800/70 p-5">
            {[1, 2, 3].map((row) => (
              <div key={row} className="flex items-center justify-between py-4 animate-pulse">
                <div className="space-y-2">
                  <div className="h-4 w-48 rounded bg-slate-800" />
                  <div className="h-3 w-32 rounded bg-slate-800/70" />
                </div>
                <div className="h-4 w-24 rounded bg-slate-800" />
              </div>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-display text-lg font-semibold text-white">
              No client requests analyzed yet
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
              Paste your first client message from Email, WhatsApp, Slack, or Upwork to separate
              confirmed facts from hidden scope traps.
            </p>
            <button
              type="button"
              onClick={onNewAnalysis}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Analyze First Client Request
            </button>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-400">
            No projects match your current search or risk filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                  <th className="px-5 py-3">Project &amp; Client</th>
                  <th className="px-4 py-3 text-right">Clarity</th>
                  <th className="px-4 py-3">Risk Level</th>
                  <th className="px-4 py-3">Readiness Gate</th>
                  <th className="px-4 py-3 text-right">C / A / M</th>
                  <th className="px-4 py-3 text-right">Updated</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredProjects.map((project) => {
                  const readiness = formatReadiness(project.overallStatus);
                  return (
                    <tr
                      key={project.id}
                      className="hover:bg-slate-900/50 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => onOpenProject(project.id)}
                          className="text-left font-medium text-white hover:text-cyan-400 transition-colors cursor-pointer"
                        >
                          {project.projectName}
                        </button>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                          <span>{project.clientName || 'Unnamed Client'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{project.sourceChannel}</span>
                          {project.revisionCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {project.revisionCount} revision
                                {project.revisionCount === 1 ? '' : 's'}
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right font-mono font-semibold text-white tabular-nums">
                        {project.clarityScore}/100
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`text-xs font-semibold capitalize ${riskColorClass(
                            project.riskLevel,
                          )}`}
                        >
                          {project.riskLevel}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`text-xs font-medium ${readiness.colorClass}`}>
                          {readiness.label}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-xs tabular-nums">
                        <span className="text-emerald-400">{project.confirmedCount}</span>
                        <span className="text-slate-600"> / </span>
                        <span className="text-amber-400">{project.ambiguousCount}</span>
                        <span className="text-slate-600"> / </span>
                        <span className="text-rose-400">{project.missingCount}</span>
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                        {new Date(project.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        {confirmDeleteId === project.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={deletingId === project.id}
                              onClick={() => handleConfirmDelete(project.id)}
                              className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                            >
                              {deletingId === project.id ? 'Deleting…' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs text-slate-400 hover:text-white cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onOpenProject(project.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                            >
                              Open
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${project.projectName}`}
                              onClick={() => setConfirmDeleteId(project.id)}
                              className="text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
