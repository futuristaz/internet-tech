import { readFile, rename, writeFile } from 'fs/promises';
import { fileURLToPath } from 'url';

const DATA_FILE = fileURLToPath(new URL('../../data/steam.json', import.meta.url));

export class DuplicateIdError extends Error {}
export class GenreConflictError extends Error {}
export class InvalidReferenceError extends Error {}

export async function loadData() {
  return JSON.parse(await readFile(DATA_FILE, 'utf-8'));
}

// Writes to a temporary file, then renames it over the data file. The rename
// is atomic, so readers (which don't take the write lock) always see either
// the old or the new complete file, never a half-written one.
export async function saveData(data) {
  const tempFile = `${DATA_FILE}.tmp`;
  await writeFile(tempFile, JSON.stringify(data, null, 2), 'utf-8');
  await rename(tempFile, DATA_FILE);
}

// Serializes read-modify-write operations so concurrent requests can't
// overwrite each other's changes to the data file. All entities share one
// file, so every resource module must use this single queue.
// Never call another locked store function from inside an operation:
// it would wait on the queue the caller is holding and deadlock.
let writeQueue = Promise.resolve();

export function withWriteLock(operation) {
  const result = writeQueue.then(operation);
  writeQueue = result.catch(() => {});
  return result;
}
