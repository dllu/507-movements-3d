import catalog from './data/movements.json';
import bookLayout from './data/book-layout.json';
import { MovementEngine } from './simulation/async-engine.js';
import '@fontsource/eb-garamond/400.css';
import '@fontsource/eb-garamond/400-italic.css';
import '@fontsource/eb-garamond/500.css';
import '@fontsource/eb-garamond/600.css';
import './styles.css';

const PAGE_SIZE = 12;
const app = document.querySelector('#app');
const movements = catalog.movements;
const movementById = new Map(movements.map((movement) => [movement.id, movement]));
// The book's plates: each page is a 3x3 grid whose cells may be split or merged.
const plates = bookLayout.pages;
const plateOfMovement = new Map(plates.flatMap((plate, index) => plate.cells.flatMap((cell) => cell.ids.map((id) => [id, index + 1]))));
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let activeCleanup = () => {};

// Soft ambient occlusion in the 3D view: 'auto' (default; on unless the device
// looks low-end or frames turn slow), 'on' or 'off'. Override per visit with
// movement/7?ao=off or persistently with localStorage['507.ambientOcclusion'].
function ambientOcclusionPreference() {
  const valid = new Set(['auto', 'on', 'off']);
  const fromQuery = new URLSearchParams(location.search).get('ao');
  if (valid.has(fromQuery)) return fromQuery;
  try {
    const stored = localStorage.getItem('507.ambientOcclusion');
    if (valid.has(stored)) return stored;
  } catch { /* storage unavailable */ }
  return 'auto';
}

const categoryCounts = movements.reduce((counts, movement) => {
  counts.set(movement.category, (counts.get(movement.category) ?? 0) + 1);
  return counts;
}, new Map());
const categories = [...categoryCounts.entries()].sort(([categoryA], [categoryB]) => categoryA.localeCompare(categoryB));

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function cleanDescription(movement) {
  return movement.description.replace(/^\s*\d+(?:\s*(?:,|and|&|-)\s*\d+)*\.\s*/i, '');
}

function compact(value, length = 150) {
  if (value.length <= length) return value;
  return `${value.slice(0, length).replace(/\s+\S*$/, '')}…`;
}

function sourceImagePath(movement) {
  return `./engravings/mm_${movement.number}.png`;
}

function appShell(content, active = 'catalog', view = 'page', catalogPage = 1) {
  document.body.dataset.view = view;
  return `
    <header class="site-header">
      <div class="header-inner">
        <a class="brand" href="./" aria-label="507 Movements home">
          <span class="brand-mark">507</span>
          <span class="brand-copy">Mechanical Movements <i>in three dimensions</i></span>
        </a>
        <nav class="site-nav" aria-label="Primary navigation">
          <a href="about" ${active === 'about' ? 'aria-current="page"' : ''}>About</a>
        </nav>
      </div>
    </header>
    <main id="main">${content}</main>
  `;
}

// Links are relative to the site root (see the <base> set in index.html):
// './' is plate 1, then plate/N, movement/NNN, about and search?q=…
const plateHref = (page) => (page <= 1 ? './' : `plate/${page}`);
const movementHref = (movement) => `movement/${movement.number}`;

function catalogHref(page, query, category) {
  const parameters = new URLSearchParams();
  if (query) parameters.set('q', query);
  if (category) parameters.set('category', category);
  if (page > 1) parameters.set('page', String(page));
  const search = parameters.toString();
  return search ? `search?${search}` : './';
}

function navigate(href, { replace = false } = {}) {
  const url = new URL(href, document.baseURI);
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
  route();
}

