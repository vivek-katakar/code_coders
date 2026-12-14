import { GoogleGenAI, Type } from '@google/genai';
import {
  aiAnalysisResponseSchema,
  aiScopeComparisonSchema,
  DEFAULT_AMBIGUITY_VOCABULARY,
  DEFAULT_MANDATORY_FIELDS,
  type AnalysisPayload,
  type AmbiguityHighlight,
  type ClarificationQuestionItem,
  type RequirementItem,
  type ScopeComparisonResult,
  type TbcBrief,
} from '../shared/types.ts';
import {
  computeDeterministicAssessment,
  enforceEvidenceGuardrail,
} from '../shared/scoring.ts';
import { z } from 'zod';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error?.code === 503 || parsed?.error?.status === 'UNAVAILABLE') {
      return 'The AI analysis service is experiencing temporary high demand. Please retry in a few seconds.';
    }
    if (parsed?.error?.code === 429 || parsed?.error?.status === 'RESOURCE_EXHAUSTED') {
      return 'AI quota limit reached. Please wait a moment or check your API key in Settings -> Secrets.';
    }
    if (parsed?.error?.code === 403 || parsed?.error?.code === 400) {
      return 'AI request could not be authorized. Please verify GEMINI_API_KEY in Settings -> Secrets.';
    }
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // raw was not JSON
  }
  return raw || 'AI service encountered an unexpected error. Please retry.';
}

async function generateStructuredWithRetry(
  ai: GoogleGenAI,
  contents: string,
  config: {
    systemInstruction: string;
    responseMimeType: 'application/json';
    responseSchema: Record<string, unknown>;
  },
): Promise<{ text: string; modelUsed: string }> {
  const attempts: Array<{ model: string; delayMs: number }> = [
    { model: PRIMARY_MODEL, delayMs: 0 },
    { model: FALLBACK_MODEL, delayMs: 300 },
    { model: FALLBACK_MODEL, delayMs: 1200 },
  ];

  let lastError: unknown;
  for (const step of attempts) {
    if (step.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, step.delayMs));
    }
    try {
      const response = await ai.models.generateContent({
        model: step.model,
        contents,
        config,
      });
      return { text: (response.text ?? '').trim(), modelUsed: step.model };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('overloaded');
      if (!isTransient) {
        throw new Error(formatGeminiError(err));
      }
    }
  }

  throw new Error(formatGeminiError(lastError));
}

const STRICT_ANALYSIS_SYSTEM_INSTRUCTION = `You are BriefReady's Project Clarity & Risk Intelligence Engine.
Core philosophy: "AI THAT KNOWS WHAT IT DOESN'T KNOW."

STRICT NON-NEGOTIABLE RULES:
1. NEVER INVENT FACTS. Never fabricate deadlines, milestones, or dates.
2. NEVER INVENT BUDGET AMOUNTS or currency ranges.
3. NEVER ASSUME the number of pages, screens, user roles, or products.
4. NEVER ASSUME the client provides copywriting, photography, logos, or assets.
5. NEVER CONVERT VAGUE LANGUAGE ("modern", "quickly", "reasonable", "ASAP", "good design", "fast", "simple", "affordable", "user-friendly", "professional", "high quality", "advanced") into confirmed requirements.
6. EVERY requirement classified as "confirmed" MUST quote exact verbatim supporting text from the original client message in the "evidence" field.
7. If exact supporting evidence does NOT exist in the client message, you MUST NOT classify it as "confirmed" — classify it as "missing" (with empty evidence "") or "ambiguous".
8. Context-aware ambiguity detection: If the client uses a normally subjective word (e.g., "fast") BUT explicitly defines it elsewhere in the same message (e.g., "page load under 1.5 seconds"), do NOT flag it as ambiguous. Only flag terms that lack measurable or objective definition in the message.
9. Extract across ALL 13 requirement dimensions:
   1. Project overview
   2. Explicit deliverables
   3. Functional requirements
   4. Non-functional requirements
   5. Budget information
   6. Deadline information
   7. Design expectations
   8. Technical requirements
   9. Content responsibilities
   10. Client responsibilities
   11. Dependencies
   12. Unclear statements
   13. Missing information
10. For the TBC Brief sections: populate ONLY facts explicitly stated in the original request. For ANY section or detail not explicitly stated by the client, write "TO BE CONFIRMED" (or explicitly mark unresolved items as "TO BE CONFIRMED"). Never invent filler scope.
11. Clarification Questions: Group into "critical" (must clarify before quoting), "important" (must clarify before development), and "optional" (useful context). NEVER ask a question whose answer is already explicitly stated in the client request.
12. Clearly separate explicit client facts from your recommendations. Never treat suggestions as client-approved requirements.`;

