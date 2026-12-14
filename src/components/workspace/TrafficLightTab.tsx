import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Trash2, X } from 'lucide-react';
import type {
  AmbiguityHighlight,
  ProjectDetail,
  RequirementItem,
  RequirementStatus,
} from '../../shared/types.ts';

interface TrafficLightTabProps {
  project: ProjectDetail;
  saving: boolean;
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
  onUpdateVocabulary: (terms: string[]) => Promise<void>;
}

interface HighlightSegment {
  text: string;
  ambiguity?: AmbiguityHighlight;
}

function buildHighlightedSegments(
  originalRequest: string,
  ambiguities: AmbiguityHighlight[],
): HighlightSegment[] {
  if (!ambiguities.length) return [{ text: originalRequest }];

  const matches: Array<{ start: number; end: number; ambiguity: AmbiguityHighlight }> = [];
  const lowerSrc = originalRequest.toLowerCase();

  for (const amb of ambiguities) {
    const phrase = amb.phrase.trim();
    if (!phrase) continue;
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    let m: RegExpExecArray | null;
    while ((m = regex.exec(originalRequest)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      const overlaps = matches.some((ex) => start < ex.end && end > ex.start);
      if (!overlaps) {
        matches.push({ start, end, ambiguity: amb });
      }
      if (m[0].length === 0) break;
    }
    if (matches.length === 0 && lowerSrc.includes(phrase.toLowerCase())) {
      const idx = lowerSrc.indexOf(phrase.toLowerCase());
      matches.push({ start: idx, end: idx + phrase.length, ambiguity: amb });
    }
  }

  matches.sort((a, b) => a.start - b.start);

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.start > cursor) {
      segments.push({ text: originalRequest.slice(cursor, match.start) });
    }
    segments.push({
      text: originalRequest.slice(match.start, match.end),
      ambiguity: match.ambiguity,
    });
    cursor = match.end;
  }
  if (cursor < originalRequest.length) {
    segments.push({ text: originalRequest.slice(cursor) });
  }
  return segments;
}