function pagination(currentPage, totalPages, query, category) {
  if (totalPages <= 1) return '';
  const windowStart = Math.max(1, Math.min(currentPage - 3, totalPages - 6));
  const windowEnd = Math.min(totalPages, windowStart + 6);
  const candidates = new Set([1, totalPages]);
  for (let page = windowStart; page <= windowEnd; page += 1) candidates.add(page);
  const pages = [...candidates].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);
  const items = [];
  let previous;
  for (const page of pages) {
    if (previous && page - previous > 1) items.push('<span class="page-gap" aria-hidden="true">…</span>');
    items.push(page === currentPage
      ? `<span class="page-link is-current" aria-current="page">${page}</span>`
      : `<a class="page-link" href="${catalogHref(page, query, category)}" aria-label="Page ${page}">${page}</a>`);
    previous = page;
  }
  return `
    <nav class="pagination" aria-label="Catalog pages">
      ${currentPage > 1 ? `<a class="page-arrow" href="${catalogHref(currentPage - 1, query, category)}" aria-label="Previous page">← <span>Previous</span></a>` : '<span class="page-arrow is-disabled">← <span>Previous</span></span>'}
      <div class="page-numbers">${items.join('')}</div>
      ${currentPage < totalPages ? `<a class="page-arrow" href="${catalogHref(currentPage + 1, query, category)}" aria-label="Next page"><span>Next</span> →</a>` : '<span class="page-arrow is-disabled"><span>Next</span> →</span>'}
    </nav>`;
}

function catalogView(parameters) {
  const query = (parameters.get('q') ?? '').trim();
  const category = parameters.get('category') ?? '';
  if (query || category) {
    searchView(parameters, query, category);
    return;
  }
  const requested = Number.parseInt(parameters.get('page') ?? '1', 10);
  const page = Math.min(Math.max(Number.isFinite(requested) ? requested : 1, 1), plates.length);
  const plate = plates[page - 1];
  const ids = plate.cells.flatMap((cell) => cell.ids);
  const first = Math.min(...ids);
  const last = Math.max(...ids);
  const percent = (value) => `${(value / 3 * 100).toFixed(4)}%`;
  const cells = plate.cells.map((cell) => {
    const members = cell.ids.map((id) => movementById.get(id));
    const links = members.map((movement, index) => {
      const share = 100 / members.length;
      const place = members.length > 1 ? ` style="left:${(index * share).toFixed(3)}%;width:${share.toFixed(3)}%"` : '';
      return `<a class="plate-link" href="${movementHref(movement)}"${place} aria-label="No. ${movement.id}: ${escapeHtml(movement.title)}" title="${movement.id}. ${escapeHtml(movement.title)}"></a>`;
    }).join('');
    // Brown rules only the 3x3 grid; figures sharing a cell have no line between them.
    const onGrid = (value) => value < 2.99 && Math.abs(value - Math.round(value)) < 0.01;
    const rules = [onGrid(cell.x + cell.w) ? 'rule-right' : '', onGrid(cell.y + cell.h) ? 'rule-bottom' : ''].join(' ').trim();
    return `
      <div class="plate-cell ${rules}" role="listitem" style="left:${percent(cell.x)};top:${percent(cell.y)};width:${percent(cell.w)};height:${percent(cell.h)}">
        <img src="${sourceImagePath(members[0])}" alt="" decoding="async" />${links}
      </div>`;
  }).join('');
  const arrow = (target) => {
    const previous = target < page;
    const head = previous ? 'M10 5 3 12 10 19' : 'M14 5 21 12 14 19';
    const icon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12H21 ${head}" /></svg>`;
    return target >= 1 && target <= plates.length
      ? `<a class="plate-arrow" href="${plateHref(target)}" aria-label="${previous ? 'Previous' : 'Next'} plate">${icon}</a>`
      : `<span class="plate-arrow is-disabled" aria-hidden="true">${icon}</span>`;
  };
  const content = `
    <section class="plate-view" aria-labelledby="plate-title">
      <div class="plate-inner">
        <div class="plate-bar">
          ${arrow(page - 1)}
          <h1 class="plate-title" id="plate-title">
            <span class="plate-range">Nos. ${first}–${last}</span>
            <span class="plate-meta">Plate ${page} of ${plates.length}</span>
          </h1>
          ${arrow(page + 1)}
          <form class="plate-search" id="catalog-filters" role="search">
            <label>
              <span class="visually-hidden">Search movements</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 5 5" /></svg>
              <input type="search" name="q" placeholder="Search" autocomplete="off" />
            </label>
          </form>
        </div>
        <div class="plate" role="list" aria-label="Movements ${first} to ${last}">${cells}</div>
      </div>
    </section>`;
  document.title = page === 1 ? '507 Mechanical Movements — in 3D' : `Nos. ${first}–${last} — 507 Movements in 3D`;
  app.innerHTML = appShell(content, 'catalog', 'plate', page);
  const form = document.querySelector('#catalog-filters');
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = String(new FormData(form).get('q') ?? '').trim();
    const number = Number.parseInt(value, 10);
    if (String(number) === value && movementById.has(number)) navigate(movementHref(movementById.get(number)));
    else if (value) navigate(catalogHref(1, value, ''));
  });
  const go = (target) => {
    if (target >= 1 && target <= plates.length) navigate(plateHref(target));
  };
  const onKey = (event) => {
    if (event.target.closest?.('input, select, textarea') || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') go(page - 1);
    else if (event.key === 'ArrowRight') go(page + 1);
  };
  // Horizontal swipes turn the page on touch screens.
  const plateElement = document.querySelector('.plate');
  let swipe = null;
  const onPointerDown = (event) => { if (event.pointerType !== 'mouse') swipe = { x: event.clientX, y: event.clientY }; };
  const onPointerUp = (event) => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(dx < 0 ? page + 1 : page - 1);
  };
  document.addEventListener('keydown', onKey);
  plateElement.addEventListener('pointerdown', onPointerDown);
  plateElement.addEventListener('pointerup', onPointerUp);
  activeCleanup = () => document.removeEventListener('keydown', onKey);
  for (const target of [page - 1, page + 1]) {
    const next = plates[target - 1];
    if (next) for (const cell of next.cells) new Image().src = sourceImagePath(movementById.get(cell.ids[0]));
  }
}

