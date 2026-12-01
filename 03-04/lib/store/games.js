import { InvalidReferenceError, loadData, saveData, withWriteLock } from './db.js';
import { assertValidGameReferences, toStoredGame } from './gameReferences.js';
import { getGenreById } from './genres.js';

// All games across genres. Each game gets its primary genre as `genreId`
// (response only, not stored) so clients can build the nested URLs.
export async function getAllGames() {
  const data = await loadData();
  return data.genres.flatMap((genre) =>
    genre.games.map((game) => ({ ...game, genreId: genre.id }))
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

    const storedGame = toStoredGame(game);
    assertValidGameReferences(data, genre.id, storedGame);

    genre.games.push(storedGame);
    await saveData(data);
    return storedGame;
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

    const storedGame = toStoredGame(game);
    assertValidGameReferences(data, genre.id, storedGame, gameId);

    genre.games[gameIndex] = storedGame;
    await saveData(data);
    return storedGame;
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