// Builds the DOM from data. No fetch calls here: this module only renders.
// Data is always inserted with textContent / createElement, never innerHTML,
// so text from the server can't inject HTML or scripts into the page.

const genreList = document.getElementById('genre-list');
const gameList = document.getElementById('game-list');
const gamesHeading = document.getElementById('games-heading');
const messageBox = document.getElementById('message-box');
const deleteGenreButton = document.getElementById('delete-genre-btn');

// Small helper: create an element with an optional class and text.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// ---- Genres ----

// genres: [{ id: 'g_action', gamesCount: 3 }, ...]
export function renderGenres(genres, activeGenreId) {
  genreList.replaceChildren(
    ...genres.map((genre) => {
      const button = el('button', 'genre-btn');
      button.type = 'button';
      button.dataset.genreId = genre.id;            // -> data-genre-id="g_action"
      button.append(
        el('span', 'genre-name', formatGenreName(genre.id)),
        el('span', 'badge', String(genre.gamesCount))
      );

      if (genre.id === activeGenreId) {
        button.setAttribute('aria-current', 'true');  // marks the selected genre
      }

      const li = el('li');
      li.append(button);
      return li;
    })
  );
}

// 'g_action' -> 'Action'
export function formatGenreName(genreId) {
  const name = genreId.replace(/^g_/, '');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// ---- Games ----

export function renderGames(genreId, games) {
  gamesHeading.textContent = `${formatGenreName(genreId)} games`;
  deleteGenreButton.hidden = false;

  if (games.length === 0) {
    gameList.replaceChildren(el('p', 'empty', 'No games in this genre yet.'));
    return;
  }

  gameList.replaceChildren(...games.map(createGameCard));
}

function createGameCard(game) {
  const article = el('article', 'card');
  article.dataset.gameId = game.id;

  // Header: title + price
  const header = el('header', 'card-header');
  header.append(el('h3', 'card-title', game.title), createPrice(game));

  // Facts as a description list: term -> value pairs
  const facts = el('dl', 'card-facts');
  addFact(facts, 'Released', createTime(game.releaseDate));
  addFact(facts, 'Peak players', game.peakConcurrentPlayers.toLocaleString('en'));
  if (game.platforms?.length) {
    addFact(facts, 'Platforms', game.platforms.join(', '));
  }

  const description = el('p', 'card-description');
  description.append(...renderDescription(game.description));

  // Footer: actions. data-action tells main.js which button was clicked.
  const footer = el('footer', 'card-actions');
  footer.append(
    createActionButton('edit', 'Edit', game.title),
    createActionButton('delete', 'Delete', game.title),
    createActionButton('add-dlc', 'Add DLC', game.title)
  );

  article.append(header, facts, description);
  if (game.dlc?.length) {
    article.append(createDlcList(game.dlc));
  }
  article.append(footer);
  return article;
}

// DLC: a nested <section> with one list item per DLC (title, release date, price)
function createDlcList(dlcs) {
  const section = el('section', 'dlc');
  section.append(el('h4', 'dlc-heading', `DLC (${dlcs.length})`));

  const list = el('ul', 'dlc-list');
  for (const dlc of dlcs) {
    const item = el('li', 'dlc-item');
    item.dataset.dlcId = dlc.id;
    item.append(
      el('span', 'dlc-title', dlc.title),
      createTime(dlc.releaseDate, 'dlc-date'),
      createPrice(dlc),   // a DLC always has a price, same shape as a game's
      createActionButton('edit-dlc', 'Edit', dlc.title),
      createActionButton('delete-dlc', 'Delete', dlc.title)
    );
    list.append(item);
  }

  section.append(list);
  return section;
}

// value: text, or an element such as <time>
function addFact(list, term, value) {
  const definition = el('dd');
  definition.append(value);
  list.append(el('dt', null, term), definition);
}

// <time datetime="2015-04-14">Apr 14, 2015</time>: people read the formatted text,
// while datetime keeps the machine-readable date for browsers, search engines and
// screen readers.
function createTime(isoDate, className) {
  const time = el('time', className, formatDate(isoDate));
  time.dateTime = isoDate;
  return time;
}

// target: what the button acts on, for screen readers ("Edit Far Cry 5")
function createActionButton(action, label, target) {
  const button = el('button', `btn btn-${action}`, label);
  button.type = 'button';
  button.dataset.action = action;
  button.setAttribute('aria-label', `${label} ${target}`);
  return button;
}

// Price, sale badge or "Free to play"
function createPrice(game) {
  const wrapper = el('p', 'price');

  if (game.freeToPlay) {
    wrapper.append(el('span', 'price-free', 'Free to play'));
    return wrapper;
  }

  const { amount, currency, discountPercent, saleEnds } = game.price;
  wrapper.append(el('span', 'price-amount', formatMoney(amount, currency)));

  if (discountPercent) {
    const sale = el('span', 'price-sale', `-${discountPercent}%`);
    if (saleEnds) sale.title = `Sale ends ${formatDate(saleEnds)}`;
    wrapper.append(sale);
  }

  return wrapper;
}

// The schema allows two description formats:
//   - a string that may contain <b> and <i> tags (what steam.json uses)
//   - an array of strings and { b: '...' } / { i: '...' } objects
// Only <b> and <i> are kept (as <strong> / <em>); everything else becomes plain text.
function renderDescription(description) {
  if (Array.isArray(description)) {
    return description.map((part) => {
      if (typeof part === 'string') return document.createTextNode(part);
      if ('b' in part) return el('strong', null, part.b);
      return el('em', null, part.i);
    });
  }

  // DOMParser builds an inert document: scripts don't run and images don't load,
  // so it's safe for reading the markup. We then copy over only text, <b> and <i>.
  const parsed = new DOMParser().parseFromString(description, 'text/html');
  return [...parsed.body.childNodes].map((node) => {
    const tag = node.nodeName;
    if (tag === 'B' || tag === 'STRONG') return el('strong', null, node.textContent);
    if (tag === 'I' || tag === 'EM') return el('em', null, node.textContent);
    return document.createTextNode(node.textContent);
  });
}

function formatMoney(amount, currency) {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount);
}

