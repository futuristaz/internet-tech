// Entry point: holds the app state and connects user actions to the API and the UI.

import * as api from './api.js';
import {
  clearFormErrors,
  closeForm,
  getMode,
  openForm,
  readForm,
  setNewId,
  setSaving,
  showFormErrors,
  validateForm
} from './form.js';
import {
  clearDlcFormErrors,
  closeDlcForm,
  getDlcGame,
  getDlcMode,
  openDlcForm,
  readDlcForm,
  setDlcSaving,
  setNewDlcId,
  showDlcFormErrors,
  validateDlcForm
} from './dlcForm.js';
import {
  clearGenreFormErrors,
  closeGenreForm,
  openGenreForm,
  readGenreForm,
  setGenreSaving,
  showGenreFormErrors,
  validateGenreForm
} from './genreForm.js';
import { confirmAction, formatGenreName, hideMessage, renderGames, renderGenres, showMessage } from './ui.js';

// Open the page as /?novalidate to skip the browser-side checks and send the form
// as it is: shows that the server validates against the JSON Schema on its own,
// and how its 400 errors appear as red fields.
const SKIP_CLIENT_VALIDATION = new URLSearchParams(location.search).has('novalidate');

// ---- App state ----
const state = {
  genres: [],            // [{ id, gamesCount }]
  currentGenreId: null,  // the genre whose games are shown
  games: []              // the games currently on screen
};

// ---- Loading data ----

async function loadGenres() {
  try {
    state.genres = await api.getGenres();
    renderGenres(state.genres, state.currentGenreId);
  } catch (error) {
    showMessage(`Could not load genres: ${error.message}`);
  }
}

async function loadGames(genreId, { keepMessage = false } = {}) {
  try {
    const games = await api.getGames(genreId);
    state.currentGenreId = genreId;
    state.games = games;
    if (!keepMessage) hideMessage();
    renderGames(genreId, games);
    renderGenres(state.genres, genreId);   // re-render to highlight the active genre
  } catch (error) {
    showMessage(`Could not load games: ${error.message}`);
  }
}

// ---- Events ----

// Event delegation: one listener on the <ul> handles clicks on every genre button,
// including buttons created later by renderGenres().
document.getElementById('genre-list').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-genre-id]');
  if (button) {
    loadGames(button.dataset.genreId);
  }
});

// Same pattern for every button inside the game entries. data-action says what
// to do; the surrounding <article> (and <li> for a DLC) says which item.
document.getElementById('game-list').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const gameId = button.closest('article').dataset.gameId;
  const game = state.games.find((g) => g.id === gameId);
  const dlcId = button.closest('li[data-dlc-id]')?.dataset.dlcId;
  const dlc = game.dlc?.find((d) => d.id === dlcId);

  switch (button.dataset.action) {
    case 'edit':       openForm(state.currentGenreId, game); break;
    case 'delete':     deleteGame(game); break;
    case 'add-dlc':    addDlc(game); break;
    case 'edit-dlc':   openDlcForm(game, dlc); break;
    case 'delete-dlc': deleteDlc(game, dlc); break;
  }
});

document.getElementById('add-game-btn').addEventListener('click', async () => {
  if (!state.currentGenreId) {
    showMessage('Select a genre first.');
    return;
  }

  // The ID is assigned, not typed. It's looked up right before the form opens,
  // so it reflects games added or deleted since the page loaded.
  try {
    const newId = nextGameId(await api.getAllGames());
    openForm(state.currentGenreId, null, newId);
  } catch (error) {
    showMessage(`Could not add a game: ${error.message}`);
  }
});

async function reassignId(conflict) {
  try {
    const newId = nextGameId(await api.getAllGames());
    setNewId(newId);
    showFormErrors(`${conflict.message}. The game was given ID ${newId} instead: press Save again.`);
  } catch (error) {
    showFormErrors(`${conflict.message}. Could not get a new ID: ${error.message}`);
  }
}

