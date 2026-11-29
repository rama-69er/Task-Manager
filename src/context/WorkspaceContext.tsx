import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAILS,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogleFirebase,
  signOutUser,
} from '../lib/firebase';
import {
  PREVIEW_ACTIVITY,
  PREVIEW_ADMIN_USER,
  PREVIEW_COMMENTS,
  PREVIEW_NOTIFICATIONS,
  PREVIEW_REPORTS,
  PREVIEW_SETTINGS,
  PREVIEW_TASKS,
  PREVIEW_TEAM_MEMBERS,
} from '../lib/seedData';
import type {
  AccountStatus,
  ActivityLogItem,
  EmployeeReportRecord,
  NotificationItem,
  TaskComment,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TeamDirectoryMember,
  UserProfile,
  UserRole,
  WorkspaceSettings,
} from '../types';
import { DEFAULT_TEAM_ID } from '../utils/timesheetExtractor';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

export interface TaskInput {
  title: string;
  description: string;
  ticketId: string;
  assigneeId: string;
  assigneeName: string;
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
}

interface WorkspaceContextValue {
  authReady: boolean;
  isPreviewMode: boolean;
  currentUser: UserProfile | null;
  isAdmin: boolean;
  syncStatus: 'live' | 'preview' | 'connecting' | 'error';
  darkMode: boolean;
  toggleDarkMode: () => void;

  tasks: TaskItem[];
  tasksLoading: boolean;
  teamMembers: TeamDirectoryMember[];
  notifications: NotificationItem[];
  activityLogs: ActivityLogItem[];
  reports: EmployeeReportRecord[];
  settings: WorkspaceSettings;

  // Auth actions
  signInWithGoogle: () => Promise<void>;
  enterPreviewMode: (role?: UserRole) => void;
  switchPreviewRole: (role: UserRole) => void;
  logout: () => Promise<void>;

  // Task CRUD + Kanban actions
  createTask: (input: TaskInput) => Promise<string>;
  updateTask: (taskId: string, updates: Partial<TaskInput> & { orderIndex?: number }) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  duplicateTask: (task: TaskItem) => Promise<string>;
  moveTaskKanban: (taskId: string, newStatus: TaskStatus, newOrderIndex: number) => Promise<void>;

  // Comments
  getCommentsForTask: (taskId: string) => TaskComment[];
  subscribeTaskComments: (taskId: string, cb: (comments: TaskComment[]) => void) => () => void;
  addTaskComment: (task: TaskItem, content: string) => Promise<void>;

  // Team management (Admin)
  inviteTeamMember: (payload: {
    displayName: string;
    email: string;
    role: UserRole;
    jobTitle: string;
  }) => Promise<void>;
  updateMemberRoleStatus: (
    userId: string,
    updates: { role?: UserRole; status?: AccountStatus; jobTitle?: string }
  ) => Promise<void>;
  removeTeamMember: (userId: string) => Promise<void>;

  // Notifications
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  // Reports
  saveEmployeeReport: (payload: {
    employeeName: string;
    taskCount: number;
    totalActualTime: number;
    totalEstimatedTime: number;
    todayActualTime: number;
    adhocActualTime: number;
    formattedPreview: string;
    sentToGoogleDocs: boolean;
  }) => Promise<void>;

  // Settings
  updateSettings: (updates: Partial<Pick<WorkspaceSettings, 'workspaceName' | 'categories' | 'allowEmployeeTaskCreation' | 'googleDocTitle'>>) => Promise<void>;