// '2015-04-14' -> 'Apr 14, 2015'. timeZone UTC so the date never shifts by a day.
function formatDate(isoDate) {
  return new Date(isoDate).toLocaleDateString('en', {
    year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'
  });
}

// ---- Messages (the <aside> message box) ----

let hideTimer;

// type: 'error' | 'success'. Success messages hide themselves; errors stay.
export function showMessage(text, type = 'error') {
  clearTimeout(hideTimer);
  messageBox.className = `message-box message-${type}`;
  messageBox.textContent = text;
  messageBox.hidden = false;

  if (type === 'success') {
    hideTimer = setTimeout(hideMessage, 4000);
  }
}

export function hideMessage() {
  messageBox.hidden = true;
}

// ---- Loading state ----

// Several requests can run at once (e.g. reload genres + games after a save),
// so a counter decides when the spinner goes away: only when the last one finishes.
let pendingRequests = 0;

export function setLoading(isLoading) {
  pendingRequests += isLoading ? 1 : -1;
  const busy = pendingRequests > 0;
  document.body.classList.toggle('loading', busy);   // CSS shows #spinner
  gameList.setAttribute('aria-busy', String(busy));
}

// ---- Confirmation dialog ----

const confirmDialog = document.getElementById('confirm-dialog');
const confirmTitle = document.getElementById('confirm-title');
const confirmText = document.getElementById('confirm-text');

// Opens the <dialog> and resolves to true (Delete) or false (Cancel / Escape).
// The buttons sit in a <form method="dialog">, which closes the dialog and puts
// the clicked button's value into dialog.returnValue, without any request.
export function confirmAction(title, text) {
  confirmTitle.textContent = title;
  confirmText.textContent = text;
  confirmDialog.returnValue = '';   // Escape closes without setting it
  confirmDialog.showModal();

  return new Promise((resolve) => {
    confirmDialog.addEventListener(
      'close',
      () => resolve(confirmDialog.returnValue === 'confirm'),
      { once: true }
    );
  });
}
