import { createVisualCardElement, openDeskVisualLightbox } from './teaching-visual-desk.js';
import { i18n } from './i18n.js';
import './mental-models-view.css';

function attachLightDismiss(dialog) {
  if ('closedBy' in HTMLDialogElement.prototype) return () => {};
  let pressedOutside = false;
  const outside = event => {
    const rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  };
  const down = event => { pressedOutside = outside(event); };
  const up = event => { if (pressedOutside && outside(event)) dialog.close(); pressedOutside = false; };
  dialog.addEventListener('pointerdown', down);
  dialog.addEventListener('pointerup', up);
  return () => {
    dialog.removeEventListener('pointerdown', down);
    dialog.removeEventListener('pointerup', up);
  };
}

function readableDay(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function toVisualData(item) {
  if (item.kind === 'walkthrough' && Array.isArray(item.steps) && item.steps.length >= 2) {
    return { version: 1, type: 'walkthrough', title: item.title, summary: item.summary, alt: item.alt, takeaway: item.takeaway, steps: item.steps, svg: item.svg };
  }
  return { version: 1, type: 'draw', title: item.title, summary: item.summary, alt: item.alt, takeaway: item.takeaway, svg: item.svg };
}

function openZoomDialog(item) {
  openDeskVisualLightbox(toVisualData(item));
}

// A new snapshot (bookmark change, locale change) should not clear the search.
// Keep this UI state in memory and discard it when the workspace changes.
const modelFilters = new WeakMap();

export function renderMentalModelsPage({ container, items = [], lessonTitle = '', workspaceKey = '', onDelete, onOpenSource, onStartRetell, onReturn }) {
  const t = (key, params) => i18n.t(key, params);
  const previous = modelFilters.get(container);
  const sameWorkspace = previous?.workspaceKey === workspaceKey;
  const filter = sameWorkspace ? previous : { workspaceKey, scope: 'all', query: '' };
  const caret = filter.caret;
  delete filter.caret;
  if (!lessonTitle) filter.scope = 'all';
  modelFilters.set(container, filter);
  container.replaceChildren();

  let disposed = false;
  let armedButton = null;
  let armTimer = null;
  const disarm = () => {
    clearTimeout(armTimer);
    if (!armedButton) return;
    armedButton.classList.remove('armed');
    armedButton.textContent = t('models.remove');
    armedButton = null;
  };

  const root = document.createElement('section');
  root.className = 'stgdesk-models';

  const topbar = document.createElement('div');
  topbar.className = 'stgdesk-models-bar';

  const filters = document.createElement('div');
  filters.className = 'stgdesk-models-filters';
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', t('models.filterAria'));

  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.textContent = t('models.filterAll', { n: items.length });
  const courseBtn = lessonTitle ? document.createElement('button') : null;
  if (courseBtn) {
    courseBtn.type = 'button';
    courseBtn.textContent = t('models.filterCourse');
    filters.append(allBtn, courseBtn);
  } else {
    filters.append(allBtn);
  }

  const search = document.createElement('input');
  search.type = 'search';
  search.className = 'stgdesk-models-search';
  search.value = filter.query;
  search.placeholder = t('models.searchPlaceholder');
  search.setAttribute('aria-label', t('models.searchAria'));

  const retellBtn = onStartRetell ? document.createElement('button') : null;
  if (retellBtn) {
    retellBtn.type = 'button';
    retellBtn.className = 'stgdesk-models-retell';
    retellBtn.textContent = t('models.startRetell');
    retellBtn.onclick = () => onStartRetell();
  }

  topbar.append(filters, search, ...(retellBtn ? [retellBtn] : []));
  const grid = document.createElement('div');
  grid.className = 'stgdesk-models-grid';
  root.append(topbar, grid);
  container.append(root);

  const kindLabel = kind => kind === 'walkthrough' ? t('visual.typeWalkthrough') : kind === 'retell' ? t('visual.typeRetell') : t('visual.typeDraw');
  const cards = new Map();
  const cardCleanups = [];

  function paint() {
    if (disposed) return;
    disarm();
    const { scope, query } = filter;
    allBtn.setAttribute('aria-pressed', String(scope === 'all'));
    if (courseBtn) courseBtn.setAttribute('aria-pressed', String(scope === 'course'));
    const needle = query.trim().toLowerCase();
    const filtered = items.filter(item => {
      if (scope === 'course' && lessonTitle) {
        if (!item.courseTitle || (!item.courseTitle.includes(lessonTitle) && !lessonTitle.includes(item.courseTitle))) return false;
      }
      if (!needle) return true;
      return `${item.title} ${item.summary} ${item.takeaway || ''} ${item.courseTitle || ''}`.toLowerCase().includes(needle);
    });
    grid.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'stgdesk-models-empty';
      const h3 = document.createElement('h3');
      h3.textContent = items.length ? t('models.noMatchTitle') : t('models.emptyTitle');
      const p = document.createElement('p');
      p.textContent = items.length ? t('models.noMatchHint') : t('models.emptyHint');
      empty.append(h3, p);
      if (items.length || onReturn) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = t(items.length ? 'models.reset' : 'doc.backToPage');
        button.onclick = items.length ? () => {
          filter.scope = 'all';
          filter.query = search.value = '';
          paint();
          search.focus();
        } : onReturn;
        empty.append(button);
      }
      grid.append(empty);
      return;
    }

    for (const item of filtered) {
      // Filtering must keep the selected step and avoid compiling each SVG again.
      if (cards.has(item)) {
        grid.append(cards.get(item));
        continue;
      }
      const card = document.createElement('article');
      card.className = 'stgdesk-model-card';

      const meta = document.createElement('div');
      meta.className = 'stgdesk-model-meta';
      const badge = document.createElement('span');
      badge.className = 'stgdesk-model-kind';
      badge.dataset.kind = item.kind;
      badge.textContent = kindLabel(item.kind);
      meta.append(badge);
      if (item.courseTitle) {
        const course = document.createElement('span');
        course.className = 'stgdesk-model-course';
        course.textContent = item.courseTitle;
        meta.append(course);
      }
      const day = document.createElement('span');
      day.className = 'stgdesk-model-date';
      day.textContent = readableDay(item.createdAt);
      meta.append(day);

      const visual = createVisualCardElement(toVisualData(item), { compact: true, allowZoom: false });
      if (visual._dshvCleanup) cardCleanups.push(visual._dshvCleanup);

      const foot = document.createElement('div');
      foot.className = 'stgdesk-model-foot';
      const zoomBtn = document.createElement('button');
      zoomBtn.type = 'button';
      zoomBtn.textContent = t('models.zoom');
      zoomBtn.onclick = () => openZoomDialog(item);
      foot.append(zoomBtn);

      if (item.sourcePath && onOpenSource) {
        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.textContent = t('models.openSource');
        openBtn.onclick = () => onOpenSource(item.sourcePath);
        foot.append(openBtn);
      }

      if (onDelete) {
        const failure = document.createElement('span');
        failure.className = 'dshv-bookmark-error';
        failure.setAttribute('role', 'alert');
        failure.hidden = true;
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'stgdesk-model-del';
        delBtn.textContent = t('models.remove');
        delBtn.onclick = async () => {
          if (disposed || delBtn.disabled) return;
          failure.hidden = true;
          const confirmed = armedButton === delBtn;
          disarm();
          if (!confirmed) {
            armedButton = delBtn;
            delBtn.classList.add('armed');
            delBtn.textContent = t('models.confirmRemove');
            armTimer = setTimeout(disarm, 5000);
            return;
          }
          delBtn.disabled = true;
          try {
            await onDelete(item.id);
          } catch (error) {
            if (disposed) return;
            failure.textContent = t('models.removeFailed');
            failure.title = error?.message || failure.textContent;
            failure.hidden = false;
          } finally {
            delBtn.disabled = false;
          }
        };
        foot.append(delBtn, failure);
      }

      card.append(meta, visual, foot);
      cards.set(item, card);
      grid.append(card);
    }
  }

  allBtn.onclick = () => { filter.scope = 'all'; paint(); };
  if (courseBtn) courseBtn.onclick = () => { filter.scope = 'course'; paint(); };
  search.addEventListener('input', () => { filter.query = search.value; paint(); });
  paint();
  if (caret) {
    search.focus({ preventScroll: true });
    search.setSelectionRange(...caret);
  }
  return () => {
    if (disposed) return;
    disposed = true;
    if (document.activeElement === search) {
      // The workbench clears the container between disposal and redraw. Only a
      // synchronous refresh should refocus search, never a later page visit.
      filter.caret = [search.selectionStart, search.selectionEnd];
      queueMicrotask(() => { delete filter.caret; });
    }
    disarm();
    for (const cleanup of cardCleanups.splice(0)) cleanup();
    cards.clear();
  };
}

