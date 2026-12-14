import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull().default(''),
    passwordHash: text('password_hash'),
    resetTokenHash: text('reset_token_hash'),
    resetTokenExpires: timestamp('reset_token_expires'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('users_email_idx').on(table.email)],
);

export const projects = pgTable(
  'projects',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    projectName: text('project_name').notNull(),
    clientName: text('client_name').notNull().default(''),
    sourceChannel: text('source_channel').notNull().default('Email'),
    originalRequest: text('original_request').notNull(),
    overallStatus: text('overall_status').notNull().default('needs_clarification'),
    mandatoryFieldsJson: jsonb('mandatory_fields_json').notNull(),
    briefJson: jsonb('brief_json').notNull(),
    customAmbiguityTermsJson: jsonb('custom_ambiguity_terms_json').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('projects_user_id_idx').on(table.userId),
    index('projects_updated_at_idx').on(table.updatedAt),
  ],
);

export const requirements = pgTable(
  'requirements',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull().default('Functional Requirements'),
    requirementName: text('requirement_name').notNull(),
    description: text('description').notNull(),
    status: text('status').notNull(), // 'confirmed' | 'ambiguous' | 'missing'
    evidence: text('evidence').notNull().default(''),
    explanation: text('explanation').notNull().default(''),
    confidence: text('confidence').notNull().default('medium'), // 'high' | 'medium' | 'low'
    resolved: boolean('resolved').notNull().default(false),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('requirements_project_id_idx').on(table.projectId)],
);

export const analysisResults = pgTable(
  'analysis_results',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    clarityScore: integer('clarity_score').notNull(),
    riskLevel: text('risk_level').notNull(), // 'low' | 'medium' | 'high' | 'critical'
    analysisJson: jsonb('analysis_json').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('analysis_results_project_id_idx').on(table.projectId)],
);

export const clarificationQuestions = pgTable(
  'clarification_questions',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    question: text('question').notNull(),
    rationale: text('rationale').notNull().default(''),
    priority: text('priority').notNull(), // 'critical' | 'important' | 'optional'
    resolved: boolean('resolved').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('clarification_questions_project_id_idx').on(table.projectId)],
);

export const scopeRevisions = pgTable(
  'scope_revisions',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    revisionLabel: text('revision_label').notNull().default('Client Update'),
    originalVersion: text('original_version').notNull(),
    updatedVersion: text('updated_version').notNull(),
    changesJson: jsonb('changes_json').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('scope_revisions_project_id_idx').on(table.projectId)],
);

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  owner: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
  requirements: many(requirements),
  analysisResults: many(analysisResults),
  clarificationQuestions: many(clarificationQuestions),
  scopeRevisions: many(scopeRevisions),
}));

export const requirementsRelations = relations(requirements, ({ one }) => ({
  project: one(projects, {
    fields: [requirements.projectId],
    references: [projects.id],
  }),
}));

export const analysisResultsRelations = relations(analysisResults, ({ one }) => ({
  project: one(projects, {
    fields: [analysisResults.projectId],
    references: [projects.id],
  }),
}));

export const clarificationQuestionsRelations = relations(clarificationQuestions, ({ one }) => ({
  project: one(projects, {
    fields: [clarificationQuestions.projectId],
    references: [projects.id],
  }),
}));

export const scopeRevisionsRelations = relations(scopeRevisions, ({ one }) => ({
  project: one(projects, {
    fields: [scopeRevisions.projectId],
    references: [projects.id],
  }),
}));
