import React, { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { AppShell } from './components/AppShell';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { TasksListView } from './components/TasksListView';
import { KanbanView } from './components/KanbanView';
import { TaskDetailView } from './components/TaskDetailView';
import { TaskFormView } from './components/TaskFormView';
import { TeamView } from './components/TeamView';
import { ReportsView } from './components/ReportsView';
import { TimesheetExtractorView } from './components/TimesheetExtractorView';
import { AnalyticsView } from './components/AnalyticsView';
import { NotificationsView } from './components/NotificationsView';
import { ActivityView } from './components/ActivityView';
import { SettingsView } from './components/SettingsView';
import { PrivacyPolicyView, TermsOfServiceView } from './components/LegalViews';
import type { AppRoute } from './types';

function parsePathToRoute(pathname: string): { route: AppRoute; taskId: string | null } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/privacy-policy' || clean === '/privacy-policy.html') {
    return { route: 'privacy-policy', taskId: null };
  }
  if (clean === '/terms-of-service' || clean === '/terms-of-service.html') {
    return { route: 'terms-of-service', taskId: null };
  }
  if (clean === '/login') return { route: 'login', taskId: null };
  if (clean === '/my-tasks') return { route: 'my-tasks', taskId: null };
  if (clean === '/all-tasks') return { route: 'all-tasks', taskId: null };
  if (clean === '/kanban') return { route: 'kanban', taskId: null };
  if (clean === '/tasks/new') return { route: 'task-form', taskId: null };
  if (clean.startsWith('/tasks/')) {
    const id = clean.slice('/tasks/'.length);
    return { route: 'task-detail', taskId: id || null };
  }
  if (clean === '/team') return { route: 'team', taskId: null };
  if (clean === '/reports') return { route: 'reports', taskId: null };
  if (clean === '/extractor') return { route: 'extractor', taskId: null };
  if (clean === '/analytics') return { route: 'analytics', taskId: null };
  if (clean === '/notifications') return { route: 'notifications', taskId: null };
  if (clean === '/activity') return { route: 'activity', taskId: null };
  if (clean === '/settings') return { route: 'settings', taskId: null };
  return { route: 'dashboard', taskId: null };
}

function routeToPath(route: AppRoute, taskId?: string | null): string {
  switch (route) {
    case 'login':
      return '/login';
    case 'dashboard':
      return '/';
    case 'my-tasks':
      return '/my-tasks';
    case 'all-tasks':
      return '/all-tasks';
    case 'kanban':
      return '/kanban';
    case 'task-detail':
      return taskId ? `/tasks/${encodeURIComponent(taskId)}` : '/my-tasks';
    case 'task-form':
      return '/tasks/new';
    case 'team':
      return '/team';
    case 'reports':
      return '/reports';
    case 'extractor':
      return '/extractor';
    case 'analytics':
      return '/analytics';
    case 'notifications':
      return '/notifications';
    case 'activity':
      return '/activity';
    case 'settings':
      return '/settings';
    case 'privacy-policy':
      return '/privacy-policy';
    case 'terms-of-service':
      return '/terms-of-service';
  }
}

function RouterContent() {
  const { authReady, currentUser, isAdmin } = useWorkspace();
  const initial = parsePathToRoute(window.location.pathname);

  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(initial.taskId);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  const navigate = useCallback((nextRoute: AppRoute, taskId?: string) => {
    setRoute(nextRoute);
    if (nextRoute === 'task-detail') {
      setSelectedTaskId(taskId || null);
      setEditingTaskId(null);
    } else if (nextRoute === 'task-form') {
      setEditingTaskId(taskId || null);
    } else {
      setEditingTaskId(null);
    }

    const nextPath = routeToPath(nextRoute, taskId);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ route: nextRoute, taskId }, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleEditTask = useCallback(
    (taskId: string) => {
      setEditingTaskId(taskId);
      setRoute('task-form');
      window.history.pushState({ route: 'task-form', taskId }, '', '/tasks/new');
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    []
  );

  useEffect(() => {
    const onPopState = () => {
      const parsed = parsePathToRoute(window.location.pathname);
      setRoute(parsed.route);
      setSelectedTaskId(parsed.taskId);
      setEditingTaskId(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Public legal routes work whether signed in or signed out
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120]">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/assets/aistudio/RD_4ef7b3b2.png"
            alt="Team's Task Manager"
            referrerPolicy="no-referrer"
            className="h-11 w-11 object-contain"
          />
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Loading Team&apos;s Task Manager...
          </p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    if (route === 'privacy-policy') {
      return (
        <PrivacyPolicyView
          isStandalone
          onBack={() => navigate('login')}
          onNavigate={navigate}
        />
      );
    }
    if (route === 'terms-of-service') {
      return (
        <TermsOfServiceView
          isStandalone
          onBack={() => navigate('login')}
          onNavigate={navigate}
        />
      );
    }
    return <LoginView onNavigate={navigate} />;
  }

  // Protected route role guard: redirect non-admins away from admin-only views
  const effectiveRoute: AppRoute =
    !isAdmin && (route === 'all-tasks' || route === 'settings') ? 'dashboard' : route === 'login' ? 'dashboard' : route;

  return (
    <AppShell currentRoute={effectiveRoute} onNavigate={navigate}>
      {effectiveRoute === 'dashboard' && <DashboardView onNavigate={navigate} />}
      {effectiveRoute === 'my-tasks' && (
        <TasksListView mode="my" onNavigate={navigate} onEditTask={handleEditTask} />
      )}
      {effectiveRoute === 'all-tasks' && (
        <TasksListView mode="all" onNavigate={navigate} onEditTask={handleEditTask} />
      )}
      {effectiveRoute === 'kanban' && <KanbanView onNavigate={navigate} />}
      {effectiveRoute === 'task-detail' && (
        <TaskDetailView
          taskId={selectedTaskId}
          onNavigate={navigate}
          onEditTask={handleEditTask}
        />
      )}
      {effectiveRoute === 'task-form' && (
        <TaskFormView editTaskId={editingTaskId} onNavigate={navigate} />
      )}
      {effectiveRoute === 'team' && <TeamView />}
      {effectiveRoute === 'reports' && <ReportsView />}
      {effectiveRoute === 'extractor' && <TimesheetExtractorView />}
      {effectiveRoute === 'analytics' && <AnalyticsView />}
      {effectiveRoute === 'notifications' && <NotificationsView onNavigate={navigate} />}
      {effectiveRoute === 'activity' && <ActivityView />}
      {effectiveRoute === 'settings' && <SettingsView />}
      {effectiveRoute === 'privacy-policy' && (
        <PrivacyPolicyView onBack={() => navigate('dashboard')} onNavigate={navigate} />
      )}
      {effectiveRoute === 'terms-of-service' && (
        <TermsOfServiceView onBack={() => navigate('dashboard')} onNavigate={navigate} />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <RouterContent />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
