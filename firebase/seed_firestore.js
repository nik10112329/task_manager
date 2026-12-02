/**
 * Seed / migration script for the Task Manager Firestore database.
 *
 * Generates a rich, interconnected demo dataset that mirrors the Flutter models
 * (freezed + json_serializable) exactly:
 *
 *   users                        -> TMUser      (app/auth/model/user_model.dart)
 *   projects                     -> TMProject   (features/project/models/project/project.dart)
 *   tasks (flat)                 -> TMTask      (features/home/models/task/task.dart)
 *   projects/{projectId}/tasks   -> TMTask      (per-project subcollection)
 *   tags                         -> TMTaskTag   (features/tags/models/tag/tag.dart)
 *   users/{userId}/rustoreTokens / fcmTokens -> token docs
 *
 * Field naming notes (match the generated *.g.dart serializers):
 *   - Task/Project timestamps are Firestore Timestamps.
 *   - TMUser.createdAt / lastLoginAt are ISO-8601 STRINGS (not Timestamps).
 *   - TMTask.status is the Dart enum NAME (todo|inProgress|onReview|done|blocked|cancelled).
 *   - TMTask keeps `projectId` and `tagsIds` in camelCase; other fields are snake_case.
 *   - TMTaskTag.color is a hex string WITHOUT alpha (e.g. "4474C0").
 *
 * Usage:
 *   Emulator:     $env:FIRESTORE_EMULATOR_HOST = "localhost:8080"; node seed_firestore.js
 *   Production:   $env:GOOGLE_APPLICATION_CREDENTIALS = "<serviceAccountKey.json>"; node seed_firestore.js
 *
 * Idempotent: fixed document ids -> re-running overwrites (upserts).
 */

const admin = require('firebase-admin');

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'taskmanager-b1ac6';
const USE_EMULATOR = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

if (admin.apps.length === 0) {
  if (USE_EMULATOR) {
    admin.initializeApp({ projectId: PROJECT_ID });
  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    admin.initializeApp({ credential: admin.credential.applicationDefault() });
  } else {
    console.error(
      '[seed] No auth method configured.\n' +
        '  Emulator   : $env:FIRESTORE_EMULATOR_HOST = "localhost:8080"\n' +
        '  Production : $env:GOOGLE_APPLICATION_CREDENTIALS = "<serviceAccountKey.json>"'
    );
    process.exit(1);
  }
}

const db = admin.firestore();
const serverTimestamp = admin.firestore.FieldValue.serverTimestamp();
const ts = (iso) => admin.firestore.Timestamp.fromDate(new Date(iso));

const now = Date.now();
const DAY = 86400000;
const iso = (daysAgo, hour = 10) => new Date(now - daysAgo * DAY).toISOString();

const avatar = (seed) => `https://api.dicebear.com/9.x/adventurer/png?seed=${seed}&size=256`;

// ---------------------------------------------------------------------------
// Users (TMUser)
// ---------------------------------------------------------------------------
const USERS = [
  { id: 'usr_alex',    displayName: 'Alex Ivanov',    email: 'alex@example.com',    method: 'google' },
  { id: 'usr_maria',   displayName: 'Maria Petrova',  email: 'maria@example.com',   method: 'google' },
  { id: 'usr_dmitry',  displayName: 'Dmitry Sokolov', email: 'dmitry@example.com',  method: 'email_password' },
  { id: 'usr_elena',   displayName: 'Elena Volkova',  email: 'elena@example.com',   method: 'google' },
  { id: 'usr_ivan',    displayName: 'Ivan Morozov',   email: 'ivan@example.com',    method: 'vk' },
  { id: 'usr_olga',    displayName: 'Olga Kuznetsova',email: 'olga@example.com',    method: 'github' },
  { id: 'usr_pavel',   displayName: 'Pavel Smirnov',  email: 'pavel@example.com',   method: 'email_password' },
  { id: 'usr_natalia', displayName: 'Natalia Fedorova', email: 'natalia@example.com', method: 'google' },
];

