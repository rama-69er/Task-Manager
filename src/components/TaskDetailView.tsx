import React, { useEffect, useState } from 'react';
import { ArrowLeft, Copy, Edit3, Send, Trash2 } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AppRoute, TaskComment, TaskPriority, TaskStatus } from '../types';
import { formatMinutes, PRIORITY_LABELS, STATUS_LABELS, STATUS_ORDER } from '../utils/taskMetrics';

interface TaskDetailViewProps {
  taskId: string | null;
  onNavigate: (route: AppRoute, taskId?: string) => void;
  onEditTask: (taskId: string) => void;
}

export function TaskDetailView({ taskId, onNavigate, onEditTask }: TaskDetailViewProps) {
  const {
    currentUser,
    isAdmin,
    tasks,
    teamMembers,
    activityLogs,
    updateTask,
    duplicateTask,
    deleteTask,
    subscribeTaskComments,
    addTaskComment,
    openConfirmDialog,
  } = useWorkspace();

  const task = taskId ? tasks.find((t) => t.id === taskId) : undefined;
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [actualMinutesInput, setActualMinutesInput] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    if (!task) return;
    setActualMinutesInput(String(task.actualTime));
    const unsub = subscribeTaskComments(task.id, (loaded) => {
      setComments(loaded);
    });
    return () => unsub();
  }, [task?.id, task?.actualTime, subscribeTaskComments]);

  if (!task) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Task not found
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          This task may have been deleted or you do not have access to it.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('my-tasks')}
          className="mt-4 px-4 py-2 rounded-lg bg-[#EA580C] text-white text-sm font-semibold"
        >
          Return to Tasks
        </button>
      </div>
    );
  }

  const taskActivity = activityLogs.filter((l) => l.entityId === task.id).slice(0, 8);
  const canDelete = isAdmin || task.createdById === currentUser?.uid;
  const lockedForEmployee = !isAdmin && task.status === 'completed';

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPosting(true);
    try {
      await addTaskComment(task, commentText.trim());
      setCommentText('');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => onNavigate(isAdmin ? 'all-tasks' : 'my-tasks')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to tasks</span>
          </button>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {task.ticketId && (
              <>
                <span className="font-mono font-bold text-[#EA580C]">{task.ticketId}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{task.category}</span>
            <span aria-hidden="true">·</span>
            <span>Created by {task.createdByName}</span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {task.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={lockedForEmployee}
            onClick={() => onEditTask(task.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Edit3 className="w-4 h-4" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              const copyId = await duplicateTask(task);
              onNavigate('task-detail', copyId);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Copy className="w-4 h-4" />
            <span>Duplicate</span>
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() =>
                openConfirmDialog({
                  title: 'Delete task permanently?',
                  description: `Permanently delete "${task.title}"? This removes the task record from Firestore.`,
                  confirmLabel: 'Delete Task',
                  destructive: true,
                  onConfirm: async () => {
                    await deleteTask(task.id);
                    onNavigate(isAdmin ? 'all-tasks' : 'my-tasks');
                  },
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Description + Real-time Comments */}
        <div className="lg:col-span-8 space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
              Description
            </h3>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {task.description || 'No description provided for this task.'}
            </p>
            {task.tags.length > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Tags: </span>
                {task.tags.join(' · ')}
              </div>
            )}
          </section>

          {/* Comments */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Comments
              </h3>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
              </span>
            </div>

            {comments.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No comments yet. Start a thread below to coordinate with teammates in real time.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {comments.map((cmt) => (
                  <li key={cmt.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {cmt.authorName}
                      </span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {new Date(cmt.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {cmt.content}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={handlePostComment} className="pt-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                aria-label="Write a task comment"
                maxLength={2000}
                className="flex-1 h-10 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40"
              />
              <button
                type="submit"
                disabled={posting || !commentText.trim()}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>Post</span>
              </button>
            </form>
          </section>
        </div>

        {/* Right: Metadata, Time Tracking & Task Activity */}
        <div className="lg:col-span-4 space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Task Properties
            </h3>

            <div>
              <label htmlFor="detail-status" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Status
              </label>
              <select
                id="detail-status"
                value={task.status}
                disabled={lockedForEmployee}
                onChange={(e) => void updateTask(task.id, { status: e.target.value as TaskStatus })}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="detail-priority" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Priority
              </label>
              <select
                id="detail-priority"
                value={task.priority}
                disabled={lockedForEmployee}
                onChange={(e) => void updateTask(task.id, { priority: e.target.value as TaskPriority })}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {(['low', 'medium', 'high', 'urgent'] as TaskPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="detail-assignee" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Assignee
              </label>
              <select
                id="detail-assignee"
                value={task.assigneeId}
                disabled={!isAdmin}
                onChange={(e) => {
                  const m = teamMembers.find((item) => item.userId === e.target.value);
                  if (m) void updateTask(task.id, { assigneeId: m.userId, assigneeName: m.displayName });
                }}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {teamMembers.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <label htmlFor="detail-actual-time" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Track Actual Time (minutes)
              </label>
              <div className="flex gap-2">
                <input
                  id="detail-actual-time"
                  type="number"
                  min={0}
                  max={100000}
                  disabled={lockedForEmployee}
                  value={actualMinutesInput}
                  onChange={(e) => setActualMinutesInput(e.target.value)}
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                />
                <button
                  type="button"
                  disabled={lockedForEmployee}
                  onClick={() =>
                    void updateTask(task.id, { actualTime: Math.max(0, Number(actualMinutesInput) || 0) })
                  }
                  className="px-3 h-9 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                >
                  Log Time
                </button>
              </div>
              <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Estimated: {formatMinutes(task.estimatedTime)} · Actual: {formatMinutes(task.actualTime)}
              </div>
            </div>

            <dl className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Client</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">{task.clientName || '—'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Service Type</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">{task.serviceType || '—'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Start Date</dt>
                <dd className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">{task.startDate || '—'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Due Date</dt>
                <dd className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">{task.dueDate || '—'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Last Updated</dt>
                <dd className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {new Date(task.updatedAt).toLocaleString()}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
              Task Activity
            </h3>
            {taskActivity.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">No recorded events for this task yet.</p>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {taskActivity.map((act) => (
                  <li key={act.id}>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{act.actorName}</span>{' '}
                    <span className="text-slate-600 dark:text-slate-300">{act.summary}</span>
                    <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {new Date(act.createdAt).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
