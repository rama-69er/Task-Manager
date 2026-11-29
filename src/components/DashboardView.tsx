import React, { useMemo, useState } from 'react';
import { ArrowRight, Calendar, Clock, FileSpreadsheet, FolderKanban, Search } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AppRoute, TaskFilterState } from '../types';
import {
  computeDashboardMetrics,
  filterAndSortTasks,
  formatMinutes,
  isTaskDueSoon,
  isTaskOverdue,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from '../utils/taskMetrics';

interface DashboardViewProps {
  onNavigate: (route: AppRoute, taskId?: string) => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const { currentUser, isAdmin, tasks, tasksLoading, activityLogs } = useWorkspace();
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'all' | 'assigned_to_me' | 'assigned_by_me'>('all');
  const [sortBy, setSortBy] = useState<TaskFilterState['sortBy']>('deadline');

  const todayIso = new Date().toISOString().slice(0, 10);
  const metrics = useMemo(
    () => computeDashboardMetrics(tasks, currentUser?.uid || '', todayIso),
    [tasks, currentUser?.uid, todayIso]
  );

  const visibleTasks = useMemo(() => {
    const base = tasks.filter((t) => {
      if (scope === 'assigned_to_me') return t.assigneeId === currentUser?.uid;
      if (scope === 'assigned_by_me') return t.createdById === currentUser?.uid;
      return true;
    });
    return filterAndSortTasks(base, {
      search,
      employeeId: 'all',
      status: 'all',
      priority: 'all',
      category: 'all',
      createdFrom: '',
      dueBefore: '',
      sortBy,
    }).slice(0, 8);
  }, [tasks, scope, currentUser?.uid, search, sortBy]);

  const upcomingDeadlines = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== 'completed' && (isTaskOverdue(t, todayIso) || isTaskDueSoon(t, todayIso, 7)))
        .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
        .slice(0, 5),
    [tasks, todayIso]
  );

  if (tasksLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome header & quick workspace links */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {currentUser?.displayName.split(' ')[0] || 'Team'}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {isAdmin ? 'Administrator overview' : 'Personal task workspace'} · {currentUser?.jobTitle || 'Team Member'} · Logged time{' '}
            <span className="font-mono font-medium text-slate-900 dark:text-slate-200 tabular-nums">
              {formatMinutes(metrics.totalActualMinutes)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('kanban')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <FolderKanban className="w-4 h-4 text-[#EA580C]" />
            <span>Open Kanban</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('extractor')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#EA580C]" />
            <span>Extract Timesheet</span>
          </button>
        </div>
      </section>

      {/* Primary KPI Grid — real database counts */}
      <section aria-label="Task summary statistics" className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Today's Tasks", value: metrics.todayTasks, sub: 'Today Task category', accent: false },
          { label: 'In Progress', value: metrics.inProgress, sub: `${metrics.review} in review`, accent: false },
          { label: 'Pending', value: metrics.pending, sub: `${metrics.onHold} on hold`, accent: false },
          { label: 'Completed', value: metrics.completed, sub: `of ${metrics.total} total tasks`, accent: false },
          { label: 'Overdue', value: metrics.overdue, sub: 'Past due date', danger: metrics.overdue > 0 },
          { label: 'Assigned to Me', value: metrics.assignedToMe, sub: 'Your active queue', accent: false },
          { label: 'Assigned by Me', value: metrics.assignedByMe, sub: 'Tasks you created', accent: false },
          {
            label: 'Actual vs Est.',
            value: formatMinutes(metrics.totalActualMinutes),
            sub: `Est. ${formatMinutes(metrics.totalEstimatedMinutes)}`,
            accent: false,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {stat.label}
            </div>
            <div
              className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                stat.danger
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {stat.value}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {stat.sub}
            </div>
          </div>
        ))}
      </section>

      {/* Main Two-Column Operational Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Filterable Task Queue */}
        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Task Queue
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Search, switch scope, or open any task to inspect details.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
                {(
                  [
                    { id: 'all', label: 'All Visible' },
                    { id: 'assigned_to_me', label: 'Assigned to Me' },
                    { id: 'assigned_by_me', label: 'Assigned by Me' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScope(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      scope === tab.id
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by title, ticket ID, client, or assignee..."
                  aria-label="Search dashboard tasks"
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40 focus:border-[#EA580C]"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as TaskFilterState['sortBy'])}
                aria-label="Sort dashboard tasks"
                className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40"
              >
                <option value="deadline">Sort by Deadline</option>
                <option value="priority">Sort by Priority</option>
                <option value="updated">Sort by Recently Updated</option>
                <option value="newest">Sort by Newest</option>
              </select>
            </div>
          </div>

          {visibleTasks.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No tasks match your current view.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Create a new task or adjust your search query.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('task-form')}
                className="mt-4 px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors"
              >
                Create First Task
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleTasks.map((task) => {
                const overdue = isTaskOverdue(task, todayIso);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onNavigate('task-detail', task.id)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        {task.ticketId && (
                          <>
                            <span className="font-mono font-semibold text-[#EA580C]">
                              {task.ticketId}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>{task.category}</span>
                        {task.clientName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{task.clientName}</span>
                          </>
                        )}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {task.title}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
                      <span>{task.assigneeName}</span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span
                        className={
                          task.priority === 'urgent'
                            ? 'font-semibold text-red-600 dark:text-red-400'
                            : task.priority === 'high'
                              ? 'font-semibold text-amber-600 dark:text-amber-400'
                              : ''
                        }
                      >
                        {PRIORITY_LABELS[task.priority]}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span
                        className={
                          task.status === 'completed'
                            ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                            : 'font-medium text-slate-700 dark:text-slate-200'
                        }
                      >
                        {STATUS_LABELS[task.status]}
                      </span>
                      {task.dueDate && (
                        <>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                          <span
                            className={`font-mono ${
                              overdue ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {overdue ? `Overdue ${task.dueDate}` : task.dueDate}
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              Showing {visibleTasks.length} of {tasks.length} tasks
            </span>
            <button
              type="button"
              onClick={() => onNavigate(isAdmin ? 'all-tasks' : 'my-tasks')}
              className="inline-flex items-center gap-1 font-semibold text-[#EA580C] hover:text-[#C2410C]"
            >
              <span>View all tasks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Right: Upcoming Deadlines + Recent Team Activity */}
        <div className="lg:col-span-4 space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Upcoming & Overdue Deadlines
              </h3>
              <Calendar className="w-4 h-4 text-slate-400" />
            </div>
            {upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No urgent or overdue deadlines right now.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingDeadlines.map((task) => {
                  const overdue = isTaskOverdue(task, todayIso);
                  return (
                    <li key={task.id} className="py-2.5 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => onNavigate('task-detail', task.id)}
                        className="w-full text-left group"
                      >
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-[#EA580C] transition-colors truncate">
                          {task.ticketId ? `${task.ticketId} — ` : ''}
                          {task.title}
                        </div>
                        <div className="mt-1 flex items-center justify-between text-xs tabular-nums">
                          <span className="text-slate-500 dark:text-slate-400">
                            {task.assigneeName}
                          </span>
                          <span
                            className={`font-mono ${
                              overdue
                                ? 'text-red-600 dark:text-red-400 font-semibold'
                                : 'text-amber-600 dark:text-amber-400 font-medium'
                            }`}
                          >
                            {overdue ? `Overdue (${task.dueDate})` : `Due ${task.dueDate}`}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Recent Team Activity
              </h3>
              <Clock className="w-4 h-4 text-slate-400" />
            </div>
            {activityLogs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Activity will appear here as tasks are created and updated.
              </p>
            ) : (
              <ul className="space-y-3">
                {activityLogs.slice(0, 6).map((log) => (
                  <li key={log.id} className="text-xs leading-relaxed">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {log.actorName}
                    </span>{' '}
                    <span className="text-slate-600 dark:text-slate-300">{log.summary}</span>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              onClick={() => onNavigate('activity')}
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] hover:text-[#C2410C]"
            >
              <span>Full activity history</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
