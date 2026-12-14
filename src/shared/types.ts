import { z } from 'zod';

export type RequirementStatus = 'confirmed' | 'ambiguous' | 'missing';
export type ConfidenceLevel = 'high' | 'medium' | 'low';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type QuestionPriority = 'critical' | 'important' | 'optional';
export type ReadinessStatus = 'ready_for_quotation' | 'needs_clarification' | 'high_uncertainty';

export const SAMPLE_CLIENT_REQUEST =
  'I need a modern e-commerce website quickly. It should have a good design, payment options, and an admin panel. My budget is reasonable. Please complete it ASAP.';

export const SAMPLE_UPDATED_REQUEST =
  'Actually, we also need a native iOS and Android mobile app synced with the store, multi-currency checkout (USD, EUR, GBP), and automated ERP inventory webhooks. We need everything launched within 3 weeks for $4,000, and please provide all product photography and copywriting too.';

export const DEFAULT_AMBIGUITY_VOCABULARY: string[] = [
  'modern',
  'simple',
  'fast',
  'quickly',
  'affordable',
  'user-friendly',
  'professional',
  'high quality',
  'good design',
  'asap',
  'reasonable',
  'advanced',
];

export const MANDATORY_FIELD_OPTIONS = [
  { key: 'timeline', label: 'Exact Deadline & Milestones' },
  { key: 'budget', label: 'Defined Budget Range' },
  { key: 'deliverables', label: 'Explicit Deliverables List' },
  { key: 'responsibilities', label: 'Content & Client Responsibilities' },
  { key: 'technicalRequirements', label: 'Technical & Hosting Stack' },
  { key: 'acceptanceCriteria', label: 'Acceptance Criteria & Sign-Off' },
  { key: 'dependencies', label: 'Third-Party Dependencies' },
] as const;

export type MandatoryFieldKey = (typeof MANDATORY_FIELD_OPTIONS)[number]['key'];

export const DEFAULT_MANDATORY_FIELDS: MandatoryFieldKey[] = [
  'timeline',
  'budget',
  'deliverables',
  'responsibilities',
  'acceptanceCriteria',
];

export interface RequirementItem {
  id?: number;
  category: string;
  requirementName: string;
  description: string;
  status: RequirementStatus;
  evidence: string;
  explanation: string;
  confidence: ConfidenceLevel;
  resolved: boolean;
  notes: string;
}

export interface AmbiguityHighlight {
  phrase: string;
  context: string;
  whyAmbiguous: string;
  suggestedMetric: string;
  isCustomTerm?: boolean;
}

export interface RiskFactor {
  id: string;
  category: string;
  title: string;
  severity: RiskLevel;
  explanation: string;
  recommendedAction: string;
  resolved: boolean;
}

export interface ScoreBreakdownItem {
  dimension: string;
  earned: number;
  maxPoints: number;
  status: 'clear' | 'partial' | 'missing';
  detail: string;
}

export interface ClarificationQuestionItem {
  id?: number;
  question: string;
  rationale: string;
  priority: QuestionPriority;
  resolved: boolean;
}

export interface TbcBrief {
  projectOverview: string;
  projectObjectives: string;
  deliverables: string;
  functionalRequirements: string;
  designRequirements: string;
  technicalRequirements: string;
  timeline: string;
  budget: string;
  responsibilities: string;
  dependencies: string;
  acceptanceCriteria: string;
  outstandingQuestions: string;
}

export interface AnalysisPayload {
  projectOverview: string;
  ambiguities: AmbiguityHighlight[];
  missingInformation: Array<{
    item: string;
    category: string;
    impact: string;
  }>;
  risks: RiskFactor[];
  scoreBreakdown: ScoreBreakdownItem[];
  clarityScore: number;
  riskLevel: RiskLevel;
  readinessStatus: ReadinessStatus;
  emailDraft: {
    subject: string;
    greeting: string;
    intro: string;
    closing: string;
  };
  aiMode: 'live' | 'demo';
  modelUsed: string;
  analyzedAt: string;
}

