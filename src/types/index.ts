export type UserRole = 'admin' | 'employee';
export type AccountStatus = 'active' | 'invited' | 'deactivated';

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'completed' | 'on_hold';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type AppRoute =
  | 'login'
  | 'dashboard'
  | 'my-tasks'
  | 'all-tasks'
  | 'kanban'
  | 'task-detail'
  | 'task-form'
  | 'team'
  | 'reports'
  | 'extractor'
  | 'analytics'
  | 'notifications'
  | 'activity'
  | 'settings'
  | 'privacy-policy'
  | 'terms-of-service';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  status: AccountStatus;
  teamId: string;
  jobTitle?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeamDirectoryMember {
  userId: string;
  displayName: string;
  email?: string; // Only populated for admins from /users
  photoURL?: string;
  role: UserRole;
  status: AccountStatus;
  teamId: string;
  jobTitle?: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  teamId: string;
  title: string;
  description: string;
  ticketId: string;
  assigneeId: string;
  assigneeName: string;
  createdById: string;
  createdByName: string;
  startDate: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  category: string;
  estimatedTime: number;
  actualTime: number;
  clientName: string;
  serviceType: string;
  tags: string[];
  watcherIds: string[];
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskComment {
  id: string;
  taskId: string;
  teamId: string;
  authorId: string;
  authorName: string;
  content: string;
  participantIds: string[];
  createdAt: string;
}

export type NotificationType =
  | 'task_assigned'
  | 'task_reassigned'
  | 'status_changed'
  | 'comment_added'
  | 'deadline_upcoming'
  | 'task_overdue'
  | 'task_completed'
  | 'report_submitted';

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  type: NotificationType;
  title: string;
  message: string;
  taskId?: string;
  read: boolean;
  createdAt: string;
}

export interface ActivityLogItem {
  id: string;
  teamId: string;
  actorId: string;
  actorName: string;
  targetUserId?: string;
  action: string;
  entityType: 'task' | 'comment' | 'member' | 'report' | 'settings';
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface WorkspaceSettings {
  teamId: string;
  workspaceName: string;
  categories: string[];
  allowEmployeeTaskCreation: boolean;
  googleDocTitle: string;
  updatedBy: string;
  updatedAt: string;
}

export interface ExtractedTimesheetTask {
  id: string;
  ticketId: string;
  description: string;
  client: string;
  serviceType: string;
  taskName: string;
  estimatedTime: number;
  actualTime: number;
  status: string;
  category: 'today' | 'adhoc';
}

export interface ExtractedTimesheetReport {
  employeeName: string;
  tasks: ExtractedTimesheetTask[];
  todayTasks: ExtractedTimesheetTask[];
  adhocTasks: ExtractedTimesheetTask[];
  totalActualTime: number;
  totalEstimatedTime: number;
  todayActualTime: number;
  adhocActualTime: number;
  adhocEstimatedTime: number;
}

export interface EmployeeReportRecord {
  id: string;
  teamId: string;
  employeeId: string;
  employeeName: string;
  submittedById: string;
  reportDate: string;
  taskCount: number;
  totalActualTime: number;
  totalEstimatedTime: number;
  todayActualTime: number;
  adhocActualTime: number;
  formattedPreview: string;
  sentToGoogleDocs: boolean;
  createdAt: string;
}

export interface BoldRange {
  start: number;
  end: number;
}

export interface GoogleDocsPayload {
  text: string;
  boldRanges: BoldRange[];
}

export interface TaskFilterState {
  search: string;
  employeeId: string;
  status: TaskStatus | 'all';
  priority: TaskPriority | 'all';
  category: string;
  createdFrom: string;
  dueBefore: string;
  sortBy: 'newest' | 'oldest' | 'deadline' | 'priority' | 'updated';
}