const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    project_overview: {
      type: Type.STRING,
      description: 'Concise factual summary strictly based on what the client wrote.',
    },
    requirements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          status: { type: Type.STRING, enum: ['confirmed', 'ambiguous', 'missing'] },
          evidence: {
            type: Type.STRING,
            description: 'Exact verbatim quote from client request, or empty string if missing.',
          },
          explanation: { type: Type.STRING },
          confidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
        },
        required: ['category', 'name', 'description', 'status', 'evidence', 'explanation', 'confidence'],
      },
    },
    ambiguities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          phrase: { type: Type.STRING },
          context: { type: Type.STRING },
          why_ambiguous: { type: Type.STRING },
          suggested_metric: { type: Type.STRING },
        },
        required: ['phrase', 'context', 'why_ambiguous', 'suggested_metric'],
      },
    },
    missing_information: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          item: { type: Type.STRING },
          category: { type: Type.STRING },
          impact: { type: Type.STRING },
        },
        required: ['item', 'category', 'impact'],
      },
    },
    clarification_questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          rationale: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['critical', 'important', 'optional'] },
        },
        required: ['question', 'rationale', 'priority'],
      },
    },
    brief: {
      type: Type.OBJECT,
      properties: {
        project_overview: { type: Type.STRING },
        project_objectives: { type: Type.STRING },
        deliverables: { type: Type.STRING },
        functional_requirements: { type: Type.STRING },
        design_requirements: { type: Type.STRING },
        technical_requirements: { type: Type.STRING },
        timeline: { type: Type.STRING },
        budget: { type: Type.STRING },
        responsibilities: { type: Type.STRING },
        dependencies: { type: Type.STRING },
        acceptance_criteria: { type: Type.STRING },
        outstanding_questions: { type: Type.STRING },
      },
      required: [
        'project_overview',
        'project_objectives',
        'deliverables',
        'functional_requirements',
        'design_requirements',
        'technical_requirements',
        'timeline',
        'budget',
        'responsibilities',
        'dependencies',
        'acceptance_criteria',
        'outstanding_questions',
      ],
    },
    email_subject: { type: Type.STRING },
    email_intro: { type: Type.STRING },
  },
  required: [
    'project_overview',
    'requirements',
    'ambiguities',
    'missing_information',
    'clarification_questions',
    'brief',
    'email_subject',
    'email_intro',
  ],
};

export interface FullAnalysisOutput {
  requirements: RequirementItem[];
  questions: ClarificationQuestionItem[];
  brief: TbcBrief;
  analysis: AnalysisPayload;
}

function mergeCustomVocabularyAmbiguities(
  aiAmbiguities: AmbiguityHighlight[],
  requestText: string,
  customTerms: string[],
): AmbiguityHighlight[] {
  const existingPhrases = new Set(aiAmbiguities.map((a) => a.phrase.toLowerCase().trim()));
  const merged = [...aiAmbiguities];
  const lowerRequest = requestText.toLowerCase();

  for (const rawTerm of customTerms) {
    const term = rawTerm.trim();
    if (!term) continue;
    const lowerTerm = term.toLowerCase();
    if (existingPhrases.has(lowerTerm)) continue;
    // Skip if already covered as substring of an existing AI ambiguity phrase
    if (
      Array.from(existingPhrases).some(
        (existing) => existing.includes(lowerTerm) || lowerTerm.includes(existing),
      )
    ) {
      continue;
    }

    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    const match = requestText.match(regex);
    if (match && lowerRequest.includes(lowerTerm)) {
      const idx = match.index ?? 0;
      const start = Math.max(0, idx - 30);
      const end = Math.min(requestText.length, idx + match[0].length + 30);
      merged.push({
        phrase: match[0],
        context: requestText.slice(start, end).trim(),
        whyAmbiguous: `Flagged from your custom ambiguity vocabulary because "${match[0]}" lacks an objective, measurable threshold.`,
        suggestedMetric: `Ask the client to define "${match[0]}" using concrete numbers, references, or acceptance checks.`,
        isCustomTerm: true,
      });
      existingPhrases.add(lowerTerm);
    }
  }
  return merged;
}

