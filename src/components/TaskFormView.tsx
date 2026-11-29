import React, { useEffect, useState } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { useWorkspace, type TaskInput } from '../context/WorkspaceContext';
import type { AppRoute, TaskPriority, TaskStatus } from '../types';
import { STATUS_LABELS, STATUS_ORDER } from '../utils/taskMetrics';

interface TaskFormViewProps {
  editTaskId: string | null;
  onNavigate: (route: AppRoute, taskId?: string) => void;
}

export function TaskFormView({ editTaskId, onNavigate }: TaskFormViewProps) {
  const { currentUser, isAdmin, tasks, teamMembers, settings, createTask, updateTask } =
    useWorkspace();

  const existingTask = editTaskId ? tasks.find((t) => t.id === editTaskId) : undefined;

  const [title, setTitle] = useState('');
  const [ticketId, setTicketId] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState(currentUser?.uid || '');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState(settings.categories[0] || 'Today Task');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState('');
  const [estimatedTime, setEstimatedTime] = useState('30');
  const [actualTime, setActualTime] = useState('0');
  const [clientName, setClientName] = useState('');
  const [serviceType, setServiceType] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (existingTask) {
      setTitle(existingTask.title);
      setTicketId(existingTask.ticketId);
      setDescription(existingTask.description);
      setAssigneeId(existingTask.assigneeId);
      setStatus(existingTask.status);
      setPriority(existingTask.priority);
      setCategory(existingTask.category);
      setStartDate(existingTask.startDate);
      setDueDate(existingTask.dueDate);
      setEstimatedTime(String(existingTask.estimatedTime));
      setActualTime(String(existingTask.actualTime));
      setClientName(existingTask.clientName);
      setServiceType(existingTask.serviceType);
      setTagsText(existingTask.tags.join(', '));
    } else if (currentUser) {
      setAssigneeId(currentUser.uid);
    }
  }, [existingTask, currentUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }

    const est = Number(estimatedTime || 0);
    const act = Number(actualTime || 0);
    if (!Number.isFinite(est) || est < 0 || !Number.isFinite(act) || act < 0) {
      setError('Estimated and actual time must be non-negative numbers in minutes.');
      return;
    }

    const selectedMember = teamMembers.find((m) => m.userId === assigneeId);
    const resolvedAssigneeId = isAdmin ? assigneeId || currentUser?.uid || '' : currentUser?.uid || '';
    const resolvedAssigneeName =
      isAdmin && selectedMember
        ? selectedMember.displayName
        : currentUser?.displayName || 'Team Member';

    const payload: TaskInput = {
      title: title.trim(),
      description: description.trim(),
      ticketId: ticketId.trim(),
      assigneeId: resolvedAssigneeId,
      assigneeName: resolvedAssigneeName,
      startDate,
      dueDate,
      priority,
      status,
      category,
      estimatedTime: est,
      actualTime: act,
      clientName: clientName.trim(),
      serviceType: serviceType.trim(),
      tags: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10),
    };

    setSubmitting(true);
    try {
      if (existingTask) {
        await updateTask(existingTask.id, payload);
        onNavigate('task-detail', existingTask.id);
      } else {
        const newId = await createTask(payload);
        onNavigate('task-detail', newId);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not save task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => onNavigate(existingTask ? 'task-detail' : 'my-tasks', existingTask?.id)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {existingTask ? 'Edit Task' : 'Create New Task'}
          </h2>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
      >
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-8">
            <label htmlFor="task-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Task Title *
            </label>
            <input
              id="task-title"
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Resolve checkout webhook timeout"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40"
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="task-ticket-id" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Ticket ID
            </label>
            <input
              id="task-ticket-id"
              type="text"
              maxLength={80}
              value={ticketId}
              onChange={(e) => setTicketId(e.target.value)}
              placeholder="e.g., NR-412"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40"
            />
          </div>
        </div>

        <div>
          <label htmlFor="task-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Detailed Description
          </label>
          <textarea
            id="task-desc"
            rows={4}
            maxLength={5000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe scope, acceptance criteria, and any dependencies..."
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="task-assignee" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Assigned Employee
            </label>
            <select
              id="task-assignee"
              value={assigneeId}
              disabled={!isAdmin}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-100 disabled:opacity-60"
            >
              {teamMembers.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
              {!teamMembers.some((m) => m.userId === currentUser?.uid) && currentUser && (
                <option value={currentUser.uid}>{currentUser.displayName}</option>
              )}
            </select>
          </div>

          <div>
            <label htmlFor="task-status" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Status
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-100"
            >
              {STATUS_ORDER.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="task-priority" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Priority
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-100"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          <div>
            <label htmlFor="task-category" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Category
            </label>
            <select
              id="task-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-100"
            >
              {settings.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="task-start" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Start Date
            </label>
            <input
              id="task-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="task-due" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Due Date
            </label>
            <input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="task-est" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Estimated Time (min)
            </label>
            <input
              id="task-est"
              type="number"
              min={0}
              max={100000}
              value={estimatedTime}
              onChange={(e) => setEstimatedTime(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 font-mono text-sm text-slate-800 dark:text-slate-100 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="task-act" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Actual Time (min)
            </label>
            <input
              id="task-act"
              type="number"
              min={0}
              max={100000}
              value={actualTime}
              onChange={(e) => setActualTime(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 font-mono text-sm text-slate-800 dark:text-slate-100 tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="task-client" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Client Name
            </label>
            <input
              id="task-client"
              type="text"
              maxLength={120}
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., Nuroast Commerce"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="task-service" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Service Type
            </label>
            <input
              id="task-service"
              type="text"
              maxLength={120}
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
              placeholder="e.g., Backend Engineering"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="task-tags" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Tags (comma separated)
            </label>
            <input
              id="task-tags"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="payments, webhooks, urgent"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => onNavigate(existingTask ? 'task-detail' : 'my-tasks', existingTask?.id)}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{submitting ? 'Saving...' : existingTask ? 'Save Changes' : 'Create Task'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
