import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  requireAuth,
  rateLimitAI,
  signLocalSessionToken,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  addRequirementToProject,
  authenticateEmailUser,
  createPasswordResetToken,
  createProjectWithAnalysis,
  deleteProjectRequirement,
  deleteUserProject,
  getOrCreateFirebaseUser,
  getUserByUid,
  getUserProjectDetail,
  listUserProjects,
  registerEmailUser,
  replaceProjectQuestionsAndDraft,
  resetUserPassword,
  saveScopeRevision,
  updateProjectMetaAndBrief,
  updateProjectQuestion,
  updateProjectRequirement,
} from './src/db/queries.ts';
import {
  analyzeClientRequestAI,
  compareScopeRevisionAI,
  regenerateQuestionsAI,
} from './src/server/ai-engine.ts';
import {
  DEFAULT_AMBIGUITY_VOCABULARY,
  type MandatoryFieldKey,
  type TbcBrief,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

async function resolveDbUser(req: AuthRequest) {
  const authUser = req.authUser!;
  if (authUser.provider === 'google') {
    return getOrCreateFirebaseUser(authUser.uid, authUser.email, authUser.name);
  }
  const existing = await getUserByUid(authUser.uid);
  if (!existing) {
    throw new Error('User record not found.');
  }
  return existing;
}

function parsePositiveId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

// ---------- AUTH ROUTES ----------

const registerSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  fullName: z.string().min(2, 'Please enter your full name.').max(100),
});

app.post('/api/auth/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration input.' });
    return;
  }
  try {
    const result = await registerEmailUser(
      parsed.data.email,
      parsed.data.password,
      parsed.data.fullName,
    );
    if ('error' in result) {
      res.status(409).json({ error: result.error });
      return;
    }
    const token = signLocalSessionToken({
      uid: result.user.uid,
      email: result.user.email,
      name: result.user.fullName,
    });
    res.status(201).json({
      token,
      user: {
        id: result.user.id,
        uid: result.user.uid,
        email: result.user.email,
        fullName: result.user.fullName,
        provider: 'email' as const,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Unable to create account right now. Please try again.' });
  }
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

app.post('/api/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email and password.' });
    return;
  }
  try {
    const user = await authenticateEmailUser(parsed.data.email, parsed.data.password);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = signLocalSessionToken({
      uid: user.uid,
      email: user.email,
      name: user.fullName,
    });
    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        provider: 'email' as const,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  try {
    const reset = await createPasswordResetToken(parsed.data.email);
    res.json({
      message:
        'If an email/password account matches that address, a one-time recovery code has been generated.',
      // Returned directly for instant self-contained recovery when SMTP is not configured
      recoveryCode: reset?.resetCode ?? null,
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const parsed = z
    .object({
      email: z.string().email(),
      resetCode: z.string().min(4).max(32),
      newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset input.' });
    return;
  }
  try {
    const result = await resetUserPassword(
      parsed.data.email,
      parsed.data.resetCode,
      parsed.data.newPassword,
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ message: 'Password updated successfully. You can now log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Unable to reset password right now.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    res.json({
      user: {
        id: dbUser.id,
        uid: dbUser.uid,
        email: dbUser.email,
        fullName: dbUser.fullName,
        provider: req.authUser!.provider,
      },
    });
  } catch (error) {
    console.error('Auth me error:', error);
    res.status(500).json({ error: 'Failed to load user profile.' });
  }
});

// ---------- PROJECT & AI ANALYSIS ROUTES ----------

app.get('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    const items = await listUserProjects(dbUser.id);
    res.json({ projects: items });
  } catch (error) {
    console.error('List projects error:', error);
    res.status(500).json({ error: 'Failed to load your projects.' });
  }
});

const analyzeRequestSchema = z.object({
  projectName: z.string().trim().min(2, 'Project title must be at least 2 characters.').max(140),
  clientName: z.string().trim().max(120).optional().default(''),
  sourceChannel: z.string().trim().max(40).optional().default('Email'),
  requestText: z
    .string()
    .trim()
    .min(15, 'Please paste at least 15 characters of the client request.')
    .max(12000, 'Client request exceeds the 12,000-character limit.'),
  customTerms: z.array(z.string().trim().min(1).max(40)).max(40).optional(),
});

app.post('/api/projects/analyze', requireAuth, rateLimitAI, async (req: AuthRequest, res) => {
  const parsed = analyzeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid analysis request.' });
    return;
  }

  try {
    const dbUser = await resolveDbUser(req);
    const customTerms =
      parsed.data.customTerms && parsed.data.customTerms.length > 0
        ? parsed.data.customTerms
        : DEFAULT_AMBIGUITY_VOCABULARY;

    const aiResult = await analyzeClientRequestAI({
      projectName: parsed.data.projectName,
      clientName: parsed.data.clientName,
      sourceChannel: parsed.data.sourceChannel,
      requestText: parsed.data.requestText,
      customTerms,
    });

    const created = await createProjectWithAnalysis({
      userId: dbUser.id,
      projectName: parsed.data.projectName,
      clientName: parsed.data.clientName,
      sourceChannel: parsed.data.sourceChannel,
      originalRequest: parsed.data.requestText,
      brief: aiResult.brief,
      customAmbiguityTerms: customTerms,
      requirements: aiResult.requirements,
      questions: aiResult.questions,
      analysis: aiResult.analysis,
    });

    res.status(201).json({ project: created });
  } catch (error: unknown) {
    console.error('Analyze project error:', error);
    const message =
      error instanceof Error ? error.message : 'Analysis failed. Please try again.';
    res.status(502).json({ error: message });
  }
});

