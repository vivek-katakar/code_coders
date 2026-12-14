import React, { useState } from 'react';
import {
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  X,
} from 'lucide-react';
import type { AuthUser, ProjectSummary } from '../shared/types.ts';

export type WorkspaceRoute = 'dashboard' | 'new' | 'project';

interface AppShellProps {
  user: AuthUser;
  route: WorkspaceRoute;
  projects: ProjectSummary[];
  activeProjectId: number | null;
  onNavigate: (route: WorkspaceRoute) => void;
  onSelectProject: (projectId: number) => void;
  onGoLanding: () => void;
  onLogout: () => Promise<void>;
  children: React.ReactNode;
}

export function AppShell({
  user,
  route,
  projects,
  activeProjectId,
  onNavigate,
  onSelectProject,
  onGoLanding,
  onLogout,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <button
            type="button"
            onClick={onGoLanding}
            className="font-display text-lg font-bold tracking-tight text-white hover:text-cyan-300 transition-colors cursor-pointer"
          >
            BriefReady
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="text-slate-400 hover:text-white lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1 p-3">
          <button
            type="button"
            onClick={() => {
              onNavigate('dashboard');
              setMobileMenuOpen(false);
            }}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
              route === 'dashboard'
                ? 'bg-cyan-500/15 text-cyan-300'
                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigate('new');
              setMobileMenuOpen(false);
            }}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
              route === 'new'
                ? 'bg-cyan-500/15 text-cyan-300'
                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <PlusCircle className="h-4 w-4 shrink-0" />
            <span>New Analysis</span>
          </button>
        </nav>

        {/* Recent Saved Projects Quick Switcher */}
        <div className="mt-4 border-t border-slate-800/80 px-4 pt-4">
          <p className="text-xs font-medium text-slate-500">Recent Briefs</p>
          {projects.length === 0 ? (
            <p className="mt-3 text-xs text-slate-600">No saved briefs yet</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {projects.slice(0, 7).map((proj) => {
                const isSelected = route === 'project' && activeProjectId === proj.id;
                return (
                  <li key={proj.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProject(proj.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-slate-800 text-white font-semibold'
                          : 'text-slate-400 hover:bg-slate-900/80 hover:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FolderKanban className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        <span className="truncate">{proj.projectName}</span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                        {proj.clarityScore}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* User Account Footer */}
      <div className="border-t border-slate-800/80 p-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{user.fullName}</p>
          <p className="truncate text-xs text-slate-500">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 bg-[#050814] px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#050814] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col border-r border-slate-800/80 bg-[#070B18]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[85vw] border-r border-slate-800 bg-[#070B18]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-800/80 bg-[#050814]/95 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="text-slate-300 hover:text-white cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-base font-bold text-white">BriefReady</span>
          <button
            type="button"
            onClick={() => onNavigate('new')}
            className="text-xs font-semibold text-cyan-400 cursor-pointer"
          >
            Analyze
          </button>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
