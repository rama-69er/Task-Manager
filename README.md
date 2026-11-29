# Team's Task Manager

A lightweight, secure, real-time team task-management platform upgraded from the legacy **Nuroast Task Manager** utility. Combines Firebase Authentication, Cloud Firestore real-time synchronization, an interactive drag-and-drop Kanban board (`@dnd-kit`), role-based access control, analytics, and the upgraded HTML Timesheet Extractor + Master Google Document reporting workflow.

## Preserved & Upgraded Integrations

- **Brand Logo:** Uses the supplied orange `RD` mark (`/assets/aistudio/RD_4ef7b3b2.png`) across the sidebar, login view, legal pages, and favicon.
- **Google OAuth Client ID:** Preserved from `script.js` (`17007563140-32kfnkc7e1trf6sp8ats6gf7q6lcf32r.apps.googleusercontent.com`) via `VITE_GOOGLE_OAUTH_CLIENT_ID`.
- **Master Google Document ID:** Preserved from `script.js` (`1KHKbv7KbC7oJO90zfOoTkTdOKl1if0nfkIpcTV_o7l4`) and enforced server-side via `GOOGLE_DOCS_MASTER_ID` in `/api/google-docs/submit` so clients cannot write to arbitrary documents.
- **Upgraded Report Formatting:**
  - Serial task numbering (`1-`, `2-`) removed: `**TICKET-ID:** Description - **Time:** 30min, **Status:** Done.`
  - `Total Tasks` count removed while retaining `Total Actual Time`.
  - Strictly **one blank line** inserted between separate employee reports in the master Google Document.
  - Duplicate bold-formatting loop bug from the legacy script removed.

## Project Structure

- `server.ts` — Express server with Vite middleware, rate limiting, security headers, and `POST /api/google-docs/submit`.
- `api/google-docs/submit.ts` — Vercel serverless function mirror for production Vercel deployment.
- `firestore.rules` & `firebase-blueprint.json` — Hardened Firestore security rules (PII isolation on `/users`, RBAC roles, terminal state locking on completed tasks, Master Gate on comments, server timestamp enforcement).
- `src/utils/timesheetExtractor.ts` — Sanitized HTML timesheet parser & Google Docs report formatter (`timesheetExtractor.test.ts`).
- `src/utils/taskMetrics.ts` — Dashboard KPIs, filtering/sorting, analytics aggregations, and CSV export (`taskMetrics.test.ts`).
- `src/components/` — All 16 pages (Login, Dashboard, My Tasks, All Tasks, Kanban Board, Task Details, Create/Edit Task, Team Members, Employee Reports, HTML Timesheet Extractor, Analytics, Notifications, Activity History, Settings, Privacy Policy, Terms of Service).
- `hostinger/.htaccess` — Scoped 301 redirect rules for `https://nuroast.in/task-manager/`.
- `vercel.json` — Production Vercel routing and HTTP security headers.

## Deployment Guide (Firebase + GitHub + Vercel + Hostinger)

1. **Create or connect your Firebase project:** Open the [Firebase Console](https://console.firebase.google.com/) and select your project (or create a new one).
2. **Configure Firebase Authentication:** Enable **Google** under *Authentication -> Sign-in method*. Add your final Vercel domain (`YOUR-VERCEL-DOMAIN.vercel.app`) under *Authentication -> Settings -> Authorized domains*.
3. **Configure Cloud Firestore:** Enable Cloud Firestore and deploy `firestore.rules` from this repository (`firebase deploy --only firestore:rules` or paste into the Firebase Console Rules tab). Review and harden the rules before broadly sharing the app.
4. **Configure Google OAuth:** In Google Cloud Console (*APIs & Services -> Credentials*), open OAuth Client `17007563140-32kfnkc7e1trf6sp8ats6gf7q6lcf32r.apps.googleusercontent.com` and add `https://YOUR-VERCEL-DOMAIN.vercel.app` to **Authorized JavaScript origins**. Ensure the **Google Docs API** is enabled in the same Google Cloud project.
5. **Prepare environment variables:** Copy `.env.example` to `.env.local` for local testing and prepare the same keys for Vercel (`VITE_FIREBASE_*`, `VITE_GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_DOCS_MASTER_ID`). Never commit `.env.local` or service-account private keys.
6. **Push code to GitHub:** Initialize git if needed, verify `.gitignore` excludes `.env.local`, and push to your private GitHub repository.
7. **Import into Vercel:** In [Vercel](https://vercel.com/new), import the GitHub repository (Build Command: `npm run build`, Output Directory: `dist`).
8. **Add Environment Variables in Vercel:** Paste all values from `.env.example` into *Project Settings -> Environment Variables* and click **Deploy**.
9. **Configure Final Domain:** Copy your assigned `https://YOUR-VERCEL-DOMAIN.vercel.app` URL into Firebase Authorized Domains, Google OAuth Authorized JavaScript Origins, and `VITE_APP_URL`.
10. **Set Up Hostinger 301 Redirection:**
    - Open Hostinger File Manager -> `public_html/task-manager/`.
    - Edit `hostinger/.htaccess`, replacing `YOUR-VERCEL-DOMAIN.vercel.app` with your actual Vercel domain.
    - Upload it as `public_html/task-manager/.htaccess`.
    - This permanently redirects `https://nuroast.in/task-manager/` (and `privacy-policy.html` / `terms-of-service.html`) to your Vercel app while leaving all other pages on `nuroast.in` untouched.

## Testing Locally

```bash
npm install
npx --yes tsx --test src/utils/timesheetExtractor.test.ts src/utils/taskMetrics.test.ts firestore.rules.test.ts
npx eslint firestore.rules
npm run build
npm run dev
```