const users = {};
for (const u of USERS) {
  users[u.id] = {
    id: u.id,
    email: u.email,
    signInMethod: u.method,
    idLinkedProvider: `${u.method}-uid-${u.id}`,
    linkedProviders: [u.method],
    rustoreTokens: u.id === 'usr_alex' ? ['rustore-alex-device'] : [],
    displayName: u.displayName,
    photoUrl: avatar(u.id),
    phoneNumber: null,
    emailVerified: true,
    createdAt: iso(90),
    lastLoginAt: iso(1),
  };
}

// ---------------------------------------------------------------------------
// Tags (TMTaskTag). `is_default` is queried by fetchProjectTags().
// ---------------------------------------------------------------------------
const TAGS = {
  tag_backend:  { id: 'tag_backend',  name: 'Backend',  color: '4474C0', is_default: true },
  tag_frontend: { id: 'tag_frontend', name: 'Frontend', color: 'D64545', is_default: true },
  tag_mobile:   { id: 'tag_mobile',   name: 'Mobile',   color: '2E9E5B', is_default: true },
  tag_design:   { id: 'tag_design',   name: 'Design',   color: '8E44AD', is_default: false },
  tag_bug:      { id: 'tag_bug',      name: 'Bug',      color: 'C0392B', is_default: false },
  tag_docs:     { id: 'tag_docs',     name: 'Docs',     color: '16A085', is_default: false },
};

// ---------------------------------------------------------------------------
// Projects (TMProject)
// ---------------------------------------------------------------------------
const PROJECTS = {
  prj_mobile: {
    id: 'prj_mobile',
    name: 'Mobile App',
    description: 'Flutter task manager mobile client',
    creator_id: 'usr_alex',
    owner_id: 'usr_alex',
    start_date: ts(iso(60)),
    created_at: ts(iso(60)),
    end_date: ts(iso(-30)),
    updated_at: ts(iso(3)),
    participants_ids: ['usr_alex', 'usr_maria', 'usr_dmitry'],
    tags_ids: ['tag_mobile', 'tag_backend'],
  },
  prj_web: {
    id: 'prj_web',
    name: 'Web Dashboard',
    description: 'Admin dashboard for analytics',
    creator_id: 'usr_maria',
    owner_id: 'usr_maria',
    start_date: ts(iso(45)),
    created_at: ts(iso(45)),
    end_date: ts(iso(-15)),
    updated_at: ts(iso(2)),
    participants_ids: ['usr_maria', 'usr_elena', 'usr_pavel'],
    tags_ids: ['tag_frontend', 'tag_backend'],
  },
  prj_design: {
    id: 'prj_design',
    name: 'Design System',
    description: 'Shared UI components and guidelines',
    creator_id: 'usr_elena',
    owner_id: 'usr_elena',
    start_date: ts(iso(30)),
    created_at: ts(iso(30)),
    end_date: ts(iso(-5)),
    updated_at: ts(iso(4)),
    participants_ids: ['usr_elena', 'usr_olga'],
    tags_ids: ['tag_design', 'tag_docs'],
  },
  prj_api: {
    id: 'prj_api',
    name: 'API Platform',
    description: 'Backend REST/GraphQL services',
    creator_id: 'usr_dmitry',
    owner_id: 'usr_dmitry',
    start_date: ts(iso(50)),
    created_at: ts(iso(50)),
    end_date: ts(iso(-20)),
    updated_at: ts(iso(1)),
    participants_ids: ['usr_dmitry', 'usr_ivan', 'usr_alex'],
    tags_ids: ['tag_backend', 'tag_bug'],
  },
};

