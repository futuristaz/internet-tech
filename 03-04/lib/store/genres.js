import {
  DuplicateIdError,
  GenreConflictError,
  loadData,
  saveData,
  withWriteLock
} from './db.js';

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

    data.genres.push(genre);
    await saveData(data);
    return genre;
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