app.get('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  const projectId = parsePositiveId(req.params['id'] ?? '');
  if (!projectId) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  try {
    const dbUser = await resolveDbUser(req);
    const project = await getUserProjectDetail(dbUser.id, projectId);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ error: 'Failed to load project details.' });
  }
});

const updateProjectSchema = z.object({
  projectName: z.string().trim().min(2).max(140).optional(),
  clientName: z.string().trim().max(120).optional(),
  brief: z
    .object({
      projectOverview: z.string(),
      projectObjectives: z.string(),
      deliverables: z.string(),
      functionalRequirements: z.string(),
      designRequirements: z.string(),
      technicalRequirements: z.string(),
      timeline: z.string(),
      budget: z.string(),
      responsibilities: z.string(),
      dependencies: z.string(),
      acceptanceCriteria: z.string(),
      outstandingQuestions: z.string(),
    })
    .optional(),
  mandatoryFields: z
    .array(
      z.enum([
        'timeline',
        'budget',
        'deliverables',
        'responsibilities',
        'technicalRequirements',
        'acceptanceCriteria',
        'dependencies',
      ]),
    )
    .optional(),
  customAmbiguityTerms: z.array(z.string().trim().min(1).max(40)).max(50).optional(),
});

app.patch('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  const projectId = parsePositiveId(req.params['id'] ?? '');
  if (!projectId) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  const parsed = updateProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
    return;
  }
  try {
    const dbUser = await resolveDbUser(req);
    const updated = await updateProjectMetaAndBrief(dbUser.id, projectId, {
      projectName: parsed.data.projectName,
      clientName: parsed.data.clientName,
      brief: parsed.data.brief as TbcBrief | undefined,
      mandatoryFields: parsed.data.mandatoryFields as MandatoryFieldKey[] | undefined,
      customAmbiguityTerms: parsed.data.customAmbiguityTerms,
    });
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project: updated });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ error: 'Failed to save project updates.' });
  }
});

app.delete('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  const projectId = parsePositiveId(req.params['id'] ?? '');
  if (!projectId) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  try {
    const dbUser = await resolveDbUser(req);
    const ok = await deleteUserProject(dbUser.id, projectId);
    if (!ok) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Failed to delete project.' });
  }
});

// ---------- REQUIREMENT CRUD ----------

const createRequirementSchema = z.object({
  category: z.string().trim().min(1).max(80).default('Functional Requirements'),
  requirementName: z.string().trim().min(2).max(160),
  description: z.string().trim().min(2).max(1000),
  status: z.enum(['confirmed', 'ambiguous', 'missing']),
  evidence: z.string().trim().max(500).default(''),
  explanation: z.string().trim().max(500).default('Added manually by project lead.'),
  confidence: z.enum(['high', 'medium', 'low']).default('high'),
  resolved: z.boolean().default(false),
  notes: z.string().trim().max(1000).default(''),
});

app.post('/api/projects/:id/requirements', requireAuth, async (req: AuthRequest, res) => {
  const projectId = parsePositiveId(req.params['id'] ?? '');
  if (!projectId) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  const parsed = createRequirementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid requirement.' });
    return;
  }
  try {
    const dbUser = await resolveDbUser(req);
    const updated = await addRequirementToProject(dbUser.id, projectId, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.status(201).json({ project: updated });
  } catch (error) {
    console.error('Add requirement error:', error);
    res.status(500).json({ error: 'Failed to add requirement.' });
  }
});

const patchRequirementSchema = z.object({
  requirementName: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().min(2).max(1000).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  status: z.enum(['confirmed', 'ambiguous', 'missing']).optional(),
  resolved: z.boolean().optional(),
  notes: z.string().trim().max(1000).optional(),
});