function searchView(parameters, query, category) {
  const requestedPage = Number.parseInt(parameters.get('page') ?? '1', 10);
  const normalizedQuery = query.toLocaleLowerCase();
  const filtered = movements.filter((movement) => {
    if (category && movement.category !== category) return false;
    if (!normalizedQuery) return true;
    return `${movement.id} ${movement.title} ${movement.description} ${movement.category}`.toLocaleLowerCase().includes(normalizedQuery);
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(Number.isFinite(requestedPage) ? requestedPage : 1, 1), totalPages);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const start = filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const end = Math.min(page * PAGE_SIZE, filtered.length);

  const cards = visible.map((movement) => `
    <article class="movement-card">
      <a class="card-visual" href="${movementHref(movement)}" aria-label="Open movement ${movement.id}: ${escapeHtml(movement.title)}">
        <img src="${sourceImagePath(movement)}" alt="" loading="lazy" decoding="async" />
      </a>
      <div class="card-body">
        <p class="card-category">${escapeHtml(movement.category)}</p>
        <h2><a href="${movementHref(movement)}">${escapeHtml(movement.title)}</a></h2>
        <p>${escapeHtml(compact(cleanDescription(movement), 145))}</p>
      </div>
    </article>`).join('');

  const content = `
    <section class="catalog-section" aria-labelledby="catalog-title">
      <div class="section-inner">
        <div class="catalog-heading">
          <h1 id="catalog-title" class="visually-hidden">Search results</h1>
          <a class="back-to-plates" href="./">← The plates</a>
          <p class="result-count" aria-live="polite">${start}–${end} of ${filtered.length}</p>
        </div>
        <form class="catalog-filters" id="catalog-filters" role="search">
          <label class="search-field">
            <span class="visually-hidden">Search movements</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 5 5" /></svg>
            <input type="search" name="q" value="${escapeHtml(query)}" placeholder="Search movements" autocomplete="off" />
          </label>
          <label class="category-field">
            <span class="visually-hidden">Filter by family</span>
            <select name="category">
              <option value="">All families</option>
              ${categories.map(([name, count]) => `<option value="${escapeHtml(name)}" ${category === name ? 'selected' : ''}>${escapeHtml(name)} (${count})</option>`).join('')}
            </select>
          </label>
          <button type="submit">Apply</button>
          <button class="clear-filters" type="button">Clear</button>
        </form>
        ${visible.length ? `<div class="movement-grid">${cards}</div>` : `
          <div class="empty-state">
            <span>0</span>
            <h2>No movements found</h2>
            <p>Try a broader term or clear the mechanism family.</p>
            <a href="./">Back to the plates</a>
          </div>`}
        ${pagination(page, totalPages, query, category)}
      </div>
    </section>`;

  document.title = 'Search — 507 Movements in 3D';
  app.innerHTML = appShell(content, 'catalog');
  const form = document.querySelector('#catalog-filters');
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    navigate(catalogHref(1, String(data.get('q') ?? '').trim(), String(data.get('category') ?? '')));
  });
  form?.querySelector('select')?.addEventListener('change', () => form.requestSubmit());
  form?.querySelector('.clear-filters')?.addEventListener('click', () => {
    navigate('./');
  });
}

