import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  GitCompare,
  Mail,
  Radar,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { SAMPLE_CLIENT_REQUEST } from '../shared/types.ts';

interface LandingPageProps {
  isAuthenticated: boolean;
  onGetStarted: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

const CAPABILITIES = [
  {
    number: '01',
    title: 'Traffic Light Requirement Extraction',
    summary:
      'Separates every client statement into Confirmed (backed by exact verbatim quotes), Ambiguous (lacking measurable definition), and Missing (critical absent details).',
    icon: SlidersHorizontal,
    span: 'lg:col-span-2',
  },
  {
    number: '02',
    title: 'Context-Aware Ambiguity Detector',
    summary:
      'Flags subjective terms like "modern", "quickly", "reasonable", or "ASAP" directly inside the original message—unless explicitly defined elsewhere.',
    icon: Radar,
    span: 'lg:col-span-1',
  },
  {
    number: '03',
    title: 'Deterministic Risk & Clarity Score',
    summary:
      'Calculates an auditable 0–100 clarity score across 8 project dimensions using transparent rules—never a black-box guess.',
    icon: ShieldAlert,
    span: 'lg:col-span-1',
  },
  {
    number: '04',
    title: 'Editable TBC Brief & PDF Export',
    summary:
      'Generates a 12-section project brief where every unconfirmed item is explicitly marked "TO BE CONFIRMED". Edit inline and export a client-ready PDF.',
    icon: FileText,
    span: 'lg:col-span-2',
  },
  {
    number: '05',
    title: 'Client Question Studio',
    summary:
      'Drafts a polite clarification email with questions ranked into Critical (pre-quote), Important (pre-build), and Optional—never re-asking answered facts.',
    icon: Mail,
    span: 'lg:col-span-1',
  },
  {
    number: '06',
    title: 'Scope Change Radar & Readiness Gate',
    summary:
      'Diffs updated client messages side-by-side against your saved baseline and blocks quotation sign-off while mandatory fields remain unresolved.',
    icon: GitCompare,
    span: 'lg:col-span-2',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Paste Any Raw Request',
    detail:
      'Drop in messages from Email, WhatsApp, Slack, or Upwork exactly as the client wrote them.',
  },
  {
    step: '02',
    title: 'Audit Facts vs. Assumptions',
    detail:
      'BriefReady quotes verbatim evidence for every confirmed item and flags every missing or subjective phrase.',
  },
  {
    step: '03',
    title: 'Send Prioritized Questions',
    detail:
      'Copy a calm, structured clarification email sorted by what blocks quoting vs. what blocks build.',
  },
  {
    step: '04',
    title: 'Pass the Readiness Gate & Export',
    detail:
      'Resolve mandatory fields, export a signed-off TBC PDF brief, and monitor future messages for scope drift.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Does BriefReady ever invent missing timelines, budgets, or deliverables?',
    a: 'No. BriefReady enforces a strict evidence layer: any confirmed requirement must quote verbatim supporting text from the original request. Anything not stated is marked Missing or "TO BE CONFIRMED".',
  },
  {
    q: 'How is the Clarity Score calculated?',
    a: 'Using deterministic, transparent rules across eight dimensions—timeline, budget, deliverables, content ownership, technical stack, dependencies, acceptance criteria, and language precision. You can inspect every point earned or deducted.',
  },
  {
    q: 'What if a client uses a word like "fast" but actually defines it?',
    a: 'The Ambiguity Detector is context-aware. If the client writes "fast—under 1.5s load time on 4G", it recognizes the measurable definition instead of blindly flagging the word.',
  },
  {
    q: 'Can I save and compare revised client messages later?',
    a: 'Yes. Every analyzed project, edit, clarification question, and scope revision is stored privately in your account database. Paste a new message into Scope Change Radar anytime for a side-by-side diff.',
  },
];

export function LandingPage({ isAuthenticated, onGetStarted, onOpenAuth }: LandingPageProps) {
  const [previewTab, setPreviewTab] = useState<'before' | 'after'>('after');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [prismImgFailed, setPrismImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#050814] text-slate-100">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#050814]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6 lg:px-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            BriefReady
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            <a
              href="#capabilities"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#how-it-works"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#live-example"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Before &amp; After
            </a>
            <a
              href="#pricing"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            <a
              href="#faq"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              FAQ
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Open Workspace' : 'Get Started'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-800/70">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(6,182,212,0.14),transparent_70%),radial-gradient(ellipse_45%_40%_at_85%_20%,rgba(124,58,237,0.12),transparent_70%)]"
          />
          <div className="relative mx-auto max-w-7xl px-6 py-20 lg:px-8 lg:py-24">
            <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
              <div className="flex flex-col justify-center lg:col-span-6">
                <p className="text-sm font-medium text-cyan-400 tracking-wide">
                  Don&apos;t Assume. Ask. Then Execute.
                </p>
                <h1 className="mt-4 font-display text-[clamp(2.35rem,4.2vw,3.75rem)] font-bold leading-[1.08] tracking-tight text-white">
                  Your Client&apos;s Brief. Your Clarity.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
                  Turn vague project requests into clear, actionable, risk-free project briefs.
                  BriefReady audits client messages for verbatim facts, flags subjective traps, and
                  marks every unconfirmed detail as TO BE CONFIRMED before you quote.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onGetStarted}
                    className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isAuthenticated ? 'Go to Dashboard' : 'Get Started Free'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <a
                    href="#how-it-works"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-6 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    See How It Works
                  </a>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
                  <span>Zero fabricated assumptions</span>
                  <span aria-hidden="true">·</span>
                  <span>Deterministic clarity scoring</span>
                  <span aria-hidden="true">·</span>
                  <span>PDF TBC brief export</span>
                </div>
              </div>

              {/* Hero Right Visual — Bespoke Studio Asset + Structured Clarity Overlay */}
              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[360px] overflow-hidden rounded-xl border border-slate-800 bg-[#0B1120]">
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/briefready_studio_workspace_1797261099971.jpg"
                      alt="Architectural dark drafting workspace representing structured project brief analysis"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="h-full w-full object-cover opacity-75"
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-slate-900 via-[#0B1120] to-cyan-950/40" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050814] via-[#050814]/65 to-[#050814]/20" />

                  <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7">
                    <div className="rounded-lg border border-slate-700/80 bg-[#070C1B]/90 p-5 backdrop-blur-md">
                      <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
                        <span className="text-xs font-semibold text-slate-200">
                          Sample E-Commerce Audit
                        </span>
                        <span className="font-mono text-xs text-amber-400 tabular-nums">
                          Clarity 26 / 100 · High Uncertainty
                        </span>
                      </div>
                      <div className="mt-4 grid grid-cols-3 gap-4 text-left">
                        <div>
                          <p className="text-xs text-emerald-400 font-medium">Confirmed</p>
                          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                            3
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">Evidence-backed</p>
                        </div>
                        <div>
                          <p className="text-xs text-amber-400 font-medium">Ambiguous</p>
                          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                            4
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">Subjective terms</p>
                        </div>
                        <div>
                          <p className="text-xs text-rose-400 font-medium">Missing</p>
                          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                            8
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">Marked TBC</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-width 4-column proof strip below hero split */}
            <div className="mt-12 grid grid-cols-2 gap-6 border-t border-slate-800/80 pt-8 lg:grid-cols-4">
              <div>
                <p className="font-mono text-2xl font-semibold text-white tabular-nums">13</p>
                <p className="mt-1 text-sm text-slate-400">
                  Requirement dimensions audited per client message
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-white tabular-nums">100%</p>
                <p className="mt-1 text-sm text-slate-400">
                  Confirmed items require verbatim quote evidence
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-white tabular-nums">12</p>
                <p className="mt-1 text-sm text-slate-400">
                  Structured TBC brief sections exported to PDF
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-white tabular-nums">0</p>
                <p className="mt-1 text-sm text-slate-400">
                  Assumed budgets, dates, or page counts invented
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities — Asymmetric Bento Grid */}
        <section id="capabilities" className="border-b border-slate-800/70 py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-cyan-400">Core Intelligence</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Built on one principle: AI that knows what it doesn&apos;t know.
              </h2>
              <p className="mt-3 text-base text-slate-400">
                Every workspace module protects freelancers and small agencies from quoting blind,
                underpricing hidden complexity, and absorbing unpaid revisions.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-3">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.number}
                    className={`${cap.span} rounded-xl border border-slate-800 bg-[#0A1022] p-6 hover:border-slate-700 transition-colors`}
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                      <span>{cap.number}</span>
                      <Icon className="h-4 w-4 text-cyan-400" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-semibold text-white">
                      {cap.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">{cap.summary}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Interactive Before & After Analysis */}
        <section id="live-example" className="border-b border-slate-800/70 bg-[#070B18] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-violet-400">Before &amp; After Intelligence</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  See what a two-sentence client message is really hiding.
                </h2>
              </div>

              <div className="inline-flex rounded-lg border border-slate-800 bg-[#050814] p-1 self-start">
                <button
                  type="button"
                  onClick={() => setPreviewTab('before')}
                  className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    previewTab === 'before'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Before: Raw Message
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('after')}
                  className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    previewTab === 'after'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  After: BriefReady Audit
                </button>
              </div>
            </div>

            <motion.div
              key={previewTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className="mt-10 rounded-xl border border-slate-800 bg-[#0B1120] p-6 sm:p-8"
            >
              {previewTab === 'before' ? (
                <div className="max-w-3xl">
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span>Incoming Client Message</span>
                    <span aria-hidden="true">·</span>
                    <span>Channel: Email / Upwork</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {SAMPLE_CLIENT_REQUEST.length} characters
                    </span>
                  </div>
                  <blockquote className="mt-5 rounded-lg border border-slate-800 bg-[#050814] p-6 font-mono text-base leading-relaxed text-slate-200">
                    &ldquo;{SAMPLE_CLIENT_REQUEST}&rdquo;
                  </blockquote>
                  <p className="mt-5 text-sm text-slate-400">
                    Quoting directly from this message exposes you to undefined deadlines,
                    unbounded page and product counts, missing payment gateway decisions, and
                    unpaid copywriting or asset creation.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                  {/* Green Zone */}
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/15 p-5">
                    <div className="flex items-center justify-between border-b border-emerald-500/20 pb-3">
                      <h3 className="font-display text-sm font-semibold text-emerald-300">
                        Green Zone — Confirmed
                      </h3>
                      <span className="font-mono text-xs text-emerald-400 tabular-nums">3 items</span>
                    </div>
                    <ul className="mt-4 space-y-3 text-sm">
                      <li>
                        <p className="font-medium text-white">E-commerce website</p>
                        <p className="mt-0.5 font-mono text-xs text-slate-400">
                          Evidence: &ldquo;e-commerce website&rdquo;
                        </p>
                      </li>
                      <li>
                        <p className="font-medium text-white">Payment functionality required</p>
                        <p className="mt-0.5 font-mono text-xs text-slate-400">
                          Evidence: &ldquo;payment options&rdquo;
                        </p>
                      </li>
                      <li>
                        <p className="font-medium text-white">Admin panel required</p>
                        <p className="mt-0.5 font-mono text-xs text-slate-400">
                          Evidence: &ldquo;an admin panel&rdquo;
                        </p>
                      </li>
                    </ul>
                  </div>

                  {/* Yellow Zone */}
                  <div className="rounded-lg border border-amber-500/30 bg-amber-950/15 p-5">
                    <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
                      <h3 className="font-display text-sm font-semibold text-amber-300">
                        Yellow Zone — Ambiguous
                      </h3>
                      <span className="font-mono text-xs text-amber-400 tabular-nums">4 items</span>
                    </div>
                    <ul className="mt-4 space-y-3 text-sm">
                      <li>
                        <p className="font-medium text-white">&ldquo;Modern&rdquo; &amp; &ldquo;Good design&rdquo;</p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Subjective aesthetic with no brand kit or reference sites.
                        </p>
                      </li>
                      <li>
                        <p className="font-medium text-white">&ldquo;Quickly&rdquo; &amp; &ldquo;ASAP&rdquo;</p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Signals urgency without an actual calendar target.
                        </p>
                      </li>
                      <li>
                        <p className="font-medium text-white">&ldquo;Reasonable budget&rdquo;</p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          No numeric bracket; expectations could differ by 5x.
                        </p>
                      </li>
                    </ul>
                  </div>

                  {/* Red Zone */}
                  <div className="rounded-lg border border-rose-500/30 bg-rose-950/15 p-5">
                    <div className="flex items-center justify-between border-b border-rose-500/20 pb-3">
                      <h3 className="font-display text-sm font-semibold text-rose-300">
                        Red Zone — Missing (TBC)
                      </h3>
                      <span className="font-mono text-xs text-rose-400 tabular-nums">8 items</span>
                    </div>
                    <ul className="mt-4 space-y-1.5 text-sm text-slate-300">
                      <li>· Exact deadline &amp; launch milestones</li>
                      <li>· Numeric budget amount &amp; currency</li>
                      <li>· Number of pages &amp; product catalog size</li>
                      <li>· Preferred payment gateway (Stripe / PayPal)</li>
                      <li>· Content &amp; product photo responsibilities</li>
                      <li>· Hosting, domain &amp; acceptance criteria</li>
                    </ul>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-b border-slate-800/70 py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="relative h-full min-h-[340px] overflow-hidden rounded-xl border border-slate-800 bg-[#0A1022]">
                  {!prismImgFailed ? (
                    <img
                      src="/src/assets/images/clarity_prism_architecture_1797261100599.jpg"
                      alt="Layered smoked glass architectural planes symbolizing clarity separation"
                      referrerPolicy="no-referrer"
                      onError={() => setPrismImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-tr from-[#0A1022] via-slate-900 to-violet-950/40" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050814] via-transparent to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6">
                    <p className="text-xs font-medium text-cyan-400">
                      For Freelancers, Designers, Developers &amp; Agencies
                    </p>
                    <p className="mt-1 font-display text-lg font-semibold text-white">
                      Stop losing hours to misaligned scopes and unpaid revisions.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-center lg:col-span-7">
                <p className="text-sm font-medium text-cyan-400">Workflow Architecture</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  From chaotic inbox message to quote-ready brief in four steps.
                </h2>

                <div className="mt-8 divide-y divide-slate-800/80 border-t border-b border-slate-800/80">
                  {WORKFLOW_STEPS.map((item) => (
                    <div key={item.step} className="flex gap-5 py-5">
                      <span className="font-mono text-sm font-semibold text-cyan-400 tabular-nums pt-0.5">
                        {item.step}
                      </span>
                      <div>
                        <h3 className="font-display text-base font-semibold text-white">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-sm text-slate-400 leading-relaxed">{item.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="border-b border-slate-800/70 bg-[#070B18] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-cyan-400">Transparent Pricing</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Built for solo builders and growing client studios.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Free Plan */}
              <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1120] p-8">
                <div>
                  <p className="text-sm font-medium text-slate-400">For solo freelancers</p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-white">Free</h3>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-mono text-4xl font-bold text-white tabular-nums">$0</span>
                    <span className="text-sm text-slate-400">/ month</span>
                  </div>
                  <ul className="mt-6 space-y-3 border-t border-slate-800 pt-6 text-sm text-slate-300">
                    <li className="flex items-center gap-3">
                      <Check className="h-4 w-4 text-cyan-400 shrink-0" />
                      <span>Up to 5 saved project briefs per month</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <Check className="h-4 w-4 text-cyan-400 shrink-0" />
                      <span>Full Traffic Light Extraction &amp; Ambiguity Detector</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <Check className="h-4 w-4 text-cyan-400 shrink-0" />
                      <span>Deterministic Clarity Score &amp; Readiness Gate</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <Check className="h-4 w-4 text-cyan-400 shrink-0" />
                      <span>Client Question Studio &amp; TBC PDF export</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => (isAuthenticated ? onGetStarted() : onOpenAuth('register'))}
                  className="mt-8 w-full rounded-lg border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:border-slate-500 transition-colors cursor-pointer"
                >
                  Start Free Workspace
                </button>
              </div>

              {/* Pro Plan */}
              <div className="flex flex-col justify-between rounded-xl border border-cyan-500/40 bg-[#0B1328] p-8">
                <div>
                  <p className="text-sm font-medium text-cyan-400">
                    For active consultants &amp; small agencies
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-white">Pro</h3>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-mono text-4xl font-bold text-white tabular-nums">$29</span>
                    <span className="text-sm text-slate-400">/ month</span>
                  </div>
                  <ul className="mt-6 space-y-3 border-t border-slate-800 pt-6 text-sm text-slate-200">
                    <li className="flex items-center gap-3">
                      <Check className="h-4 w-4 text-cyan-400 shrink-0" />
                      <span>Unlimited analyzed projects &amp; persistent revision history</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <Check className="h-4 w-4 text-cyan-400 shrink-0" />
                      <span>Unlimited Scope Change Radar comparisons</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <Check className="h-4 w-4 text-cyan-400 shrink-0" />
                      <span>Custom ambiguity vocabulary &amp; agency readiness gates</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <Check className="h-4 w-4 text-cyan-400 shrink-0" />
                      <span>Priority AI question regeneration &amp; white-label PDF briefs</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => (isAuthenticated ? onGetStarted() : onOpenAuth('register'))}
                  className="mt-8 w-full rounded-lg bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer"
                >
                  Launch Pro Trial
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="border-b border-slate-800/70 py-20 lg:py-24">
          <div className="mx-auto max-w-3xl px-6 lg:px-8">
            <p className="text-sm font-medium text-cyan-400">Frequently Asked Questions</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
              Clarity about how BriefReady works.
            </h2>

            <div className="mt-8 divide-y divide-slate-800 border-t border-b border-slate-800">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="py-5">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="font-display text-base font-semibold text-white">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-cyan-400' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-sm leading-relaxed text-slate-400">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#040711] py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center lg:px-8">
          <div>
            <p className="font-display text-base font-bold text-white">BriefReady</p>
            <p className="mt-1 text-xs text-slate-500">
              Don&apos;t Assume. Ask. Then Execute.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <a href="#capabilities" className="hover:text-white transition-colors">
              Capabilities
            </a>
            <a href="#live-example" className="hover:text-white transition-colors">
              Example
            </a>
            <a href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Sign In
            </button>
            <span className="text-slate-600">© {new Date().getFullYear()} BriefReady</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
