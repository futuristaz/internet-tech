import { Router } from 'express';
import { getAllGames } from '../lib/store/games.js';

// Read-only list of every game, mounted at /api/games.
// Games are created, changed and deleted under /api/genres/:genreId/games.
const router = Router();

router.get('/', async (req, res) => {
  try {
    const games = await getAllGames();
    return res.status(200).json(games);
  } catch (error) {
    console.error('Failed to load games:', error);
    return res.status(500).json({
      error: 'Failed to load games'
    });
  }
});

export default router;
