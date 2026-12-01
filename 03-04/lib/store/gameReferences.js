import { DuplicateIdError, InvalidReferenceError } from './db.js';

// `genreId` is added to games only in GET /api/games responses. The schema allows
// extra fields, so drop it from incoming games to keep clients from storing it.
export function toStoredGame(game) {
  const { genreId, ...storedGame } = game;
  return storedGame;
}

// Checks that the JSON Schema can't express, because they depend on other data.
// `skipGameId` is the game being replaced (PUT), so it doesn't conflict with itself.
// Must be called with `data` already loaded inside the write lock.
export function assertValidGameReferences(data, genreId, game, skipGameId = null) {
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

  for (const dlcId of dlcIds) {
    assertDlcBelongsToGame(game.id, dlcId);
  }

  if (new Set(dlcIds).size !== dlcIds.length) {
    throw new InvalidReferenceError(`Game "${game.id}" has duplicate DLC IDs`);
  }
}

// A DLC ID carries its game's number: gm_0002 -> dlc_0002_xx.
// Since game IDs are unique, this plus per-game uniqueness makes DLC IDs unique everywhere.
export function assertDlcBelongsToGame(gameId, dlcId) {
  const gameNumber = gameId.split('_')[1];

  if (dlcId.split('_')[1] !== gameNumber) {
    throw new InvalidReferenceError(
      `DLC "${dlcId}" does not belong to game "${gameId}" (expected dlc_${gameNumber}_xx)`
    );
  }
}
