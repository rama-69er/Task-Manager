import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AppRoute } from '../types';

interface AppShellProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, taskId?: string) => void;
  children: React.ReactNode;
}

interface NavItem {
  route: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  badgeCount?: number;
}

const ROUTE_TITLES: Record<AppRoute, string> = {
  login: 'Sign In',
  dashboard: 'Dashboard',
  'my-tasks': 'My Tasks',
  'all-tasks': 'All Tasks',
  kanban: 'Kanban Board',
  'task-detail': 'Task Details',
  'task-form': 'Task Editor',
  team: 'Team Members',
  reports: 'Employee Reports',
  extractor: 'HTML Timesheet Extractor',
  analytics: 'Analytics',
  notifications: 'Notifications',
  activity: 'Activity History',
  settings: 'Settings',
  'privacy-policy': 'Privacy Policy',
  'terms-of-service': 'Terms of Service',
};

export function AppShell({ currentRoute, onNavigate, children }: AppShellProps) {
  const {
    currentUser,
    isAdmin,
    isPreviewMode,
    switchPreviewRole,
    logout,
    darkMode,
    toggleDarkMode,
    notifications,
    settings,
    toasts,
    dismissToast,
    confirmDialog,
    closeConfirmDialog,
  } = useWorkspace();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const primaryNav: NavItem[] = [
    { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { route: 'my-tasks', label: 'My Tasks', icon: CheckSquare },
    { route: 'all-tasks', label: 'All Tasks', icon: ListTodo, adminOnly: true },
    { route: 'kanban', label: 'Kanban Board', icon: FolderKanban },
    { route: 'extractor', label: 'Timesheet Extractor', icon: FileSpreadsheet },
    { route: 'reports', label: 'Employee Reports', icon: FileText },
    { route: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  const workspaceNav: NavItem[] = [
    { route: 'team', label: 'Team Members', icon: Users },
    { route: 'notifications', label: 'Notifications', icon: Bell, badgeCount: unreadCount },
    { route: 'activity', label: 'Activity History', icon: Activity },
    { route: 'settings', label: 'Settings', icon: Settings, adminOnly: true },
  ];

  const visiblePrimary = primaryNav.filter((item) => !item.adminOnly || isAdmin);
  const visibleWorkspace = workspaceNav.filter((item) => !item.adminOnly || isAdmin);

  const handleNavClick = (route: AppRoute) => {
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  const canCreateTask = isAdmin || settings.allowEmployeeTaskCreation;

  const renderSidebarLinks = (collapsed: boolean) => (
    <div className="flex flex-col h-full">
      {/* Brand header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="flex items-center gap-3 min-w-0 text-left"
        >
          <img
            src="/assets/aistudio/RD_4ef7b3b2.png"
            alt="Team's Task Manager logo"
            referrerPolicy="no-referrer"
            className="h-8 w-8 object-contain shrink-0"
          />
          {!collapsed && (
            <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
              Team's Task Manager
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation lists */}
      <nav aria-label="Main navigation" className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">
          {!collapsed && (
            <div className="px-2.5 pb-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
              Workspace
            </div>
          )}
          {visiblePrimary.map((item) => {
            const Icon = item.icon;
            const active =
              currentRoute === item.route ||
              (item.route === 'my-tasks' && currentRoute === 'task-detail');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNavClick(item.route)}
                title={collapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-orange-50 text-[#C2410C] dark:bg-orange-950/40 dark:text-orange-400'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </div>

        <div className="space-y-1 pt-4 border-t border-slate-200 dark:border-slate-800">
          {!collapsed && (
            <div className="px-2.5 pb-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
              Operations
            </div>
          )}
          {visibleWorkspace.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNavClick(item.route)}
                title={collapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-orange-50 text-[#C2410C] dark:bg-orange-950/40 dark:text-orange-400'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && item.badgeCount ? (
                  <span className="font-mono text-xs font-semibold text-[#EA580C] tabular-nums">
                    {item.badgeCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {!collapsed && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 px-2.5 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => handleNavClick('privacy-policy')}
              className="hover:text-[#EA580C] transition-colors whitespace-nowrap"
            >
              Privacy
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => handleNavClick('terms-of-service')}
              className="hover:text-[#EA580C] transition-colors whitespace-nowrap"
            >
              Terms
            </button>
          </div>
        )}
      </nav>

      {/* Account footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
        {currentUser && !collapsed && (
          <div className="mb-2.5 px-2">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {currentUser.displayName}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {currentUser.role === 'admin' ? 'Administrator' : 'Employee'} · {currentUser.email}
            </div>
            {isPreviewMode && (
              <div className="mt-2 flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => switchPreviewRole('admin')}
                  className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors ${
                    isAdmin
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => switchPreviewRole('employee')}
                  className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors ${
                    !isAdmin
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Employee
                </button>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={async () => {
            await logout();
            onNavigate('login');
          }}
          title={collapsed ? 'Sign out' : undefined}
          className="w-full flex items-center justify-center lg:justify-start gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-red-600 dark:hover:text-red-400 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>{isPreviewMode ? 'Exit Preview' : 'Sign Out'}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex sticky top-0 h-screen flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 transition-[width] duration-150 ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        {renderSidebarLinks(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full">
            {renderSidebarLinks(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">
                {settings.workspaceName}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                /
              </span>
              <h1 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                {ROUTE_TITLES[currentRoute]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('notifications')}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA580C] text-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {canCreateTask && (
              <button
                type="button"
                onClick={() => handleNavClick('task-form')}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">New Task</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Confirmation Dialog */}
      {confirmDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h2
              id="confirm-dialog-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              {confirmDialog.title}
            </h2>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {confirmDialog.description}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={closeConfirmDialog}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmDialog.onConfirm();
                    closeConfirmDialog();
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className={`px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors whitespace-nowrap ${
                  confirmDialog.destructive
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#EA580C] hover:bg-[#C2410C]'
                }`}
              >
                {confirmBusy ? 'Working...' : confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-lg border text-sm font-medium shadow-md ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950 dark:border-red-900 dark:text-red-200'
                : toast.type === 'info'
                  ? 'bg-slate-900 border-slate-800 text-white dark:bg-slate-800 dark:border-slate-700'
                  : 'bg-slate-900 border-slate-800 text-white dark:bg-slate-800 dark:border-slate-700'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-current opacity-70 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
