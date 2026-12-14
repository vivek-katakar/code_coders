import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  analysisResults,
  clarificationQuestions,
  projects,
  requirements,
  scopeRevisions,
  users,
} from './schema.ts';
import { computeDeterministicAssessment } from '../shared/scoring.ts';
import {
  DEFAULT_AMBIGUITY_VOCABULARY,
  DEFAULT_MANDATORY_FIELDS,
  type AnalysisPayload,
  type ClarificationQuestionItem,
  type MandatoryFieldKey,
  type ProjectDetail,
  type ProjectSummary,
  type ReadinessStatus,
  type RequirementItem,
  type RiskLevel,
  type ScopeComparisonResult,
  type ScopeRevisionRecord,
  type TbcBrief,
} from '../shared/types.ts';

function dbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error('Database operation failed. Please try again later.', { cause: error });
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(keyHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export async function getOrCreateFirebaseUser(uid: string, email: string, fullName: string) {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    // First check if a user with this email already exists (e.g., registered via email before signing in with Google)
    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existingByEmail.length > 0 && existingByEmail[0].uid !== uid) {
      const updated = await db
        .update(users)
        .set({
          uid,
          fullName: existingByEmail[0].fullName || fullName,
        })
        .where(eq(users.id, existingByEmail[0].id))
        .returning();
      return updated[0];
    }

    const result = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        fullName: fullName || normalizedEmail.split('@')[0],
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          fullName: fullName || normalizedEmail.split('@')[0],
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    dbError('getOrCreateFirebaseUser', error);
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    dbError('getUserByUid', error);
  }
}

export async function registerEmailUser(email: string, password: string, fullName: string) {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);
    if (existing.length > 0) {
      return { error: 'An account with this email already exists. Please log in.' as const };
    }

    const passwordHash = hashPassword(password);
    const uid = `local:${crypto.randomUUID()}`;
    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        fullName: fullName.trim(),
        passwordHash,
      })
      .returning();
    return { user: inserted[0] };
  } catch (error) {
    dbError('registerEmailUser', error);
  }
}

export async function authenticateEmailUser(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);
    const user = rows[0];
    if (!user || !user.passwordHash) {
      return null;
    }
    if (!verifyPassword(password, user.passwordHash)) {
      return null;
    }
    return user;
  } catch (error) {
    dbError('authenticateEmailUser', error);
  }
}

export async function createPasswordResetToken(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);
    const user = rows[0];
    if (!user) {
      return null;
    }
    const rawCode = crypto.randomBytes(4).toString('hex').toUpperCase();
    const tokenHash = sha256(rawCode);
    const expires = new Date(Date.now() + 30 * 60 * 1000);
    await db
      .update(users)
      .set({
        resetTokenHash: tokenHash,
        resetTokenExpires: expires,
      })
      .where(eq(users.id, user.id));
    return { resetCode: rawCode, expiresAt: expires.toISOString() };
  } catch (error) {
    dbError('createPasswordResetToken', error);
  }
}

export async function resetUserPassword(email: string, resetCode: string, newPassword: string) {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);
    const user = rows[0];
    if (!user || !user.resetTokenHash || !user.resetTokenExpires) {
      return { ok: false as const, error: 'Invalid or expired reset code.' };
    }
    if (user.resetTokenExpires.getTime() < Date.now()) {
      return { ok: false as const, error: 'Reset code has expired. Request a new one.' };
    }
    const candidateHash = sha256(resetCode.trim().toUpperCase());
    if (candidateHash !== user.resetTokenHash) {
      return { ok: false as const, error: 'Invalid reset code.' };
    }
    const newHash = hashPassword(newPassword);
    await db
      .update(users)
      .set({
        passwordHash: newHash,
        resetTokenHash: null,
        resetTokenExpires: null,
      })
      .where(eq(users.id, user.id));
    return { ok: true as const };
  } catch (error) {
    dbError('resetUserPassword', error);
  }
}