export interface ScopeChangeItem {
  category:
    | 'added'
    | 'removed'
    | 'deadline'
    | 'deliverables'
    | 'responsibilities'
    | 'budget'
    | 'technical';
  title: string;
  originalText: string;
  updatedText: string;
  impactAssessment: string;
  isPotentialScopeCreep: boolean;
  recommendedNextStep: string;
}

export interface ScopeComparisonResult {
  summary: string;
  scopeCreepFlagCount: number;
  overallImpact: 'low' | 'moderate' | 'significant';
  changes: ScopeChangeItem[];
  advisoryNote: string;
}

export interface ScopeRevisionRecord {
  id: number;
  projectId: number;
  revisionLabel: string;
  originalVersion: string;
  updatedVersion: string;
  changesJson: ScopeComparisonResult;
  createdAt: string;
}

export interface ProjectSummary {
  id: number;
  projectName: string;
  clientName: string;
  sourceChannel: string;
  overallStatus: ReadinessStatus;
  clarityScore: number;
  riskLevel: RiskLevel;
  confirmedCount: number;
  ambiguousCount: number;
  missingCount: number;
  unresolvedQuestionsCount: number;
  revisionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDetail {
  id: number;
  projectName: string;
  clientName: string;
  sourceChannel: string;
  originalRequest: string;
  overallStatus: ReadinessStatus;
  mandatoryFields: MandatoryFieldKey[];
  brief: TbcBrief;
  customAmbiguityTerms: string[];
  requirements: RequirementItem[];
  analysis: AnalysisPayload;
  questions: ClarificationQuestionItem[];
  scopeRevisions: ScopeRevisionRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  provider: 'google' | 'email';
}

// Strict Zod schema for validating AI Analysis JSON before saving to PostgreSQL
export const aiRequirementSchema = z.object({
  category: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  status: z.enum(['confirmed', 'ambiguous', 'missing']),
  evidence: z.string(),
  explanation: z.string().min(1),
  confidence: z.enum(['high', 'medium', 'low']),
});

export const aiAmbiguitySchema = z.object({
  phrase: z.string().min(1),
  context: z.string(),
  why_ambiguous: z.string().min(1),
  suggested_metric: z.string().min(1),
});

export const aiMissingSchema = z.object({
  item: z.string().min(1),
  category: z.string().min(1),
  impact: z.string().min(1),
});

export const aiQuestionSchema = z.object({
  question: z.string().min(1),
  rationale: z.string().min(1),
  priority: z.enum(['critical', 'important', 'optional']),
});

export const aiBriefSchema = z.object({
  project_overview: z.string().min(1),
  project_objectives: z.string().min(1),
  deliverables: z.string().min(1),
  functional_requirements: z.string().min(1),
  design_requirements: z.string().min(1),
  technical_requirements: z.string().min(1),
  timeline: z.string().min(1),
  budget: z.string().min(1),
  responsibilities: z.string().min(1),
  dependencies: z.string().min(1),
  acceptance_criteria: z.string().min(1),
  outstanding_questions: z.string().min(1),
});

export const aiAnalysisResponseSchema = z.object({
  project_overview: z.string().min(1),
  requirements: z.array(aiRequirementSchema).min(1),
  ambiguities: z.array(aiAmbiguitySchema),
  missing_information: z.array(aiMissingSchema),
  clarification_questions: z.array(aiQuestionSchema),
  brief: aiBriefSchema,
  email_subject: z.string().min(1),
  email_intro: z.string().min(1),
});

export const aiScopeComparisonSchema = z.object({
  summary: z.string().min(1),
  overall_impact: z.enum(['low', 'moderate', 'significant']),
  advisory_note: z.string().min(1),
  changes: z.array(
    z.object({
      category: z.enum([
        'added',
        'removed',
        'deadline',
        'deliverables',
        'responsibilities',
        'budget',
        'technical',
      ]),
      title: z.string().min(1),
      original_text: z.string(),
      updated_text: z.string(),
      impact_assessment: z.string().min(1),
      is_potential_scope_creep: z.boolean(),
      recommended_next_step: z.string().min(1),
    }),
  ),
});