async function detailView(movement) {
  const previous = movementById.get(movement.id - 1);
  const next = movementById.get(movement.id + 1);
  const content = `
    <section class="detail-page">
      <div class="detail-inner">
        <div class="detail-heading">
          <div class="detail-title">
            <p class="eyebrow">No. ${movement.id} <span aria-hidden="true">·</span> <a class="plate-backlink" href="${plateHref(plateOfMovement.get(movement.id) ?? 1)}" aria-label="Back to plate ${plateOfMovement.get(movement.id) ?? 1}">Plate ${plateOfMovement.get(movement.id) ?? 1}</a> <span aria-hidden="true">·</span> ${escapeHtml(movement.category)}</p>
            <h1 title="${escapeHtml(movement.title)}">${escapeHtml(movement.title)}</h1>
          </div>
          <nav class="detail-sequence" aria-label="Movement navigation">
            ${previous ? `<a class="sequence-link" href="${movementHref(previous)}" rel="prev" aria-label="Previous movement, ${previous.id}: ${escapeHtml(previous.title)}"><span class="sequence-arrow" aria-hidden="true">←</span><span class="sequence-number">${previous.id}</span></a>` : '<span class="sequence-link is-disabled" aria-hidden="true"><span class="sequence-arrow">←</span></span>'}
            ${next ? `<a class="sequence-link" href="${movementHref(next)}" rel="next" aria-label="Next movement, ${next.id}: ${escapeHtml(next.title)}"><span class="sequence-number">${next.id}</span><span class="sequence-arrow" aria-hidden="true">→</span></a>` : '<span class="sequence-link is-disabled" aria-hidden="true"><span class="sequence-arrow">→</span></span>'}
          </nav>
        </div>
        <div class="detail-workspace">
          <div class="detail-layout">
            <div class="simulation-panel">
              <div class="simulation-stage" id="simulation-stage">
                <div class="simulation-loading" aria-live="polite">
                  <span></span><p>Loading…</p>
                </div>
              </div>
            </div>
            <a class="source-engraving" href="${escapeHtml(movement.sourceUrl)}" target="_blank" rel="noreferrer">
              <img src="${sourceImagePath(movement)}" alt="Original engraving for Movement ${movement.number}" />
              <span>Original engraving</span>
            </a>
            <aside class="movement-notes" aria-label="Source description and reconstruction notes" tabindex="0">
              <p class="movement-description">${escapeHtml(cleanDescription(movement))}</p>
              ${movement.mechanicalNote ? `<p class="mechanical-correction">${escapeHtml(movement.mechanicalNote)}</p>` : ''}
              <details class="reconstruction-notes" hidden>
                <summary>Reconstruction notes</summary>
              </details>
            </aside>
          </div>
        </div>
        <div class="simulation-toolbar" aria-label="Simulation controls">
          <button class="play-control" type="button" aria-pressed="${!prefersReducedMotion.matches}">
            <span class="control-icon" aria-hidden="true">${prefersReducedMotion.matches ? '▶' : 'Ⅱ'}</span>
            <span class="control-label">${prefersReducedMotion.matches ? 'Play' : 'Pause'}</span>
          </button>
          <label class="speed-control">Speed
            <select aria-label="Animation speed">
              <option value="0.5">0.5×</option>
              <option value="1" selected>1×</option>
              <option value="1.5">1.5×</option>
              <option value="2">2×</option>
            </select>
          </label>
          <button class="reset-control" type="button"><span aria-hidden="true">↺</span> Reset view</button>
          <button class="fullscreen-control" type="button"><span aria-hidden="true">⛶</span> Full screen</button>
        </div>
      </div>
    </section>`;

  document.title = `${movement.number} · ${movement.title} — 507 Movements`;
  app.innerHTML = appShell(content, 'catalog', 'detail', plateOfMovement.get(movement.id) ?? 1);
  const onSequenceKey = (event) => {
    if (event.target.closest?.('input, select, textarea, canvas') || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'ArrowLeft' && previous) navigate(movementHref(previous));
    if (event.key === 'ArrowRight' && next) navigate(movementHref(next));
  };
  document.addEventListener('keydown', onSequenceKey);
  const stage = document.querySelector('#simulation-stage');
  const toolbar = document.querySelector('.simulation-toolbar');
  const abortController = new AbortController();
  let engine;
  const onCanvasKeyDown = (event) => {
    if (event.key.toLowerCase() === 'r') engine?.resetView();
  };
  // Space plays and pauses from anywhere on the page, except where the
  // focused control uses Space itself (buttons, links and form fields).
  const onSpaceKey = (event) => {
    if (event.code !== 'Space' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest?.('input, select, textarea, button, a, [contenteditable]')) return;
    if (!engine) return;
    event.preventDefault();
    engine.togglePlaying();
  };
  document.addEventListener('keydown', onSpaceKey);
  activeCleanup = () => {
    document.removeEventListener('keydown', onSequenceKey);
    document.removeEventListener('keydown', onSpaceKey);
    abortController.abort();
    engine?.renderer.domElement.removeEventListener('keydown', onCanvasKeyDown);
    engine?.dispose();
  };
  toolbar.querySelectorAll('button, select').forEach(control => { control.disabled = true; });
  stage.setAttribute('aria-busy', 'true');
  try {
    engine = await MovementEngine.create(stage, movement, {
      playing: !prefersReducedMotion.matches, signal: abortController.signal,
      ambientOcclusion: ambientOcclusionPreference(),
    });
  } catch (error) {
    if (abortController.signal.aborted) return;
    console.error(error);
    stage.innerHTML = `
      <div class="simulation-error" role="alert">
        <strong>The 3D view could not start.</strong>
        <p>Reload to try again. If the problem continues, check that your browser supports WebGL and WebAssembly.</p>
      </div>`;
    stage.setAttribute('aria-busy', 'false');
    return;
  }
  stage.setAttribute('aria-busy', 'false');
  toolbar.querySelectorAll('button, select').forEach(control => { control.disabled = false; });

  const playButton = document.querySelector('.play-control');
  const updatePlayButton = (playing) => {
    if (!playButton) return;
    playButton.setAttribute('aria-pressed', String(playing));
    playButton.querySelector('.control-icon').textContent = playing ? 'Ⅱ' : engine?.playbackEnded ? '↻' : '▶';
    playButton.querySelector('.control-label').textContent = playing ? 'Pause' : engine?.playbackEnded ? 'Replay' : 'Play';
  };
  if (engine) engine.onPlaybackChange = ({ playing }) => updatePlayButton(playing);
  playButton?.addEventListener('click', () => updatePlayButton(engine?.togglePlaying() ?? false));
  document.querySelector('.speed-control select')?.addEventListener('change', (event) => engine?.setSpeed(event.target.value));
  document.querySelector('.reset-control')?.addEventListener('click', () => engine?.resetView());
  if (engine.model.root.userData.supportsRestart) {
    const restart = document.createElement('button');
    restart.className = 'restart-control';
    restart.type = 'button';
    restart.textContent = 'Restart';
    restart.addEventListener('click', () => engine.restart());
    document.querySelector('.reset-control').before(restart);
    toolbar.classList.add('has-configuration');
  }
  const reconstructionNote = engine.model.root.userData.reconstructionNote;
  if (reconstructionNote) {
    const note = document.createElement('p');
    note.textContent = reconstructionNote;
    const notes = document.querySelector('.reconstruction-notes');
    notes.hidden = false;
    notes.append(note);
  }
  if (engine?.model.root.userData.setConfiguration && engine.model.root.userData.configurations?.length) {
    const data = engine.model.root.userData;
    const label = document.createElement('label');
    label.className = 'configuration-control';
    label.append(document.createTextNode(data.configurationLabel ?? 'Configuration'));
    const select = document.createElement('select');
    for (const { id, label: optionLabel } of data.configurations) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = optionLabel;
      select.append(option);
    }
    select.value = data.configuration;
    select.addEventListener('change', () => engine.setConfiguration(select.value));
    label.append(select);
    document.querySelector('.reset-control')?.before(label);
    document.querySelector('.simulation-toolbar')?.classList.add('has-configuration');
  }
  if (engine?.model.root.userData.setSectionView) {
    const sectionButton = document.createElement('button');
    sectionButton.className = 'section-control';
    sectionButton.type = 'button';
    sectionButton.textContent = 'Section view';
    sectionButton.setAttribute('aria-pressed', String(engine.model.root.userData.sectionView));
    sectionButton.addEventListener('click', () => {
      const enabled = !engine.model.root.userData.sectionView;
      engine.model.root.userData.setSectionView(enabled);
      engine.fitCamera(enabled ? engine.model.cameraDirection
        : engine.model.root.userData.fullCameraDirection ?? engine.model.cameraDirection);
      engine.updateGroundClearance();
      sectionButton.setAttribute('aria-pressed', String(enabled));
    });
    document.querySelector('.fullscreen-control')?.before(sectionButton);
  }
  document.querySelector('.fullscreen-control')?.addEventListener('click', async () => {
    if (!document.fullscreenElement) await stage.requestFullscreen?.();
    else await document.exitFullscreen?.();
  });
  engine?.renderer.domElement.addEventListener('keydown', onCanvasKeyDown);
}