export async function listUserProjects(userId: number): Promise<ProjectSummary[]> {
  try {
    const userProjects = await db
      .select()
      .from(projects)
      .where(eq(projects.userId, userId))
      .orderBy(desc(projects.updatedAt));

    if (userProjects.length === 0) return [];

    const summaries: ProjectSummary[] = [];
    for (const proj of userProjects) {
      const [reqs, latestAnalysis, qRows, revRows] = await Promise.all([
        db.select().from(requirements).where(eq(requirements.projectId, proj.id)),
        db
          .select()
          .from(analysisResults)
          .where(eq(analysisResults.projectId, proj.id))
          .orderBy(desc(analysisResults.createdAt))
          .limit(1),
        db
          .select()
          .from(clarificationQuestions)
          .where(eq(clarificationQuestions.projectId, proj.id)),
        db
          .select({ id: scopeRevisions.id })
          .from(scopeRevisions)
          .where(eq(scopeRevisions.projectId, proj.id)),
      ]);

      const confirmedCount = reqs.filter((r) => r.status === 'confirmed').length;
      const ambiguousCount = reqs.filter((r) => r.status === 'ambiguous' && !r.resolved).length;
      const missingCount = reqs.filter((r) => r.status === 'missing' && !r.resolved).length;
      const unresolvedQuestionsCount = qRows.filter((q) => !q.resolved).length;
      const latest = latestAnalysis[0];

      summaries.push({
        id: proj.id,
        projectName: proj.projectName,
        clientName: proj.clientName,
        sourceChannel: proj.sourceChannel,
        overallStatus: proj.overallStatus as ReadinessStatus,
        clarityScore: latest?.clarityScore ?? 0,
        riskLevel: (latest?.riskLevel ?? 'high') as RiskLevel,
        confirmedCount,
        ambiguousCount,
        missingCount,
        unresolvedQuestionsCount,
        revisionCount: revRows.length,
        createdAt: proj.createdAt.toISOString(),
        updatedAt: proj.updatedAt.toISOString(),
      });
    }

    return summaries;
  } catch (error) {
    dbError('listUserProjects', error);
  }
}

export async function getUserProjectDetail(
  userId: number,
  projectId: number,
): Promise<ProjectDetail | null> {
  try {
    const projRows = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);

    const proj = projRows[0];
    if (!proj) return null;

    const [reqRows, analysisRows, questionRows, revisionRows] = await Promise.all([
      db
        .select()
        .from(requirements)
        .where(eq(requirements.projectId, proj.id))
        .orderBy(requirements.id),
      db
        .select()
        .from(analysisResults)
        .where(eq(analysisResults.projectId, proj.id))
        .orderBy(desc(analysisResults.createdAt))
        .limit(1),
      db
        .select()
        .from(clarificationQuestions)
        .where(eq(clarificationQuestions.projectId, proj.id))
        .orderBy(clarificationQuestions.id),
      db
        .select()
        .from(scopeRevisions)
        .where(eq(scopeRevisions.projectId, proj.id))
        .orderBy(desc(scopeRevisions.createdAt)),
    ]);

    const mappedReqs: RequirementItem[] = reqRows.map((r) => ({
      id: r.id,
      category: r.category,
      requirementName: r.requirementName,
      description: r.description,
      status: r.status as RequirementItem['status'],
      evidence: r.evidence,
      explanation: r.explanation,
      confidence: r.confidence as RequirementItem['confidence'],
      resolved: r.resolved,
      notes: r.notes,
    }));

    const mappedQuestions: ClarificationQuestionItem[] = questionRows.map((q) => ({
      id: q.id,
      question: q.question,
      rationale: q.rationale,
      priority: q.priority as ClarificationQuestionItem['priority'],
      resolved: q.resolved,
    }));

    const mappedRevisions: ScopeRevisionRecord[] = revisionRows.map((rev) => ({
      id: rev.id,
      projectId: rev.projectId,
      revisionLabel: rev.revisionLabel,
      originalVersion: rev.originalVersion,
      updatedVersion: rev.updatedVersion,
      changesJson: rev.changesJson as ScopeComparisonResult,
      createdAt: rev.createdAt.toISOString(),
    }));

    const brief = proj.briefJson as TbcBrief;
    const mandatoryFields = (
      Array.isArray(proj.mandatoryFieldsJson)
        ? proj.mandatoryFieldsJson
        : DEFAULT_MANDATORY_FIELDS
    ) as MandatoryFieldKey[];
    const customAmbiguityTerms = (
      Array.isArray(proj.customAmbiguityTermsJson)
        ? proj.customAmbiguityTermsJson
        : DEFAULT_AMBIGUITY_VOCABULARY
    ) as string[];

    const latestAnalysis = analysisRows[0]?.analysisJson as AnalysisPayload;

    return {
      id: proj.id,
      projectName: proj.projectName,
      clientName: proj.clientName,
      sourceChannel: proj.sourceChannel,
      originalRequest: proj.originalRequest,
      overallStatus: proj.overallStatus as ReadinessStatus,
      mandatoryFields,
      brief,
      customAmbiguityTerms,
      requirements: mappedReqs,
      analysis: latestAnalysis,
      questions: mappedQuestions,
      scopeRevisions: mappedRevisions,
      createdAt: proj.createdAt.toISOString(),
      updatedAt: proj.updatedAt.toISOString(),
    };
  } catch (error) {
    dbError('getUserProjectDetail', error);
  }
}

