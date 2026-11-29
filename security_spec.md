# Team's Task Manager — Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Identity & Verification**: Every read and write requires an authenticated user with `request.auth.token.email_verified == true`.
2. **PII Isolation**: User emails live exclusively in `/users/{userId}`, readable only by the owner (`userId == request.auth.uid`) or a verified administrator. Teammates resolve names/avatars via non-PII `/teamDirectory/{userId}`.
3. **No Self-Escalation**: Users creating their own `/users/{userId}` document cannot assign `role: "admin"` unless they are a verified bootstrap administrator or already listed in `/admins/{userId}`. Users cannot alter their own `role` or `status` fields on update.
4. **Master Gate on Subcollections**: Every `/tasks/{taskId}/comments/{commentId}` read/write verifies that the parent `/tasks/{taskId}` document exists and the caller is either an admin, assignee, creator, or watcher on that parent task.
5. **Terminal State Locking**: Once a task's `status` reaches `"completed"`, non-admin employees cannot modify it; only an administrator can reopen or amend a completed task.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time` on creation; `createdAt` is immutable on update and `updatedAt` must equal `request.time`.
7. **Volumetric & ID Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces explicit `.size()` bounds, and every array enforces strict `.size() <= MAX` limits with type validation.
8. **Secure List Queries**: No `get()`/`exists()` inside `allow list`; list rules explicitly evaluate `resource.data` against `request.auth.uid` or verified bootstrap admin identity.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Self-Admin Registration**: Non-admin user creates `/users/{uid}` with `{ "role": "admin", "status": "active" }`.
2. **Role Privilege Escalation**: Employee updates own `/users/{uid}` changing `role` from `"employee"` to `"admin"`.
3. **PII Cross-User Read**: Employee A attempts `get(/users/employeeB)`.
4. **Shadow Ghost Field Injection**: User creates `/tasks/task_1` with an extra unlisted field `isVerified: true`.
5. **Identity Spoofing on Task Creation**: User A creates `/tasks/task_2` with `createdById: "user_b"`.
6. **Timestamp Forgery**: User creates `/tasks/task_3` with a backdated client timestamp instead of `request.time`.
7. **Terminal State Violation**: Non-admin employee updates a `"completed"` task back to `"in_progress"`.
8. **Resource Poisoning via Oversized ID**: User creates `/tasks/{1500_char_id}` or injects invalid characters (`../admin`).
9. **Value Poisoning on Whitelisted Update Field**: Assignee updates `status` on `/tasks/task_1` to an invalid enum `"hacked"` or a 10KB string.
10. **Orphaned Comment Write**: User creates `/tasks/nonexistent_task/comments/c1`.
11. **Notification Snooping**: Employee A attempts to read or mark as read `/notifications/notif_for_B` where `recipientId == "employeeB"`.
12. **Unverified Email Spoof**: Token with `email: "ramananddashinghero@gmail.com"` but `email_verified: false` attempts admin write to `/settings/default`.
