import type {
  ActivityLogItem,
  EmployeeReportRecord,
  NotificationItem,
  TaskComment,
  TaskItem,
  TeamDirectoryMember,
  UserProfile,
  WorkspaceSettings,
} from '../types';

export const PREVIEW_ADMIN_USER: UserProfile = {
  uid: 'admin-ramanand',
  displayName: 'Ramanand Dubey',
  email: 'ramanandubey@gmail.com',
  role: 'admin',
  status: 'active',
  teamId: 'nuroast-main',
  jobTitle: 'Engineering Manager',
  createdAt: '2026-10-01T08:00:00Z',
  updatedAt: '2026-11-28T09:00:00Z',
};

export const PREVIEW_TEAM_MEMBERS: TeamDirectoryMember[] = [
  {
    userId: 'admin-ramanand',
    displayName: 'Ramanand Dubey',
    email: 'ramanandubey@gmail.com',
    role: 'admin',
    status: 'active',
    teamId: 'nuroast-main',
    jobTitle: 'Engineering Manager',
    updatedAt: '2026-11-28T09:00:00Z',
  },
  {
    userId: 'emp-priya',
    displayName: 'Priya Sharma',
    email: 'priya.sharma@nuroast.in',
    role: 'employee',
    status: 'active',
    teamId: 'nuroast-main',
    jobTitle: 'Senior Frontend Developer',
    updatedAt: '2026-11-27T14:20:00Z',
  },
  {
    userId: 'emp-arjun',
    displayName: 'Arjun Verma',
    email: 'arjun.verma@nuroast.in',
    role: 'employee',
    status: 'active',
    teamId: 'nuroast-main',
    jobTitle: 'Full-Stack Developer',
    updatedAt: '2026-11-26T16:10:00Z',
  },
  {
    userId: 'emp-meera',
    displayName: 'Meera Nair',
    email: 'meera.nair@nuroast.in',
    role: 'employee',
    status: 'active',
    teamId: 'nuroast-main',
    jobTitle: 'QA & Operations Analyst',
    updatedAt: '2026-11-25T11:30:00Z',
  },
];

export const PREVIEW_SETTINGS: WorkspaceSettings = {
  teamId: 'nuroast-main',
  workspaceName: "Team's Task Manager",
  categories: ['Today Task', 'Adhoc Task', 'Client Escalation', 'Sprint Delivery'],
  allowEmployeeTaskCreation: true,
  googleDocTitle: 'Master Daily Team Task Reports',
  updatedBy: 'admin-ramanand',
  updatedAt: '2026-11-28T08:00:00Z',
};