export async function createProjectWithAnalysis(params: {
  userId: number;
  projectName: string;
  clientName: string;
  sourceChannel: string;
  originalRequest: string;
  brief: TbcBrief;
  customAmbiguityTerms: string[];
  requirements: RequirementItem[];
  questions: ClarificationQuestionItem[];
  analysis: AnalysisPayload;
}): Promise<ProjectDetail> {
  try {
    const projectId = await db.transaction(async (tx) => {
      const [insertedProject] = await tx
        .insert(projects)
        .values({
          userId: params.userId,
          projectName: params.projectName,
          clientName: params.clientName,
          sourceChannel: params.sourceChannel,
          originalRequest: params.originalRequest,
          overallStatus: params.analysis.readinessStatus,
          mandatoryFieldsJson: DEFAULT_MANDATORY_FIELDS,
          briefJson: params.brief,
          customAmbiguityTermsJson: params.customAmbiguityTerms,
        })
        .returning({ id: projects.id });

      if (params.requirements.length > 0) {
        await tx.insert(requirements).values(
          params.requirements.map((req) => ({
            projectId: insertedProject.id,
            category: req.category,
            requirementName: req.requirementName,
            description: req.description,
            status: req.status,
            evidence: req.evidence,
            explanation: req.explanation,
            confidence: req.confidence,
            resolved: req.resolved,
            notes: req.notes,
          })),
        );
      }

      if (params.questions.length > 0) {
        await tx.insert(clarificationQuestions).values(
          params.questions.map((q) => ({
            projectId: insertedProject.id,
            question: q.question,
            rationale: q.rationale,
            priority: q.priority,
            resolved: q.resolved,
          })),
        );
      }

      await tx.insert(analysisResults).values({
        projectId: insertedProject.id,
        clarityScore: params.analysis.clarityScore,
        riskLevel: params.analysis.riskLevel,
        analysisJson: params.analysis,
      });

      return insertedProject.id;
    });

    const detail = await getUserProjectDetail(params.userId, projectId);
    if (!detail) {
      throw new Error('Created project could not be loaded.');
    }
    return detail;
  } catch (error) {
    dbError('createProjectWithAnalysis', error);
  }
}