export function TrafficLightTab({
  project,
  saving,
  onAddRequirement,
  onUpdateRequirement,
  onDeleteRequirement,
  onUpdateVocabulary,
}: TrafficLightTabProps) {
  const [selectedAmbiguity, setSelectedAmbiguity] = useState<AmbiguityHighlight | null>(
    project.analysis.ambiguities[0] ?? null,
  );
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<{
    requirementName: string;
    description: string;
    category: string;
    notes: string;
  }>({ requirementName: '', description: '', category: '', notes: '' });

  const [showAddForm, setShowAddForm] = useState(false);
  const [newReq, setNewReq] = useState<{
    requirementName: string;
    description: string;
    category: string;
    status: RequirementStatus;
    evidence: string;
    notes: string;
  }>({
    requirementName: '',
    description: '',
    category: 'Functional Requirements',
    status: 'confirmed',
    evidence: '',
    notes: '',
  });

  const [customTermInput, setCustomTermInput] = useState('');

  const highlightedSegments = useMemo(
    () => buildHighlightedSegments(project.originalRequest, project.analysis.ambiguities),
    [project.originalRequest, project.analysis.ambiguities],
  );

  const confirmedReqs = project.requirements.filter((r) => r.status === 'confirmed');
  const ambiguousReqs = project.requirements.filter((r) => r.status === 'ambiguous');
  const missingReqs = project.requirements.filter((r) => r.status === 'missing');

  const startEdit = (req: RequirementItem) => {
    if (!req.id) return;
    setEditingId(req.id);
    setEditDraft({
      requirementName: req.requirementName,
      description: req.description,
      category: req.category,
      notes: req.notes,
    });
  };

  const commitEdit = async (reqId: number) => {
    await onUpdateRequirement(reqId, editDraft);
    setEditingId(null);
  };

  const handleCreateRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReq.requirementName.trim() || !newReq.description.trim()) return;
    await onAddRequirement({
      category: newReq.category,
      requirementName: newReq.requirementName.trim(),
      description: newReq.description.trim(),
      status: newReq.status,
      evidence: newReq.evidence.trim(),
      explanation: 'Added manually by project lead.',
      confidence: 'high',
      resolved: newReq.status === 'confirmed',
      notes: newReq.notes.trim(),
    });
    setNewReq({
      requirementName: '',
      description: '',
      category: 'Functional Requirements',
      status: 'confirmed',
      evidence: '',
      notes: '',
    });
    setShowAddForm(false);
  };

  const handleAddVocab = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = customTermInput.trim().toLowerCase();
    if (!term || project.customAmbiguityTerms.includes(term)) return;
    await onUpdateVocabulary([...project.customAmbiguityTerms, term]);
    setCustomTermInput('');
  };

  const handleRemoveVocab = async (term: string) => {
    await onUpdateVocabulary(project.customAmbiguityTerms.filter((t) => t !== term));
  };

  const renderZone = (
    title: string,
    subtitle: string,
    zoneStatus: RequirementStatus,
    items: RequirementItem[],
    borderTone: string,
    headerTone: string,
  ) => (
    <section className={`rounded-xl border ${borderTone} bg-[#0A1022] p-5 flex flex-col`}>
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div>
          <h3 className={`font-display text-base font-semibold ${headerTone}`}>{title}</h3>
          <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
        </div>
        <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
          {items.length} item{items.length === 1 ? '' : 's'}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-500">
          No requirements currently in this zone.
        </p>
      ) : (
        <div className="mt-4 divide-y divide-slate-800/70">
          {items.map((req) => {
            const isEditing = editingId === req.id;
            return (
              <div key={req.id ?? req.requirementName} className="py-4 first:pt-0 last:pb-0">
                {isEditing && req.id ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={editDraft.requirementName}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, requirementName: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#050814] px-3 py-1.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={editDraft.description}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, description: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#050814] px-3 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editDraft.notes}
                      onChange={(e) => setEditDraft((d) => ({ ...d, notes: e.target.value }))}
                      placeholder="Optional notes or client confirmation..."
                      className="w-full rounded-lg border border-slate-700 bg-[#050814] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => commitEdit(req.id!)}
                        className="rounded-md bg-cyan-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-md border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p
                          className={`text-sm font-semibold ${
                            req.resolved ? 'line-through text-slate-500' : 'text-white'
                          }`}
                        >
                          {req.requirementName}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span>{req.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">Confidence: {req.confidence}</span>
                          {req.resolved && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-400 font-medium">Resolved</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-300">{req.description}</p>

                    {req.evidence ? (
                      <p className="mt-2 rounded-md border border-slate-800 bg-[#050814] px-2.5 py-1.5 font-mono text-[11px] text-cyan-300">
                        Evidence: &ldquo;{req.evidence}&rdquo;
                      </p>
                    ) : (
                      zoneStatus !== 'confirmed' && (
                        <p className="mt-1.5 text-[11px] text-slate-500 italic">
                          No verbatim quote present in original request.
                        </p>
                      )
                    )}

                    {req.explanation && (
                      <p className="mt-1.5 text-[11px] text-slate-400">{req.explanation}</p>
                    )}

                    {req.notes && (
                      <p className="mt-2 text-[11px] text-violet-300">Note: {req.notes}</p>
                    )}

                    {req.id && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Change classification for ${req.requirementName}`}
                          value={req.status}
                          disabled={saving}
                          onChange={(e) =>
                            onUpdateRequirement(req.id!, {
                              status: e.target.value as RequirementStatus,
                            })
                          }
                          className="rounded-md border border-slate-700 bg-[#050814] px-2 py-1 text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="ambiguous">Ambiguous</option>
                          <option value="missing">Missing</option>
                        </select>

                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            onUpdateRequirement(req.id!, { resolved: !req.resolved })
                          }
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                            req.resolved
                              ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                              : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300'
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          {req.resolved ? 'Resolved' : 'Resolve'}
                        </button>

                        <button
                          type="button"
                          onClick={() => startEdit(req)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-800 px-2 py-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>

                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => onDeleteRequirement(req.id!)}
                          aria-label={`Remove ${req.requirementName}`}
                          className="ml-auto text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      {/* Ambiguity Detector — Highlighted Original Request */}
      <div className="rounded-xl border border-slate-800 bg-[#0A1022] p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Ambiguity Detector &amp; Original Evidence Inspector
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Subjective phrases lacking objective definitions are highlighted below. Click any
              highlighted term to inspect why it requires clarification.
            </p>
          </div>
          <span className="font-mono text-xs text-amber-400 tabular-nums shrink-0">
            {project.analysis.ambiguities.length} flagged phrase
            {project.analysis.ambiguities.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="rounded-lg border border-slate-800 bg-[#050814] p-5 font-mono text-sm leading-7 text-slate-200 whitespace-pre-wrap">
              {highlightedSegments.map((seg, idx) =>
                seg.ambiguity ? (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedAmbiguity(seg.ambiguity!)}
                    className={`mx-0.5 inline rounded px-1.5 py-0.5 font-semibold transition-colors cursor-pointer ${
                      selectedAmbiguity?.phrase === seg.ambiguity.phrase
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-amber-500/20 text-amber-300 underline decoration-amber-400/70 underline-offset-4 hover:bg-amber-500/35'
                    }`}
                  >
                    {seg.text}
                  </button>
                ) : (
                  <React.Fragment key={idx}>{seg.text}</React.Fragment>
                ),
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            {selectedAmbiguity ? (
              <div className="h-full rounded-lg border border-amber-500/30 bg-amber-950/15 p-5">
                <p className="text-xs font-medium text-amber-400">Selected Subjective Phrase</p>
                <p className="mt-1 font-mono text-base font-semibold text-white">
                  &ldquo;{selectedAmbiguity.phrase}&rdquo;
                </p>
                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-300">Why it needs clarification</p>
                    <p className="mt-1 leading-relaxed text-slate-400">
                      {selectedAmbiguity.whyAmbiguous}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-300">Suggested objective metric</p>
                    <p className="mt-1 leading-relaxed text-cyan-300">
                      {selectedAmbiguity.suggestedMetric}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center rounded-lg border border-slate-800 bg-[#050814] p-5 text-xs text-slate-400">
                No subjective ambiguities flagged in this message.
              </div>
            )}
          </div>
        </div>

        {/* Custom Vocabulary Inline Manager */}
        <div className="mt-5 flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
            <span className="font-medium text-slate-300 mr-1">Watched terms:</span>
            {project.customAmbiguityTerms.slice(0, 10).map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => handleRemoveVocab(term)}
                title="Remove watched term"
                className="inline-flex items-center gap-1 rounded border border-slate-800 bg-[#050814] px-2 py-0.5 font-mono text-[11px] text-slate-300 hover:border-rose-500/40 hover:text-rose-300 cursor-pointer"
              >
                {term}
                <X className="h-2.5 w-2.5" />
              </button>
            ))}
            {project.customAmbiguityTerms.length > 10 && (
              <span className="font-mono text-[11px] text-slate-500">
                +{project.customAmbiguityTerms.length - 10} more
              </span>
            )}
          </div>

          <form onSubmit={handleAddVocab} className="flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={customTermInput}
              onChange={(e) => setCustomTermInput(e.target.value)}
              placeholder="Add custom term..."
              className="w-40 rounded-lg border border-slate-700 bg-[#050814] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving || !customTermInput.trim()}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
            >
              Add
            </button>
          </form>
        </div>
      </div>

      {/* Add Requirement Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Traffic Light Requirement Intelligence
          </h2>
          <p className="text-xs text-slate-400">
            Reclassify items, edit descriptions, add notes, or resolve entries—clarity score updates
            deterministically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:border-cyan-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Requirement
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateRequirement}
          className="rounded-xl border border-cyan-500/30 bg-[#0B1328] p-5 space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <input
              type="text"
              required
              value={newReq.requirementName}
              onChange={(e) => setNewReq((r) => ({ ...r, requirementName: e.target.value }))}
              placeholder="Requirement name"
              className="rounded-lg border border-slate-700 bg-[#050814] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
            <input
              type="text"
              value={newReq.category}
              onChange={(e) => setNewReq((r) => ({ ...r, category: e.target.value }))}
              placeholder="Category (e.g., Technical Requirements)"
              className="rounded-lg border border-slate-700 bg-[#050814] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
            <select
              value={newReq.status}
              onChange={(e) =>
                setNewReq((r) => ({ ...r, status: e.target.value as RequirementStatus }))
              }
              className="rounded-lg border border-slate-700 bg-[#050814] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            >
              <option value="confirmed">Green — Confirmed</option>
              <option value="ambiguous">Yellow — Ambiguous</option>
              <option value="missing">Red — Missing</option>
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              type="text"
              required
              value={newReq.description}
              onChange={(e) => setNewReq((r) => ({ ...r, description: e.target.value }))}
              placeholder="Requirement description"
              className="rounded-lg border border-slate-700 bg-[#050814] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
            <input
              type="text"
              value={newReq.evidence}
              onChange={(e) => setNewReq((r) => ({ ...r, evidence: e.target.value }))}
              placeholder="Supporting client quote / confirmation source (optional)"
              className="rounded-lg border border-slate-700 bg-[#050814] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
            >
              Save Requirement
            </button>
          </div>
        </form>
      )}

      {/* Three Visually Distinct Zones */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {renderZone(
          'Green Zone — Confirmed',
          'Explicitly stated by the client with verbatim evidence',
          'confirmed',
          confirmedReqs,
          'border-emerald-500/35',
          'text-emerald-300',
        )}
        {renderZone(
          'Yellow Zone — Ambiguous',
          'Mentioned by the client but lacking measurable precision',
          'ambiguous',
          ambiguousReqs,
          'border-amber-500/35',
          'text-amber-300',
        )}
        {renderZone(
          'Red Zone — Missing',
          'Critical scope information absent from the request',
          'missing',
          missingReqs,
          'border-rose-500/35',
          'text-rose-300',
        )}
      </div>
    </div>
  );
}