app.patch('/api/projects/:id/requirements/:reqId', requireAuth, async (req: AuthRequest, res) => {
  const projectId = parsePositiveId(req.params['id'] ?? '');
  const reqId = parsePositiveId(req.params['reqId'] ?? '');
  if (!projectId || !reqId) {
    res.status(400).json({ error: 'Invalid identifier.' });
    return;
  }
  const parsed = patchRequirementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid requirement update.' });
    return;
  }
  try {
    const dbUser = await resolveDbUser(req);
    const updated = await updateProjectRequirement(dbUser.id, projectId, reqId, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Project or requirement not found.' });
      return;
    }
    res.json({ project: updated });
  } catch (error) {
    console.error('Patch requirement error:', error);
    res.status(500).json({ error: 'Failed to update requirement.' });
  }
});

app.delete('/api/projects/:id/requirements/:reqId', requireAuth, async (req: AuthRequest, res) => {
  const projectId = parsePositiveId(req.params['id'] ?? '');
  const reqId = parsePositiveId(req.params['reqId'] ?? '');
  if (!projectId || !reqId) {
    res.status(400).json({ error: 'Invalid identifier.' });
    return;
  }
  try {
    const dbUser = await resolveDbUser(req);
    const updated = await deleteProjectRequirement(dbUser.id, projectId, reqId);
    if (!updated) {
      res.status(404).json({ error: 'Project or requirement not found.' });
      return;
    }
    res.json({ project: updated });
  } catch (error) {
    console.error('Delete requirement error:', error);
    res.status(500).json({ error: 'Failed to remove requirement.' });
  }
});

// ---------- CLARIFICATION QUESTIONS ----------

const patchQuestionSchema = z.object({
  question: z.string().trim().min(5).max(500).optional(),
  priority: z.enum(['critical', 'important', 'optional']).optional(),
  resolved: z.boolean().optional(),
});

app.patch('/api/projects/:id/questions/:qId', requireAuth, async (req: AuthRequest, res) => {
  const projectId = parsePositiveId(req.params['id'] ?? '');
  const qId = parsePositiveId(req.params['qId'] ?? '');
  if (!projectId || !qId) {
    res.status(400).json({ error: 'Invalid identifier.' });
    return;
  }
  const parsed = patchQuestionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid question update.' });
    return;
  }
  try {
    const dbUser = await resolveDbUser(req);
    const updated = await updateProjectQuestion(dbUser.id, projectId, qId, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project: updated });
  } catch (error) {
    console.error('Update question error:', error);
    res.status(500).json({ error: 'Failed to update question.' });
  }
});

app.post(
  '/api/projects/:id/questions/regenerate',
  requireAuth,
  rateLimitAI,
  async (req: AuthRequest, res) => {
    const projectId = parsePositiveId(req.params['id'] ?? '');
    if (!projectId) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    try {
      const dbUser = await resolveDbUser(req);
      const project = await getUserProjectDetail(dbUser.id, projectId);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const regenerated = await regenerateQuestionsAI({
        projectName: project.projectName,
        clientName: project.clientName,
        originalRequest: project.originalRequest,
        requirements: project.requirements,
        brief: project.brief,
      });

      const updated = await replaceProjectQuestionsAndDraft(
        dbUser.id,
        projectId,
        regenerated.questions,
        regenerated.emailDraft,
      );
      res.json({ project: updated });
    } catch (error: unknown) {
      console.error('Regenerate questions error:', error);
      const message =
        error instanceof Error ? error.message : 'Failed to regenerate clarification questions.';
      res.status(502).json({ error: message });
    }
  },
);

// ---------- SCOPE CHANGE RADAR ----------

const scopeCompareSchema = z.object({
  revisionLabel: z.string().trim().min(2).max(100).default('Client Follow-Up'),
  updatedRequest: z
    .string()
    .trim()
    .min(10, 'Paste at least 10 characters of the updated client request.')
    .max(12000),
});

app.post(
  '/api/projects/:id/scope-compare',
  requireAuth,
  rateLimitAI,
  async (req: AuthRequest, res) => {
    const projectId = parsePositiveId(req.params['id'] ?? '');
    if (!projectId) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const parsed = scopeCompareSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid scope input.' });
      return;
    }
    try {
      const dbUser = await resolveDbUser(req);
      const project = await getUserProjectDetail(dbUser.id, projectId);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const comparison = await compareScopeRevisionAI({
        projectName: project.projectName,
        originalRequest: project.originalRequest,
        brief: project.brief,
        updatedRequest: parsed.data.updatedRequest,
      });

      const updated = await saveScopeRevision(dbUser.id, projectId, {
        revisionLabel: parsed.data.revisionLabel,
        originalVersion: project.originalRequest,
        updatedVersion: parsed.data.updatedRequest,
        changes: comparison,
      });

      res.status(201).json({ project: updated, comparison });
    } catch (error: unknown) {
      console.error('Scope compare error:', error);
      const message =
        error instanceof Error ? error.message : 'Failed to compare scope revision.';
      res.status(502).json({ error: message });
    }
  },
);

// ---------- VITE / STATIC SERVING ----------

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env['PORT'] || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`BriefReady server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