export async function analyzeClientRequestAI(params: {
  projectName: string;
  clientName: string;
  sourceChannel: string;
  requestText: string;
  customTerms?: string[];
}): Promise<FullAnalysisOutput> {
  const ai = getGeminiClient();
  const customTerms =
    params.customTerms && params.customTerms.length > 0
      ? params.customTerms
      : DEFAULT_AMBIGUITY_VOCABULARY;

  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings -> Secrets to run live AI analysis, or use the clearly labeled Demo Mode.',
    );
  }

  const prompt = `Analyze the following client project request with absolute precision and zero fabrication.

Project Title: ${params.projectName}
Client Name: ${params.clientName || 'Not specified'}
Source Channel: ${params.sourceChannel}
Watchlist of potentially subjective vocabulary (apply context-awareness — only flag if undefined in the message): ${customTerms.join(', ')}

ORIGINAL CLIENT MESSAGE:
"""
${params.requestText}
"""

Return structured JSON matching the exact schema. Ensure:
- Every "confirmed" requirement contains an exact verbatim substring from ORIGINAL CLIENT MESSAGE in "evidence".
- All vague terms without measurable definitions are captured in both "requirements" (status: "ambiguous") and "ambiguities".
- Critical absent dimensions (exact deadline, numeric budget, deliverables/page/product counts, preferred payment gateway or third-party integrations, content/image ownership, hosting/technical stack, acceptance criteria) are explicitly listed in "requirements" (status: "missing") and "missing_information" unless explicitly provided.
- Any unresolved field in "brief" explicitly says "TO BE CONFIRMED" rather than inventing assumptions.
- Clarification questions are polite, direct, prioritized (critical / important / optional), and NEVER ask about anything already clearly answered in the message.`;

  let rawText = '';
  let lastValidationError = '';

  for (let attempt = 1; attempt <= 2; attempt++) {
    const generated = await generateStructuredWithRetry(
      ai,
      attempt === 1
        ? prompt
        : `${prompt}\n\nPrevious JSON failed strict validation (${lastValidationError}). Return strictly valid JSON conforming to all required schema fields.`,
      {
        systemInstruction: STRICT_ANALYSIS_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: ANALYSIS_RESPONSE_SCHEMA,
      },
    );

    rawText = generated.text;
    const usedModel = generated.modelUsed;
    try {
      const parsedJson = JSON.parse(rawText);
      const validated = aiAnalysisResponseSchema.safeParse(parsedJson);
      if (!validated.success) {
        lastValidationError = validated.error.issues.map((i) => i.message).join('; ');
        continue;
      }

      const data = validated.data;
      const mappedRequirements: RequirementItem[] = enforceEvidenceGuardrail(
        data.requirements.map((r) => ({
          category: r.category,
          requirementName: r.name,
          description: r.description,
          status: r.status,
          evidence: r.evidence,
          explanation: r.explanation,
          confidence: r.confidence,
          resolved: false,
          notes: '',
        })),
        params.requestText,
      );

      const mappedAmbiguities: AmbiguityHighlight[] = mergeCustomVocabularyAmbiguities(
        data.ambiguities.map((a) => ({
          phrase: a.phrase,
          context: a.context,
          whyAmbiguous: a.why_ambiguous,
          suggestedMetric: a.suggested_metric,
        })),
        params.requestText,
        customTerms,
      );

      const mappedQuestions: ClarificationQuestionItem[] = data.clarification_questions.map(
        (q) => ({
          question: q.question,
          rationale: q.rationale,
          priority: q.priority,
          resolved: false,
        }),
      );

      const brief: TbcBrief = {
        projectOverview: data.brief.project_overview,
        projectObjectives: data.brief.project_objectives,
        deliverables: data.brief.deliverables,
        functionalRequirements: data.brief.functional_requirements,
        designRequirements: data.brief.design_requirements,
        technicalRequirements: data.brief.technical_requirements,
        timeline: data.brief.timeline,
        budget: data.brief.budget,
        responsibilities: data.brief.responsibilities,
        dependencies: data.brief.dependencies,
        acceptanceCriteria: data.brief.acceptance_criteria,
        outstandingQuestions: data.brief.outstanding_questions,
      };

      const deterministic = computeDeterministicAssessment({
        requirements: mappedRequirements,
        ambiguities: mappedAmbiguities,
        brief,
        questions: mappedQuestions,
        mandatoryFields: DEFAULT_MANDATORY_FIELDS,
      });

      const analysis: AnalysisPayload = {
        projectOverview: data.project_overview,
        ambiguities: mappedAmbiguities,
        missingInformation: data.missing_information,
        risks: deterministic.risks,
        scoreBreakdown: deterministic.scoreBreakdown,
        clarityScore: deterministic.clarityScore,
        riskLevel: deterministic.riskLevel,
        readinessStatus: deterministic.readinessStatus,
        emailDraft: {
          subject: data.email_subject,
          greeting: params.clientName ? `Hi ${params.clientName},` : 'Hi there,',
          intro: data.email_intro,
          closing:
            'Once we confirm these details, I will prepare an accurate fixed quote, timeline, and milestone plan for your review.\n\nBest regards,',
        },
        aiMode: 'live',
        modelUsed: usedModel,
        analyzedAt: new Date().toISOString(),
      };

      return {
        requirements: mappedRequirements,
        questions: mappedQuestions,
        brief,
        analysis,
      };
    } catch (err) {
      lastValidationError = err instanceof Error ? err.message : 'Invalid JSON syntax';
    }
  }

  throw new Error(
    `AI response failed strict schema validation (${lastValidationError}). Please retry the analysis.`,
  );
}