// ---------------------------------------------------------------------------
// Tasks (TMTask): projectId, name, status, owner, responsible, tags, description, dates
// ---------------------------------------------------------------------------
const TASK_ROWS = [
  // Mobile App
  { p: 'prj_mobile', name: 'Set up Firebase Auth', status: 'inProgress', owner: 'usr_alex',   resp: ['usr_alex', 'usr_dmitry'], tags: ['tag_mobile', 'tag_backend'], start: 20, end: 12, desc: 'Wire up Google / VK / GitHub sign-in.' },
  { p: 'prj_mobile', name: 'Build home screen',    status: 'done',       owner: 'usr_maria',  resp: ['usr_maria'], tags: ['tag_mobile'], start: 18, end: 10, desc: 'Responsive home with carousels.' },
  { p: 'prj_mobile', name: 'Implement push notifications', status: 'todo', owner: 'usr_alex', resp: ['usr_alex', 'usr_maria'], tags: ['tag_mobile', 'tag_backend'], start: 8, end: 3, desc: 'FCM + RuStore push.' },
  { p: 'prj_mobile', name: 'Fix login crash on Android', status: 'blocked', owner: 'usr_dmitry', resp: ['usr_dmitry'], tags: ['tag_bug', 'tag_mobile'], start: 6, end: 2, desc: 'Repro on API 34 devices.' },
  { p: 'prj_mobile', name: 'Add dark theme',       status: 'onReview',   owner: 'usr_elena',  resp: ['usr_elena', 'usr_olga'], tags: ['tag_design'], start: 12, end: 5, desc: 'Theme extension + shaders.' },
  { p: 'prj_mobile', name: 'Release 1.0 to store', status: 'cancelled',  owner: 'usr_alex',   resp: ['usr_alex'], tags: ['tag_mobile'], start: 4, end: 1, desc: 'Blocked by store review.' },
  // Web Dashboard
  { p: 'prj_web', name: 'Design dashboard layout', status: 'done',       owner: 'usr_elena',  resp: ['usr_elena'], tags: ['tag_design'], start: 25, end: 15, desc: 'Grid + widgets skeleton.' },
  { p: 'prj_web', name: 'Implement auth page',     status: 'inProgress', owner: 'usr_maria',  resp: ['usr_maria', 'usr_pavel'], tags: ['tag_frontend'], start: 15, end: 8, desc: 'OAuth flows for web.' },
  { p: 'prj_web', name: 'Add charts library',      status: 'todo',       owner: 'usr_pavel',  resp: ['usr_pavel'], tags: ['tag_frontend'], start: 9, end: 4, desc: 'Evaluate charting options.' },
  { p: 'prj_web', name: 'Fix API timeout',         status: 'blocked',    owner: 'usr_dmitry', resp: ['usr_dmitry', 'usr_pavel'], tags: ['tag_bug', 'tag_backend'], start: 7, end: 2, desc: 'Intermittent 504 on reports.' },
  { p: 'prj_web', name: 'Review onboarding flow',  status: 'onReview',   owner: 'usr_elena',  resp: ['usr_elena'], tags: ['tag_design', 'tag_frontend'], start: 10, end: 5, desc: 'Polish first-run experience.' },
  { p: 'prj_web', name: 'Optimize bundle size',    status: 'todo',       owner: 'usr_pavel',  resp: ['usr_pavel', 'usr_maria'], tags: ['tag_frontend'], start: 6, end: 3, desc: 'Code-splitting + lazy load.' },
  // Design System
  { p: 'prj_design', name: 'Create color palette', status: 'done',       owner: 'usr_elena',  resp: ['usr_elena'], tags: ['tag_design'], start: 20, end: 14, desc: 'Tokens for light/dark.' },
  { p: 'prj_design', name: 'Document components',  status: 'inProgress', owner: 'usr_olga',   resp: ['usr_olga'], tags: ['tag_docs'], start: 12, end: 6, desc: 'Storybook-style docs.' },
  { p: 'prj_design', name: 'Build icon set',       status: 'todo',       owner: 'usr_elena',  resp: ['usr_elena', 'usr_olga'], tags: ['tag_design'], start: 8, end: 3, desc: 'SVG icon pack.' },
  { p: 'prj_design', name: 'Write usage guidelines', status: 'onReview', owner: 'usr_olga',   resp: ['usr_olga'], tags: ['tag_docs'], start: 9, end: 4, desc: 'Do/don\u2019t examples.' },
  { p: 'prj_design', name: 'Update button components', status: 'todo',   owner: 'usr_elena',  resp: ['usr_elena'], tags: ['tag_design'], start: 5, end: 2, desc: 'New variants + states.' },
  { p: 'prj_design', name: 'Migrate old styles',   status: 'blocked',    owner: 'usr_olga',   resp: ['usr_olga', 'usr_elena'], tags: ['tag_design', 'tag_docs'], start: 4, end: 1, desc: 'Waiting on design tokens.' },
  // API Platform
  { p: 'prj_api', name: 'Design REST schema',      status: 'done',       owner: 'usr_dmitry', resp: ['usr_dmitry'], tags: ['tag_backend', 'tag_docs'], start: 22, end: 16, desc: 'OpenAPI 3.0 spec.' },
  { p: 'prj_api', name: 'Implement auth middleware', status: 'inProgress', owner: 'usr_ivan', resp: ['usr_ivan', 'usr_dmitry'], tags: ['tag_backend'], start: 14, end: 8, desc: 'JWT verification.' },
  { p: 'prj_api', name: 'Add rate limiting',       status: 'todo',       owner: 'usr_dmitry', resp: ['usr_dmitry'], tags: ['tag_backend'], start: 7, end: 3, desc: 'Per-key quotas.' },
  { p: 'prj_api', name: 'Fix memory leak',         status: 'blocked',    owner: 'usr_ivan',   resp: ['usr_ivan'], tags: ['tag_bug', 'tag_backend'], start: 5, end: 2, desc: 'Leak under load.' },
  { p: 'prj_api', name: 'Write API docs',          status: 'onReview',   owner: 'usr_ivan',   resp: ['usr_ivan', 'usr_olga'], tags: ['tag_docs'], start: 6, end: 3, desc: 'Endpoint reference.' },
  { p: 'prj_api', name: 'Deploy staging',          status: 'todo',       owner: 'usr_dmitry', resp: ['usr_dmitry', 'usr_alex'], tags: ['tag_backend'], start: 3, end: 1, desc: 'CI/CD pipeline.' },
];