export const PREVIEW_TASKS: TaskItem[] = [
  {
    id: 'task-nr-401',
    teamId: 'nuroast-main',
    title: 'Migrate checkout webhook retries to exponential backoff',
    description:
      'Resolve intermittent timeout alerts from the checkout webhook processor and add idempotency checks before retrying failed deliveries.',
    ticketId: 'NR-401',
    assigneeId: 'admin-ramanand',
    assigneeName: 'Ramanand Dubey',
    createdById: 'admin-ramanand',
    createdByName: 'Ramanand Dubey',
    startDate: '2026-11-26',
    dueDate: '2026-11-29',
    priority: 'urgent',
    status: 'in_progress',
    category: 'Today Task',
    estimatedTime: 90,
    actualTime: 65,
    clientName: 'Nuroast Commerce',
    serviceType: 'Backend Engineering',
    tags: ['webhooks', 'payments'],
    watcherIds: ['admin-ramanand', 'emp-arjun'],
    orderIndex: 0,
    createdAt: '2026-11-26T09:15:00Z',
    updatedAt: '2026-11-28T09:45:00Z',
  },
  {
    id: 'task-nr-402',
    teamId: 'nuroast-main',
    title: 'Responsive Kanban drag-and-drop polish for tablet breakpoints',
    description:
      'Audit horizontal column scrolling and touch targets on iPad and mobile viewports so employees can update card status smoothly.',
    ticketId: 'NR-402',
    assigneeId: 'emp-priya',
    assigneeName: 'Priya Sharma',
    createdById: 'admin-ramanand',
    createdByName: 'Ramanand Dubey',
    startDate: '2026-11-27',
    dueDate: '2026-11-30',
    priority: 'high',
    status: 'review',
    category: 'Today Task',
    estimatedTime: 60,
    actualTime: 55,
    clientName: 'Nuroast Internal',
    serviceType: 'UI Engineering',
    tags: ['kanban', 'responsive'],
    watcherIds: ['admin-ramanand', 'emp-priya'],
    orderIndex: 0,
    createdAt: '2026-11-27T10:00:00Z',
    updatedAt: '2026-11-28T08:30:00Z',
  },
  {
    id: 'task-nr-403',
    teamId: 'nuroast-main',
    title: 'Audit Google Docs report formatting and single-line spacing',
    description:
      'Verify extracted HTML timesheets omit serial numbers and Total Tasks lines while leaving exactly one blank line between employee sections.',
    ticketId: 'NR-403',
    assigneeId: 'emp-arjun',
    assigneeName: 'Arjun Verma',
    createdById: 'admin-ramanand',
    createdByName: 'Ramanand Dubey',
    startDate: '2026-11-24',
    dueDate: '2026-11-27',
    priority: 'high',
    status: 'todo',
    category: 'Today Task',
    estimatedTime: 45,
    actualTime: 20,
    clientName: 'Nuroast Operations',
    serviceType: 'Integrations',
    tags: ['google-docs', 'reports'],
    watcherIds: ['admin-ramanand', 'emp-arjun'],
    orderIndex: 0,
    createdAt: '2026-11-24T11:00:00Z',
    updatedAt: '2026-11-27T17:15:00Z',
  },
  {
    id: 'task-nr-404',
    teamId: 'nuroast-main',
    title: 'Configure Hostinger 301 redirect rules for legacy /task-manager/ paths',
    description:
      'Prepare .htaccess rules mapping legacy privacy-policy.html and terms-of-service.html routes cleanly to the Vercel deployment domain.',
    ticketId: 'NR-404',
    assigneeId: 'emp-meera',
    assigneeName: 'Meera Nair',
    createdById: 'admin-ramanand',
    createdByName: 'Ramanand Dubey',
    startDate: '2026-11-25',
    dueDate: '2026-11-28',
    priority: 'medium',
    status: 'completed',
    category: 'Adhoc Task',
    estimatedTime: 30,
    actualTime: 30,
    clientName: 'Nuroast Infrastructure',
    serviceType: 'DevOps',
    tags: ['hostinger', 'vercel'],
    watcherIds: ['admin-ramanand', 'emp-meera'],
    orderIndex: 0,
    createdAt: '2026-11-25T13:00:00Z',
    updatedAt: '2026-11-28T07:50:00Z',
  },
  {
    id: 'task-nr-405',
    teamId: 'nuroast-main',
    title: 'Client onboarding copy update for seasonal roast catalog',
    description:
      'Waiting on final asset approval from the client marketing lead before deploying updated catalog pricing.',
    ticketId: 'NR-405',
    assigneeId: 'emp-priya',
    assigneeName: 'Priya Sharma',
    createdById: 'emp-priya',
    createdByName: 'Priya Sharma',
    startDate: '2026-11-26',
    dueDate: '2026-12-03',
    priority: 'low',
    status: 'on_hold',
    category: 'Adhoc Task',
    estimatedTime: 40,
    actualTime: 15,
    clientName: 'Malabar Roasters',
    serviceType: 'Content Support',
    tags: ['catalog'],
    watcherIds: ['admin-ramanand', 'emp-priya'],
    orderIndex: 0,
    createdAt: '2026-11-26T15:10:00Z',
    updatedAt: '2026-11-27T18:05:00Z',
  },
  {
    id: 'task-nr-406',
    teamId: 'nuroast-main',
    title: 'Verify Firestore security rules across Admin and Employee roles',
    description:
      'Run automated rule checks covering PII isolation on /users, terminal state locking on completed tasks, and comment parent gates.',
    ticketId: 'NR-406',
    assigneeId: 'admin-ramanand',
    assigneeName: 'Ramanand Dubey',
    createdById: 'admin-ramanand',
    createdByName: 'Ramanand Dubey',
    startDate: '2026-11-28',
    dueDate: '2026-12-01',
    priority: 'high',
    status: 'todo',
    category: 'Today Task',
    estimatedTime: 60,
    actualTime: 0,
    clientName: 'Nuroast Internal',
    serviceType: 'Security',
    tags: ['firestore', 'rbac'],
    watcherIds: ['admin-ramanand', 'emp-meera'],
    orderIndex: 1,
    createdAt: '2026-11-28T07:00:00Z',
    updatedAt: '2026-11-28T07:00:00Z',
  },
];

export const PREVIEW_COMMENTS: Record<string, TaskComment[]> = {
  'task-nr-401': [
    {
      id: 'c-1',
      taskId: 'task-nr-401',
      teamId: 'nuroast-main',
      authorId: 'emp-arjun',
      authorName: 'Arjun Verma',
      content: 'Confirmed webhook retry jitter works under simulated 503 responses in staging.',
      participantIds: ['admin-ramanand', 'emp-arjun'],
      createdAt: '2026-11-28T08:15:00Z',
    },
  ],
};

export const PREVIEW_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    recipientId: 'admin-ramanand',
    actorId: 'emp-priya',
    actorName: 'Priya Sharma',
    type: 'status_changed',
    title: 'Task moved to Review',
    message: 'Priya Sharma moved NR-402 to Review for final sign-off.',
    taskId: 'task-nr-402',
    read: false,
    createdAt: '2026-11-28T08:30:00Z',
  },
  {
    id: 'notif-2',
    recipientId: 'admin-ramanand',
    actorId: 'emp-meera',
    actorName: 'Meera Nair',
    type: 'task_completed',
    title: 'Task completed',
    message: 'Meera Nair marked NR-404 (Hostinger 301 redirect rules) as Completed.',
    taskId: 'task-nr-404',
    read: false,
    createdAt: '2026-11-28T07:50:00Z',
  },
  {
    id: 'notif-3',
    recipientId: 'admin-ramanand',
    actorId: 'emp-arjun',
    actorName: 'Arjun Verma',
    type: 'task_overdue',
    title: 'Overdue task alert',
    message: 'NR-403 passed its due date (2026-11-27) and needs attention.',
    taskId: 'task-nr-403',
    read: true,
    createdAt: '2026-11-27T18:00:00Z',
  },
];