async function recomputeAndPersistProjectAssessment(userId: number, projectId: number) {
  const current = await getUserProjectDetail(userId, projectId);
  if (!current) return null;

  const deterministic = computeDeterministicAssessment({
    requirements: current.requirements,
    ambiguities: current.analysis.ambiguities,
    brief: current.brief,
    questions: current.questions,
    mandatoryFields: current.mandatoryFields,
  });

  const updatedAnalysis: AnalysisPayload = {
    ...current.analysis,
    clarityScore: deterministic.clarityScore,
    riskLevel: deterministic.riskLevel,
    scoreBreakdown: deterministic.scoreBreakdown,
    risks: deterministic.risks,
    readinessStatus: deterministic.readinessStatus,
    analyzedAt: new Date().toISOString(),
  };

  await db
    .update(projects)
    .set({
      overallStatus: deterministic.readinessStatus,
      updatedAt: new Date(),
    })
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)));

  const latestRows = await db
    .select({ id: analysisResults.id })
    .from(analysisResults)
    .where(eq(analysisResults.projectId, projectId))
    .orderBy(desc(analysisResults.createdAt))
    .limit(1);

  if (latestRows.length > 0) {
    await db
      .update(analysisResults)
      .set({
        clarityScore: updatedAnalysis.clarityScore,
        riskLevel: updatedAnalysis.riskLevel,
        analysisJson: updatedAnalysis,
      })
      .where(eq(analysisResults.id, latestRows[0].id));
  } else {
    await db.insert(analysisResults).values({
      projectId,
      clarityScore: updatedAnalysis.clarityScore,
      riskLevel: updatedAnalysis.riskLevel,
      analysisJson: updatedAnalysis,
    });
  }

  return getUserProjectDetail(userId, projectId);
}

export async function updateProjectMetaAndBrief(
  userId: number,
  projectId: number,
  updates: {
    projectName?: string;
    clientName?: string;
    brief?: TbcBrief;
    mandatoryFields?: MandatoryFieldKey[];
    customAmbiguityTerms?: string[];
  },
): Promise<ProjectDetail | null> {
  try {
    const existing = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);
    if (existing.length === 0) return null;

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (updates.projectName !== undefined) patch['projectName'] = updates.projectName;
    if (updates.clientName !== undefined) patch['clientName'] = updates.clientName;
    if (updates.brief !== undefined) patch['briefJson'] = updates.brief;
    if (updates.mandatoryFields !== undefined) {
      patch['mandatoryFieldsJson'] = updates.mandatoryFields;
    }
    if (updates.customAmbiguityTerms !== undefined) {
      patch['customAmbiguityTermsJson'] = updates.customAmbiguityTerms;
    }

    await db
      .update(projects)
      .set(patch)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)));

    return recomputeAndPersistProjectAssessment(userId, projectId);
  } catch (error) {
    dbError('updateProjectMetaAndBrief', error);
  }
}

export async function addRequirementToProject(
  userId: number,
  projectId: number,
  reqData: Omit<RequirementItem, 'id'>,
): Promise<ProjectDetail | null> {
  try {
    const existing = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);
    if (existing.length === 0) return null;

    await db.insert(requirements).values({
      projectId,
      category: reqData.category,
      requirementName: reqData.requirementName,
      description: reqData.description,
      status: reqData.status,
      evidence: reqData.evidence,
      explanation: reqData.explanation,
      confidence: reqData.confidence,
      resolved: reqData.resolved,
      notes: reqData.notes,
    });

    return recomputeAndPersistProjectAssessment(userId, projectId);
  } catch (error) {
    dbError('addRequirementToProject', error);
  }
}

export async function updateProjectRequirement(
  userId: number,
  projectId: number,
  reqId: number,
  updates: Partial<
    Pick<
      RequirementItem,
      'requirementName' | 'description' | 'status' | 'resolved' | 'notes' | 'category'
    >
  >,
): Promise<ProjectDetail | null> {
  try {
    const existing = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);
    if (existing.length === 0) return null;

    const patch: Record<string, unknown> = {};
    if (updates.requirementName !== undefined) patch['requirementName'] = updates.requirementName;
    if (updates.description !== undefined) patch['description'] = updates.description;
    if (updates.status !== undefined) patch['status'] = updates.status;
    if (updates.resolved !== undefined) patch['resolved'] = updates.resolved;
    if (updates.notes !== undefined) patch['notes'] = updates.notes;
    if (updates.category !== undefined) patch['category'] = updates.category;

    if (Object.keys(patch).length > 0) {
      await db
        .update(requirements)
        .set(patch)
        .where(and(eq(requirements.id, reqId), eq(requirements.projectId, projectId)));
    }

    return recomputeAndPersistProjectAssessment(userId, projectId);
  } catch (error) {
    dbError('updateProjectRequirement', error);
  }
}

