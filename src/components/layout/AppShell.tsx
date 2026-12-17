import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FilePlus2,
  FileText,
  FlaskConical,
  LayoutDashboard,
  Menu,
  MessageSquareQuote,
  Moon,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import { useProjectStore } from '../../context/ProjectStoreContext';
import { AppPage } from '../../types/briefready';
import { calculateScopeReadiness } from '../../utils/scoring';

interface NavItem {
  id: AppPage;
  label: string;
  icon: React.FC<{ className?: string }>;
  badgeCount?: (proj: ReturnType<typeof useProjectStore>['activeProject']) => number | null;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new-project', label: 'New Project', icon: FilePlus2 },
  {
    id: 'workspace',
    label: 'Requirements',
    icon: FileText,
    badgeCount: (p) => p.requirements.length,
  },
  {
    id: 'clarifications',
    label: 'Clarification',
    icon: MessageSquareQuote,
    badgeCount: (p) => p.clarificationQuestions.filter((q) => q.status === 'open').length || null,
  },
  {
    id: 'risk-monitor',
    label: 'Risk Monitor',
    icon: AlertTriangle,
    badgeCount: (p) =>
      p.conflicts.filter((c) => c.status === 'open').length +
        p.scopeChanges.filter((s) => s.decision === 'pending').length || null,
  },
  { id: 'final-brief', label: 'Final Brief', icon: FileCheck2 },
  { id: 'connect', label: 'Client Portal', icon: MessageSquareQuote },
  { id: 'demos', label: 'Demo Workspace', icon: FlaskConical },
];

