import { DuplicateIdError, InvalidReferenceError, loadData, saveData, withWriteLock } from './db.js';
import { getGenreById } from './genres.js';

// Checks that the JSON Schema can't express, because they depend on other data.
// `skipGameId` is the game being replaced (PUT), so it doesn't conflict with itself.
// Must be called with `data` already loaded inside the write lock.
function assertValidGameReferences(data, genreId, game, skipGameId = null) {
  // 1. Game IDs are unique across all genres
  const idTaken = data.genres
    .flatMap((genre) => genre.games)
    .some((existing) => existing.id === game.id && existing.id !== skipGameId);

  if (idTaken) {
    throw new DuplicateIdError(`Game "${game.id}" already exists`);
  }

  // 2. Secondary genres exist and aren't the game's own (primary) genre
  for (const secondaryId of game.secondaryGenres ?? []) {
    if (secondaryId === genreId) {
      throw new InvalidReferenceError(
        `Genre "${secondaryId}" is the game's primary genre and can't also be secondary`
      );
    }

    if (!data.genres.some((genre) => genre.id === secondaryId)) {
      throw new InvalidReferenceError(`Secondary genre "${secondaryId}" does not exist`);
    }
  }

  // 3. DLC IDs belong to this game (gm_0001 -> dlc_0001_xx) and are unique within it
  const dlcIds = (game.dlc ?? []).map((dlc) => dlc.id);
  const gameNumber = game.id.split('_')[1];

  for (const dlcId of dlcIds) {
    if (dlcId.split('_')[1] !== gameNumber) {
      throw new InvalidReferenceError(
        `DLC "${dlcId}" does not belong to game "${game.id}" (expected dlc_${gameNumber}_xx)`
      );
    }
  }

  if (new Set(dlcIds).size !== dlcIds.length) {
    throw new InvalidReferenceError(`Game "${game.id}" has duplicate DLC IDs`);
  }
}

// All games across genres. Each game gets its primary genre as `genreId`
// (response only, not stored) so clients can build the nested URLs.
export async function getAllGames() {
  const data = await loadData();
  return data.genres.flatMap((genre) =>
    genre.games.map((game) => ({ genreId: genre.id, ...game }))
  );
}

export async function getGamesByGenre(genreId) {
  const genre = await getGenreById(genreId);
  return genre?.games ?? null;
}

export async function getGameById(genreId, gameId) {
  const games = await getGamesByGenre(genreId);
  return games?.find((game) => game.id === gameId) ?? null;
}

export function createGame(genreId, game) {
  return withWriteLock(async () => {
    const data = await loadData();
    const genre = data.genres.find((item) => item.id === genreId);

    if (!genre) {
      return null;
    }

    assertValidGameReferences(data, genre.id, game);

    genre.games.push(game);
    await saveData(data);
    return game;
  });
}

export function replaceGame(genreId, gameId, game) {
  if (game.id !== gameId) {
    throw new InvalidReferenceError(
      `Game ID in body ("${game.id}") must match the URL ("${gameId}")`
    );
  }

  return withWriteLock(async () => {
    const data = await loadData();
    const genre = data.genres.find((item) => item.id === genreId);

    if (!genre) {
      return null;
    }

    const gameIndex = genre.games.findIndex((existing) => existing.id === gameId);

    if (gameIndex === -1) {
      return null;
    }

    assertValidGameReferences(data, genre.id, game, gameId);

    genre.games[gameIndex] = game;
    await saveData(data);
    return game;
  });
}

export function deleteGame(genreId, gameId) {
  return withWriteLock(async () => {
    const data = await loadData();
    const genre = data.genres.find((item) => item.id === genreId);

    if (!genre) {
      return null;
    }

    const gameIndex = genre.games.findIndex((existing) => existing.id === gameId);

    if (gameIndex === -1) {
      return null;
    }

    const [deletedGame] = genre.games.splice(gameIndex, 1);
    await saveData(data);
    return deletedGame;
  });
}