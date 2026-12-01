import { Router } from 'express';
import {
  createDlc,
  deleteDlc,
  getDlcById,
  getDlcs,
  replaceDlc
} from '../lib/store/dlc.js';
import { getDlcErrors } from '../lib/validation.js';
import { sendStoreError } from './sendStoreError.js';

// Mounted at /api/genres/:genreId/games/:gameId/dlc; mergeParams exposes both IDs here.
const router = Router({ mergeParams: true });

router.get('/', async (req, res) => {
  try {
    const dlcs = await getDlcs(req.params.genreId, req.params.gameId);

    if (!dlcs) {
      return res.status(404).json({
        error: 'Game not found'
      });
    }

    return res.status(200).json(dlcs);
  } catch (error) {
    console.error('Failed to load DLCs:', error);
    return res.status(500).json({
      error: 'Failed to load DLCs'
    });
  }
});

router.get('/:dlcId', async (req, res) => {
  try {
    const dlc = await getDlcById(
      req.params.genreId,
      req.params.gameId,
      req.params.dlcId
    );

    if (!dlc) {
      return res.status(404).json({
        error: 'DLC not found'
      });
    }

    return res.status(200).json(dlc);
  } catch (error) {
    console.error('Failed to load DLC:', error);
    return res.status(500).json({
      error: 'Failed to load DLC'
    });
  }
});

router.post('/', async (req, res) => {
  const errors = getDlcErrors(req.body);

  if (errors) {
    return res.status(400).json({
      error: 'Invalid DLC data',
      details: errors
    });
  }

  try {
    const dlc = await createDlc(req.params.genreId, req.params.gameId, req.body);

    if (!dlc) {
      return res.status(404).json({
        error: 'Game not found'
      });
    }

    return res.status(201).json(dlc);
  } catch (error) {
    if (sendStoreError(res, error)) {
      return;
    }

    console.error('Failed to create DLC:', error);
    return res.status(500).json({
      error: 'Failed to create DLC'
    });
  }
});

router.put('/:dlcId', async (req, res) => {
  const errors = getDlcErrors(req.body);

  if (errors) {
    return res.status(400).json({
      error: 'Invalid DLC data',
      details: errors
    });
  }

  try {
    // Inside try: replaceDlc throws synchronously when the body ID doesn't match the URL
    const dlc = await replaceDlc(
      req.params.genreId,
      req.params.gameId,
      req.params.dlcId,
      req.body
    );

    if (!dlc) {
      return res.status(404).json({
        error: 'DLC not found'
      });
    }

    return res.status(200).json(dlc);
  } catch (error) {
    if (sendStoreError(res, error)) {
      return;
    }

    console.error('Failed to update DLC:', error);
    return res.status(500).json({
      error: 'Failed to update DLC'
    });
  }
});

router.delete('/:dlcId', async (req, res) => {
  try {
    const dlc = await deleteDlc(
      req.params.genreId,
      req.params.gameId,
      req.params.dlcId
    );

    if (!dlc) {
      return res.status(404).json({
        error: 'DLC not found'
      });
    }

    return res.status(204).end();
  } catch (error) {
    console.error('Failed to delete DLC:', error);
    return res.status(500).json({
      error: 'Failed to delete DLC'
    });
  }
});

export default router;
