// The only module that talks to the REST API.
// The rest of the UI calls these functions and never uses fetch directly.

import { setLoading } from './ui.js';

const BASE_URL = '/api';

// Thrown for every failed request, so callers handle one kind of error.
// status: HTTP status code (0 = the server could not be reached)
// details: schema validation errors from a 400 response, [{ path, message }]
export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

// Every request shows the loading spinner until it finishes, successfully or not.
async function request(method, path, data) {
  setLoading(true);
  try {
    return await send(method, path, data);
  } finally {
    setLoading(false);
  }
}

// Sends one request and returns the parsed JSON body (or null for 204 No Content).
async function send(method, path, data) {
  const options = {
    method,
    // The server answers 406 unless the client accepts JSON
    headers: { Accept: 'application/json' }
  };

  if (data !== undefined) {
    // The server answers 415 unless a request body is declared as JSON
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(data);
  }

  let response;
  try {
    response = await fetch(BASE_URL + path, options);
  } catch {
    // fetch only rejects when there is no response at all (server down, offline)
    throw new ApiError(0, 'Cannot reach the server. Is it running?');
  }

  // 204 (successful DELETE) has no body to parse
  if (response.status === 204) {
    return null;
  }

  // Parse defensively: an error page from a proxy might not be JSON
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  // fetch does NOT reject on 4xx/5xx, so the status must be checked here
  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.error ?? `Request failed (HTTP ${response.status})`,
      body?.details ?? []
    );
  }

  return body;
}

// IDs go into the URL, so encode them in case they ever hold special characters
const enc = encodeURIComponent;

// ---- Genres: /api/genres (no PUT on the server) ----

export function getGenres() {
  return request('GET', '/genres');
}

export function createGenre(genre) {
  return request('POST', '/genres', genre);
}

export function deleteGenre(genreId) {
  return request('DELETE', `/genres/${enc(genreId)}`);
}

// ---- Games: /api/genres/:genreId/games ----

// Every game across all genres (read-only list), used to find the next free ID
export function getAllGames() {
  return request('GET', '/games');
}

export function getGames(genreId) {
  return request('GET', `/genres/${enc(genreId)}/games`);
}

export function getGame(genreId, gameId) {
  return request('GET', `/genres/${enc(genreId)}/games/${enc(gameId)}`);
}

export function createGame(genreId, game) {
  return request('POST', `/genres/${enc(genreId)}/games`, game);
}

export function updateGame(genreId, gameId, game) {
  return request('PUT', `/genres/${enc(genreId)}/games/${enc(gameId)}`, game);
}

export function deleteGame(genreId, gameId) {
  return request('DELETE', `/genres/${enc(genreId)}/games/${enc(gameId)}`);
}

// ---- DLC: /api/genres/:genreId/games/:gameId/dlc ----

function dlcPath(genreId, gameId) {
  return `/genres/${enc(genreId)}/games/${enc(gameId)}/dlc`;
}

export function createDlc(genreId, gameId, dlc) {
  return request('POST', dlcPath(genreId, gameId), dlc);
}

export function updateDlc(genreId, gameId, dlcId, dlc) {
  return request('PUT', `${dlcPath(genreId, gameId)}/${enc(dlcId)}`, dlc);
}

export function deleteDlc(genreId, gameId, dlcId) {
  return request('DELETE', `${dlcPath(genreId, gameId)}/${enc(dlcId)}`);
}
