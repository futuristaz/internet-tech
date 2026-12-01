import { DuplicateIdError, InvalidReferenceError } from '../lib/store/db.js';

// Maps store errors from create/replace to responses; returns false if unhandled.
export function sendStoreError(res, error) {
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