export const PREVIEW_ACTIVITY: ActivityLogItem[] = [
  {
    id: 'act-1',
    teamId: 'nuroast-main',
    actorId: 'emp-priya',
    actorName: 'Priya Sharma',
    targetUserId: 'admin-ramanand',
    action: 'status_updated',
    entityType: 'task',
    entityId: 'task-nr-402',
    summary: 'Moved NR-402 "Responsive Kanban drag-and-drop polish" to Review',
    createdAt: '2026-11-28T08:30:00Z',
  },
  {
    id: 'act-2',
    teamId: 'nuroast-main',
    actorId: 'emp-arjun',
    actorName: 'Arjun Verma',
    targetUserId: 'admin-ramanand',
    action: 'comment_added',
    entityType: 'comment',
    entityId: 'task-nr-401',
    summary: 'Commented on NR-401 regarding webhook retry jitter verification',
    createdAt: '2026-11-28T08:15:00Z',
  },
  {
    id: 'act-3',
    teamId: 'nuroast-main',
    actorId: 'emp-meera',
    actorName: 'Meera Nair',
    targetUserId: 'admin-ramanand',
    action: 'task_completed',
    entityType: 'task',
    entityId: 'task-nr-404',
    summary: 'Completed NR-404 "Configure Hostinger 301 redirect rules"',
    createdAt: '2026-11-28T07:50:00Z',
  },
];

export const PREVIEW_REPORTS: EmployeeReportRecord[] = [
  {
    id: 'rep-1',
    teamId: 'nuroast-main',
    employeeId: 'emp-priya',
    employeeName: 'Priya Sharma',
    submittedById: 'emp-priya',
    reportDate: '2026-11-27',
    taskCount: 3,
    totalActualTime: 135,
    totalEstimatedTime: 120,
    todayActualTime: 95,
    adhocActualTime: 40,
    formattedPreview:
      "PRIYA SHARMA's Task\n\nNR-402: Responsive Kanban drag-and-drop polish - Time: 55min, Status: Review.\nNR-398: Sidebar dark mode contrast fix - Time: 40min, Status: Done.\nNR-405: Catalog onboarding copy review - Time: 40min, Status: On Hold.\n\nTotal Actual Time: 135 min",
    sentToGoogleDocs: true,
    createdAt: '2026-11-27T18:10:00Z',
  },
  {
    id: 'rep-2',
    teamId: 'nuroast-main',
    employeeId: 'emp-meera',
    employeeName: 'Meera Nair',
    submittedById: 'emp-meera',
    reportDate: '2026-11-28',
    taskCount: 2,
    totalActualTime: 80,
    totalEstimatedTime: 75,
    todayActualTime: 50,
    adhocActualTime: 30,
    formattedPreview:
      "MEERA NAIR's Task\n\nNR-404: Configure Hostinger 301 redirect rules - Time: 30min, Status: Done.\nNR-400: Regression test suite for timesheet HTML parser - Time: 50min, Status: Done.\n\nTotal Actual Time: 80 min",
    sentToGoogleDocs: true,
    createdAt: '2026-11-28T07:55:00Z',
  },
];

export const SAMPLE_TIMESHEET_FILE_HTML = `<!doctype html>
<html lang="en">
<body>
  <div id="employee_name">Ramanand Dubey</div>
  <table>
    <thead>
      <tr>
        <th>Ticket ID</th>
        <th>Description</th>
        <th>Task Details</th>
        <th>Category</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>NR-401<br><b>In Progress</b></td>
        <td>Migrated checkout webhook retries to exponential backoff and added idempotency keys</td>
        <td>Client : Nuroast Commerce Service Type : Backend Engineering Task Name : Webhook Retry Patch Estimated Time : 60 min Actual Time : 45 min Status : Done</td>
        <td><input type="checkbox" data-on="Today Task" checked /> Today Task</td>
      </tr>
      <tr>
        <td>NR-406<br><b>Done</b></td>
        <td>Audited Firestore security rules for RBAC, PII isolation, and comment subcollections</td>
        <td>Client : Nuroast Internal Service Type : Security Task Name : Firestore Rules Audit Estimated Time : 45 min Actual Time : 40 min Status : Done</td>
        <td><input type="checkbox" data-on="Today Task" checked /> Today Task</td>
      </tr>
      <tr>
        <td>NR-410<br><b>In Progress</b></td>
        <td>Assisted support team with DNS verification for staging deployment</td>
        <td>Client : Malabar Roasters Service Type : DevOps Task Name : DNS Staging Support Estimated Time : 20 min Actual Time : 25 min Status : Done</td>
        <td><input type="checkbox" data-on="Today Task" /> Adhoc Task</td>
      </tr>
    </tbody>
  </table>
</body>
</html>`;
