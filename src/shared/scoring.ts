import type {
  AmbiguityHighlight,
  ClarificationQuestionItem,
  MandatoryFieldKey,
  ReadinessStatus,
  RequirementItem,
  RiskFactor,
  RiskLevel,
  ScoreBreakdownItem,
  TbcBrief,
} from './types.ts';

const TBC_REGEX = /\b(to be confirmed|tbc|not specified|undefined|missing)\b/i;

export function isFieldTbc(value: string | undefined | null): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.toUpperCase() === 'TO BE CONFIRMED') return true;
  return trimmed.length < 35 && TBC_REGEX.test(trimmed);
}

function findMatchingReqs(requirements: RequirementItem[], keywords: string[]): RequirementItem[] {
  return requirements.filter((req) => {
    const hay = `${req.category} ${req.requirementName} ${req.description}`.toLowerCase();
    return keywords.some((kw) => hay.includes(kw));
  });
}

function dimensionState(
  reqs: RequirementItem[],
  briefValue: string,
): 'clear' | 'partial' | 'missing' {
  const active = reqs.filter((r) => !r.resolved);
  const confirmed = reqs.filter((r) => r.status === 'confirmed' || r.resolved);
  const ambiguous = active.filter((r) => r.status === 'ambiguous');
  const missing = active.filter((r) => r.status === 'missing');
  const briefConfirmed = !isFieldTbc(briefValue) && briefValue.trim().length >= 10;

  // If the user explicitly populated a concrete, non-TBC value in the TBC brief, treat dimension as clear
  if (briefConfirmed) {
    return 'clear';
  }
  if (confirmed.length > 0 && missing.length === 0 && ambiguous.length === 0) {
    return 'clear';
  }
  if (confirmed.length > 0 || ambiguous.length > 0) {
    return 'partial';
  }
  return 'missing';
}

export interface DeterministicAssessment {
  clarityScore: number;
  riskLevel: RiskLevel;
  scoreBreakdown: ScoreBreakdownItem[];
  risks: RiskFactor[];
  readinessStatus: ReadinessStatus;
  unresolvedMandatoryKeys: MandatoryFieldKey[];
}

/**
 * Deterministic, transparent scoring engine.
 * Computes Clarity Score (0-100), Risk Factors, Risk Level, and Readiness Gate
 * strictly from explicit requirement statuses, brief TBC fields, and unresolved ambiguities.
 */