export const AppShell: React.FC<{ children: React.ReactNode; connectSpace:{title:string; role:string; revision:number}|null }> = ({ children, connectSpace }) => {
  const {
    projects,
    activeProject,
    activeProjectId,
    currentPage,
    theme,
    backendHealth,
    setCurrentPage,
    setActiveProjectId,
    toggleTheme,
  } = useProjectStore();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const inPortal = currentPage === 'connect';
  const readiness = calculateScopeReadiness(activeProject);
  const currentNav = NAV_ITEMS.find((n) => n.id === currentPage) ?? NAV_ITEMS[0];

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileOpen) {
        setMobileOpen(false);
      }
      if (e.altKey && e.key >= '1' && e.key <= '7') {
        const index = Number(e.key) - 1;
        if (NAV_ITEMS[index]) {
          e.preventDefault();
          setCurrentPage(NAV_ITEMS[index].id);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileOpen, setCurrentPage]);

  const handleSelectPage = (page: AppPage) => {
    setCurrentPage(page);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--ink)]">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Swiss Technical Sidebar */}
      <aside
        aria-label="Primary Workspace Navigation"
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[var(--border)] bg-[var(--bg)] transition-[transform,width] duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 w-[280px]' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-[72px]' : 'lg:w-[280px]'}`}
      >
        {/* Brand Row */}
        <div
          className={`flex items-center justify-between border-b border-[var(--border)] shrink-0 ${
            collapsed ? 'h-16 px-4' : 'px-7 pt-7 pb-6'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelectPage('dashboard')}
            className="flex items-center gap-2.5 text-left rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <span className="font-display font-bold text-lg tracking-tight text-[var(--ink)] whitespace-nowrap">
              {collapsed ? 'BR' : 'Brief Ready AI'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--panel)] transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)]"
            aria-label="Close navigation drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Project Selector inside Sidebar */}
        {inPortal && !collapsed && connectSpace && <div className="px-7 pt-6 pb-5">{connectSpace.title}</div>}
        {!inPortal && !collapsed && (
          <div className="px-7 pt-6 pb-5 border-b border-[var(--border)]">
            <label htmlFor="sidebar-project-select" className="swiss-label block mb-2">
              Project Selection
            </label>
            <select
              id="sidebar-project-select"
              value={activeProjectId}
              onChange={(e) => setActiveProjectId(e.target.value)}
              className="swiss-input px-2.5 py-2 text-xs font-medium cursor-pointer truncate"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id} className="bg-[var(--panel)] text-[var(--ink)]">
                  {p.name}
                </option>
              ))}
            </select>
            <div className="mt-3 flex items-center justify-between swiss-label tabular-nums">
              <span>Readiness</span>
              <span className="text-[var(--ink)] font-bold">
                {readiness.score} / 100
              </span>
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <nav className={`flex-1 overflow-y-auto ${collapsed ? 'px-3 py-4 space-y-2' : 'px-7 py-6 space-y-2.5'}`}>
          {!collapsed && <div className="swiss-label mb-3">Navigation</div>}
          {NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const isActive = currentPage === item.id;
            const count = !inPortal && item.badgeCount ? item.badgeCount(activeProject) : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                title={`${item.label} (Alt+${idx + 1})`}
                style={{ color: isActive ? 'var(--accent)' : undefined }}
                className={`w-full flex items-center justify-between gap-2.5 text-left rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  collapsed ? 'justify-center py-2.5 px-2' : 'px-3 py-2'
                } ${
                  isActive
                    ? 'font-semibold bg-[var(--panel)]'
                    : 'font-normal text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--panel)]/60'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && (
                    <span className="text-[14px] truncate whitespace-nowrap">{item.label}</span>
                  )}
                </span>
                {!collapsed && count !== null && (
                  <span className="font-mono text-[11px] tabular-nums shrink-0 opacity-75">
                    {String(count).padStart(2, '0')}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className={`${collapsed ? 'p-3' : 'px-7 py-6'} border-t border-[var(--border)] space-y-4 shrink-0`}>
          {!collapsed && (
            <div>
              <div className="swiss-label mb-1">System</div>
              <p className="font-mono text-xs text-[var(--ink)]">
                {!backendHealth.ok
                  ? 'Offline · In-Memory'
                  : backendHealth.geminiConfigured
                  ? backendHealth.model
                  : 'Deterministic Fallback'}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            className={`w-full flex items-center rounded-[10px] ${
              collapsed ? 'justify-center py-2' : 'justify-between py-2 px-3 border border-[var(--border)] hover:border-[var(--ink)]'
            } font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink)] transition-colors`}
          >
            <span className="flex items-center gap-2">
              {theme === 'light' ? (
                <Moon className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Sun className="w-3.5 h-3.5 shrink-0" />
              )}
              {!collapsed && (
                <span className="whitespace-nowrap">
                  {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
                </span>
              )}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Swiss Top Bar */}
        <header className="h-14 sticky top-0 z-30 flex items-center justify-between gap-6 px-5 sm:px-10 lg:px-14 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-sm shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[var(--border)] text-[var(--ink)] hover:border-[var(--ink)] shrink-0"
              aria-label="Open workspace navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2.5 min-w-0">
              <span className="swiss-label truncate max-w-[140px] sm:max-w-[260px]">
                {inPortal ? connectSpace?.title ?? 'BriefReady Connect' : activeProject.name}
              </span>
              <span className="swiss-label opacity-40" aria-hidden="true">
                /
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] font-bold text-[var(--ink)] whitespace-nowrap shrink-0">
                {currentNav.label}
              </span>
            </nav>
          </div>

          {!inPortal && <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectPage('new-project')}
              className="btn-swiss-primary"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start New Project</span>
            </button>
          </div>}
        </header>

        {/* Viewport */}
        <main className="flex-1 min-w-0 px-5 sm:px-10 lg:px-14 py-8 lg:py-10 max-w-[1440px] w-full mx-auto flex flex-col justify-between">
          <div>{children}</div>

          {/* Grounded Footer */}
          {inPortal && connectSpace && <footer className="mt-12 pt-5 border-t swiss-label">{connectSpace.role} · Revision {connectSpace.revision}</footer>}
          {!inPortal && <footer className="mt-12 pt-5 border-t border-[var(--border)] flex flex-wrap justify-between items-center gap-4">
            <div className="swiss-label">
              Baseline {activeProject.approvedBaseline?.version ?? 'v1.0-Draft'} · {activeProject.clientName}
            </div>
            <div className="flex items-center gap-6">
              <div className="swiss-label">Budget: {activeProject.finalBrief.budget}</div>
              <button
                type="button"
                onClick={() => handleSelectPage('final-brief')}
                className="font-mono text-[11px] uppercase tracking-[0.12em] font-bold text-[var(--ink)] hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
              >
                Final Brief →
              </button>
            </div>
          </footer>}
        </main>
      </div>
    </div>
  );
};
