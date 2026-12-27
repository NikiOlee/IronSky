import { initializeApp } from 'firebase-admin/app';
import { FieldPath, getFirestore } from 'firebase-admin/firestore';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const eq = token.indexOf('=');
    if (eq !== -1) {
      args[token.slice(2, eq)] = token.slice(eq + 1);
    } else if (argv[i + 1] && !argv[i + 1].startsWith('--')) {
      args[token.slice(2)] = argv[i + 1];
      i += 1;
    } else {
      args[token.slice(2)] = 'true';
    }
  }
  return args;
}

function openDb(appName, projectId, databaseId) {
  const app = initializeApp({ projectId }, appName);
  return databaseId && databaseId !== '(default)'
    ? getFirestore(app, databaseId)
    : getFirestore(app);
}

const args = parseArgs(process.argv.slice(2));
const SOURCE_PROJECT = args['source-project'] || process.env.SOURCE_FIREBASE_PROJECT_ID || 'tidy-rex-b91ww';
const SOURCE_DB =
  args['source-db'] || process.env.SOURCE_FIRESTORE_DATABASE_ID || 'ai-studio-warthunder-a74a5def-f923-4557-9b8f-a1e2f220865a';
const TARGET_PROJECT = args['target-project'] || process.env.TARGET_FIREBASE_PROJECT_ID || 'ironsky-eb32e';
const TARGET_DB =
  args['target-db'] || process.env.TARGET_FIRESTORE_DATABASE_ID || 'ai-studio-ironsky-e42ed3cd-b0e2-4e4b-beb8-9b6bebd90939';
const DRY_RUN = args['dry-run'] === 'true' || args.apply !== 'true';
const BATCH_LIMIT = Math.min(Math.max(Number(args['batch-size'] || 400), 1), 500);

const stats = {
  collections: 0,
  documents: 0,
  written: 0,
};

let pendingBatch = null;
let pendingOps = 0;

async function flushBatch(targetDb) {
  if (DRY_RUN || !pendingBatch || pendingOps === 0) return;
  await pendingBatch.commit();
  stats.written += pendingOps;
  pendingBatch = targetDb.batch();
  pendingOps = 0;
}

async function copyCollection(sourceCol, targetDb) {
  stats.collections += 1;
  const colPath = sourceCol.path;
  console.log(`[COL] ${colPath}`);

  let lastDoc = null;
  while (true) {
    let query = sourceCol.orderBy(FieldPath.documentId()).limit(BATCH_LIMIT);
    if (lastDoc) query = query.startAfter(lastDoc);
    const snap = await query.get();
    if (snap.empty) break;

    for (const docSnap of snap.docs) {
      stats.documents += 1;
      if (!DRY_RUN) {
        if (!pendingBatch) pendingBatch = targetDb.batch();
        pendingBatch.set(targetDb.doc(docSnap.ref.path), docSnap.data(), { merge: false });
        pendingOps += 1;
        if (pendingOps >= BATCH_LIMIT) {
          await flushBatch(targetDb);
        }
      }

      const subCols = await docSnap.ref.listCollections();
      for (const subCol of subCols) {
        await copyCollection(subCol, targetDb);
      }
    }

    lastDoc = snap.docs[snap.docs.length - 1];
    if (snap.size < BATCH_LIMIT) break;
  }
}

async function main() {
  if (SOURCE_PROJECT === TARGET_PROJECT && SOURCE_DB === TARGET_DB) {
    throw new Error('Источник и приёмник совпадают — миграция отменена.');
  }

  console.log('=== Миграция Firestore ===');
  console.log(`Источник: ${SOURCE_PROJECT} / ${SOURCE_DB}`);
  console.log(`Приёмник: ${TARGET_PROJECT} / ${TARGET_DB}`);
  console.log(`Режим: ${DRY_RUN ? 'DRY-RUN (без записи; добавьте --apply для копирования)' : 'APPLY (запись в приёмник)'}`);

  const sourceDb = openDb('source', SOURCE_PROJECT, SOURCE_DB);
  const targetDb = openDb('target', TARGET_PROJECT, TARGET_DB);

  const rootCols = await sourceDb.listCollections();
  if (rootCols.length === 0) {
    console.log('[WARN] В источнике не найдено ни одной корневой коллекции.');
    return;
  }

  for (const col of rootCols) {
    await copyCollection(col, targetDb);
  }
  await flushBatch(targetDb);

  console.log('=== Готово ===');
  console.log(`Коллекций пройдено: ${stats.collections}`);
  console.log(`Документов найдено: ${stats.documents}`);
  if (!DRY_RUN) {
    console.log(`Документов записано: ${stats.written}`);
  }
}

main().catch((err) => {
  console.error('Ошибка миграции:', err);
  process.exit(1);
});
