import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { AppRoute } from '../types';

interface LegalViewProps {
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
  isStandalone?: boolean;
}

function LegalFrame({
  title,
  effectiveDate,
  onBack,
  isStandalone,
  children,
}: {
  title: string;
  effectiveDate: string;
  onBack: () => void;
  isStandalone?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={isStandalone ? 'min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] py-10 px-4 sm:px-6' : ''}>
      <article className="max-w-3xl mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 space-y-6 text-slate-700 dark:text-slate-300">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/RD_4ef7b3b2.png"
              alt="Team's Task Manager logo"
              referrerPolicy="no-referrer"
              className="h-9 w-9 object-contain"
            />
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Team&apos;s Task Manager · Effective Date: {effectiveDate}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        </div>

        <div className="space-y-5 text-sm leading-relaxed">{children}</div>
      </article>
    </div>
  );
}

export function PrivacyPolicyView({ onBack, onNavigate, isStandalone }: LegalViewProps) {
  return (
    <LegalFrame
      title="Privacy Policy"
      effectiveDate="November 28, 2026"
      onBack={onBack}
      isStandalone={isStandalone}
    >
      <p>
        This Privacy Policy explains how <strong>Team&apos;s Task Manager</strong> (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) collects, stores, processes, and protects information when authorized team members use the Team&apos;s Task Manager web application (including users redirected from legacy{' '}
        <code>https://nuroast.in/task-manager/</code> URLs).
      </p>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        1. Information We Collect and Store
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Authentication &amp; Employee Profiles:</strong> When you sign in with Google via Firebase Authentication, we collect and store your Google User ID, display name, email address, profile photo URL, assigned workspace role (Administrator or Employee), job title, and account status in Cloud Firestore.
        </li>
        <li>
          <strong>Task &amp; Team Operations Data:</strong> Tasks created or assigned in the workspace—including titles, descriptions, ticket IDs, client names, service types, categories (Today Task, Adhoc Task, or custom categories), priorities, statuses, start/due dates, estimated and actual time, tags, comments, notifications, and workspace activity logs—are stored in Cloud Firestore to enable real-time synchronization across team members.
        </li>
        <li>
          <strong>Uploaded HTML Timesheets &amp; Reports:</strong> When you upload an employee HTML timesheet file, the file is sanitized and parsed to extract employee task details. Formatted report summaries and submission metadata may be archived in Cloud Firestore and, upon your explicit confirmation, appended to the team&apos;s configured master Google Document.
        </li>
        <li>
          <strong>Technical Information:</strong> Hosting infrastructure (Vercel, Firebase, and Google Cloud) may process standard request metadata such as IP addresses, browser headers, and timestamps to operate, secure, and rate-limit the service.
        </li>
      </ul>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        2. Google Account Permissions &amp; Google Docs Integration
      </h2>
      <p>
        Team&apos;s Task Manager uses Google Sign-In for authentication and requests access to the Google Docs API (<code>https://www.googleapis.com/auth/documents</code>) strictly when you choose to authorize and submit a formatted employee task report to the team&apos;s configured master Google Document.
      </p>
      <p>
        Google OAuth access tokens are held only in browser memory for the active session and are never saved in <code>localStorage</code> or <code>sessionStorage</code>. We do not sell Google user data, use it for advertising, or allow users to write to arbitrary Google Documents outside the server-configured master document.
      </p>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        3. How We Use and Share Information
      </h2>
      <p>
        Stored information is used exclusively to operate internal team task management, synchronize Kanban boards and comments in real time, generate employee time reports, deliver in-app notifications, maintain activity audit logs, and append approved task reports to Google Docs. We do not sell, rent, or trade personal information. Data is processed only by core infrastructure providers required to run the service (Google Firebase, Google Cloud / Docs API, and Vercel hosting) or when required by applicable law.
      </p>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        4. Data Retention &amp; Security Measures
      </h2>
      <p>
        Employee profiles, tasks, comments, notifications, activity logs, and archived reports remain in Cloud Firestore while your organization actively uses the workspace or until removed by an administrator. Reports appended to the master Google Document remain governed by your organization&apos;s Google Workspace retention policies.
      </p>
      <p>
        We apply reasonable technical safeguards including HTTPS transport encryption, Firebase Authentication with verified email checks, Firestore Security Rules enforcing role-based access control and PII isolation on user profile records, HTML sanitization on uploaded timesheets, and server-side rate limiting. No online system can guarantee absolute security.
      </p>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        5. Your Rights &amp; Controls
      </h2>
      <p>
        Authorized users may request access, correction, deactivation, or deletion of their workspace records by contacting their workspace administrator. You can revoke Google Docs or Google Sign-In permissions at any time via your Google Account security settings.
      </p>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        6. Contact Information
      </h2>
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-1">
        <div className="font-semibold text-slate-900 dark:text-white">Team&apos;s Task Manager</div>
        <div>
          Email:{' '}
          <a href="mailto:ramanandubey@gmail.com" className="text-[#EA580C] hover:underline">
            ramanandubey@gmail.com
          </a>
        </div>
        <div>
          Related:{' '}
          <button
            type="button"
            onClick={() => onNavigate('terms-of-service')}
            className="text-[#EA580C] hover:underline"
          >
            Terms of Service
          </button>
        </div>
      </div>
    </LegalFrame>
  );
}

export function TermsOfServiceView({ onBack, onNavigate, isStandalone }: LegalViewProps) {
  return (
    <LegalFrame
      title="Terms of Service"
      effectiveDate="November 28, 2026"
      onBack={onBack}
      isStandalone={isStandalone}
    >
      <p>
        These Terms of Service (&quot;Terms&quot;) govern access to and use of <strong>Team&apos;s Task Manager</strong> (&quot;Service&quot;). By accessing or using the Service, you agree to be bound by these Terms.
      </p>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        1. Authorized Team Use &amp; Account Roles
      </h2>
      <p>
        Team&apos;s Task Manager is an internal team productivity platform restricted to authorized personnel. Access is governed by two primary roles enforced by database security rules:
      </p>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>
          <strong>Administrators</strong> manage authorized team members, assign roles, configure workspace categories and settings, oversee all team tasks and reports, and can reopen locked completed tasks.
        </li>
        <li>
          <strong>Employees</strong> manage their assigned tasks, update statuses and logged time, post comments, upload HTML timesheets, and submit formatted reports to Google Docs.
        </li>
      </ul>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        2. Acceptable Use &amp; Security Conduct
      </h2>
      <p>You agree not to:</p>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>Attempt to bypass Firebase Authentication, Firestore Security Rules, or role restrictions.</li>
        <li>Access, scrape, or disclose private records belonging to another team member or external team.</li>
        <li>Upload malicious HTML files, executable scripts, or harmful payloads to the timesheet extractor.</li>
        <li>Abuse rate-limited API endpoints or submit unauthorized content to the master Google Document.</li>
      </ul>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        3. Task Records, Timesheets &amp; Google Docs Accuracy
      </h2>
      <p>
        Automated HTML timesheet extraction is provided as a convenience tool. You are responsible for reviewing and editing extracted ticket IDs, descriptions, logged minutes, and statuses before copying reports or confirming submission to the master Google Document.
      </p>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        4. Third-Party Services &amp; Availability
      </h2>
      <p>
        The Service relies on Firebase Authentication, Cloud Firestore, Google Docs API, and Vercel hosting. Availability may occasionally be affected by maintenance or third-party service interruptions. The Service is provided on an &quot;as available&quot; basis without warranty of uninterrupted operation.
      </p>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        5. Privacy &amp; Termination
      </h2>
      <p>
        Data handling practices are detailed in our{' '}
        <button
          type="button"
          onClick={() => onNavigate('privacy-policy')}
          className="text-[#EA580C] hover:underline"
        >
          Privacy Policy
        </button>
        . Administrators may deactivate or revoke user access at any time if an account leaves the team or violates these Terms.
      </p>

      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white pt-2">
        6. Contact Information
      </h2>
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-1">
        <div className="font-semibold text-slate-900 dark:text-white">Team&apos;s Task Manager</div>
        <div>
          Email:{' '}
          <a href="mailto:ramanandubey@gmail.com" className="text-[#EA580C] hover:underline">
            ramanandubey@gmail.com
          </a>
        </div>
      </div>
    </LegalFrame>
  );
}
