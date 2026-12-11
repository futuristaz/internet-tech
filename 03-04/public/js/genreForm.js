// The add genre form. A genre is only { id, games }, and the ID is built from
// the name the user types, so the form has a single field.

import { clearErrors, clearMarksOnInput, showErrors, validateFields } from './formUtils.js';

const dialog = document.getElementById('genre-dialog');
const form = document.getElementById('genre-form');
const formErrors = document.getElementById('genre-form-errors');
const idPreview = document.getElementById('genre-id-preview');

// 'Puzzle' -> 'g_puzzle'
export function nameToGenreId(name) {
  return `g_${name.trim().toLowerCase()}`;
}

export function openGenreForm() {
  form.reset();
  idPreview.value = 'g_';
  clearGenreFormErrors();
  dialog.showModal();
}

export function closeGenreForm() {
  dialog.close();
}

// Shows the resulting ID while the user types
form.elements.name.addEventListener('input', () => {
  idPreview.value = nameToGenreId(form.elements.name.value);
});

// A new genre starts without games
export function readGenreForm() {
  return { id: nameToGenreId(form.elements.name.value), games: [] };
}

export function validateGenreForm() {
  return validateFields(form);
}

export function showGenreFormErrors(message, details) {
  showErrors(form, formErrors, message, details);
}

export function clearGenreFormErrors() {
  clearErrors(form, formErrors);
}

clearMarksOnInput(form);

export function setGenreSaving(isSaving) {
  form.querySelector('button[type="submit"]').disabled = isSaving;
}
