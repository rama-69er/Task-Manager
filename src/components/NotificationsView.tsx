import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AppRoute } from '../types';

interface NotificationsViewProps {
  onNavigate: (route: AppRoute, taskId?: string) => void;
}

export function NotificationsView({ onNavigate }: NotificationsViewProps) {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useWorkspace();
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Notifications
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            {unreadCount} unread · {notifications.length} total notifications
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void markAllNotificationsRead()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4 text-[#EA580C]" />
            <span>Mark all as read</span>
          </button>
        )}
      </div>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
              You are all caught up
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Task assignments, status updates, comments, and deadline alerts will appear here in real time.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.map((notif) => (
              <li
                key={notif.id}
                className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  notif.read ? '' : 'bg-orange-50/40 dark:bg-orange-950/15'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {notif.title}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {new Date(notif.createdAt).toLocaleString()}
                    </span>
                    {!notif.read && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-semibold text-[#EA580C]">Unread</span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {notif.message}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {notif.taskId && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!notif.read) await markNotificationRead(notif.id);
                        onNavigate('task-detail', notif.taskId);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#EA580C] hover:bg-orange-50 dark:hover:bg-orange-950/30 whitespace-nowrap"
                    >
                      Open Task
                    </button>
                  )}
                  {!notif.read && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(notif.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
