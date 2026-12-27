import fs from 'node:fs';
import { initializeApp } from 'firebase-admin/app';
import { Timestamp, getFirestore } from 'firebase-admin/firestore';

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

function reviveValue(val) {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) return val.map(reviveValue);
  if (typeof val === 'object') {
    if (
      val.__ts &&
      typeof val.__ts === 'object' &&
      typeof val.__ts.seconds === 'number' &&
      typeof val.__ts.nanoseconds === 'number'
    ) {
      return new Timestamp(val.__ts.seconds, val.__ts.nanoseconds);
    }
    if (typeof val.__tsMs === 'number') {
      return Timestamp.fromMillis(val.__tsMs);
    }
    if (
      typeof val.seconds === 'number' &&
      typeof val.nanoseconds === 'number' &&
      Object.keys(val).length === 2
    ) {
      return new Timestamp(val.seconds, val.nanoseconds);
    }
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = reviveValue(v);
    }
    return out;
  }
  return val;
}

const args = parseArgs(process.argv.slice(2));
const FILE = args.file || 'ironsky-backup.json';
const PROJECT_ID = args['target-project'] || 'ironsky-eb32e';
const DB_ID =
  args['target-db'] || 'ai-studio-ironsky-e42ed3cd-b0e2-4e4b-beb8-9b6bebd90939';
const DRY_RUN = args.apply !== 'true';
const REBUILD_NICKS = args['skip-nicknames'] !== 'true';
const BATCH_LIMIT = 400;

async function main() {
  const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const docsMap = raw.docs && typeof raw.docs === 'object' ? raw.docs : raw;
  const entries = Object.entries(docsMap).filter(
    ([docPath, data]) =>
      typeof docPath === 'string' &&
      docPath.split('/').length >= 2 &&
      docPath.split('/').length % 2 === 0 &&
      data &&
      typeof data === 'object' &&
      !Array.isArray(data),
  );

  const app = initializeApp({ projectId: PROJECT_ID });
  const db = DB_ID === '(default)' ? getFirestore(app) : getFirestore(app, DB_ID);

  let batch = null;
  let ops = 0;
  let written = 0;
  let rebuiltNicks = 0;

  const flush = async () => {
    if (DRY_RUN || !batch || ops === 0) return;
    await batch.commit();
    written += ops;
    batch = db.batch();
    ops = 0;
  };

  const enqueue = async (docPath, data) => {
    if (DRY_RUN) return;
    if (!batch) batch = db.batch();
    batch.set(db.doc(docPath), data, { merge: false });
    ops += 1;
    if (ops >= BATCH_LIMIT) await flush();
  };

  console.log(`Файл: ${FILE}`);
  console.log(`Приёмник: ${PROJECT_ID} / ${DB_ID}`);
  console.log(`Режим: ${DRY_RUN ? 'DRY-RUN (добавьте --apply для записи)' : 'APPLY'}`);
  console.log(`Документов к загрузке: ${entries.length}`);

  for (const [docPath, rawData] of entries) {
    const data = reviveValue(rawData);
    await enqueue(docPath, data);

    const parts = docPath.split('/');
    if (REBUILD_NICKS && parts.length === 2 && parts[0] === 'users') {
      const uid = parts[1];
      const nickname = typeof data.nickname === 'string' ? data.nickname.trim() : '';
      if (nickname) {
        const nickLower = nickname.toLowerCase();
        const nickPath = `nicknames/${nickLower}`;
        if (!docsMap[nickPath]) {
          const createdAt =
            data.createdAt instanceof Timestamp ? data.createdAt : Timestamp.now();
          await enqueue(nickPath, { uid, nickname, createdAt });
          rebuiltNicks += 1;
        }
      }
    }
  }

  await flush();
  console.log('=== Готово ===');
  console.log({ dryRun: DRY_RUN, docs: entries.length, rebuiltNicks, written });
}

main().catch((err) => {
  console.error('Ошибка импорта:', err);
  process.exit(1);
});