export function computeDeterministicAssessment(params: {
  requirements: RequirementItem[];
  ambiguities: AmbiguityHighlight[];
  brief: TbcBrief;
  questions: ClarificationQuestionItem[];
  mandatoryFields: MandatoryFieldKey[];
}): DeterministicAssessment {
  const { requirements, ambiguities, brief, questions, mandatoryFields } = params;

  const deadlineState = dimensionState(
    findMatchingReqs(requirements, ['deadline', 'timeline', 'schedule', 'launch', 'asap', 'quickly', 'date']),
    brief.timeline,
  );
  const budgetState = dimensionState(
    findMatchingReqs(requirements, ['budget', 'cost', 'price', 'payment terms', 'reasonable', 'affordable']),
    brief.budget,
  );
  const deliverablesState = dimensionState(
    findMatchingReqs(requirements, ['deliverable', 'page', 'product', 'feature', 'functional', 'scope', 'overview']),
    brief.deliverables,
  );
  const respState = dimensionState(
    findMatchingReqs(requirements, ['content', 'image', 'copy', 'client responsibilit', 'owner', 'asset']),
    brief.responsibilities,
  );
  const techState = dimensionState(
    findMatchingReqs(requirements, ['technical', 'hosting', 'gateway', 'stack', 'domain', 'cms', 'api', 'security']),
    brief.technicalRequirements,
  );
  const depState = dimensionState(
    findMatchingReqs(requirements, ['dependenc', 'third-party', 'integration', 'vendor', 'provider', 'gateway']),
    brief.dependencies,
  );
  const acceptanceState = dimensionState(
    findMatchingReqs(requirements, ['acceptance', 'sign-off', 'testing', 'qa', 'criteria', 'success', 'kpi']),
    brief.acceptanceCriteria,
  );

  const unresolvedAmbiguousReqs = requirements.filter(
    (r) => r.status === 'ambiguous' && !r.resolved,
  ).length;
  const effectiveAmbiguityCount = Math.max(unresolvedAmbiguousReqs, ambiguities.length > 0 && unresolvedAmbiguousReqs > 0 ? ambiguities.length : unresolvedAmbiguousReqs);
  const precisionPoints = Math.max(0, 10 - effectiveAmbiguityCount * 2);

  const scoreFor = (state: 'clear' | 'partial' | 'missing', max: number): number => {
    if (state === 'clear') return max;
    if (state === 'partial') return Math.round(max * 0.4);
    return 0;
  };

  const scoreBreakdown: ScoreBreakdownItem[] = [
    {
      dimension: 'Timeline & Deadlines',
      earned: scoreFor(deadlineState, 15),
      maxPoints: 15,
      status: deadlineState,
      detail:
        deadlineState === 'clear'
          ? 'Specific dates or milestones confirmed.'
          : deadlineState === 'partial'
            ? 'Urgency mentioned, but exact calendar dates are unconfirmed.'
            : 'No delivery dates or milestone schedule specified.',
    },
    {
      dimension: 'Budget & Commercial Terms',
      earned: scoreFor(budgetState, 15),
      maxPoints: 15,
      status: budgetState,
      detail:
        budgetState === 'clear'
          ? 'Explicit numeric budget or rate range established.'
          : budgetState === 'partial'
            ? 'Subjective budget language used without a numeric range.'
            : 'No budget ceiling or payment structure provided.',
    },
    {
      dimension: 'Deliverables & Scope Boundaries',
      earned: scoreFor(deliverablesState, 15),
      maxPoints: 15,
      status: deliverablesState,
      detail:
        deliverablesState === 'clear'
          ? 'Core deliverables and quantities are explicitly bounded.'
          : deliverablesState === 'partial'
            ? 'High-level outputs stated, but counts and feature depth remain open.'
            : 'Concrete deliverables have not been defined.',
    },
    {
      dimension: 'Content & Client Responsibilities',
      earned: scoreFor(respState, 12),
      maxPoints: 12,
      status: respState,
      detail:
        respState === 'clear'
          ? 'Ownership for copy, imagery, and approvals is assigned.'
          : respState === 'partial'
            ? 'Some responsibilities noted, but asset ownership is incomplete.'
            : 'Unclear who provides copywriting, photography, and data entry.',
    },
    {
      dimension: 'Technical & Hosting Architecture',
      earned: scoreFor(techState, 13),
      maxPoints: 13,
      status: techState,
      detail:
        techState === 'clear'
          ? 'Platform, hosting, and technical constraints are defined.'
          : techState === 'partial'
            ? 'Partial technical expectations noted; hosting or stack unspecified.'
            : 'No technical stack, hosting, or maintenance boundaries provided.',
    },
    {
      dimension: 'External Dependencies',
      earned: scoreFor(depState, 10),
      maxPoints: 10,
      status: depState,
      detail:
        depState === 'clear'
          ? 'Third-party APIs, payment gateways, and accounts identified.'
          : depState === 'partial'
            ? 'Integrations implied, but specific vendors/accounts are unconfirmed.'
            : 'External accounts, gateways, or vendor dependencies not identified.',
    },
    {
      dimension: 'Acceptance Criteria',
      earned: scoreFor(acceptanceState, 10),
      maxPoints: 10,
      status: acceptanceState,
      detail:
        acceptanceState === 'clear'
          ? 'Clear completion and sign-off criteria established.'
          : acceptanceState === 'partial'
            ? 'Partial quality expectations noted, lacking measurable sign-off.'
            : 'No objective definition of "done" or revision limits.',
    },
    {
      dimension: 'Language Precision',
      earned: precisionPoints,
      maxPoints: 10,
      status: precisionPoints >= 8 ? 'clear' : precisionPoints >= 4 ? 'partial' : 'missing',
      detail:
        effectiveAmbiguityCount === 0
          ? 'Zero unresolved subjective or vague terms.'
          : `${effectiveAmbiguityCount} unresolved subjective phrase${effectiveAmbiguityCount === 1 ? '' : 's'} detected (-2 pts each).`,
    },
  ];

  const clarityScore = Math.max(
    0,
    Math.min(
      100,
      scoreBreakdown.reduce((acc, item) => acc + item.earned, 0),
    ),
  );

  const risks: RiskFactor[] = [
    {
      id: 'risk-deadline',
      category: 'Timeline',
      title: 'Undefined Deadlines',
      severity: deadlineState === 'missing' ? 'critical' : deadlineState === 'partial' ? 'high' : 'low',
      explanation:
        deadlineState === 'clear'
          ? 'Delivery timeline is explicitly documented.'
          : 'Without concrete calendar dates and client review turnarounds, urgent expectations create uncompensated rush work.',
      recommendedAction:
        'Confirm exact target launch date, milestone review windows, and how client feedback delays shift delivery.',
      resolved: deadlineState === 'clear',
    },
    {
      id: 'risk-budget',
      category: 'Commercial',
      title: 'Undefined Budget',
      severity: budgetState === 'missing' ? 'critical' : budgetState === 'partial' ? 'high' : 'low',
      explanation:
        budgetState === 'clear'
          ? 'Budget parameters are explicitly defined.'
          : 'Subjective budget terms hide major expectation gaps and risk wasted proposal effort or margin erosion.',
      recommendedAction:
        'Request an approved budget bracket before quoting and tie payment milestones to concrete deliverables.',
      resolved: budgetState === 'clear',
    },
    {
      id: 'risk-deliverables',
      category: 'Scope',
      title: 'Unclear Deliverables & Volume',
      severity:
        deliverablesState === 'missing'
          ? 'critical'
          : deliverablesState === 'partial'
            ? 'high'
            : 'low',
      explanation:
        deliverablesState === 'clear'
          ? 'Deliverable list and scope limits are clearly specified.'
          : 'Open-ended feature requests without page counts, user roles, or item volumes invite unbounded scope creep.',
      recommendedAction:
        'Itemize exact pages, user roles, catalog size, and out-of-scope exclusions in the TBC brief.',
      resolved: deliverablesState === 'clear',
    },
    {
      id: 'risk-responsibilities',
      category: 'Ownership',
      title: 'Unspecified Content & Client Responsibilities',
      severity: respState === 'missing' ? 'high' : respState === 'partial' ? 'medium' : 'low',
      explanation:
        respState === 'clear'
          ? 'Client and contractor responsibilities are clearly separated.'
          : 'Ambiguity over who supplies text copy, product photos, brand assets, and legal pages frequently stalls launches.',
      recommendedAction:
        'Explicitly assign ownership and delivery deadlines for copy, imagery, brand guidelines, and data migration.',
      resolved: respState === 'clear',
    },
    {
      id: 'risk-technical',
      category: 'Architecture',
      title: 'Unclear Technical & Hosting Requirements',
      severity: techState === 'missing' ? 'high' : techState === 'partial' ? 'medium' : 'low',
      explanation:
        techState === 'clear'
          ? 'Technical stack and hosting environment are agreed upon.'
          : 'Undefined hosting, CMS, security, and browser/device support targets can double engineering complexity late in the build.',
      recommendedAction:
        'Confirm preferred tech stack, hosting account ownership, SSL/domain setup, and ongoing maintenance boundaries.',
      resolved: techState === 'clear',
    },
    {
      id: 'risk-dependencies',
      category: 'Dependencies',
      title: 'Missing Third-Party Dependencies',
      severity: depState === 'missing' ? 'medium' : depState === 'partial' ? 'medium' : 'low',
      explanation:
        depState === 'clear'
          ? 'External integrations and vendor accounts are identified.'
          : 'Unidentified payment gateways, shipping APIs, or merchant approvals can block checkout and go-live testing.',
      recommendedAction:
        'List required third-party providers (e.g., Stripe, PayPal, shipping carriers) and confirm who holds merchant accounts.',
      resolved: depState === 'clear',
    },
    {
      id: 'risk-acceptance',
      category: 'Governance',
      title: 'Unclear Acceptance Criteria',
      severity:
        acceptanceState === 'missing' ? 'high' : acceptanceState === 'partial' ? 'medium' : 'low',
      explanation:
        acceptanceState === 'clear'
          ? 'Objective acceptance and sign-off rules are documented.'
          : 'Without measurable sign-off criteria and revision caps, subjective phrases lead to endless unpaid polish cycles.',
      recommendedAction:
        'Define objective launch checklists, browser support matrix, and maximum included revision rounds.',
      resolved: acceptanceState === 'clear',
    },
  ];

  const unresolvedCriticalRisks = risks.filter((r) => !r.resolved && r.severity === 'critical').length;
  let riskLevel: RiskLevel = 'low';
  if (clarityScore < 40 || unresolvedCriticalRisks >= 2) {
    riskLevel = 'critical';
  } else if (clarityScore < 60 || unresolvedCriticalRisks === 1) {
    riskLevel = 'high';
  } else if (clarityScore < 80) {
    riskLevel = 'medium';
  }

  // Readiness Gate: NEVER approve if any user-selected mandatory field is unresolved
  const fieldStateMap: Record<MandatoryFieldKey, boolean> = {
    timeline: deadlineState === 'clear',
    budget: budgetState === 'clear',
    deliverables: deliverablesState === 'clear',
    responsibilities: respState === 'clear',
    technicalRequirements: techState === 'clear',
    dependencies: depState === 'clear',
    acceptanceCriteria: acceptanceState === 'clear',
  };

  const unresolvedMandatoryKeys = mandatoryFields.filter((key) => !fieldStateMap[key]);
  const unresolvedCriticalQuestions = questions.filter(
    (q) => q.priority === 'critical' && !q.resolved,
  ).length;

  let readinessStatus: ReadinessStatus = 'ready_for_quotation';
  if (unresolvedMandatoryKeys.length >= 3 || clarityScore < 45) {
    readinessStatus = 'high_uncertainty';
  } else if (unresolvedMandatoryKeys.length > 0 || unresolvedCriticalQuestions > 0) {
    readinessStatus = 'needs_clarification';
  }

  return {
    clarityScore,
    riskLevel,
    scoreBreakdown,
    risks,
    readinessStatus,
    unresolvedMandatoryKeys,
  };
}