export function openBlindRetellDialog({ defaultTopic = '', peekExcerpt = '', onSubmit, drafts, draftKey }) {
  const t = (key, params) => i18n.t(key, params);
  const previous = drafts?.get(draftKey);
  const dialog = document.createElement('dialog');
  dialog.className = 'stgdesk-modal-dialog stgdesk-retell-dialog';
  dialog.setAttribute('closedby', 'any');

  const shell = document.createElement('div');
  shell.className = 'stgdesk-dialog-shell';

  const head = document.createElement('header');
  head.className = 'stgdesk-dialog-head';
  const headText = document.createElement('div');
  const eyebrow = document.createElement('span');
  eyebrow.className = 'stgdesk-dialog-eyebrow';
  eyebrow.textContent = t('retell.eyebrow');
  const heading = document.createElement('h2');
  heading.textContent = t('retell.title');
  headText.append(eyebrow, heading);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'stgdesk-dialog-close';
  closeBtn.setAttribute('aria-label', t('common.close'));
  closeBtn.textContent = '×';
  closeBtn.onclick = () => dialog.close();
  head.append(headText, closeBtn);

  const body = document.createElement('div');
  body.className = 'stgdesk-dialog-body';

  const topicLabel = document.createElement('label');
  topicLabel.className = 'stgdesk-field';
  const topicCap = document.createElement('span');
  topicCap.textContent = t('retell.topicLabel');
  const topicInput = document.createElement('input');
  topicInput.type = 'text';
  topicInput.maxLength = 160;
  topicInput.value = previous?.topic ?? defaultTopic;
  topicInput.placeholder = t('retell.topicPlaceholder');
  topicLabel.append(topicCap, topicInput);

  const textLabel = document.createElement('label');
  textLabel.className = 'stgdesk-field';
  const textCap = document.createElement('span');
  textCap.textContent = t('retell.bodyLabel');
  const textarea = document.createElement('textarea');
  textarea.rows = 6;
  textarea.maxLength = 4000;
  textarea.value = previous?.text ?? '';
  textarea.placeholder = t('retell.bodyPlaceholder');
  textLabel.append(textCap, textarea);

  body.append(topicLabel, textLabel);

  if (peekExcerpt) {
    const details = document.createElement('details');
    details.className = 'stgdesk-retell-peek';
    const summary = document.createElement('summary');
    summary.textContent = t('retell.peekToggle');
    const pre = document.createElement('pre');
    pre.textContent = peekExcerpt;
    details.append(summary, pre);
    body.append(details);
  }

  const boundary = document.createElement('p');
  boundary.className = 'stgdesk-retell-note';
  boundary.textContent = t('retell.boundary');
  body.append(boundary);

  const foot = document.createElement('footer');
  foot.className = 'stgdesk-dialog-foot';
  const branchBtn = document.createElement('button');
  branchBtn.type = 'button';
  branchBtn.disabled = true;
  branchBtn.textContent = t('retell.submitBranch');
  const currentBtn = document.createElement('button');
  currentBtn.type = 'button';
  currentBtn.className = 'primary';
  currentBtn.disabled = true;
  currentBtn.textContent = t('retell.submitCurrent');
  foot.append(branchBtn, currentBtn);

  let pending = false;
  const syncButtons = () => {
    const disabled = pending || !textarea.value.trim();
    branchBtn.disabled = disabled;
    currentBtn.disabled = disabled;
    topicInput.readOnly = textarea.readOnly = pending;
  };
  body.addEventListener('input', () => {
    if (textarea.value || topicInput.value !== defaultTopic) {
      drafts?.set(draftKey, {topic: topicInput.value, text: textarea.value});
    } else drafts?.delete(draftKey);
    syncButtons();
  });
  syncButtons();

  async function submit(asBranch) {
    const retellText = textarea.value.trim();
    if (!retellText || pending) return;
    pending = true;
    syncButtons();
    try {
      await onSubmit?.({ topic: topicInput.value.trim() || defaultTopic, retellText, asBranch });
      drafts?.delete(draftKey);
      dialog.close();
    } catch(error) {
      boundary.setAttribute('role','alert');
      boundary.textContent=String(error?.message||error);
    } finally {
      pending = false;
      syncButtons();
    }
  }
  branchBtn.onclick = () => { void submit(true); };
  currentBtn.onclick = () => { void submit(false); };

  shell.append(head, body, foot);
  dialog.append(shell);
  document.body.append(dialog);

  const cleanup = attachLightDismiss(dialog);
  dialog.addEventListener('close', () => { cleanup(); dialog.remove(); }, { once: true });
  dialog.showModal();
  requestAnimationFrame(() => textarea.focus({ preventScroll: true }));
}
