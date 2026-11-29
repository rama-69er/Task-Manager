import type { TaskFilterState, TaskItem, TaskPriority, TaskStatus } from '../types';

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  review: 'Review',
  completed: 'Completed',
  on_hold: 'On Hold',
};

export const STATUS_ORDER: TaskStatus[] = [
  'todo',
  'in_progress',
  'review',
  'completed',
  'on_hold',
];

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export function isTaskOverdue(task: TaskItem, todayIso: string): boolean {
  if (!task.dueDate || task.status === 'completed') return false;
  return task.dueDate.slice(0, 10) < todayIso.slice(0, 10);
}

export function isTaskDueSoon(task: TaskItem, todayIso: string, withinDays = 3): boolean {
  if (!task.dueDate || task.status === 'completed') return false;
  const due = new Date(`${task.dueDate.slice(0, 10)}T00:00:00Z`).getTime();
  const today = new Date(`${todayIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(due) || Number.isNaN(today)) return false;
  const diffDays = (due - today) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= withinDays;
}

export interface DashboardMetrics {
  total: number;
  todayTasks: number;
  pending: number;
  inProgress: number;
  review: number;
  completed: number;
  onHold: number;
  overdue: number;
  assignedToMe: number;
  assignedByMe: number;
  totalEstimatedMinutes: number;
  totalActualMinutes: number;
}

export function computeDashboardMetrics(
  tasks: TaskItem[],
  currentUserId: string,
  todayIso: string
): DashboardMetrics {
  let todayTasks = 0;
  let pending = 0;
  let inProgress = 0;
  let review = 0;
  let completed = 0;
  let onHold = 0;
  let overdue = 0;
  let assignedToMe = 0;
  let assignedByMe = 0;
  let totalEstimatedMinutes = 0;
  let totalActualMinutes = 0;

  for (const task of tasks) {
    if (task.category.toLowerCase() === 'today task') todayTasks++;
    if (task.status === 'todo' || task.status === 'on_hold') pending++;
    if (task.status === 'in_progress') inProgress++;
    if (task.status === 'review') review++;
    if (task.status === 'completed') completed++;
    if (task.status === 'on_hold') onHold++;
    if (isTaskOverdue(task, todayIso)) overdue++;
    if (task.assigneeId === currentUserId) assignedToMe++;
    if (task.createdById === currentUserId) assignedByMe++;
    totalEstimatedMinutes += Number(task.estimatedTime) || 0;
    totalActualMinutes += Number(task.actualTime) || 0;
  }

  return {
    total: tasks.length,
    todayTasks,
    pending,
    inProgress,
    review,
    completed,
    onHold,
    overdue,
    assignedToMe,
    assignedByMe,
    totalEstimatedMinutes,
    totalActualMinutes,
  };
}

export function filterAndSortTasks(tasks: TaskItem[], filter: TaskFilterState): TaskItem[] {
  const q = filter.search.trim().toLowerCase();

  const filtered = tasks.filter((task) => {
    if (filter.employeeId && filter.employeeId !== 'all' && task.assigneeId !== filter.employeeId) {
      return false;
    }
    if (filter.status !== 'all' && task.status !== filter.status) {
      return false;
    }
    if (filter.priority !== 'all' && task.priority !== filter.priority) {
      return false;
    }
    if (filter.category && filter.category !== 'all' && task.category !== filter.category) {
      return false;
    }
    if (filter.createdFrom && task.createdAt.slice(0, 10) < filter.createdFrom) {
      return false;
    }
    if (filter.dueBefore && (!task.dueDate || task.dueDate.slice(0, 10) > filter.dueBefore)) {
      return false;
    }
    if (q) {
      const haystack = [
        task.title,
        task.ticketId,
        task.assigneeName,
        task.clientName,
        task.description,
        task.serviceType,
        ...task.tags,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filter.sortBy) {
      case 'oldest':
        return a.createdAt.localeCompare(b.createdAt);
      case 'deadline': {
        const dueA = a.dueDate || '9999-12-31';
        const dueB = b.dueDate || '9999-12-31';
        return dueA.localeCompare(dueB);
      }
      case 'priority':
        return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      case 'updated':
        return b.updatedAt.localeCompare(a.updatedAt);
      case 'newest':
      default:
        return b.createdAt.localeCompare(a.createdAt);
    }
  });
}

export interface EmployeeReportSummary {
  employeeId: string;
  employeeName: string;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  todayTasks: number;
  adhocTasks: number;
  estimatedMinutes: number;
  actualMinutes: number;
}

export function computeEmployeeSummaries(
  tasks: TaskItem[],
  todayIso: string
): EmployeeReportSummary[] {
  const map = new Map<string, EmployeeReportSummary>();

  for (const task of tasks) {
    const existing = map.get(task.assigneeId) || {
      employeeId: task.assigneeId,
      employeeName: task.assigneeName,
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      overdueTasks: 0,
      todayTasks: 0,
      adhocTasks: 0,
      estimatedMinutes: 0,
      actualMinutes: 0,
    };

    existing.totalTasks++;
    if (task.status === 'completed') existing.completedTasks++;
    else existing.pendingTasks++;
    if (isTaskOverdue(task, todayIso)) existing.overdueTasks++;
    if (task.category.toLowerCase() === 'today task') existing.todayTasks++;
    if (task.category.toLowerCase() === 'adhoc task') existing.adhocTasks++;
    existing.estimatedMinutes += Number(task.estimatedTime) || 0;
    existing.actualMinutes += Number(task.actualTime) || 0;

    map.set(task.assigneeId, existing);
  }

  return Array.from(map.values()).sort((a, b) => b.actualMinutes - a.actualMinutes);
}

export function formatMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(Number(minutes) || 0));
  if (safe < 60) return `${safe} min`;
  const hrs = Math.floor(safe / 60);
  const rem = safe % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

/**
 * Escapes CSV cells according to RFC 4180 and neutralizes formula injection (=, +, -, @).
 */
export function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateTasksCsv(tasks: TaskItem[]): string {
  const headers = [
    'Ticket ID',
    'Title',
    'Assignee',
    'Client',
    'Service Type',
    'Category',
    'Status',
    'Priority',
    'Estimated Time (min)',
    'Actual Time (min)',
    'Start Date',
    'Due Date',
    'Updated At',
  ];

  const rows = tasks.map((t) =>
    [
      t.ticketId,
      t.title,
      t.assigneeName,
      t.clientName,
      t.serviceType,
      t.category,
      STATUS_LABELS[t.status],
      PRIORITY_LABELS[t.priority],
      t.estimatedTime,
      t.actualTime,
      t.startDate,
      t.dueDate,
      t.updatedAt,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}