/**
 * Deterministic evidence verification guardrail:
 * Enforces Rule #7 & #8: A requirement CANNOT be classified as 'confirmed'
 * unless non-empty supporting evidence exists in the original request.
 */
export function enforceEvidenceGuardrail(
  requirements: RequirementItem[],
  originalRequest: string,
): RequirementItem[] {
  const normalizedSource = originalRequest.toLowerCase().replace(/\s+/g, ' ');
  return requirements.map((req) => {
    if (req.status !== 'confirmed') return req;
    const ev = (req.evidence || '').trim();
    if (!ev) {
      return {
        ...req,
        status: 'missing',
        confidence: 'low',
        explanation: `${req.explanation} (Auto-downgraded: no supporting evidence quoted from client message.)`,
      };
    }
    const normalizedEv = ev.toLowerCase().replace(/\s+/g, ' ').replace(/^["']|["']$/g, '');
    // Verify at least a meaningful substring or 60% of evidence words appear in originalRequest
    const directMatch = normalizedSource.includes(normalizedEv);
    const words = normalizedEv.split(/\s+/).filter((w) => w.length > 2);
    const matchedWords = words.filter((w) => normalizedSource.includes(w));
    const overlapRatio = words.length > 0 ? matchedWords.length / words.length : 0;

    if (!directMatch && overlapRatio < 0.6) {
      return {
        ...req,
        status: 'ambiguous',
        confidence: 'low',
        explanation: `${req.explanation} (Flagged for verification: quoted evidence did not closely match the original request.)`,
      };
    }
    return req;
  });
}