const REGENERATE_QUESTIONS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    email_subject: { type: Type.STRING },
    email_intro: { type: Type.STRING },
    clarification_questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          rationale: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['critical', 'important', 'optional'] },
        },
        required: ['question', 'rationale', 'priority'],
      },
    },
  },
  required: ['email_subject', 'email_intro', 'clarification_questions'],
};

const regenerateQuestionsZod = z.object({
  email_subject: z.string().min(1),
  email_intro: z.string().min(1),
  clarification_questions: z.array(
    z.object({
      question: z.string().min(1),
      rationale: z.string().min(1),
      priority: z.enum(['critical', 'important', 'optional']),
    }),
  ),
});

export async function regenerateQuestionsAI(params: {
  projectName: string;
  clientName: string;
  originalRequest: string;
  requirements: RequirementItem[];
  brief: TbcBrief;
}): Promise<{
  questions: ClarificationQuestionItem[];
  emailDraft: AnalysisPayload['emailDraft'];
}> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure your key in Settings -> Secrets to regenerate questions.',
    );
  }

  const confirmedSummary = params.requirements
    .filter((r) => r.status === 'confirmed' || r.resolved)
    .map((r) => `- ${r.requirementName}: ${r.description}${r.notes ? ` (Note: ${r.notes})` : ''}`)
    .join('\n');

  const unresolvedSummary = params.requirements
    .filter((r) => r.status !== 'confirmed' && !r.resolved)
    .map((r) => `- [${r.status.toUpperCase()}] ${r.requirementName}: ${r.description}`)
    .join('\n');

  const prompt = `Generate a fresh, polite, concise set of prioritized clarification questions and an outreach email intro for this project.

Project: ${params.projectName}
Client: ${params.clientName || 'Client'}
Original Client Request:
"""
${params.originalRequest}
"""

ALREADY CONFIRMED / RESOLVED (DO NOT ASK ABOUT THESE):
${confirmedSummary || 'None yet'}

STILL AMBIGUOUS OR MISSING (FOCUS QUESTIONS HERE):
${unresolvedSummary || 'Check TBC fields in brief'}

CURRENT BRIEF SNAPSHOT:
${JSON.stringify(params.brief, null, 2)}

Rules:
- NEVER ask questions whose answers are already explicitly provided in the original request or confirmed list.
- Prioritize into "critical" (must clarify before quoting), "important" (must clarify before development), and "optional" (useful context).
- Keep questions polite, clear, and easy for a non-technical client to answer in one reply.`;

  const generated = await generateStructuredWithRetry(ai, prompt, {
    systemInstruction: STRICT_ANALYSIS_SYSTEM_INSTRUCTION,
    responseMimeType: 'application/json',
    responseSchema: REGENERATE_QUESTIONS_SCHEMA,
  });

  const parsed = JSON.parse(generated.text || '{}');
  const validated = regenerateQuestionsZod.safeParse(parsed);
  if (!validated.success) {
    throw new Error('Failed to validate regenerated questions. Please try again.');
  }

  return {
    questions: validated.data.clarification_questions.map((q) => ({
      question: q.question,
      rationale: q.rationale,
      priority: q.priority,
      resolved: false,
    })),
    emailDraft: {
      subject: validated.data.email_subject,
      greeting: params.clientName ? `Hi ${params.clientName},` : 'Hi there,',
      intro: validated.data.email_intro,
      closing:
        'Once you share these details, I can finalize the project brief, exact timeline, and quote.\n\nBest regards,',
    },
  };
}