function aboutView() {
  const content = `
    <section class="about-content">
      <div class="about-inner">
        <h1>About</h1>
        <p>3D reconstructions of Henry T. Brown’s <cite>507 Mechanical Movements</cite>, with the original engravings and descriptions.</p>
        <p>Descriptions come from the public-domain 1908 edition. The engravings and motion references are from <a href="https://507movements.com/" target="_blank" rel="noreferrer">507movements.com</a>. Its animations are used for reference and are not included here.</p>
        <p>The models use analytical motion or MuJoCo simulation. Inferred geometry and known limitations are recorded in each model’s reconstruction notes where available.</p>
        <p>The source is on <a href="https://github.com/dllu/507-movements-3d" target="_blank" rel="noreferrer">GitHub</a>. The code and models were written with the help of <span class="nowrap">GPT-5.6 Sol</span>, <span class="nowrap">GPT-6 Astra</span>, <span class="nowrap">GPT-6.3 Astra</span> and <span class="nowrap">Claude Opus 5.5</span>.</p>
        <img class="about-seal" src="./vibe-coded-slop.webp" width="640" height="640" alt="An engraved seal reading “100% vibe coded slop”">
      </div>
    </section>`;
  document.title = 'About — 507 Movements in 3D';
  app.innerHTML = appShell(content, 'about');
}

