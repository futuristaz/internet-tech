// The add/edit DLC form. Works like form.js, but a DLC only has an ID, title,
// release date and a price that is always required.

import {
  clearErrors,
  clearMarksOnInput,
  fillPrice,
  readPrice,
  showErrors,
  validateFields
} from './formUtils.js';

const dialog = document.getElementById('dlc-dialog');
const form = document.getElementById('dlc-form');
const formTitle = document.getElementById('dlc-form-title');
const formErrors = document.getElementById('dlc-form-errors');

// 'create' or 'edit', and the game the DLC belongs to (it goes into the URL)
let mode = 'create';
let parentGame = null;

export function getDlcMode() {
  return mode;
}

export function getDlcGame() {
  return parentGame;
}

// dlc: the DLC to edit, or null to create one with the ID newId
export function openDlcForm(game, dlc = null, newId = '') {
  mode = dlc ? 'edit' : 'create';
  parentGame = game;

  form.reset();
  clearDlcFormErrors();

  const f = form.elements;
  if (dlc) {
    formTitle.textContent = `Edit ${dlc.title}`;
    f.id.value = dlc.id;
    f.title.value = dlc.title;
    f.releaseDate.value = dlc.releaseDate;
    fillPrice(f, dlc.price);
  } else {
    formTitle.textContent = `Add DLC to ${game.title}`;
    f.id.value = newId;
  }

  dialog.showModal();
}

export function setNewDlcId(newId) {
  form.elements.id.value = newId;
}

export function closeDlcForm() {
  dialog.close();
}

// Form -> DLC object matching the schema's Dlc definition
export function readDlcForm() {
  const f = form.elements;
  return {
    id: f.id.value,
    title: f.title.value.trim(),
    releaseDate: f.releaseDate.value,
    price: readPrice(f)
  };
}

export function validateDlcForm() {
  return validateFields(form);
}

export function showDlcFormErrors(message, details) {
  showErrors(form, formErrors, message, details);
}

export function clearDlcFormErrors() {
  clearErrors(form, formErrors);
}

clearMarksOnInput(form);

export function setDlcSaving(isSaving) {
  form.querySelector('button[type="submit"]').disabled = isSaving;
}
