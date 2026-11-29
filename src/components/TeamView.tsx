import React, { useState } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AccountStatus, UserRole } from '../types';

export function TeamView() {
  const {
    currentUser,
    isAdmin,
    teamMembers,
    tasks,
    inviteTeamMember,
    updateMemberRoleStatus,
    removeTeamMember,
    openConfirmDialog,
  } = useWorkspace();

  const [showInvite, setShowInvite] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [role, setRole] = useState<UserRole>('employee');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!displayName.trim() || !email.trim() || !email.includes('@')) {
      setError('Enter a valid name and work email address.');
      return;
    }
    setSaving(true);
    try {
      await inviteTeamMember({
        displayName: displayName.trim(),
        email: email.trim(),
        role,
        jobTitle: jobTitle.trim() || 'Team Member',
      });
      setDisplayName('');
      setEmail('');
      setJobTitle('');
      setRole('employee');
      setShowInvite(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Team Members
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isAdmin
              ? 'Manage authorized team accounts, assign Administrator or Employee roles, and control workspace access.'
              : 'Active team directory across your workspace.'}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowInvite((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <UserPlus className="w-4 h-4" />
            <span>{showInvite ? 'Close Invite Form' : 'Add Team Member'}</span>
          </button>
        )}
      </div>

      {isAdmin && showInvite && (
        <form
          onSubmit={handleInvite}
          noValidate
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Add or Invite Authorized Member
          </h3>
          {error && (
            <div role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="invite-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Full Name *
              </label>
              <input
                id="invite-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g., Rohan Mehta"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm"
              />
            </div>
            <div>
              <label htmlFor="invite-email" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Google Email *
              </label>
              <input
                id="invite-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rohan@nuroast.in"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm"
              />
            </div>
            <div>
              <label htmlFor="invite-title" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Job Title
              </label>
              <input
                id="invite-title"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Backend Engineer"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm"
              />
            </div>
            <div>
              <label htmlFor="invite-role" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Role
              </label>
              <select
                id="invite-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm"
              >
                <option value="employee">Employee</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowInvite(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#EA580C] hover:bg-[#C2410C] text-white"
            >
              {saving ? 'Adding...' : 'Save Member'}
            </button>
          </div>
        </form>
      )}

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Member</th>
                {isAdmin && <th className="py-3 px-4">Email</th>}
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Account Status</th>
                <th className="py-3 px-4 text-right">Assigned Tasks</th>
                {isAdmin && <th className="py-3 px-4 text-right">Manage</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {teamMembers.map((member) => {
                const isSelf = member.userId === currentUser?.uid;
                const assignedCount = tasks.filter((t) => t.assigneeId === member.userId).length;
                return (
                  <tr key={member.userId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {member.displayName} {isSelf && <span className="text-xs font-normal text-slate-400">(You)</span>}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {member.jobTitle || 'Team Member'}
                      </div>
                    </td>
                    {isAdmin && (
                      <td className="py-3.5 px-4 text-xs font-mono text-slate-600 dark:text-slate-300">
                        {member.email || 'Private'}
                      </td>
                    )}
                    <td className="py-3.5 px-4">
                      {isAdmin && !isSelf ? (
                        <select
                          value={member.role}
                          aria-label={`Change role for ${member.displayName}`}
                          onChange={(e) =>
                            void updateMemberRoleStatus(member.userId, {
                              role: e.target.value as UserRole,
                            })
                          }
                          className="h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs font-medium"
                        >
                          <option value="employee" className="dark:bg-slate-900">Employee</option>
                          <option value="admin" className="dark:bg-slate-900">Administrator</option>
                        </select>
                      ) : (
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {member.role === 'admin' ? 'Administrator' : 'Employee'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {isAdmin && !isSelf ? (
                        <select
                          value={member.status}
                          aria-label={`Change status for ${member.displayName}`}
                          onChange={(e) =>
                            void updateMemberRoleStatus(member.userId, {
                              status: e.target.value as AccountStatus,
                            })
                          }
                          className="h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs font-medium"
                        >
                          <option value="active" className="dark:bg-slate-900">Active</option>
                          <option value="invited" className="dark:bg-slate-900">Invited</option>
                          <option value="deactivated" className="dark:bg-slate-900">Deactivated</option>
                        </select>
                      ) : (
                        <span
                          className={`text-xs font-semibold ${
                            member.status === 'active'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : member.status === 'deactivated'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {member.status.charAt(0).toUpperCase() + member.status.slice(1)}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                      {assignedCount}
                    </td>
                    {isAdmin && (
                      <td className="py-3.5 px-4 text-right">
                        {!isSelf && (
                          <button
                            type="button"
                            aria-label={`Remove ${member.displayName}`}
                            onClick={() =>
                              openConfirmDialog({
                                title: `Remove ${member.displayName}?`,
                                description:
                                  'This removes the member from the authorized team directory and revokes their workspace access.',
                                confirmLabel: 'Remove Member',
                                destructive: true,
                                onConfirm: () => removeTeamMember(member.userId),
                              })
                            }
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
