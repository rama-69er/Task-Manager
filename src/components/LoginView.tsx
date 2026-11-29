import React, { useState } from 'react';
import { Moon, Sun, ShieldCheck, Layers, FileSpreadsheet, ArrowRight } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AppRoute } from '../types';

interface LoginViewProps {
  onNavigate: (route: AppRoute) => void;
}

export function LoginView({ onNavigate }: LoginViewProps) {
  const { signInWithGoogle, enterPreviewMode, darkMode, toggleDarkMode } = useWorkspace();
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
      onNavigate('dashboard');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to complete Google sign-in. Please try again.');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <img
              src="/assets/aistudio/RD_4ef7b3b2.png"
              alt="Team's Task Manager logo"
              referrerPolicy="no-referrer"
              className="h-8 w-8 object-contain"
            />
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              Team's Task Manager
            </span>
          </div>

          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => onNavigate('privacy-policy')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('terms-of-service')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Left editorial value column */}
          <section className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="text-sm font-semibold text-[#EA580C]">
              Nuroast Team Operations
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight max-w-xl">
              Real-time team tasks, Kanban boards, and daily Google Docs reports.
            </h1>

            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Coordinate work across locations with live Firestore synchronization, role-based access control, and the built-in HTML timesheet extractor connected to your master Google Document.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Layers className="w-4 h-4 text-[#EA580C]" />
                  <span>Live Kanban Sync</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Drag cards across statuses and watch updates sync across your team without refreshing.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <FileSpreadsheet className="w-4 h-4 text-[#EA580C]" />
                  <span>Timesheet Extractor</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Upload HTML sheets, edit rows, copy clean text or HTML, and append to Google Docs.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <ShieldCheck className="w-4 h-4 text-[#EA580C]" />
                  <span>Role-Based Security</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Enforced Firestore rules separate Administrator management from Employee task workflows.
                </p>
              </div>
            </div>
          </section>

          {/* Right sign-in card */}
          <section className="lg:col-span-5 flex items-center">
            <div className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8">
              <div className="flex items-center gap-3 mb-6">
                <img
                  src="/assets/aistudio/RD_4ef7b3b2.png"
                  alt="Team's Task Manager"
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 object-contain"
                />
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Sign in to workspace
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Authorized team members only
                  </p>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="gsi-material-button w-full"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>{signingIn ? 'Connecting with Google...' : 'Sign in with Google'}</span>
              </button>

              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Uses Firebase Authentication and requests Google Docs permission only when submitting reports to the master document. Access tokens are never stored in localStorage.
              </p>

              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span className="text-xs text-slate-400">or explore locally</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>

              <button
                type="button"
                onClick={() => {
                  enterPreviewMode('admin');
                  onNavigate('dashboard');
                }}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <span>Explore Interactive Preview</span>
                <ArrowRight className="w-4 h-4 text-[#EA580C]" />
              </button>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => onNavigate('privacy-policy')}
                  className="hover:text-[#EA580C] transition-colors"
                >
                  Privacy Policy
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('terms-of-service')}
                  className="hover:text-[#EA580C] transition-colors"
                >
                  Terms of Service
                </button>
                <span aria-hidden="true">·</span>
                <a
                  href="mailto:ramanandubey@gmail.com"
                  className="hover:text-[#EA580C] transition-colors"
                >
                  Support
                </a>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
