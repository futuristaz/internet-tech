import {
  DuplicateIdError,
  InvalidReferenceError,
  loadData,
  saveData,
  withWriteLock
} from './db.js';
import { assertDlcBelongsToGame } from './gameReferences.js';

// Finds a game inside its primary genre in already-loaded data; null if either is missing.
function findGame(data, genreId, gameId) {
  const genre = data.genres.find((item) => item.id === genreId);
  return genre?.games.find((game) => game.id === gameId) ?? null;
}

export async function getDlcs(genreId, gameId) {
  const game = findGame(await loadData(), genreId, gameId);

  if (!game) {
    return null;
  }

  // `dlc` is optional in the schema; a game without it simply has no DLCs
  return game.dlc ?? [];
}

export async function getDlcById(genreId, gameId, dlcId) {
  const dlcs = await getDlcs(genreId, gameId);
  return dlcs?.find((dlc) => dlc.id === dlcId) ?? null;
}

export function createDlc(genreId, gameId, dlc) {
  return withWriteLock(async () => {
    const data = await loadData();
    const game = findGame(data, genreId, gameId);

    if (!game) {
      return null;
    }

    assertDlcBelongsToGame(game.id, dlc.id);

    game.dlc ??= [];

    if (game.dlc.some((existing) => existing.id === dlc.id)) {
      throw new DuplicateIdError(`DLC "${dlc.id}" already exists`);
    }

    game.dlc.push(dlc);
    await saveData(data);
    return dlc;
  });
}

export function replaceDlc(genreId, gameId, dlcId, dlc) {
  if (dlc.id !== dlcId) {
    throw new InvalidReferenceError(
      `DLC ID in body ("${dlc.id}") must match the URL ("${dlcId}")`
    );
  }

  return withWriteLock(async () => {
    const data = await loadData();
    const game = findGame(data, genreId, gameId);
    const dlcIndex = game?.dlc?.findIndex((existing) => existing.id === dlcId) ?? -1;

    if (dlcIndex === -1) {
      return null;
    }

    game.dlc[dlcIndex] = dlc;
    await saveData(data);
    return dlc;
  });
}

export function deleteDlc(genreId, gameId, dlcId) {
  return withWriteLock(async () => {
    const data = await loadData();
    const game = findGame(data, genreId, gameId);
    const dlcIndex = game?.dlc?.findIndex((existing) => existing.id === dlcId) ?? -1;

    if (dlcIndex === -1) {
      return null;
    }

    const [deletedDlc] = game.dlc.splice(dlcIndex, 1);
    await saveData(data);
    return deletedDlc;
  });
}
