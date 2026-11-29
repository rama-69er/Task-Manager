import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const draftPath = path.resolve(process.cwd(), 'DRAFT_firestore.rules');

function readRules(): string {
  const target = fs.existsSync(rulesPath) ? rulesPath : draftPath;
  return fs.readFileSync(target, 'utf8');
}

test('Firestore rules enforce rules_version 2 and global default-deny safety net', () => {
  const rules = readRules();
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('Firestore rules cover every collection in firebase-blueprint.json', () => {
  const rules = readRules();
  const blueprint = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'));
  const expectedMatches = [
    'match /admins/{userId}',
    'match /users/{userId}',
    'match /teamDirectory/{userId}',
    'match /teams/{teamId}',
    'match /tasks/{taskId}',
    'match /comments/{commentId}',
    'match /notifications/{notificationId}',
    'match /activityLogs/{logId}',
    'match /settings/{settingId}',
    'match /reports/{reportId}',
  ];
  assert.equal(Object.keys(blueprint.firestore).length, expectedMatches.length);
  for (const m of expectedMatches) {
    assert.ok(rules.includes(m), `Missing match block: ${m}`);
  }
});

test('Dirty Dozen security invariants are encoded in rules', () => {
  const rules = readRules();
  // 1 & 2: No self-admin registration / no role escalation
  assert.match(rules, /incoming\(\)\.role == 'employee'/);
  assert.match(rules, /incoming\(\)\.role == existing\(\)\.role/);
  // 3: PII isolation on users
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*?allow get: if isVerified\(\) && isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  // 4: Shadow ghost field prevention via hasOnly
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  // 5: Identity integrity on task create
  assert.match(rules, /incoming\(\)\.createdById == request\.auth\.uid/);
  // 6: Temporal integrity
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  // 7: Terminal state locking for completed tasks
  assert.match(rules, /existing\(\)\.status != 'completed'/);
  // 8: Path variable hardening
  assert.match(rules, /function isValidId\(id\)/);
  // 9: Validation helper wraps every update block
  assert.match(rules, /allow update: if isVerified\(\)\s*&& isValidId\(taskId\)\s*&& isValidTask\(incoming\(\)\)/);
  // 10: Master Gate on comments subcollection
  assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/tasks\/\$\(taskId\)\)/);
  // 11: Notification recipient isolation
  assert.match(rules, /existing\(\)\.recipientId == request\.auth\.uid/);
  // 12: Email verification required for bootstrap admin check
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
});
