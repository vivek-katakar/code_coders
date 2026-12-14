import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { AppShell, type WorkspaceRoute } from './components/AppShell.tsx';
import { DashboardHome } from './components/DashboardHome.tsx';
import { NewAnalysisWorkspace } from './components/NewAnalysisWorkspace.tsx';
import { ProjectWorkspace } from './components/ProjectWorkspace.tsx';
import { projectsApi } from './lib/api.ts';
import type {
  MandatoryFieldKey,
  ProjectDetail,
  ProjectSummary,
  RequirementItem,
  TbcBrief,
} from './shared/types.ts';

type TopView = 'landing' | 'auth' | 'app';

function BriefReadyInner() {
  const { user, loading: authLoading, logout } = useAuth();
  const [view, setView] = useState<TopView>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [route, setRoute] = useState<WorkspaceRoute>('dashboard');

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [activeProject, setActiveProject] = useState<ProjectDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoadingProjects(true);
    setBannerError(null);
    try {
      const res = await projectsApi.list();
      setProjects(res.projects);
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : 'Unable to load your saved briefs.');
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    if (user && view === 'app') {
      loadProjects();
    }
  }, [user, view, loadProjects]);

  useEffect(() => {
    if (!authLoading && !user && view === 'app') {
      setView('auth');
    }
  }, [authLoading, user, view]);

  const handleOpenProject = useCallback(async (projectId: number) => {
    setBannerError(null);
    setLoadingDetail(true);
    setRoute('project');
    try {
      const res = await projectsApi.get(projectId);
      setActiveProject(res.project);
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : 'Failed to open project.');
      setRoute('dashboard');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const syncProjectSummary = useCallback((detail: ProjectDetail) => {
    setActiveProject(detail);
    setProjects((prev) => {
      const confirmedCount = detail.requirements.filter((r) => r.status === 'confirmed').length;
      const ambiguousCount = detail.requirements.filter(
        (r) => r.status === 'ambiguous' && !r.resolved,
      ).length;
      const missingCount = detail.requirements.filter(
        (r) => r.status === 'missing' && !r.resolved,
      ).length;
      const unresolvedQuestionsCount = detail.questions.filter((q) => !q.resolved).length;

      const summary: ProjectSummary = {
        id: detail.id,
        projectName: detail.projectName,
        clientName: detail.clientName,
        sourceChannel: detail.sourceChannel,
        overallStatus: detail.overallStatus,
        clarityScore: detail.analysis.clarityScore,
        riskLevel: detail.analysis.riskLevel,
        confirmedCount,
        ambiguousCount,
        missingCount,
        unresolvedQuestionsCount,
        revisionCount: detail.scopeRevisions.length,
        createdAt: detail.createdAt,
        updatedAt: detail.updatedAt,
      };
      const exists = prev.some((p) => p.id === detail.id);
      return exists
        ? prev.map((p) => (p.id === detail.id ? summary : p))
        : [summary, ...prev];
    });
  }, []);

  const handleDeleteProject = async (projectId: number) => {
    setBannerError(null);
    try {
      await projectsApi.remove(projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      if (activeProject?.id === projectId) {
        setActiveProject(null);
        setRoute('dashboard');
      }
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : 'Failed to delete project.');
    }
  };

  const withMutation = async (fn: () => Promise<{ project: ProjectDetail }>) => {
    setSaving(true);
    setBannerError(null);
    try {
      const res = await fn();
      syncProjectSummary(res.project);
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : 'Unable to save changes.');
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setProjects([]);
    setActiveProject(null);
    setView('landing');
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050814] text-slate-300">
        <div className="flex items-center gap-3 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
          <span>Loading BriefReady…</span>
        </div>
      </div>
    );
  }

  if (view === 'landing') {
    return (
      <LandingPage
        isAuthenticated={Boolean(user)}
        onGetStarted={() => {
          if (user) {
            setView('app');
            setRoute('dashboard');
          } else {
            setAuthMode('register');
            setView('auth');
          }
        }}
        onOpenAuth={(mode) => {
          if (user) {
            setView('app');
            setRoute('dashboard');
          } else {
            setAuthMode(mode);
            setView('auth');
          }
        }}
      />
    );
  }

  if (view === 'auth' || !user) {
    return (
      <AuthModal
        initialMode={authMode}
        onBackToLanding={() => setView('landing')}
        onSuccess={() => {
          setView('app');
          setRoute('dashboard');
        }}
      />
    );
  }

  return (
    <AppShell
      user={user}
      route={route}
      projects={projects}
      activeProjectId={activeProject?.id ?? null}
      onNavigate={(nextRoute) => {
        setBannerError(null);
        setRoute(nextRoute);
        if (nextRoute === 'dashboard') {
          loadProjects();
        }
      }}
      onSelectProject={handleOpenProject}
      onGoLanding={() => setView('landing')}
      onLogout={handleLogout}
    >
      {bannerError && (
        <div
          role="alert"
          className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200"
        >
          <span>{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="text-rose-300 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {route === 'dashboard' && (
        <DashboardHome
          projects={projects}
          loading={loadingProjects}
          onNewAnalysis={() => setRoute('new')}
          onOpenProject={handleOpenProject}
          onDeleteProject={handleDeleteProject}
        />
      )}

      {route === 'new' && (
        <NewAnalysisWorkspace
          onAnalysisComplete={(created) => {
            syncProjectSummary(created);
            setRoute('project');
          }}
        />
      )}

      {route === 'project' &&
        (loadingDetail || !activeProject ? (
          <div className="flex items-center justify-center py-24 text-sm text-slate-400">
            <Loader2 className="mr-3 h-5 w-5 animate-spin text-cyan-400" />
            Loading project intelligence…
          </div>
        ) : (
          <ProjectWorkspace
            project={activeProject}
            saving={saving}
            onBack={() => {
              setRoute('dashboard');
              loadProjects();
            }}
            onUpdateProject={(patch: {
              projectName?: string;
              clientName?: string;
              brief?: TbcBrief;
              mandatoryFields?: MandatoryFieldKey[];
              customAmbiguityTerms?: string[];
            }) => withMutation(() => projectsApi.update(activeProject.id, patch))}
            onAddRequirement={(req: Omit<RequirementItem, 'id'>) =>
              withMutation(() => projectsApi.addRequirement(activeProject.id, req))
            }
            onUpdateRequirement={(reqId, patch) =>
              withMutation(() => projectsApi.updateRequirement(activeProject.id, reqId, patch))
            }
            onDeleteRequirement={(reqId) =>
              withMutation(() => projectsApi.deleteRequirement(activeProject.id, reqId))
            }
            onToggleQuestion={(questionId, resolved) =>
              withMutation(() =>
                projectsApi.updateQuestion(activeProject.id, questionId, { resolved }),
              )
            }
            onRegenerateQuestions={() =>
              withMutation(() => projectsApi.regenerateQuestions(activeProject.id))
            }
            onCompareScope={(payload) =>
              withMutation(() => projectsApi.compareScope(activeProject.id, payload))
            }
          />
        ))}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BriefReadyInner />
    </AuthProvider>
  );
}