function notFoundView() {
  const content = `
    <section class="not-found">
      <span>404</span><h1>Movement not found.</h1>
      <p>Choose a movement from 001 to 507.</p>
      <a href="./">Return to the catalog</a>
    </section>`;
  document.title = 'Not found — 507 Movements';
  app.innerHTML = appShell(content);
}

// Old #/… URLs (#/catalog?page=3, #/movement/046, #/about) map to the
// clean paths, so links shared before the change keep working.
function legacyHashHref() {
  if (!location.hash.startsWith('#/')) return null;
  const [path, queryString = ''] = location.hash.slice(2).split('?');
  const parameters = new URLSearchParams(queryString);
  const extra = new URLSearchParams();
  if (parameters.get('ao')) extra.set('ao', parameters.get('ao'));
  const withExtra = (href) => (extra.toString() ? `${href}${href.includes('?') ? '&' : '?'}${extra}` : href);
  if (path === 'about') return withExtra('about');
  const movementMatch = path.match(/^movement\/(\d{1,3})$/);
  if (movementMatch) return withExtra(`movement/${movementMatch[1]}`);
  const page = Number.parseInt(parameters.get('page') ?? '1', 10) || 1;
  if (parameters.get('q') || parameters.get('category')) return catalogHref(page, parameters.get('q') ?? '', parameters.get('category') ?? '');
  return plateHref(page);
}

