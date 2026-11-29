import React, { useMemo, useState } from 'react';
import { Copy, Edit3, Plus, Search, Trash2, CheckCircle2 } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AppRoute, TaskFilterState, TaskPriority, TaskStatus } from '../types';
import {
  filterAndSortTasks,
  formatMinutes,
  isTaskOverdue,
  PRIORITY_LABELS,
  STATUS_LABELS,
  STATUS_ORDER,
} from '../utils/taskMetrics';

interface TasksListViewProps {
  mode: 'my' | 'all';
  onNavigate: (route: AppRoute, taskId?: string) => void;
  onEditTask: (taskId: string) => void;
}

export function TasksListView({ mode, onNavigate, onEditTask }: TasksListViewProps) {
  const {
    currentUser,
    isAdmin,
    tasks,
    teamMembers,
    settings,
    updateTask,
    duplicateTask,
    deleteTask,
    openConfirmDialog,
  } = useWorkspace();

  const [filter, setFilter] = useState<TaskFilterState>({
    search: '',
    employeeId: 'all',
    status: 'all',
    priority: 'all',
    category: 'all',
    createdFrom: '',
    dueBefore: '',
    sortBy: 'newest',
  });

  const todayIso = new Date().toISOString().slice(0, 10);

  const scopedTasks = useMemo(() => {
    const base =
      mode === 'my'
        ? tasks.filter((t) => t.assigneeId === currentUser?.uid)
        : tasks;
    return filterAndSortTasks(base, filter);
  }, [tasks, mode, currentUser?.uid, filter]);

  const canCreate = isAdmin || settings.allowEmployeeTaskCreation;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {mode === 'my' ? 'My Assigned Tasks' : 'All Team Tasks'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {mode === 'my'
              ? 'Tasks currently assigned to you with live status and time tracking.'
              : 'Administrator view across every team member, client, and deadline.'}
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => onNavigate('task-form')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Create Task</span>
          </button>
        )}
      </div>

      {/* Global Search & Multi-Facet Filter Bar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
              placeholder="Search title, ticket ID, client, employee..."
              aria-label="Search tasks"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40"
            />
          </div>

          {mode === 'all' && (
            <select
              value={filter.employeeId}
              onChange={(e) => setFilter((f) => ({ ...f, employeeId: e.target.value }))}
              aria-label="Filter by employee"
              className="md:col-span-2 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Employees</option>
              {teamMembers.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </select>
          )}

          <select
            value={filter.status}
            onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value as TaskStatus | 'all' }))}
            aria-label="Filter by status"
            className="md:col-span-2 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-700 dark:text-slate-200"
          >
            <option value="all">All Statuses</option>
            {STATUS_ORDER.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <select
            value={filter.priority}
            onChange={(e) => setFilter((f) => ({ ...f, priority: e.target.value as TaskPriority | 'all' }))}
            aria-label="Filter by priority"
            className="md:col-span-2 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-700 dark:text-slate-200"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={filter.sortBy}
            onChange={(e) => setFilter((f) => ({ ...f, sortBy: e.target.value as TaskFilterState['sortBy'] }))}
            aria-label="Sort tasks"
            className="md:col-span-2 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-700 dark:text-slate-200"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="deadline">Closest Deadline</option>
            <option value="priority">Highest Priority</option>
            <option value="updated">Recently Updated</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <select
            value={filter.category}
            onChange={(e) => setFilter((f) => ({ ...f, category: e.target.value }))}
            aria-label="Filter by category"
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value="all">All Categories</option>
            {settings.categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="whitespace-nowrap">Created from</span>
            <input
              type="date"
              value={filter.createdFrom}
              onChange={(e) => setFilter((f) => ({ ...f, createdFrom: e.target.value }))}
              className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-800 dark:text-slate-200"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="whitespace-nowrap">Due before</span>
            <input
              type="date"
              value={filter.dueBefore}
              onChange={(e) => setFilter((f) => ({ ...f, dueBefore: e.target.value }))}
              className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-800 dark:text-slate-200"
            />
          </label>
        </div>
      </section>

      {/* High-Density Data Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {scopedTasks.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No matching tasks found
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try clearing your filters or create a new task to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Task</th>
                  <th className="py-3 px-4">Assignee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4 text-right">Time (Act / Est)</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {scopedTasks.map((task) => {
                  const overdue = isTaskOverdue(task, todayIso);
                  const canDelete = isAdmin || task.createdById === currentUser?.uid;
                  return (
                    <tr
                      key={task.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 max-w-md">
                        <button
                          type="button"
                          onClick={() => onNavigate('task-detail', task.id)}
                          className="text-left group block w-full"
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#EA580C] transition-colors truncate">
                            {task.title}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                            {task.ticketId && (
                              <>
                                <span className="font-mono font-medium text-[#EA580C]">
                                  {task.ticketId}
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span>{task.category}</span>
                            {task.clientName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{task.clientName}</span>
                              </>
                            )}
                          </div>
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {task.assigneeName}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          value={task.status}
                          aria-label={`Change status for ${task.title}`}
                          disabled={!isAdmin && task.status === 'completed'}
                          onChange={(e) =>
                            void updateTask(task.id, { status: e.target.value as TaskStatus })
                          }
                          className="h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-transparent text-xs font-medium text-slate-800 dark:text-slate-200 disabled:opacity-60"
                        >
                          {STATUS_ORDER.map((st) => (
                            <option key={st} value={st} className="dark:bg-slate-900">
                              {STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            task.priority === 'urgent'
                              ? 'text-red-600 dark:text-red-400'
                              : task.priority === 'high'
                                ? 'text-amber-600 dark:text-amber-400'
                                : task.priority === 'medium'
                                  ? 'text-slate-700 dark:text-slate-300'
                                  : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {PRIORITY_LABELS[task.priority]}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-xs whitespace-nowrap tabular-nums">
                        {task.dueDate ? (
                          <span
                            className={
                              overdue
                                ? 'text-red-600 dark:text-red-400 font-semibold'
                                : 'text-slate-600 dark:text-slate-300'
                            }
                          >
                            {task.dueDate}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {formatMinutes(task.actualTime)} / {formatMinutes(task.estimatedTime)}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {task.status !== 'completed' && (
                            <button
                              type="button"
                              aria-label={`Mark "${task.title}" completed`}
                              onClick={() => void updateTask(task.id, { status: 'completed' })}
                              className="p-1.5 rounded-md text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Edit "${task.title}"`}
                            onClick={() => onEditTask(task.id)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Duplicate "${task.title}"`}
                            onClick={() => void duplicateTask(task)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              aria-label={`Delete "${task.title}"`}
                              onClick={() =>
                                openConfirmDialog({
                                  title: 'Delete task permanently?',
                                  description: `This will permanently delete "${task.title}" (${task.ticketId || 'no ticket ID'}) and cannot be undone.`,
                                  confirmLabel: 'Delete Task',
                                  destructive: true,
                                  onConfirm: () => deleteTask(task.id),
                                })
                              }
                              className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
