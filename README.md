# Team's Task Manager — Employee Task Report Generator

A lightweight, responsive single-page web application for extracting employee HTML task reports, calculating Today's & Ad-hoc task summaries, copying formatted HTML/plain text reports, and submitting directly to the configured team Google Document.

## Core Capabilities

1. **Upload HTML Task Report** — Drag-and-drop or browse `.html` / `.htm` reports with file size display, format validation, and one-click reset.
2. **Automatic Task Extraction** — Parses employee name, Ticket ID, Description, Client, Service Type, Task Name, Estimated Time, Actual Time, Status (including bold `<b>` fallback), and Today's vs. Ad-hoc task categorization.
3. **Summary & Task Table** — Displays 6 compact KPI cards (Employee Name, Total Tasks, Today's Tasks, Ad-hoc Tasks, Total Estimated Time, Total Actual Time) plus a filterable 7-column task table.
4. **Copy Formatted HTML & Plain Text** — Copies the structured email/document report preserving employee heading, numbered tasks (`1-`, `2-`), time totals, and task counts.
5. **Google Authentication & Google Docs Submission** — Uses Google Identity Services OAuth 2.0 (in-memory token only) with explicit confirmation before appending the formatted report to the configured Google Document.

## Local Development & Build

```bash
npm run dev      # Start local dev server on port 3000
npm run build    # Build static production bundle to dist/
npm run lint     # Run TypeScript type check
```

## Legal Pages

- `privacy-policy.html` — Privacy Policy
- `terms-of-service.html` — Terms of Service
