import React, { useEffect, useState } from 'react';
import { Plus, Save, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export function SettingsView() {
  const { isAdmin, settings, updateSettings, darkMode, toggleDarkMode } = useWorkspace();

  const [workspaceName, setWorkspaceName] = useState(settings.workspaceName);
  const [googleDocTitle, setGoogleDocTitle] = useState(settings.googleDocTitle);
  const [allowEmployeeTaskCreation, setAllowEmployeeTaskCreation] = useState(
    settings.allowEmployeeTaskCreation
  );
  const [categories, setCategories] = useState<string[]>(settings.categories);
  const [newCategory, setNewCategory] = useState('');
  const [docHint, setDocHint] = useState<string>('Configured on server');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setWorkspaceName(settings.workspaceName);
    setGoogleDocTitle(settings.googleDocTitle);
    setAllowEmployeeTaskCreation(settings.allowEmployeeTaskCreation);
    setCategories(settings.categories);
  }, [settings]);

  useEffect(() => {
    fetch('/api/config/public')
      .then((r) => r.json())
      .then((data) => {
        if (data?.masterDocHint) {
          setDocHint(`Master Doc ID ending in ${data.masterDocHint} (server-enforced)`);
        }
      })
      .catch(() => {});
  }, []);

  if (!isAdmin) {
    return (
      <div className="max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Administrator Access Required
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Workspace configuration and custom categories can only be modified by an administrator.
        </p>
      </div>
    );
  }

  const handleAddCategory = () => {
    const trimmed = newCategory.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) return;
    if (categories.length >= 20) return;
    setCategories((prev) => [...prev, trimmed]);
    setNewCategory('');
  };

  const handleRemoveCategory = (cat: string) => {
    if (cat === 'Today Task' || cat === 'Adhoc Task') return;
    setCategories((prev) => prev.filter((c) => c !== cat));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        workspaceName: workspaceName.trim() || "Team's Task Manager",
        googleDocTitle: googleDocTitle.trim() || 'Master Daily Team Task Reports',
        allowEmployeeTaskCreation,
        categories,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Workspace Settings
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Configure task categories, employee permissions, appearance, and Google Docs reporting metadata.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-workspace-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Workspace Name
            </label>
            <input
              id="set-workspace-name"
              type="text"
              maxLength={120}
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm"
            />
          </div>

          <div>
            <label htmlFor="set-doc-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Master Google Document Label
            </label>
            <input
              id="set-doc-title"
              type="text"
              maxLength={160}
              value={googleDocTitle}
              onChange={(e) => setGoogleDocTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm"
            />
            <p className="mt-1 text-[11px] font-mono text-slate-400">{docHint}</p>
          </div>
        </div>

        {/* Employee Permissions */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Allow Employees to Create Tasks
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              When disabled, only administrators can create new tasks while employees update assigned items.
            </p>
          </div>
          <input
            type="checkbox"
            checked={allowEmployeeTaskCreation}
            onChange={(e) => setAllowEmployeeTaskCreation(e.target.checked)}
            aria-label="Allow employees to create tasks"
            className="h-5 w-5 accent-[#EA580C]"
          />
        </div>

        {/* Task Categories */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Task Categories
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Today Task and Adhoc Task are retained by default. Add custom categories below (up to 20).
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const core = cat === 'Today Task' || cat === 'Adhoc Task';
              return (
                <div
                  key={cat}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  <span>{cat}</span>
                  {!core && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCategory(cat)}
                      aria-label={`Remove category ${cat}`}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="New category name..."
              aria-label="New category name"
              className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm"
            />
            <button
              type="button"
              onClick={handleAddCategory}
              className="inline-flex items-center gap-1 px-3.5 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Appearance */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Theme Preference
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Currently active: {darkMode ? 'Dark Mode' : 'Light Mode'}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Switch to {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