  // UI feedback
  toasts: ToastMessage[];
  showToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  confirmDialog: ConfirmDialogState | null;
  openConfirmDialog: (dialog: ConfirmDialogState) => void;
  closeConfirmDialog: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  if (typeof (val as any)?.toDate === 'function') return (val as any).toDate().toISOString();
  return new Date().toISOString();
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampString(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [syncStatus, setSyncStatus] = useState<'live' | 'preview' | 'connecting' | 'error'>('connecting');

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [teamMembers, setTeamMembers] = useState<TeamDirectoryMember[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [reports, setReports] = useState<EmployeeReportRecord[]>([]);
  const [settings, setSettings] = useState<WorkspaceSettings>(PREVIEW_SETTINGS);
  const [previewComments, setPreviewComments] = useState<Record<string, TaskComment[]>>(PREVIEW_COMMENTS);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = makeDocId('toast');
    setToasts((prev) => [...prev.slice(-1), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const openConfirmDialog = useCallback((dialog: ConfirmDialogState) => {
    setConfirmDialog(dialog);
  }, []);

  const closeConfirmDialog = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  const enterPreviewMode = useCallback((role: UserRole = 'admin') => {
    setIsPreviewMode(true);
    setSyncStatus('preview');
    const previewUser =
      role === 'admin'
        ? PREVIEW_ADMIN_USER
        : {
            ...PREVIEW_ADMIN_USER,
            uid: 'emp-priya',
            displayName: 'Priya Sharma',
            email: 'priya.sharma@nuroast.in',
            role: 'employee' as UserRole,
            jobTitle: 'Senior Frontend Developer',
          };
    setCurrentUser(previewUser);
    setTasks(PREVIEW_TASKS);
    setTeamMembers(PREVIEW_TEAM_MEMBERS);
    setNotifications(PREVIEW_NOTIFICATIONS);
    setActivityLogs(PREVIEW_ACTIVITY);
    setReports(PREVIEW_REPORTS);
    setSettings(PREVIEW_SETTINGS);
    setTasksLoading(false);
    setAuthReady(true);
  }, []);

  const switchPreviewRole = useCallback(
    (role: UserRole) => {
      if (!isPreviewMode) return;
      if (role === 'admin') {
        setCurrentUser(PREVIEW_ADMIN_USER);
        showToast('Switched preview perspective to Administrator', 'info');
      } else {
        setCurrentUser({
          ...PREVIEW_ADMIN_USER,
          uid: 'emp-priya',
          displayName: 'Priya Sharma',
          email: 'priya.sharma@nuroast.in',
          role: 'employee',
          jobTitle: 'Senior Frontend Developer',
        });
        showToast('Switched preview perspective to Employee (Priya Sharma)', 'info');
      }
    },
    [isPreviewMode, showToast]
  );

  // Check ?autostart=1 for automated testability (Ultra Mode)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      enterPreviewMode('admin');
    }
  }, [enterPreviewMode]);

  // Ensure authenticated Firebase user has profile & directory entries in Firestore
  const bootstrapFirebaseUser = useCallback(async (fbUser: FirebaseUser): Promise<UserProfile> => {
    const emailLower = (fbUser.email || '').toLowerCase();
    const isBootstrap = BOOTSTRAP_ADMIN_EMAILS.includes(emailLower);

    const userRef = doc(db, 'users', fbUser.uid);
    let existingProfile: UserProfile | null = null;

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const d = snap.data();
        existingProfile = {
          uid: fbUser.uid,
          displayName: d.displayName || fbUser.displayName || 'Team Member',
          email: d.email || fbUser.email || '',
          photoURL: d.photoURL || fbUser.photoURL || '',
          role: d.role === 'admin' ? 'admin' : 'employee',
          status: d.status || 'active',
          teamId: d.teamId || DEFAULT_TEAM_ID,
          jobTitle: d.jobTitle || '',
          createdAt: toIsoString(d.createdAt),
          updatedAt: toIsoString(d.updatedAt),
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${fbUser.uid}`);
    }

    // Check admins registry too
    let hasAdminDoc = false;
    try {
      const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
      hasAdminDoc = adminSnap.exists();
    } catch {
      hasAdminDoc = false;
    }

    const effectiveRole: UserRole =
      isBootstrap || hasAdminDoc || existingProfile?.role === 'admin' ? 'admin' : 'employee';

    if (!existingProfile) {
      const displayName = clampString(fbUser.displayName || fbUser.email?.split('@')[0] || 'Team Member', 120);
      const email = clampString(fbUser.email || '', 200);
      const photoURL = clampString(fbUser.photoURL || '', 500);
      const jobTitle = effectiveRole === 'admin' ? 'Administrator' : 'Team Member';

      const batch = writeBatch(db);
      batch.set(userRef, {
        uid: fbUser.uid,
        displayName,
        email,
        photoURL,
        role: effectiveRole,
        status: 'active',
        teamId: DEFAULT_TEAM_ID,
        jobTitle,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'teamDirectory', fbUser.uid), {
        userId: fbUser.uid,
        displayName,
        photoURL,
        role: effectiveRole,
        status: 'active',
        teamId: DEFAULT_TEAM_ID,
        jobTitle,
        updatedAt: serverTimestamp(),
      });

      if (effectiveRole === 'admin' && !hasAdminDoc) {
        batch.set(doc(db, 'admins', fbUser.uid), {
          uid: fbUser.uid,
          grantedBy: fbUser.uid,
          createdAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${fbUser.uid}`);
      }

      return {
        uid: fbUser.uid,
        displayName,
        email,
        photoURL,
        role: effectiveRole,
        status: 'active',
        teamId: DEFAULT_TEAM_ID,
        jobTitle,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    return { ...existingProfile, role: effectiveRole };
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' && !fbUser) {
        return;
      }

      if (!fbUser) {
        if (!isPreviewMode) {
          setCurrentUser(null);
          setTasks([]);
          setTeamMembers([]);
          setNotifications([]);
          setActivityLogs([]);
          setReports([]);
          setTasksLoading(false);
          setSyncStatus('connecting');
        }
        setAuthReady(true);
        return;
      }

      try {
        setIsPreviewMode(false);
        setSyncStatus('connecting');
        const profile = await bootstrapFirebaseUser(fbUser);
        if (profile.status === 'deactivated') {
          await signOutUser();
          setCurrentUser(null);
          showToast('Your account has been deactivated by an administrator.', 'error');
          setAuthReady(true);
          return;
        }
        setCurrentUser(profile);
        setSyncStatus('live');
      } catch (err) {
        console.error('Auth bootstrap error:', err);
        setSyncStatus('error');
        showToast('Unable to initialize your workspace profile. Check Firestore permissions.', 'error');
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, [bootstrapFirebaseUser, isPreviewMode, showToast]);

  const isAdmin = currentUser?.role === 'admin';

  // Real-time Firestore listeners (ONLY attached when signed in and not in preview mode)
  useEffect(() => {
    if (!authReady || !currentUser || isPreviewMode) return;

    setTasksLoading(true);
    const unsubscribers: Array<() => void> = [];

    // 1. Tasks listener (real-time across all authorized clients)
    const tasksQuery = isAdmin
      ? query(collection(db, 'tasks'), orderBy('updatedAt', 'desc'), limit(200))
      : query(
          collection(db, 'tasks'),
          where('watcherIds', 'array-contains', currentUser.uid),
          limit(200)
        );

    unsubscribers.push(
      onSnapshot(
        tasksQuery,
        (snapshot) => {
          const loaded: TaskItem[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              teamId: d.teamId || DEFAULT_TEAM_ID,
              title: d.title || '',
              description: d.description || '',
              ticketId: d.ticketId || '',
              assigneeId: d.assigneeId || '',
              assigneeName: d.assigneeName || 'Unassigned',
              createdById: d.createdById || '',
              createdByName: d.createdByName || '',
              startDate: d.startDate || '',
              dueDate: d.dueDate || '',
              priority: d.priority || 'medium',
              status: d.status || 'todo',
              category: d.category || 'Today Task',
              estimatedTime: Number(d.estimatedTime) || 0,
              actualTime: Number(d.actualTime) || 0,
              clientName: d.clientName || '',
              serviceType: d.serviceType || '',
              tags: Array.isArray(d.tags) ? d.tags : [],
              watcherIds: Array.isArray(d.watcherIds) ? d.watcherIds : [],
              orderIndex: Number(d.orderIndex) || 0,
              createdAt: toIsoString(d.createdAt),
              updatedAt: toIsoString(d.updatedAt),
            };
          });
          setTasks(loaded);
          setTasksLoading(false);
          setSyncStatus('live');
        },
        (error) => {
          setTasksLoading(false);
          setSyncStatus('error');
          handleFirestoreError(error, OperationType.LIST, 'tasks');
        }
      )
    );

    // 2. Team directory listener (non-PII for everyone; emails merged for admins from /users)
    const dirQuery = query(
      collection(db, 'teamDirectory'),
      where('teamId', '==', DEFAULT_TEAM_ID),
      limit(100)
    );
    unsubscribers.push(
      onSnapshot(
        dirQuery,
        (snapshot) => {
          const loaded: TeamDirectoryMember[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              userId: d.userId || docSnap.id,
              displayName: d.displayName || 'Team Member',
              photoURL: d.photoURL || '',
              role: d.role === 'admin' ? 'admin' : 'employee',
              status: d.status || 'active',
              teamId: d.teamId || DEFAULT_TEAM_ID,
              jobTitle: d.jobTitle || '',
              updatedAt: toIsoString(d.updatedAt),
            };
          });
          setTeamMembers((prev) => {
            const emailMap = new Map(prev.map((m) => [m.userId, m.email]));
            return loaded.map((m) => ({ ...m, email: emailMap.get(m.userId) }));
          });
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'teamDirectory');
        }
      )
    );

    if (isAdmin) {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'users'), limit(100)),
          (snapshot) => {
            const emailByUid = new Map<string, string>();
            snapshot.docs.forEach((docSnap) => {
              const d = docSnap.data();
              emailByUid.set(docSnap.id, d.email || '');
            });
            setTeamMembers((prev) =>
              prev.map((m) => ({ ...m, email: emailByUid.get(m.userId) ?? m.email }))
            );
          },
          () => {
            // Non-bootstrap admins may not have list on /users; ignore gracefully
          }
        )
      );
    }

    // 3. Notifications listener (recipient-scoped)
    const notifQuery = query(
      collection(db, 'notifications'),
      where('recipientId', '==', currentUser.uid),
      limit(100)
    );
    unsubscribers.push(
      onSnapshot(
        notifQuery,
        (snapshot) => {
          const loaded: NotificationItem[] = snapshot.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                recipientId: d.recipientId,
                actorId: d.actorId,
                actorName: d.actorName || 'Teammate',
                type: d.type || 'status_changed',
                title: d.title || 'Update',
                message: d.message || '',
                taskId: d.taskId || '',
                read: Boolean(d.read),
                createdAt: toIsoString(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setNotifications(loaded);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'notifications');
        }
      )
    );

    // 4. Activity logs listener
    const actQuery = isAdmin
      ? query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(100))
      : query(
          collection(db, 'activityLogs'),
          where('actorId', '==', currentUser.uid),
          limit(100)
        );
    unsubscribers.push(
      onSnapshot(
        actQuery,
        (snapshot) => {
          const loaded: ActivityLogItem[] = snapshot.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                teamId: d.teamId || DEFAULT_TEAM_ID,
                actorId: d.actorId,
                actorName: d.actorName || 'Teammate',
                targetUserId: d.targetUserId || '',
                action: d.action || 'updated',
                entityType: d.entityType || 'task',
                entityId: d.entityId || '',
                summary: d.summary || '',
                createdAt: toIsoString(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setActivityLogs(loaded);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'activityLogs');
        }
      )
    );

    // 5. Reports listener
    const reportsQuery = isAdmin
      ? query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(100))
      : query(
          collection(db, 'reports'),
          where('submittedById', '==', currentUser.uid),
          limit(100)
        );
    unsubscribers.push(
      onSnapshot(
        reportsQuery,
        (snapshot) => {
          const loaded: EmployeeReportRecord[] = snapshot.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                teamId: d.teamId || DEFAULT_TEAM_ID,
                employeeId: d.employeeId,
                employeeName: d.employeeName,
                submittedById: d.submittedById,
                reportDate: d.reportDate,
                taskCount: Number(d.taskCount) || 0,
                totalActualTime: Number(d.totalActualTime) || 0,
                totalEstimatedTime: Number(d.totalEstimatedTime) || 0,
                todayActualTime: Number(d.todayActualTime) || 0,
                adhocActualTime: Number(d.adhocActualTime) || 0,
                formattedPreview: d.formattedPreview || '',
                sentToGoogleDocs: Boolean(d.sentToGoogleDocs),
                createdAt: toIsoString(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setReports(loaded);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'reports');
        }
      )
    );

    // 6. Settings listener
    unsubscribers.push(
      onSnapshot(
        doc(db, 'settings', DEFAULT_TEAM_ID),
        (docSnap) => {
          if (docSnap.exists()) {
            const d = docSnap.data();
            setSettings({
              teamId: d.teamId || DEFAULT_TEAM_ID,
              workspaceName: d.workspaceName || "Team's Task Manager",
              categories:
                Array.isArray(d.categories) && d.categories.length
                  ? d.categories
                  : ['Today Task', 'Adhoc Task'],
              allowEmployeeTaskCreation: Boolean(d.allowEmployeeTaskCreation ?? true),
              googleDocTitle: d.googleDocTitle || 'Master Daily Team Task Reports',
              updatedBy: d.updatedBy || '',
              updatedAt: toIsoString(d.updatedAt),
            });
          }
        },
        () => {
          // Use defaults if settings doc hasn't been created yet
        }
      )
    );

    return () => {
      unsubscribers.forEach((u) => u());
    };
  }, [authReady, currentUser, isAdmin, isPreviewMode]);

  // Helper to log activity & optionally notify recipient
  const recordActivityAndNotify = useCallback(
    async (params: {
      action: string;
      entityType: ActivityLogItem['entityType'];
      entityId: string;
      summary: string;
      targetUserId?: string;
      notification?: {
        recipientId: string;
        type: NotificationItem['type'];
        title: string;
        message: string;
        taskId?: string;
      };
    }) => {
      if (!currentUser) return;

      const nowIso = new Date().toISOString();
      const logId = makeDocId('log');

      if (isPreviewMode) {
        setActivityLogs((prev) => [
          {
            id: logId,
            teamId: DEFAULT_TEAM_ID,
            actorId: currentUser.uid,
            actorName: currentUser.displayName,
            targetUserId: params.targetUserId,
            action: params.action,
            entityType: params.entityType,
            entityId: params.entityId,
            summary: params.summary,
            createdAt: nowIso,
          },
          ...prev,
        ]);
        if (params.notification) {
          setNotifications((prev) => [
            {
              id: makeDocId('notif'),
              recipientId: params.notification!.recipientId,
              actorId: currentUser.uid,
              actorName: currentUser.displayName,
              type: params.notification!.type,
              title: params.notification!.title,
              message: params.notification!.message,
              taskId: params.notification!.taskId,
              read: false,
              createdAt: nowIso,
            },
            ...prev,
          ]);
        }
        return;
      }

      try {
        await setDoc(doc(db, 'activityLogs', logId), {
          teamId: DEFAULT_TEAM_ID,
          actorId: currentUser.uid,
          actorName: clampString(currentUser.displayName, 120),
          targetUserId: clampString(params.targetUserId || currentUser.uid, 128),
          action: clampString(params.action, 80),
          entityType: params.entityType,
          entityId: clampString(params.entityId, 128),
          summary: clampString(params.summary, 500),
          createdAt: serverTimestamp(),
        });

        if (params.notification && params.notification.recipientId) {
          const notifId = makeDocId('notif');
          await setDoc(doc(db, 'notifications', notifId), {
            recipientId: clampString(params.notification.recipientId, 128),
            actorId: currentUser.uid,
            actorName: clampString(currentUser.displayName, 120),
            type: params.notification.type,
            title: clampString(params.notification.title, 160),
            message: clampString(params.notification.message, 500),
            taskId: clampString(params.notification.taskId || '', 128),
            read: false,
            createdAt: serverTimestamp(),
          });
        }
      } catch (error) {
        console.error('Activity/Notification write error:', error);
      }
    },
    [currentUser, isPreviewMode]
  );

  // Auth Actions
  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithGoogleFirebase(true);
      showToast('Signed in with Google successfully.');
    } catch (error: any) {
      const msg =
        error?.code === 'auth/popup-closed-by-user'
          ? 'Sign-in popup was closed before completing.'
          : error?.message || 'Google Sign-In failed.';
      showToast(msg, 'error');
      throw error;
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    if (isPreviewMode) {
      setIsPreviewMode(false);
      setCurrentUser(null);
      setTasks([]);
      showToast('Exited preview mode.', 'info');
      return;
    }
    await signOutUser();
    setCurrentUser(null);
    showToast('Signed out securely.', 'info');
  }, [isPreviewMode, showToast]);

  // Task CRUD
  const createTask = useCallback(
    async (input: TaskInput): Promise<string> => {
      if (!currentUser) throw new Error('Authentication required');
      if (!isAdmin && !settings.allowEmployeeTaskCreation) {
        showToast('Task creation is currently restricted to administrators.', 'error');
        throw new Error('Permission denied');
      }

      const taskId = makeDocId('task');
      const nowIso = new Date().toISOString();
      const watcherSet = new Set<string>([currentUser.uid, input.assigneeId || currentUser.uid]);
      const watcherIds = Array.from(watcherSet).slice(0, 50);
      const tags = input.tags.map((t) => clampString(t, 40)).filter(Boolean).slice(0, 10);
      const orderIndex = tasks.filter((t) => t.status === input.status).length;

      const taskPayload = {
        teamId: DEFAULT_TEAM_ID,
        title: clampString(input.title, 200),
        description: clampString(input.description, 5000),
        ticketId: clampString(input.ticketId, 80),
        assigneeId: clampString(input.assigneeId || currentUser.uid, 128),
        assigneeName: clampString(input.assigneeName || currentUser.displayName, 120),
        createdById: currentUser.uid,
        createdByName: clampString(currentUser.displayName, 120),
        startDate: clampString(input.startDate, 40),
        dueDate: clampString(input.dueDate, 40),
        priority: input.priority,
        status: input.status,
        category: clampString(input.category || 'Today Task', 60),
        estimatedTime: Math.max(0, Math.min(100000, Number(input.estimatedTime) || 0)),
        actualTime: Math.max(0, Math.min(100000, Number(input.actualTime) || 0)),
        clientName: clampString(input.clientName, 120),
        serviceType: clampString(input.serviceType, 120),
        tags,
        watcherIds,
        orderIndex,
      };

      if (isPreviewMode) {
        const created: TaskItem = {
          id: taskId,
          ...taskPayload,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setTasks((prev) => [created, ...prev]);
      } else {
        try {
          await setDoc(doc(db, 'tasks', taskId), {
            ...taskPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `tasks/${taskId}`);
        }
      }

      await recordActivityAndNotify({
        action: 'task_created',
        entityType: 'task',
        entityId: taskId,
        targetUserId: taskPayload.assigneeId,
        summary: `Created ${taskPayload.ticketId ? `${taskPayload.ticketId} ` : ''}"${taskPayload.title}" assigned to ${taskPayload.assigneeName}`,
        notification: {
          recipientId: taskPayload.assigneeId,
          type: 'task_assigned',
          title: 'New task assigned',
          message: `${currentUser.displayName} assigned "${taskPayload.title}" to ${taskPayload.assigneeName}.`,
          taskId,
        },
      });

      showToast('Task created successfully.');
      return taskId;
    },
    [currentUser, isAdmin, isPreviewMode, recordActivityAndNotify, settings.allowEmployeeTaskCreation, showToast, tasks]
  );

  const updateTask = useCallback(
    async (taskId: string, updates: Partial<TaskInput> & { orderIndex?: number }) => {
      if (!currentUser) return;
      const existing = tasks.find((t) => t.id === taskId);
      if (!existing) return;

      if (!isAdmin && existing.status === 'completed') {
        showToast('Completed tasks are locked. Ask an administrator to reopen.', 'error');
        return;
      }

      const nextStatus = updates.status ?? existing.status;
      const nextAssigneeId = updates.assigneeId ?? existing.assigneeId;
      const nextAssigneeName = updates.assigneeName ?? existing.assigneeName;

      const sanitizedUpdates: Record<string, unknown> = {};
      if (updates.title !== undefined) sanitizedUpdates.title = clampString(updates.title, 200);
      if (updates.description !== undefined) sanitizedUpdates.description = clampString(updates.description, 5000);
      if (updates.ticketId !== undefined) sanitizedUpdates.ticketId = clampString(updates.ticketId, 80);
      if (updates.startDate !== undefined) sanitizedUpdates.startDate = clampString(updates.startDate, 40);
      if (updates.dueDate !== undefined) sanitizedUpdates.dueDate = clampString(updates.dueDate, 40);
      if (updates.priority !== undefined) sanitizedUpdates.priority = updates.priority;
      if (updates.status !== undefined) sanitizedUpdates.status = updates.status;
      if (updates.category !== undefined) sanitizedUpdates.category = clampString(updates.category, 60);
      if (updates.estimatedTime !== undefined)
        sanitizedUpdates.estimatedTime = Math.max(0, Math.min(100000, Number(updates.estimatedTime) || 0));
      if (updates.actualTime !== undefined)
        sanitizedUpdates.actualTime = Math.max(0, Math.min(100000, Number(updates.actualTime) || 0));
      if (updates.clientName !== undefined) sanitizedUpdates.clientName = clampString(updates.clientName, 120);
      if (updates.serviceType !== undefined) sanitizedUpdates.serviceType = clampString(updates.serviceType, 120);
      if (updates.tags !== undefined)
        sanitizedUpdates.tags = updates.tags.map((t) => clampString(t, 40)).filter(Boolean).slice(0, 10);
      if (updates.orderIndex !== undefined)
        sanitizedUpdates.orderIndex = Math.max(0, Math.min(1000000, Number(updates.orderIndex) || 0));

      if (isAdmin && updates.assigneeId !== undefined) {
        sanitizedUpdates.assigneeId = clampString(updates.assigneeId, 128);
        sanitizedUpdates.assigneeName = clampString(nextAssigneeName, 120);
        const watchers = Array.from(new Set([...existing.watcherIds, updates.assigneeId])).slice(0, 50);
        sanitizedUpdates.watcherIds = watchers;
      }

      if (isPreviewMode) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, ...(sanitizedUpdates as Partial<TaskItem>), updatedAt: new Date().toISOString() }
              : t
          )
        );
      } else {
        try {
          await updateDoc(doc(db, 'tasks', taskId), {
            ...sanitizedUpdates,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `tasks/${taskId}`);
        }
      }

      const reassigned = nextAssigneeId !== existing.assigneeId;
      const statusChanged = nextStatus !== existing.status;

      if (reassigned || statusChanged) {
        await recordActivityAndNotify({
          action: reassigned ? 'task_reassigned' : nextStatus === 'completed' ? 'task_completed' : 'status_updated',
          entityType: 'task',
          entityId: taskId,
          targetUserId: nextAssigneeId,
          summary: reassigned
            ? `Reassigned "${existing.title}" to ${nextAssigneeName}`
            : `Updated "${existing.title}" status to ${nextStatus.replace('_', ' ')}`,
          notification: {
            recipientId: nextAssigneeId,
            type: reassigned
              ? 'task_reassigned'
              : nextStatus === 'completed'
                ? 'task_completed'
                : 'status_changed',
            title: reassigned
              ? 'Task reassigned'
              : nextStatus === 'completed'
                ? 'Task completed'
                : 'Task status updated',
            message: reassigned
              ? `${currentUser.displayName} reassigned "${existing.title}" to ${nextAssigneeName}.`
              : `${currentUser.displayName} changed "${existing.title}" to ${nextStatus.replace('_', ' ')}.`,
            taskId,
          },
        });
      }

      showToast('Task updated.');
    },
    [currentUser, isAdmin, isPreviewMode, recordActivityAndNotify, showToast, tasks]
  );

  const moveTaskKanban = useCallback(
    async (taskId: string, newStatus: TaskStatus, newOrderIndex: number) => {
      if (!currentUser) return;
      const existing = tasks.find((t) => t.id === taskId);
      if (!existing) return;

      if (!isAdmin && existing.status === 'completed' && newStatus !== 'completed') {
        showToast('Completed tasks are locked. Only an administrator can reopen them.', 'error');
        return;
      }

      // Optimistic local state update for responsive Kanban feel
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, status: newStatus, orderIndex: newOrderIndex, updatedAt: new Date().toISOString() }
            : t
        )
      );

      if (!isPreviewMode) {
        try {
          await updateDoc(doc(db, 'tasks', taskId), {
            status: newStatus,
            orderIndex: Math.max(0, Math.min(1000000, newOrderIndex)),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `tasks/${taskId}`);
        }
      }

      if (existing.status !== newStatus) {
        await recordActivityAndNotify({
          action: newStatus === 'completed' ? 'task_completed' : 'status_updated',
          entityType: 'task',
          entityId: taskId,
          targetUserId: existing.assigneeId,
          summary: `Moved ${existing.ticketId || existing.title} to ${newStatus.replace('_', ' ')}`,
          notification: {
            recipientId: existing.assigneeId,
            type: newStatus === 'completed' ? 'task_completed' : 'status_changed',
            title: newStatus === 'completed' ? 'Task completed' : 'Kanban status updated',
            message: `${currentUser.displayName} moved "${existing.title}" to ${newStatus.replace('_', ' ')}.`,
            taskId,
          },
        });
      }
    },
    [currentUser, isAdmin, isPreviewMode, recordActivityAndNotify, showToast, tasks]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (!currentUser) return;
      const existing = tasks.find((t) => t.id === taskId);
      if (!existing) return;

      if (isPreviewMode) {
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
      } else {
        try {
          await deleteDoc(doc(db, 'tasks', taskId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `tasks/${taskId}`);
        }
      }

      await recordActivityAndNotify({
        action: 'task_deleted',
        entityType: 'task',
        entityId: taskId,
        targetUserId: existing.assigneeId,
        summary: `Deleted task ${existing.ticketId ? `${existing.ticketId} ` : ''}"${existing.title}"`,
      });
      showToast('Task permanently deleted.', 'info');
    },
    [currentUser, isPreviewMode, recordActivityAndNotify, showToast, tasks]
  );

  const duplicateTask = useCallback(
    async (task: TaskItem): Promise<string> => {
      return createTask({
        title: `${task.title} (Copy)`,
        description: task.description,
        ticketId: task.ticketId ? `${task.ticketId}-COPY` : '',
        assigneeId: task.assigneeId,
        assigneeName: task.assigneeName,
        startDate: task.startDate,
        dueDate: task.dueDate,
        priority: task.priority,
        status: 'todo',
        category: task.category,
        estimatedTime: task.estimatedTime,
        actualTime: 0,
        clientName: task.clientName,
        serviceType: task.serviceType,
        tags: [...task.tags],
      });
    },
    [createTask]
  );

  // Comments
  const getCommentsForTask = useCallback(
    (taskId: string) => previewComments[taskId] || [],
    [previewComments]
  );

  const subscribeTaskComments = useCallback(
    (taskId: string, cb: (comments: TaskComment[]) => void) => {
      if (isPreviewMode) {
        cb(previewComments[taskId] || []);
        return () => {};
      }
      if (!currentUser) return () => {};

      const q = isAdmin
        ? query(collection(db, 'tasks', taskId, 'comments'), orderBy('createdAt', 'asc'), limit(100))
        : query(
            collection(db, 'tasks', taskId, 'comments'),
            where('participantIds', 'array-contains', currentUser.uid),
            limit(100)
          );

      return onSnapshot(
        q,
        (snap) => {
          const loaded: TaskComment[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                taskId,
                teamId: d.teamId || DEFAULT_TEAM_ID,
                authorId: d.authorId,
                authorName: d.authorName || 'Teammate',
                content: d.content || '',
                participantIds: Array.isArray(d.participantIds) ? d.participantIds : [],
                createdAt: toIsoString(d.createdAt),
              };
            })
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          cb(loaded);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, `tasks/${taskId}/comments`);
        }
      );
    },
    [currentUser, isAdmin, isPreviewMode, previewComments]
  );

  const addTaskComment = useCallback(
    async (task: TaskItem, content: string) => {
      if (!currentUser) return;
      const trimmed = clampString(content, 2000);
      if (!trimmed) return;

      const commentId = makeDocId('cmt');
      const participantIds = Array.from(
        new Set([currentUser.uid, task.assigneeId, task.createdById, ...task.watcherIds].filter(Boolean))
      ).slice(0, 50);

      if (isPreviewMode) {
        const newComment: TaskComment = {
          id: commentId,
          taskId: task.id,
          teamId: DEFAULT_TEAM_ID,
          authorId: currentUser.uid,
          authorName: currentUser.displayName,
          content: trimmed,
          participantIds,
          createdAt: new Date().toISOString(),
        };
        setPreviewComments((prev) => ({
          ...prev,
          [task.id]: [...(prev[task.id] || []), newComment],
        }));
      } else {
        try {
          await setDoc(doc(db, 'tasks', task.id, 'comments', commentId), {
            taskId: task.id,
            teamId: DEFAULT_TEAM_ID,
            authorId: currentUser.uid,
            authorName: clampString(currentUser.displayName, 120),
            content: trimmed,
            participantIds,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `tasks/${task.id}/comments/${commentId}`);
        }
      }

      await recordActivityAndNotify({
        action: 'comment_added',
        entityType: 'comment',
        entityId: task.id,
        targetUserId: task.assigneeId,
        summary: `Commented on ${task.ticketId || task.title}`,
        notification: {
          recipientId: task.assigneeId,
          type: 'comment_added',
          title: 'New task comment',
          message: `${currentUser.displayName} commented on "${task.title}".`,
          taskId: task.id,
        },
      });

      showToast('Comment posted.');
    },
    [currentUser, isPreviewMode, recordActivityAndNotify, showToast]
  );

  // Team Management (Admin only)
  const inviteTeamMember = useCallback(
    async (payload: { displayName: string; email: string; role: UserRole; jobTitle: string }) => {
      if (!currentUser || !isAdmin) {
        showToast('Only administrators can invite team members.', 'error');
        return;
      }
      const memberId = makeDocId('usr');
      const nowIso = new Date().toISOString();
      const displayName = clampString(payload.displayName, 120);
      const email = clampString(payload.email.toLowerCase(), 200);
      const jobTitle = clampString(payload.jobTitle, 120);

      if (isPreviewMode) {
        setTeamMembers((prev) => [
          ...prev,
          {
            userId: memberId,
            displayName,
            email,
            role: payload.role,
            status: 'invited',
            teamId: DEFAULT_TEAM_ID,
            jobTitle,
            updatedAt: nowIso,
          },
        ]);
      } else {
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', memberId), {
          uid: memberId,
          displayName,
          email,
          photoURL: '',
          role: payload.role,
          status: 'invited',
          teamId: DEFAULT_TEAM_ID,
          jobTitle,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'teamDirectory', memberId), {
          userId: memberId,
          displayName,
          photoURL: '',
          role: payload.role,
          status: 'invited',
          teamId: DEFAULT_TEAM_ID,
          jobTitle,
          updatedAt: serverTimestamp(),
        });
        if (payload.role === 'admin') {
          batch.set(doc(db, 'admins', memberId), {
            uid: memberId,
            grantedBy: currentUser.uid,
            createdAt: serverTimestamp(),
          });
        }
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${memberId}`);
        }
      }

      await recordActivityAndNotify({
        action: 'member_invited',
        entityType: 'member',
        entityId: memberId,
        summary: `Invited ${displayName} (${payload.role}) to the team`,
      });
      showToast(`Invited ${displayName} to the team.`);
    },
    [currentUser, isAdmin, isPreviewMode, recordActivityAndNotify, showToast]
  );

  const updateMemberRoleStatus = useCallback(
    async (
      userId: string,
      updates: { role?: UserRole; status?: AccountStatus; jobTitle?: string }
    ) => {
      if (!currentUser || !isAdmin) {
        showToast('Only administrators can update team permissions.', 'error');
        return;
      }

      if (isPreviewMode) {
        setTeamMembers((prev) =>
          prev.map((m) =>
            m.userId === userId
              ? { ...m, ...updates, updatedAt: new Date().toISOString() }
              : m
          )
        );
      } else {
        const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (updates.role) patch.role = updates.role;
        if (updates.status) patch.status = updates.status;
        if (updates.jobTitle !== undefined) patch.jobTitle = clampString(updates.jobTitle, 120);

        try {
          await updateDoc(doc(db, 'teamDirectory', userId), patch);
          await updateDoc(doc(db, 'users', userId), patch);
          if (updates.role === 'admin') {
            await setDoc(doc(db, 'admins', userId), {
              uid: userId,
              grantedBy: currentUser.uid,
              createdAt: serverTimestamp(),
            });
          } else if (updates.role === 'employee' && userId !== currentUser.uid) {
            await deleteDoc(doc(db, 'admins', userId)).catch(() => {});
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
        }
      }

      await recordActivityAndNotify({
        action: 'member_updated',
        entityType: 'member',
        entityId: userId,
        summary: `Updated team member role/status (${updates.role || ''} ${updates.status || ''})`.trim(),
      });
      showToast('Team member updated.');
    },
    [currentUser, isAdmin, isPreviewMode, recordActivityAndNotify, showToast]
  );

  const removeTeamMember = useCallback(
    async (userId: string) => {
      if (!currentUser || !isAdmin || userId === currentUser.uid) return;
      if (isPreviewMode) {
        setTeamMembers((prev) => prev.filter((m) => m.userId !== userId));
      } else {
        try {
          await deleteDoc(doc(db, 'teamDirectory', userId));
          await deleteDoc(doc(db, 'users', userId));
          await deleteDoc(doc(db, 'admins', userId)).catch(() => {});
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `users/${userId}`);
        }
      }
      await recordActivityAndNotify({
        action: 'member_removed',
        entityType: 'member',
        entityId: userId,
        summary: 'Removed a team member from the workspace',
      });
      showToast('Team member removed.', 'info');
    },
    [currentUser, isAdmin, isPreviewMode, recordActivityAndNotify, showToast]
  );

  // Notifications
  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );
      if (!isPreviewMode && currentUser) {
        try {
          await updateDoc(doc(db, 'notifications', notificationId), { read: true });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
        }
      }
    },
    [currentUser, isPreviewMode]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (!unreadIds.length) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (!isPreviewMode && currentUser) {
      const batch = writeBatch(db);
      unreadIds.forEach((id) => batch.update(doc(db, 'notifications', id), { read: true }));
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'notifications');
      }
    }
    showToast('All notifications marked as read.');
  }, [currentUser, isPreviewMode, notifications, showToast]);

  // Reports
  const saveEmployeeReport = useCallback(
    async (payload: {
      employeeName: string;
      taskCount: number;
      totalActualTime: number;
      totalEstimatedTime: number;
      todayActualTime: number;
      adhocActualTime: number;
      formattedPreview: string;
      sentToGoogleDocs: boolean;
    }) => {
      if (!currentUser) return;
      const reportId = makeDocId('rep');
      const reportDate = new Date().toISOString().slice(0, 10);

      const record = {
        teamId: DEFAULT_TEAM_ID,
        employeeId: currentUser.uid,
        employeeName: clampString(payload.employeeName || currentUser.displayName, 120),
        submittedById: currentUser.uid,
        reportDate,
        taskCount: Math.max(0, Math.min(500, payload.taskCount)),
        totalActualTime: Math.max(0, Math.min(100000, payload.totalActualTime)),
        totalEstimatedTime: Math.max(0, Math.min(100000, payload.totalEstimatedTime)),
        todayActualTime: Math.max(0, Math.min(100000, payload.todayActualTime)),
        adhocActualTime: Math.max(0, Math.min(100000, payload.adhocActualTime)),
        formattedPreview: clampString(payload.formattedPreview, 20000),
        sentToGoogleDocs: payload.sentToGoogleDocs,
      };

      if (isPreviewMode) {
        setReports((prev) => [
          { id: reportId, ...record, createdAt: new Date().toISOString() },
          ...prev,
        ]);
      } else {
        try {
          await setDoc(doc(db, 'reports', reportId), {
            ...record,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
        }
      }

      await recordActivityAndNotify({
        action: payload.sentToGoogleDocs ? 'report_submitted_gdocs' : 'report_saved',
        entityType: 'report',
        entityId: reportId,
        summary: `${record.employeeName} ${
          payload.sentToGoogleDocs ? 'submitted report to Google Docs' : 'saved extracted timesheet report'
        } (${record.totalActualTime} min)`,
      });
    },
    [currentUser, isPreviewMode, recordActivityAndNotify]
  );

  // Settings
  const updateSettings = useCallback(
    async (
      updates: Partial<
        Pick<
          WorkspaceSettings,
          'workspaceName' | 'categories' | 'allowEmployeeTaskCreation' | 'googleDocTitle'
        >
      >
    ) => {
      if (!currentUser || !isAdmin) {
        showToast('Only administrators can change workspace settings.', 'error');
        return;
      }

      const merged: WorkspaceSettings = {
        ...settings,
        workspaceName: clampString(updates.workspaceName ?? settings.workspaceName, 120) || "Team's Task Manager",
        categories: (updates.categories ?? settings.categories)
          .map((c) => clampString(c, 60))
          .filter(Boolean)
          .slice(0, 20),
        allowEmployeeTaskCreation:
          updates.allowEmployeeTaskCreation ?? settings.allowEmployeeTaskCreation,
        googleDocTitle: clampString(updates.googleDocTitle ?? settings.googleDocTitle, 160),
        updatedBy: currentUser.uid,
        updatedAt: new Date().toISOString(),
      };

      setSettings(merged);

      if (!isPreviewMode) {
        try {
          await setDoc(doc(db, 'settings', DEFAULT_TEAM_ID), {
            teamId: DEFAULT_TEAM_ID,
            workspaceName: merged.workspaceName,
            categories: merged.categories,
            allowEmployeeTaskCreation: merged.allowEmployeeTaskCreation,
            googleDocTitle: merged.googleDocTitle,
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `settings/${DEFAULT_TEAM_ID}`);
        }
      }

      await recordActivityAndNotify({
        action: 'settings_updated',
        entityType: 'settings',
        entityId: DEFAULT_TEAM_ID,
        summary: 'Updated workspace configuration and task categories',
      });
      showToast('Workspace settings saved.');
    },
    [currentUser, isAdmin, isPreviewMode, recordActivityAndNotify, settings, showToast]
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      authReady,
      isPreviewMode,
      currentUser,
      isAdmin,
      syncStatus,
      darkMode,
      toggleDarkMode,
      tasks,
      tasksLoading,
      teamMembers,
      notifications,
      activityLogs,
      reports,
      settings,
      signInWithGoogle,
      enterPreviewMode,
      switchPreviewRole,
      logout,
      createTask,
      updateTask,
      deleteTask,
      duplicateTask,
      moveTaskKanban,
      getCommentsForTask,
      subscribeTaskComments,
      addTaskComment,
      inviteTeamMember,
      updateMemberRoleStatus,
      removeTeamMember,
      markNotificationRead,
      markAllNotificationsRead,
      saveEmployeeReport,
      updateSettings,
      toasts,
      showToast,
      dismissToast,
      confirmDialog,
      openConfirmDialog,
      closeConfirmDialog,
    }),
    [
      authReady,
      isPreviewMode,
      currentUser,
      isAdmin,
      syncStatus,
      darkMode,
      toggleDarkMode,
      tasks,
      tasksLoading,
      teamMembers,
      notifications,
      activityLogs,
      reports,
      settings,
      signInWithGoogle,
      enterPreviewMode,
      switchPreviewRole,
      logout,
      createTask,
      updateTask,
      deleteTask,
      duplicateTask,
      moveTaskKanban,
      getCommentsForTask,
      subscribeTaskComments,
      addTaskComment,
      inviteTeamMember,
      updateMemberRoleStatus,
      removeTeamMember,
      markNotificationRead,
      markAllNotificationsRead,
      saveEmployeeReport,
      updateSettings,
      toasts,
      showToast,
      dismissToast,
      confirmDialog,
      openConfirmDialog,
      closeConfirmDialog,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