// Game IDs are unique across ALL genres, so the next one is the highest number
// in use + 1: gm_0012 -> gm_0013. Numbers of deleted games aren't reused, so an
// old ID never comes back to mean a different game.
function nextGameId(games) {
  const numbers = games.map((game) => Number(game.id.slice('gm_'.length)));
  const next = Math.max(0, ...numbers) + 1;
  if (next > 9999) {
    throw new Error('all game IDs (gm_0001 to gm_9999) are used');
  }
  return `gm_${String(next).padStart(4, '0')}`;
}

document.getElementById('cancel-btn').addEventListener('click', closeForm);

// ---- Saving (create = POST, edit = PUT) ----

document.getElementById('game-form').addEventListener('submit', async (event) => {
  // Stop the browser's normal form submission, which would reload the page
  event.preventDefault();
  clearFormErrors();

  // Required fields and formats are checked before anything is sent
  const clientErrors = SKIP_CLIENT_VALIDATION ? [] : validateForm();
  if (clientErrors.length > 0) {
    showFormErrors('Please fix the highlighted fields.', clientErrors);
    return;
  }

  const game = readForm();
  const genreId = state.currentGenreId;
  const isEdit = getMode() === 'edit';

  setSaving(true);
  try {
    if (isEdit) {
      await api.updateGame(genreId, game.id, game);
    } else {
      await api.createGame(genreId, game);
    }

    closeForm();
    // Reload from the server so the page shows what was actually saved,
    // and the genre's game count is updated
    await loadGenres();
    await loadGames(genreId);
    showMessage(`"${game.title}" ${isEdit ? 'updated' : 'created'}.`, 'success');
  } catch (error) {
    // The dialog stays open with the user's input, so they can fix it and retry.
    // 409: the assigned ID was taken by a game saved while this form was open
    // (e.g. in another tab). The user can't edit the ID, so assign a fresh one.
    if (error.status === 409 && !isEdit) {
      await reassignId(error);
    } else {
      // 400: schema errors come with paths, so they become red fields
      showFormErrors(error.message, error.details);
    }
  } finally {
    setSaving(false);
  }
});

// ---- Deleting ----

async function deleteGame(game) {
  const dlcNote = game.dlc?.length ? `, together with its ${game.dlc.length} DLC,` : '';
  const confirmed = await confirmAction(
    'Delete game?',
    `"${game.title}" (${game.id})${dlcNote} will be removed permanently.`
  );
  if (!confirmed) return;

  const genreId = state.currentGenreId;
  try {
    await api.deleteGame(genreId, game.id);
    showMessage(`"${game.title}" deleted.`, 'success');
  } catch (error) {
    // 404: someone else already deleted it. The reload below brings the list up to date.
    showMessage(`Could not delete "${game.title}": ${error.message}`);
  }

  await loadGenres();
  await loadGames(genreId, { keepMessage: true });
}

// ---- DLC ----

// DLC IDs carry their game's number: dlc_0002_01, dlc_0002_02 ... for gm_0002.
// The next one is the highest number this game uses + 1.
function nextDlcId(game) {
  const gameNumber = game.id.slice('gm_'.length);
  const numbers = (game.dlc ?? []).map((dlc) => Number(dlc.id.slice(-2)));
  const next = Math.max(0, ...numbers) + 1;
  if (next > 99) {
    throw new Error('this game already uses all 99 DLC IDs');
  }
  return `dlc_${gameNumber}_${String(next).padStart(2, '0')}`;
}

function addDlc(game) {
  try {
    openDlcForm(game, null, nextDlcId(game));
  } catch (error) {
    showMessage(`Could not add DLC: ${error.message}`);
  }
}

document.getElementById('dlc-cancel-btn').addEventListener('click', closeDlcForm);

