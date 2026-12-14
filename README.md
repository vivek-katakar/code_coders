# BriefReady — Project Clarity & Risk Intelligence

> **"Don't Assume. Ask. Then Execute."**  
> *AI that knows what it doesn't know.*

BriefReady is a full-stack SaaS web application built for freelancers, developers, designers, copywriters, and small agencies. Paste vague client inquiries from Email, WhatsApp, Slack, or Upwork to extract verbatim confirmed requirements, highlight subjective ambiguities, calculate a transparent deterministic clarity score, generate editable **TO BE CONFIRMED (TBC)** briefs with PDF export, compose prioritized clarification emails, and track scope drift over time.

---

## Key Capabilities

- **Traffic Light Requirement Extraction**: Separates client statements into **Green (Confirmed with verbatim quote evidence)**, **Yellow (Ambiguous)**, and **Red (Missing)** across 13 requirement dimensions.
- **Context-Aware Ambiguity Detector**: Highlights subjective phrases (`modern`, `quickly`, `reasonable`, `ASAP`, etc.) directly inside the original client message and supports customizable vocabulary watchlists.
- **Deterministic Clarity Score & Risk Intelligence**: Transparent 8-dimension scoring formula (0–100) with explicit points earned/deducted, risk severity levels, and recommended clarification actions.
- **Project Readiness Gate**: Configurable mandatory quotation criteria that strictly prevent approving a project for quotation while mandatory fields or critical questions remain unresolved.
- **Editable 12-Section TBC Brief & PDF Export**: Marks unresolved sections `TO BE CONFIRMED`, saves changes to PostgreSQL, and exports a structured multi-page PDF via `jsPDF`.
- **Client Question Studio**: Ranks questions into Critical (pre-quote), Important (pre-build), and Optional, supports live AI regeneration while avoiding already-confirmed facts, and provides an editable email composer with one-click copy.
- **Scope Change Radar**: Compares updated client requests side-by-side against your saved baseline, flags potential scope changes neutrally, and stores revision history in PostgreSQL.

---

## Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts, Motion, jsPDF
- **Backend**: Express + Vite (`server.ts`) with Zod request/response validation and per-user AI rate limiting
- **AI Engine**: Server-side `@google/genai` (`gemini-4-hydrogen`) with strict 12-rule system instruction layer, structured JSON schema enforcement, and deterministic evidence verification
- **Database**: Cloud SQL for PostgreSQL managed via Drizzle ORM (`users`, `projects`, `requirements`, `analysis_results`, `clarification_questions`, `scope_revisions`) with strict user-level ownership enforcement on every route
- **Authentication**: Firebase Authentication (Google Sign-In verified via `firebase-admin`) plus PostgreSQL-backed Email/Password registration, login, and password recovery

---

## Environment Setup

Copy `.env.example` and configure the following environment variables (automatically injected when running in AI Studio / Cloud Run with Cloud SQL enabled):

```bash
GEMINI_API_KEY="your-gemini-api-key"
APP_URL="http://localhost:3000"
SQL_HOST="/app/cloudsql/<project>:<region>:<instance>"
SQL_USER="your-db-user"
SQL_PASSWORD="your-db-password"
SQL_DB_NAME="cloud_sql_development_database"
SQL_ADMIN_USER="your-admin-user"
SQL_ADMIN_PASSWORD="your-admin-password"
```

---

## Local Development & Deployment

```bash
# Install dependencies
npm install

# Push PostgreSQL schema via Drizzle
npx drizzle-kit push --config=src/db/drizzle.config.ts --force

# Start full-stack Express + Vite dev server on port 3000
npm run dev

# Build production client bundle & start server
npm run build
NODE_ENV=production npm start
```
