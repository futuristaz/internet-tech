// Everything about the add/edit game form: opening it, filling it, reading it back
// into a game object that matches the JSON Schema, and showing its errors.

import {
  clearErrors,
  clearMarksOnInput,
  fillPrice,
  readPrice,
  setOrDelete,
  showErrors,
  toNumber,
  validateFields
} from './formUtils.js';
import { formatGenreName } from './ui.js';

const dialog = document.getElementById('game-dialog');
const form = document.getElementById('game-form');
const formTitle = document.getElementById('form-title');
const formErrors = document.getElementById('form-errors');
const freeToPlay = document.getElementById('free-to-play');
const priceFields = document.getElementById('price-fields');

// 'create' or 'edit', and in edit mode the game as it was before editing
let mode = 'create';
let originalGame = null;

export function getMode() {
  return mode;
}

// ---- Opening and closing ----

// game: the game to edit, or null to create one.
// newId: in create mode, the ID the new game gets (chosen by main.js).
export function openForm(genreId, game = null, newId = '') {
  mode = game ? 'edit' : 'create';
  originalGame = game;

  form.reset();
  clearFormErrors();

  if (game) {
    formTitle.textContent = `Edit ${game.title}`;
    fillForm(game);
  } else {
    formTitle.textContent = `Add game to ${formatGenreName(genreId)}`;
    form.elements.id.value = newId;
  }

  updatePriceFields();
  dialog.showModal();
}

// Replaces the assigned ID, e.g. when it was taken while the form was open
export function setNewId(newId) {
  form.elements.id.value = newId;
}

export function closeForm() {
  dialog.close();
}

// ---- Free to play <-> price (schema: oneOf price / freeToPlay) ----

function updatePriceFields() {
  const isFree = freeToPlay.checked;
  priceFields.hidden = isFree;
  // A disabled fieldset disables every input inside it, and disabled inputs
  // are skipped by form validation, so "required" on the amount no longer applies.
  priceFields.disabled = isFree;
}

freeToPlay.addEventListener('change', updatePriceFields);

// ---- Game object -> form ----

function fillForm(game) {
  const f = form.elements;

  f.id.value = game.id;
  f.title.value = game.title;
  f.releaseDate.value = game.releaseDate;
  f.peakConcurrentPlayers.value = game.peakConcurrentPlayers;
  f.description.value = descriptionToText(game.description);

  // name="platforms" matches three checkboxes, so f.platforms is a list
  for (const checkbox of f.platforms) {
    checkbox.checked = game.platforms?.includes(checkbox.value) ?? false;
  }

  freeToPlay.checked = game.freeToPlay === true;

  if (game.price) {
    fillPrice(f, game.price);
  }
}

// The array description format is turned back into the string format for editing:
// ['A ', { b: 'big' }, ' world'] -> 'A <b>big</b> world'
function descriptionToText(description) {
  if (!Array.isArray(description)) return description;

  return description
    .map((part) => {
      if (typeof part === 'string') return part;
      if ('b' in part) return `<b>${part.b}</b>`;
      return `<i>${part.i}</i>`;
    })
    .join('');
}

// ---- Form -> game object ----

// Builds the request body. In edit mode it starts from a copy of the original game,
// so fields the form doesn't show (dlc, secondaryGenres) survive the PUT,
// which replaces the whole game.
export function readForm() {
  const f = form.elements;
  const game = mode === 'edit' ? structuredClone(originalGame) : {};

  game.id = f.id.value.trim();
  game.title = f.title.value.trim();
  game.releaseDate = f.releaseDate.value;
  setOrDelete(game, 'peakConcurrentPlayers', toNumber(f.peakConcurrentPlayers.value));
  game.description = f.description.value.trim();

  // Platforms are optional in the schema, but if present the list can't be empty
  const platforms = [...f.platforms].filter((c) => c.checked).map((c) => c.value);
  setOrDelete(game, 'platforms', platforms.length ? platforms : undefined);

  // Exactly one of price / freeToPlay may be present (oneOf in the schema),
  // so the other one is removed. Sending freeToPlay: false with a price would fail.
  if (freeToPlay.checked) {
    game.freeToPlay = true;
    delete game.price;
  } else {
    delete game.freeToPlay;
    game.price = readPrice(f);
  }

  return game;
}

// ---- Validation and errors (shared code in formUtils.js) ----

export function validateForm() {
  return validateFields(form);
}

export function showFormErrors(message, details) {
  showErrors(form, formErrors, message, details);
}

export function clearFormErrors() {
  clearErrors(form, formErrors);
}

clearMarksOnInput(form);

// Lets main.js disable the Save button while a request is running
export function setSaving(isSaving) {
  form.querySelector('button[type="submit"]').disabled = isSaving;
}