function route() {
  const legacy = legacyHashHref();
  if (legacy) {
    history.replaceState(null, '', new URL(legacy, document.baseURI));
  }
  activeCleanup();
  activeCleanup = () => {};
  const rootPath = new URL(document.baseURI).pathname;
  const path = location.pathname.startsWith(rootPath) ? location.pathname.slice(rootPath.length).replace(/\/$/, '') : '';
  const parameters = new URLSearchParams(location.search);
  const plateMatch = path.match(/^plate\/(\d+)$/);
  const movementMatch = path.match(/^movement\/(\d{1,3})$/);
  if (path === '' || path === 'index.html') {
    catalogView(new URLSearchParams({ page: parameters.get('page') ?? '1' }));
  } else if (plateMatch) {
    catalogView(new URLSearchParams({ page: plateMatch[1] }));
  } else if (path === 'search') {
    catalogView(parameters);
  } else if (path === 'about') {
    aboutView();
  } else if (movementMatch) {
    const movement = movementById.get(Number.parseInt(movementMatch[1], 10));
    if (movement) detailView(movement);
    else notFoundView();
  } else {
    notFoundView();
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// In-app links change the path with the History API instead of reloading.
document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest?.('a[href]');
  if (!link || link.target || link.hasAttribute('download')) return;
  const rawHref = link.getAttribute('href');
  if (rawHref.startsWith('#')) {
    // Fragment links (the skip link) would resolve against <base>; scroll instead.
    event.preventDefault();
    const target = document.getElementById(rawHref.slice(1));
    target?.setAttribute('tabindex', '-1');
    target?.focus();
    return;
  }
  const url = new URL(link.href);
  const rootUrl = new URL(document.baseURI);
  if (url.origin !== rootUrl.origin || !url.pathname.startsWith(rootUrl.pathname)) return;
  if (/\.(?:png|jpe?g|svg|pdf|html)$/i.test(url.pathname) && !url.pathname.endsWith('index.html')) return;
  event.preventDefault();
  if (url.href !== location.href) history.pushState(null, '', url);
  route();
});

window.addEventListener('popstate', route);
// A pasted old #/… link on an open page still redirects to its clean path.
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#/')) route();
});
window.addEventListener('beforeunload', () => activeCleanup());
route();
