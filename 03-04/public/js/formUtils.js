// Shared by the game form and the DLC form: reading the price fields, client-side
// validation, and showing errors (from the browser or the server) as red fields.
// Every function takes the <form> it works on, so both forms use the same code.

// ---- Price fields (same names in both forms) ----

// Price fields -> { amount, currency, discountPercent?, saleEnds? }
export function readPrice(f) {
  const price = {
    amount: toNumber(f.amount.value),
    currency: f.currency.value
  };
  setOrDelete(price, 'discountPercent', toNumber(f.discountPercent.value));
  setOrDelete(price, 'saleEnds', f.saleEnds.value || undefined);
  return price;
}

export function fillPrice(f, price) {
  f.amount.value = price.amount;
  f.currency.value = price.currency;
  f.discountPercent.value = price.discountPercent ?? '';
  f.saleEnds.value = price.saleEnds ?? '';
}

// '' -> undefined (field left empty), otherwise a number.
// Number('') would be 0, which would silently turn an empty field into a valid value.
export function toNumber(value) {
  return value.trim() === '' ? undefined : Number(value);
}

// Optional fields are left out of the object instead of being sent as undefined/''
export function setOrDelete(object, key, value) {
  if (value === undefined) {
    delete object[key];
  } else {
    object[key] = value;
  }
}

// ---- Validation and errors ----


// Client-side check before sending. It uses the browser's own constraint validation
// (required, pattern, min, max, step from the HTML attributes) and returns errors
// in the same { path, message } shape the server sends, so both are shown the same way.
// Inputs inside the disabled price fieldset are skipped automatically.
export function validateFields(form) {
  const errors = [];
  for (const field of form.querySelectorAll('input[data-path], select[data-path], textarea[data-path]')) {
    rejectOnlySpaces(field);
    if (!field.checkValidity()) {
      errors.push({ path: field.dataset.path, message: field.validationMessage });
    }
  }
  return errors;
}

// The browser counts "   " as filled in, so `required` alone lets it through, and
// readForm() would then send an empty string after trimming. setCustomValidity()
// marks such a field invalid; an empty string clears the mark on the next check.
function rejectOnlySpaces(field) {
  const onlySpaces = field.required && field.value !== '' && field.value.trim() === '';
  field.setCustomValidity(onlySpaces ? 'This field cannot contain only spaces.' : '');
}

// Shows the message block at the top of the form and marks each field in `details`
// red, with its message under it.
export function showErrors(form, box, message, details = []) {
  const title = document.createElement('p');
  title.textContent = message;

  const list = document.createElement('ul');
  for (const detail of details) {
    const path = errorPath(detail);
    const item = document.createElement('li');
    item.textContent = path ? `${path}: ${detail.message}` : detail.message;
    list.append(item);
    markField(form, path, detail.message);
  }

  box.replaceChildren(title, list);
  box.hidden = false;

  // Move focus to the first red field, or to the message block if no field matched
  const firstInvalid = form.querySelector('[aria-invalid="true"]:is(input, select, textarea)');
  (firstInvalid ?? box).focus();
  box.scrollIntoView({ block: 'nearest' });
}

// A "required" error is reported on the parent object (path ''), with the missing
// name only in the message: "must have required property 'title'" -> '/title'
function errorPath(detail) {
  const missing = /required property '([^']+)'/.exec(detail.message);
  return missing ? `${detail.path}/${missing[1]}` : detail.path;
}

// Finds the element whose data-path is the longest prefix of the error path:
// '/price/amount' -> the amount input, '/platforms/0' -> the platforms fieldset.
function findField(form, path) {
  let best = null;
  for (const element of form.querySelectorAll('[data-path]')) {
    const own = element.dataset.path;
    const matches = path === own || path.startsWith(own + '/');
    if (matches && (!best || own.length > best.dataset.path.length)) {
      best = element;
    }
  }
  return best;
}

function markField(form, path, message) {
  if (!path) return;   // e.g. the oneOf error: it belongs to the whole object, not one field
  const field = findField(form, path);
  if (!field || field.getAttribute('aria-invalid') === 'true') return;  // one message per field

  field.setAttribute('aria-invalid', 'true');

  const hint = document.createElement('small');
  hint.className = 'field-error';
  hint.textContent = message;
  // Inside a fieldset the hint goes last; for a single input it goes right after it
  if (field.tagName === 'FIELDSET') {
    field.append(hint);
  } else {
    field.after(hint);
  }
}

function unmarkField(field) {
  field.removeAttribute('aria-invalid');
  const hint = field.tagName === 'FIELDSET'
    ? field.querySelector(':scope > .field-error')
    : field.nextElementSibling;
  if (hint?.classList.contains('field-error')) hint.remove();
}

export function clearErrors(form, box) {
  box.replaceChildren();
  box.hidden = true;
  for (const field of form.querySelectorAll('[aria-invalid="true"]')) {
    unmarkField(field);
  }
}

// As soon as the user changes a red field, its mark goes away
export function clearMarksOnInput(form) {
  form.addEventListener('input', (event) => {
    const field = event.target.closest('[aria-invalid="true"]');
    if (field) unmarkField(field);
  });
}