const SCOPE_COMPARISON_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    overall_impact: { type: Type.STRING, enum: ['low', 'moderate', 'significant'] },
    advisory_note: { type: Type.STRING },
    changes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            enum: [
              'added',
              'removed',
              'deadline',
              'deliverables',
              'responsibilities',
              'budget',
              'technical',
            ],
          },
          title: { type: Type.STRING },
          original_text: { type: Type.STRING },
          updated_text: { type: Type.STRING },
          impact_assessment: { type: Type.STRING },
          is_potential_scope_creep: { type: Type.BOOLEAN },
          recommended_next_step: { type: Type.STRING },
        },
        required: [
          'category',
          'title',
          'original_text',
          'updated_text',
          'impact_assessment',
          'is_potential_scope_creep',
          'recommended_next_step',
        ],
      },
    },
  },
  required: ['summary', 'overall_impact', 'advisory_note', 'changes'],
};

export async function compareScopeRevisionAI(params: {
  projectName: string;
  originalRequest: string;
  brief: TbcBrief;
  updatedRequest: string;
}): Promise<ScopeComparisonResult> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure your key in Settings -> Secrets to run Scope Change Radar.',
    );
  }

  const prompt = `Compare the original saved project request/brief against the updated client message.

Project: ${params.projectName}

ORIGINAL SAVED CLIENT REQUEST:
"""
${params.originalRequest}
"""

SAVED PROJECT BRIEF:
${JSON.stringify(params.brief, null, 2)}

UPDATED CLIENT REQUEST:
"""
${params.updatedRequest}
"""

Detect and categorize every material difference:
- added (newly added requirements or platforms)
- removed (dropped requirements)
- deadline (tightened, moved, or newly introduced deadlines)
- deliverables (changed deliverables or volume)
- responsibilities (shifted ownership of copy, photos, hosting, maintenance)
- budget (changed or newly constrained budget)
- technical (changed integrations, stack, or technical expectations)

CRITICAL GOVERNANCE RULE:
- Flag additional or expanded requirements neutrally as potential scope changes ("is_potential_scope_creep": true) so the freelancer can evaluate effort and pricing impact.
- NEVER automatically label a change as a "contract violation" or accuse the client of bad faith — use constructive, professional change-order language.`;

  const generated = await generateStructuredWithRetry(ai, prompt, {
    systemInstruction:
      'You are BriefReady Scope Change Radar. Compare baseline briefs against updated client messages accurately without inventing differences. Never label changes as contract violations; frame additions objectively as potential scope changes requiring estimate alignment.',
    responseMimeType: 'application/json',
    responseSchema: SCOPE_COMPARISON_SCHEMA,
  });

  const parsed = JSON.parse(generated.text || '{}');
  const validated = aiScopeComparisonSchema.safeParse(parsed);
  if (!validated.success) {
    throw new Error('Scope comparison failed schema validation. Please retry.');
  }

  const changes = validated.data.changes.map((c) => ({
    category: c.category,
    title: c.title,
    originalText: c.original_text,
    updatedText: c.updated_text,
    impactAssessment: c.impact_assessment,
    isPotentialScopeCreep: c.is_potential_scope_creep,
    recommendedNextStep: c.recommended_next_step,
  }));

  return {
    summary: validated.data.summary,
    overallImpact: validated.data.overall_impact,
    advisoryNote: validated.data.advisory_note,
    scopeCreepFlagCount: changes.filter((c) => c.isPotentialScopeCreep).length,
    changes,
  };
}