document.getElementById('dlc-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  clearDlcFormErrors();

  const clientErrors = SKIP_CLIENT_VALIDATION ? [] : validateDlcForm();
  if (clientErrors.length > 0) {
    showDlcFormErrors('Please fix the highlighted fields.', clientErrors);
    return;
  }

  const dlc = readDlcForm();
  const game = getDlcGame();
  const genreId = state.currentGenreId;
  const isEdit = getDlcMode() === 'edit';

  setDlcSaving(true);
  try {
    if (isEdit) {
      await api.updateDlc(genreId, game.id, dlc.id, dlc);
    } else {
      await api.createDlc(genreId, game.id, dlc);
    }

    closeDlcForm();
    await loadGames(genreId);
    showMessage(`DLC "${dlc.title}" ${isEdit ? 'updated' : 'added'}.`, 'success');
  } catch (error) {
    if (error.status === 409 && !isEdit) {
      // The ID was taken while the form was open: get the game again for a fresh one
      try {
        const newId = nextDlcId(await api.getGame(genreId, game.id));
        setNewDlcId(newId);
        showDlcFormErrors(`${error.message}. The DLC was given ID ${newId} instead: press Save again.`);
      } catch (retryError) {
        showDlcFormErrors(`${error.message}. Could not get a new ID: ${retryError.message}`);
      }
    } else {
      showDlcFormErrors(error.message, error.details);
    }
  } finally {
    setDlcSaving(false);
  }
});

async function deleteDlc(game, dlc) {
  const confirmed = await confirmAction(
    'Delete DLC?',
    `"${dlc.title}" (${dlc.id}) will be removed from ${game.title}.`
  );
  if (!confirmed) return;

  const genreId = state.currentGenreId;
  try {
    await api.deleteDlc(genreId, game.id, dlc.id);
    showMessage(`DLC "${dlc.title}" deleted.`, 'success');
  } catch (error) {
    showMessage(`Could not delete "${dlc.title}": ${error.message}`);
  }

  await loadGames(genreId, { keepMessage: true });
}

// ---- Genres ----

document.getElementById('add-genre-btn').addEventListener('click', openGenreForm);
document.getElementById('genre-cancel-btn').addEventListener('click', closeGenreForm);

document.getElementById('genre-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  clearGenreFormErrors();

  const clientErrors = SKIP_CLIENT_VALIDATION ? [] : validateGenreForm();
  if (clientErrors.length > 0) {
    showGenreFormErrors('Please fix the highlighted field.', clientErrors);
    return;
  }

  const genre = readGenreForm();
  setGenreSaving(true);
  try {
    await api.createGenre(genre);
    closeGenreForm();
    await loadGenres();
    await loadGames(genre.id);   // open the new genre so games can be added to it
    showMessage(`Genre "${formatGenreName(genre.id)}" added.`, 'success');
  } catch (error) {
    // 409: a genre with this ID already exists. 400: the ID breaks the schema pattern.
    const details = error.status === 409
      ? [{ path: '/id', message: 'A genre with this name already exists' }]
      : error.details;
    showGenreFormErrors(error.message, details);
  } finally {
    setGenreSaving(false);
  }
});

document.getElementById('delete-genre-btn').addEventListener('click', async () => {
  const genreId = state.currentGenreId;
  const name = formatGenreName(genreId);

  const confirmed = await confirmAction('Delete genre?', `The genre "${name}" (${genreId}) will be removed.`);
  if (!confirmed) return;

  try {
    await api.deleteGenre(genreId);
  } catch (error) {
    // The server refuses (409) while the genre has games, or while other games list it
    // as a secondary genre, because deleting it would leave broken links.
    const reason = error.status === 409
      ? 'it still has games, or other games list it as a secondary genre. Only unused genres can be deleted.'
      : error.message;
    showMessage(`Could not delete "${name}": ${reason}`);
    return;
  }

  await loadGenres();
  if (state.genres.length > 0) {
    await loadGames(state.genres[0].id);
  }
  showMessage(`Genre "${name}" deleted.`, 'success');
});

// ---- Start ----

// Load the genres, then open the first one so the page isn't empty
await loadGenres();
if (state.genres.length > 0) {
  await loadGames(state.genres[0].id);
}
