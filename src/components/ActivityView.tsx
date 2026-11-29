import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { ActivityLogItem } from '../types';

export function ActivityView() {
  const { activityLogs } = useWorkspace();
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState<ActivityLogItem['entityType'] | 'all'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activityLogs.filter((log) => {
      if (entityType !== 'all' && log.entityType !== entityType) return false;
      if (!q) return true;
      return `${log.actorName} ${log.summary} ${log.action}`.toLowerCase().includes(q);
    });
  }, [activityLogs, search, entityType]);

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Activity History
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Chronological audit log of task edits, Kanban status moves, comments, team updates, and report submissions.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter activity by team member or action..."
            aria-label="Filter activity history"
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm"
          />
        </div>

        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value as ActivityLogItem['entityType'] | 'all')}
          aria-label="Filter activity by category"
          className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm"
        >
          <option value="all">All Event Types</option>
          <option value="task">Tasks</option>
          <option value="comment">Comments</option>
          <option value="report">Reports</option>
          <option value="member">Team Members</option>
          <option value="settings">Settings</option>
        </select>
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No matching activity records found.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((log) => (
              <li key={log.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm text-slate-800 dark:text-slate-200">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {log.actorName}
                    </span>{' '}
                    {log.summary}
                  </p>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {log.entityType.charAt(0).toUpperCase() + log.entityType.slice(1)} · {log.action.replace(/_/g, ' ')}
                  </div>
                </div>
                <span className="font-mono text-xs text-slate-400 whitespace-nowrap tabular-nums">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
