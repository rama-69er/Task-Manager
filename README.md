# Ramanand's Task Manager — Employee Task Report Generator

A lightweight, responsive single-page web application for extracting employee HTML task reports, calculating time summaries, copying formatted HTML reports, and submitting directly to the configured team Google Document.

## Core Capabilities

1. **Upload HTML Task Report** — Drag-and-drop or browse `.html` / `.htm` reports with exact byte-size display, format validation, and one-click reset.
2. **Automatic Task Extraction** — Parses employee name, Ticket ID, Description, Client, Service Type, Task Name, Estimated Time, Actual Time, and Status (including bold `<b>` fallback).
3. **Summary & Task Table** — Displays 4 KPI cards (Employee Name, Total Tasks, Total Estimated Time, Total Actual Time) plus a responsive 6-column task table.
4. **Copy Formatted HTML** — Copies the structured email/document report preserving employee heading, task descriptions, time totals, and task counts.
5. **Google Authentication & Google Docs Submission** — Uses persistent Firebase Authentication with separate in-memory Google Docs OAuth 2.0 tokens and explicit confirmation before appending the formatted report to the configured Google Document.

## Local Development & Build

```bash
npm run dev      # Start local dev server on port 3000
npm run build    # Build static production bundle to dist/
npm run lint     # Run TypeScript type check
```
