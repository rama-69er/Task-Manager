import React, { useMemo } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  computeEmployeeSummaries,
  formatMinutes,
  STATUS_LABELS,
  STATUS_ORDER,
} from '../utils/taskMetrics';

export function AnalyticsView() {
  const { tasks } = useWorkspace();
  const todayIso = new Date().toISOString().slice(0, 10);

  const statusCounts = useMemo(
    () =>
      STATUS_ORDER.map((st) => ({
        status: st,
        label: STATUS_LABELS[st],
        count: tasks.filter((t) => t.status === st).length,
      })),
    [tasks]
  );

  const employeeStats = useMemo(() => computeEmployeeSummaries(tasks, todayIso), [tasks, todayIso]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; minutes: number }>();
    for (const t of tasks) {
      const cur = map.get(t.category) || { count: 0, minutes: 0 };
      cur.count++;
      cur.minutes += Number(t.actualTime) || 0;
      map.set(t.category, cur);
    }
    return Array.from(map.entries()).map(([category, info]) => ({ category, ...info }));
  }, [tasks]);

  const totalTasks = tasks.length || 1;
  const maxMinutes = Math.max(
    1,
    ...employeeStats.map((e) => Math.max(e.actualMinutes, e.estimatedMinutes))
  );

  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const completionRate = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;
  const totalEst = tasks.reduce((s, t) => s + (Number(t.estimatedTime) || 0), 0);
  const totalAct = tasks.reduce((s, t) => s + (Number(t.actualTime) || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Team Analytics
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Real-time distribution across task statuses, categories, and estimated versus actual logged minutes.
        </p>
      </div>

      {/* Top KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Completion Rate</div>
          <div className="mt-1.5 font-mono text-3xl font-bold text-slate-900 dark:text-white">
            {completionRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {completedCount} of {tasks.length} tasks completed
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Actual Logged Time</div>
          <div className="mt-1.5 font-mono text-3xl font-bold text-slate-900 dark:text-white">
            {formatMinutes(totalAct)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {employeeStats.length} active assignees
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Estimation Variance</div>
          <div className="mt-1.5 font-mono text-3xl font-bold text-slate-900 dark:text-white">
            {totalEst > 0 ? `${Math.round((totalAct / totalEst) * 100)}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {formatMinutes(totalAct)} actual vs {formatMinutes(totalEst)} estimated
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Status Distribution */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Tasks by Status
          </h3>
          <div className="space-y-3.5">
            {statusCounts.map((item) => {
              const pct = Math.round((item.count / totalTasks) * 100);
              return (
                <div key={item.status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-medium text-slate-700 dark:text-slate-300">{item.label}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {item.count} ({tasks.length ? pct : 0}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        item.status === 'completed'
                          ? 'bg-emerald-500'
                          : item.status === 'in_progress'
                            ? 'bg-[#EA580C]'
                            : item.status === 'review'
                              ? 'bg-amber-500'
                              : 'bg-slate-400 dark:bg-slate-600'
                      }`}
                      style={{ width: `${tasks.length ? pct : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Category Breakdown */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Today Task vs Adhoc & Custom Categories
          </h3>
          {categoryBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No tasks recorded yet.</p>
          ) : (
            <div className="space-y-3.5">
              {categoryBreakdown.map((item) => {
                const pct = Math.round((item.count / totalTasks) * 100);
                return (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {item.category}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {item.count} tasks · {formatMinutes(item.minutes)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#EA580C]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Estimated vs Actual by Employee */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Estimated vs Actual Time by Employee
          </h3>
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2 rounded-xs bg-slate-300 dark:bg-slate-600 inline-block" />
              Estimated
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2 rounded-xs bg-[#EA580C] inline-block" />
              Actual
            </span>
          </div>
        </div>

        {employeeStats.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Assign tasks to team members to visualize time comparisons.
          </p>
        ) : (
          <div className="space-y-4">
            {employeeStats.map((emp) => (
              <div key={emp.employeeId} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {emp.employeeName}
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    Actual {formatMinutes(emp.actualMinutes)} / Est {formatMinutes(emp.estimatedMinutes)}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-300 dark:bg-slate-600"
                      style={{ width: `${Math.round((emp.estimatedMinutes / maxMinutes) * 100)}%` }}
                    />
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#EA580C]"
                      style={{ width: `${Math.round((emp.actualMinutes / maxMinutes) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
