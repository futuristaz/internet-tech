import { readFile, writeFile } from 'fs/promises';
import { fileURLToPath } from 'url';

const DATA_FILE = fileURLToPath(new URL('../../data/steam.json', import.meta.url));

export class DuplicateIdError extends Error {}
export class GenreConflictError extends Error {}
export class InvalidReferenceError extends Error {}

export async function loadData() {
  return JSON.parse(await readFile(DATA_FILE, 'utf-8'));
}

export async function saveData(data) {
  await writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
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
