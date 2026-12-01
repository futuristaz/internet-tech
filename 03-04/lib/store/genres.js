import {
  DuplicateIdError,
  GenreConflictError,
  loadData,
  saveData,
  withWriteLock
} from './db.js';
import { assertValidGameReferences, toStoredGame } from './gameReferences.js';

export async function getGenres() {
  const data = await loadData();
  return data.genres;
}

export async function getGenreById(genreId) {
  const genres = await getGenres();
  return genres.find((genre) => genre.id === genreId) ?? null;
}

export function createGenre(genre) {
  return withWriteLock(async () => {
    const data = await loadData();

    if (data.genres.some((item) => item.id === genre.id)) {
      throw new DuplicateIdError(`Genre "${genre.id}" already exists`);
    }

    // Add the genre first so its initial games are checked against it like any
    // other game, then check and add them one at a time, so duplicates within
    // the request are caught too. Nothing is saved if any check throws.
    const newGenre = { ...genre, games: [] };
    data.genres.push(newGenre);

    for (const game of genre.games.map(toStoredGame)) {
      assertValidGameReferences(data, newGenre.id, game);
      newGenre.games.push(game);
    }

    await saveData(data);
    return newGenre;
  });
}

export function deleteGenre(genreId) {
  return withWriteLock(async () => {
    const data = await loadData();
    const genreIndex = data.genres.findIndex((genre) => genre.id === genreId);

    if (genreIndex === -1) {
      return null;
    }

    const genre = data.genres[genreIndex];
    const hasPrimaryGames = genre.games.length > 0;
    const hasSecondaryReferences = data.genres.some((item) =>
      item.games.some((game) => game.secondaryGenres?.includes(genreId))
    );

    if (hasPrimaryGames || hasSecondaryReferences) {
      throw new GenreConflictError(
        `Genre "${genreId}" still has games or is referenced by games`
      );
    }

    const [deletedGenre] = data.genres.splice(genreIndex, 1);
    await saveData(data);
    return deletedGenre;
  });
}
