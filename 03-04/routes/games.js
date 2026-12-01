import { Router } from 'express';
import {
  createGame,
  deleteGame,
  getGameById,
  getGamesByGenre,
  replaceGame
} from '../lib/store/games.js';
import { DuplicateIdError, InvalidReferenceError } from '../lib/store/db.js';
import { getGameErrors } from '../lib/validation.js';

// Mounted at /api/genres/:genreId/games; mergeParams exposes :genreId here.
const router = Router({ mergeParams: true });

// Maps store errors from create/replace to responses; returns false if unhandled.
function sendStoreError(res, error) {
  if (error instanceof DuplicateIdError) {
    res.status(409).json({ error: error.message });
    return true;
  }

  if (error instanceof InvalidReferenceError) {
    res.status(400).json({ error: error.message });
    return true;
  }

  return false;
}

router.get('/', async (req, res) => {
  try {
    const games = await getGamesByGenre(req.params.genreId);

    if (!games) {
      return res.status(404).json({
        error: 'Genre not found'
      });
    }

    return res.status(200).json(games);
  } catch (error) {
    console.error('Failed to load games:', error);
    return res.status(500).json({
      error: 'Failed to load games'
    });
  }
});

router.get('/:gameId', async (req, res) => {
  try {
    const game = await getGameById(req.params.genreId, req.params.gameId);

    if (!game) {
      return res.status(404).json({
        error: 'Game not found'
      });
    }

    return res.status(200).json(game);
  } catch (error) {
    console.error('Failed to load game:', error);
    return res.status(500).json({
      error: 'Failed to load game'
    });
  }
});

router.post('/', async (req, res) => {
  const errors = getGameErrors(req.body);

  if (errors) {
    return res.status(400).json({
      error: 'Invalid game data',
      details: errors
    });
  }

  try {
    const game = await createGame(req.params.genreId, req.body);

    if (!game) {
      return res.status(404).json({
        error: 'Genre not found'
      });
    }

    return res.status(201).json(game);
  } catch (error) {
    if (sendStoreError(res, error)) {
      return;
    }

    console.error('Failed to create game:', error);
    return res.status(500).json({
      error: 'Failed to create game'
    });
  }
});

router.put('/:gameId', async (req, res) => {
  const errors = getGameErrors(req.body);

  if (errors) {
    return res.status(400).json({
      error: 'Invalid game data',
      details: errors
    });
  }

  try {
    // Inside try: replaceGame throws synchronously when the body ID doesn't match the URL
    const game = await replaceGame(
      req.params.genreId,
      req.params.gameId,
      req.body
    );

    if (!game) {
      return res.status(404).json({
        error: 'Game not found'
      });
    }

    return res.status(200).json(game);
  } catch (error) {
    if (sendStoreError(res, error)) {
      return;
    }

    console.error('Failed to update game:', error);
    return res.status(500).json({
      error: 'Failed to update game'
    });
  }
});

router.delete('/:gameId', async (req, res) => {
  try {
    const game = await deleteGame(req.params.genreId, req.params.gameId);

    if (!game) {
      return res.status(404).json({
        error: 'Game not found'
      });
    }

    return res.status(204).end();
  } catch (error) {
    console.error('Failed to delete game:', error);
    return res.status(500).json({
      error: 'Failed to delete game'
    });
  }
});

export default router;