export async function deleteProjectRequirement(
  userId: number,
  projectId: number,
  reqId: number,
): Promise<ProjectDetail | null> {
  try {
    const existing = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);
    if (existing.length === 0) return null;

    await db
      .delete(requirements)
      .where(and(eq(requirements.id, reqId), eq(requirements.projectId, projectId)));

    return recomputeAndPersistProjectAssessment(userId, projectId);
  } catch (error) {
    dbError('deleteProjectRequirement', error);
  }
}

export async function updateProjectQuestion(
  userId: number,
  projectId: number,
  questionId: number,
  updates: Partial<Pick<ClarificationQuestionItem, 'question' | 'priority' | 'resolved'>>,
): Promise<ProjectDetail | null> {
  try {
    const existing = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);
    if (existing.length === 0) return null;

    const patch: Record<string, unknown> = {};
    if (updates.question !== undefined) patch['question'] = updates.question;
    if (updates.priority !== undefined) patch['priority'] = updates.priority;
    if (updates.resolved !== undefined) patch['resolved'] = updates.resolved;

    if (Object.keys(patch).length > 0) {
      await db
        .update(clarificationQuestions)
        .set(patch)
        .where(
          and(
            eq(clarificationQuestions.id, questionId),
            eq(clarificationQuestions.projectId, projectId),
          ),
        );
    }

    return recomputeAndPersistProjectAssessment(userId, projectId);
  } catch (error) {
    dbError('updateProjectQuestion', error);
  }
}

export async function replaceProjectQuestionsAndDraft(
  userId: number,
  projectId: number,
  newQuestions: ClarificationQuestionItem[],
  emailDraft: AnalysisPayload['emailDraft'],
): Promise<ProjectDetail | null> {
  try {
    const existing = await getUserProjectDetail(userId, projectId);
    if (!existing) return null;

    await db.transaction(async (tx) => {
      await tx
        .delete(clarificationQuestions)
        .where(eq(clarificationQuestions.projectId, projectId));

      if (newQuestions.length > 0) {
        await tx.insert(clarificationQuestions).values(
          newQuestions.map((q) => ({
            projectId,
            question: q.question,
            rationale: q.rationale,
            priority: q.priority,
            resolved: q.resolved,
          })),
        );
      }

      const latestRows = await tx
        .select({ id: analysisResults.id })
        .from(analysisResults)
        .where(eq(analysisResults.projectId, projectId))
        .orderBy(desc(analysisResults.createdAt))
        .limit(1);

      if (latestRows.length > 0) {
        const updatedAnalysis: AnalysisPayload = {
          ...existing.analysis,
          emailDraft,
        };
        await tx
          .update(analysisResults)
          .set({ analysisJson: updatedAnalysis })
          .where(eq(analysisResults.id, latestRows[0].id));
      }
    });

    return recomputeAndPersistProjectAssessment(userId, projectId);
  } catch (error) {
    dbError('replaceProjectQuestionsAndDraft', error);
  }
}

export async function saveScopeRevision(
  userId: number,
  projectId: number,
  params: {
    revisionLabel: string;
    originalVersion: string;
    updatedVersion: string;
    changes: ScopeComparisonResult;
  },
): Promise<ProjectDetail | null> {
  try {
    const existing = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);
    if (existing.length === 0) return null;

    await db.insert(scopeRevisions).values({
      projectId,
      revisionLabel: params.revisionLabel,
      originalVersion: params.originalVersion,
      updatedVersion: params.updatedVersion,
      changesJson: params.changes,
    });

    await db
      .update(projects)
      .set({ updatedAt: new Date() })
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)));

    return getUserProjectDetail(userId, projectId);
  } catch (error) {
    dbError('saveScopeRevision', error);
  }
}

export async function deleteUserProject(userId: number, projectId: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .returning({ id: projects.id });
    return deleted.length > 0;
  } catch (error) {
    dbError('deleteUserProject', error);
  }
}