const tasks = {};
TASK_ROWS.forEach((r, i) => {
  const id = `task_${String(i + 1).padStart(2, '0')}`;
  tasks[id] = {
    projectId: r.p,
    name: r.name,
    status: r.status,
    id,
    owner_id: r.owner,
    responsible_ids: r.resp,
    archived: false,
    archived_at: null,
    created_at: ts(iso(r.start + 2)),
    updated_at: ts(iso(Math.max(r.start - 2, 1))),
    start_date: ts(iso(r.start)),
    end_date: ts(iso(r.end)),
    tagsIds: r.tags,
    description: r.desc,
  };
});

// ---------------------------------------------------------------------------
// Subcollections: token docs + per-project tasks (mirrors FirebaseClient.addTask)
// ---------------------------------------------------------------------------
const SUBCOLLECTIONS = {
  'users/usr_alex/rustoreTokens': {
    'rustore-alex-device': { token: 'rustore-alex-device', platform: 'android', updatedAt: serverTimestamp },
  },
  'users/usr_alex/fcmTokens': {
    'fcm-alex-device': { token: 'fcm-alex-device', platform: 'android', updatedAt: serverTimestamp },
  },
};

const projectTaskSubcollections = {};
for (const [taskId, task] of Object.entries(tasks)) {
  const key = `projects/${task.projectId}/tasks`;
  projectTaskSubcollections[key] = projectTaskSubcollections[key] || {};
  projectTaskSubcollections[key][taskId] = task;
}
Object.assign(SUBCOLLECTIONS, projectTaskSubcollections);

// ---------------------------------------------------------------------------
// Write
// ---------------------------------------------------------------------------
async function seed() {
  const batch = db.batch();

  for (const [id, data] of Object.entries(users)) {
    batch.set(db.collection('users').doc(id), data);
  }
  for (const [id, data] of Object.entries(TAGS)) {
    batch.set(db.collection('tags').doc(id), data);
  }
  for (const [id, data] of Object.entries(PROJECTS)) {
    batch.set(db.collection('projects').doc(id), data);
  }
  for (const [id, data] of Object.entries(tasks)) {
    batch.set(db.collection('tasks').doc(id), data);
  }
  for (const [path, docs] of Object.entries(SUBCOLLECTIONS)) {
    for (const [docId, data] of Object.entries(docs)) {
      batch.set(db.doc(`${path}/${docId}`), data);
    }
  }

  await batch.commit();
  console.log(
    `[seed] Done. users=${Object.keys(users).length}, projects=${Object.keys(PROJECTS).length}, ` +
      `tags=${Object.keys(TAGS).length}, tasks=${Object.keys(tasks).length}, ` +
      `subcollectionDocs=${Object.values(SUBCOLLECTIONS).reduce((n, d) => n + Object.keys(d).length, 0)}`
  );
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  });
