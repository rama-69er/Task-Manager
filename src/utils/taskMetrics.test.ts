import test from 'node:test';
import assert from 'node:assert/strict';
import type { TaskItem } from '../types';
import {
  computeDashboardMetrics,
  computeEmployeeSummaries,
  escapeCsvCell,
  filterAndSortTasks,
  generateTasksCsv,
  isTaskOverdue,
} from './taskMetrics';

const MOCK_TASKS: TaskItem[] = [
  {
    id: 't1',
    teamId: 'nuroast-main',
    title: 'Fix payment timeout',
    description: 'Patch Stripe webhook retries',
    ticketId: 'NR-101',
    assigneeId: 'u1',
    assigneeName: 'Ramanand Dubey',
    createdById: 'u1',
    createdByName: 'Ramanand Dubey',
    startDate: '2026-11-25',
    dueDate: '2026-11-26',
    priority: 'urgent',
    status: 'in_progress',
    category: 'Today Task',
    estimatedTime: 60,
    actualTime: 45,
    clientName: 'Nuroast',
    serviceType: 'Backend',
    tags: ['payments'],
    watcherIds: ['u1', 'u2'],
    orderIndex: 0,
    createdAt: '2026-11-25T09:00:00Z',
    updatedAt: '2026-11-27T10:00:00Z',
  },
  {
    id: 't2',
    teamId: 'nuroast-main',
    title: 'Prepare monthly analytics deck',
    description: 'Export weekly velocity summary',
    ticketId: 'NR-102',
    assigneeId: 'u2',
    assigneeName: 'Priya Sharma',
    createdById: 'u1',
    createdByName: 'Ramanand Dubey',
    startDate: '2026-11-26',
    dueDate: '2026-11-30',
    priority: 'medium',
    status: 'completed',
    category: 'Adhoc Task',
    estimatedTime: 40,
    actualTime: 50,
    clientName: 'Acme Corp',
    serviceType: 'Reporting',
    tags: ['analytics'],
    watcherIds: ['u1', 'u2'],
    orderIndex: 1,
    createdAt: '2026-11-26T09:00:00Z',
    updatedAt: '2026-11-28T11:00:00Z',
  },
];

test('computeDashboardMetrics calculates accurate counts from real task records', () => {
  const metrics = computeDashboardMetrics(MOCK_TASKS, 'u1', '2026-11-28');
  assert.equal(metrics.total, 2);
  assert.equal(metrics.todayTasks, 1);
  assert.equal(metrics.inProgress, 1);
  assert.equal(metrics.completed, 1);
  assert.equal(metrics.overdue, 1);
  assert.equal(metrics.assignedToMe, 1);
  assert.equal(metrics.assignedByMe, 2);
  assert.equal(metrics.totalEstimatedMinutes, 100);
  assert.equal(metrics.totalActualMinutes, 95);
  assert.equal(isTaskOverdue(MOCK_TASKS[0], '2026-11-28'), true);
  assert.equal(isTaskOverdue(MOCK_TASKS[1], '2026-11-28'), false);
});

test('filterAndSortTasks filters by search, status, employee, and sorts by priority', () => {
  const byTicket = filterAndSortTasks(MOCK_TASKS, {
    search: 'NR-102',
    employeeId: 'all',
    status: 'all',
    priority: 'all',
    category: 'all',
    createdFrom: '',
    dueBefore: '',
    sortBy: 'newest',
  });
  assert.equal(byTicket.length, 1);
  assert.equal(byTicket[0].id, 't2');

  const byPriority = filterAndSortTasks(MOCK_TASKS, {
    search: '',
    employeeId: 'all',
    status: 'all',
    priority: 'all',
    category: 'all',
    createdFrom: '',
    dueBefore: '',
    sortBy: 'priority',
  });
  assert.equal(byPriority[0].priority, 'urgent');
});

test('computeEmployeeSummaries and CSV export handle escaping and formula neutralization', () => {
  const summaries = computeEmployeeSummaries(MOCK_TASKS, '2026-11-28');
  assert.equal(summaries.length, 2);
  assert.equal(summaries[0].employeeName, 'Priya Sharma');
  assert.equal(summaries[0].actualMinutes, 50);

  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');

  const csv = generateTasksCsv(MOCK_TASKS);
  assert.ok(csv.startsWith('Ticket ID,Title,Assignee,Client,Service Type'));
  assert.ok(csv.includes('NR-101,Fix payment timeout,Ramanand Dubey'));
});
