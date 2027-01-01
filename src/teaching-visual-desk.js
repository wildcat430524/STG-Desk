import DOMPurify from 'dompurify';
import { withoutReviewMarkers } from '../lib/review-markers.mjs';
import { i18n } from './i18n.js';
import { validateSafeSvg } from './visual-svg.js';
import { visualBookmarkPayload, extractVisualsFromText } from './teaching-visual.js';
import { diagramEngine, loadDiagramEngine, onDiagramEngine, redrawDiagrams, repaintWithDiagramEngine, setDiagramEngineTranslator } from './diagram-engine.js';
import { columnTones, headingPictures, pairColumns, mountViewGrid } from './visual-card-look.js';
import {
  ZOOM_LEVELS,
  parseStepRange,
  isStepVisible,
  applyWalkthroughStep,
  applySvgSizing,
  enhanceSvgStage,
  attachStagePan,
  attachDialogLightDismiss,
} from './visual-runtime.js';
import './teaching-visual-desk.css';

export { parseStepRange, isStepVisible, visualBookmarkPayload, extractVisualsFromText };

setDiagramEngineTranslator((zh, en) => i18n.locale === 'en' ? en : zh);
repaintWithDiagramEngine();
// Computed pictures carry words of their own (axes, marks); they follow the application language.
i18n.subscribe(redrawDiagrams);

const SVG_FORBID_TAGS = ['script', 'style', 'image', 'foreignObject', 'a', 'iframe', 'object', 'embed', 'link', 'meta', 'animate', 'set', 'animateTransform', 'animateMotion'];
const SVG_ADD_ATTR = [
  'data-step', 'data-say', 'data-vn', 'data-ve', 'data-vw', 'data-vr', 'viewBox', 'marker-end', 'marker-start', 'marker-mid',
  'stroke-width', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin',
  'fill-rule', 'clip-rule', 'clip-path', 'transform', 'dx', 'dy', 'letter-spacing', 'word-spacing',
  'text-decoration', 'shape-rendering', 'text-rendering', 'paint-order', 'font-style',
  'dominant-baseline', 'baseline-shift', 'text-anchor', 'font-weight', 'font-size', 'font-family',
  'textLength', 'lengthAdjust', 'vector-effect', 'rx', 'ry', 'refX', 'refY', 'orient',
  'markerWidth', 'markerHeight', 'markerUnits', 'preserveAspectRatio', 'opacity', 'fill-opacity', 'stroke-opacity',
  'mask', 'gradientUnits', 'gradientTransform', 'spreadMethod', 'offset', 'stop-color', 'stop-opacity',
  'patternUnits', 'patternContentUnits', 'patternTransform', 'clipPathUnits', 'maskUnits', 'maskContentUnits',
];

const SVG_NS = 'http://www.w3.org/2000/svg';
const sanitizeCache = new Map();
const MAX_SANITIZE_CACHE = 120;

let hooked = false;
function ensureHook() {
  if (hooked || typeof DOMPurify?.addHook !== 'function') return;
  hooked = true;
  DOMPurify.addHook('uponSanitizeAttribute', (node, data) => {
    if (node?.namespaceURI !== SVG_NS) return;
    const val = String(data.attrValue || '').trim();
    const attr = String(data.attrName || '').toLowerCase();
    if ((attr === 'href' || attr === 'xlink:href') && !val.startsWith('#')) data.keepAttr = false;
    else if (/url\(/i.test(val.replace(/url\(\s*(['"]?)#[^'")\s]+\1\s*\)/gi, ''))) data.keepAttr = false;
  });
}

function getPurifiedSvg(rawSvg) {
  const key = rawSvg.trim();
  if (sanitizeCache.has(key)) {
    const hit = sanitizeCache.get(key);
    sanitizeCache.delete(key);
    sanitizeCache.set(key, hit);
    return hit;
  }
  ensureHook();
  const clean = DOMPurify.sanitize(key, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: SVG_FORBID_TAGS,
    FORBID_ATTR: ['style'],
    RETURN_DOM_FRAGMENT: true,
    ADD_ATTR: SVG_ADD_ATTR,
  });
  sanitizeCache.set(key, clean);
  if (sanitizeCache.size > MAX_SANITIZE_CACHE) {
    sanitizeCache.delete(sanitizeCache.keys().next().value);
  }
  return clean;
}

export function sanitizeSvgElement(rawSvg, prefix = 'd', { expanded = false } = {}) {
  if (!validateSafeSvg(rawSvg).ok) return null;
  const clean = getPurifiedSvg(rawSvg);
  // Import a fresh node for each stage so scoped IDs, sizing and step state
  // cannot be shared between a card, its lightbox and saved previews.
  if (clean.childElementCount !== 1 || clean.firstElementChild?.namespaceURI !== SVG_NS || clean.firstElementChild.localName !== 'svg') return null;
  const svg = document.importNode(clean.firstElementChild, true);
  svg.removeAttribute('id');

  const safePrefix = String(prefix).replace(/[^a-zA-Z0-9_-]/g, '') || 'd';
  const idMap = new Map();
  svg.querySelectorAll('[id]').forEach(el => {
    const oldId = el.getAttribute('id');
    if (!oldId) return;
    const nextId = `${safePrefix}-${oldId}`;
    idMap.set(oldId, nextId);
    el.setAttribute('id', nextId);
  });
  if (idMap.size) {
    const rewriteUrl = val => val.replace(/url\(\s*(['"]?)#([^'")\s]+)\1\s*\)/g, (m, q, id) => idMap.has(id) ? `url(#${idMap.get(id)})` : m);
    svg.querySelectorAll('*').forEach(el => {
      for (const attr of [...el.attributes]) {
        if ((attr.name === 'href' || attr.name === 'xlink:href') && attr.value.startsWith('#')) {
          const target = attr.value.slice(1);
          if (idMap.has(target)) el.setAttribute(attr.name, `#${idMap.get(target)}`);
        } else if (attr.value.includes('url(')) {
          el.setAttribute(attr.name, rewriteUrl(attr.value));
        }
      }
    });
  }
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (expanded) {
    svg.style.maxWidth = vb.length === 4 && vb[2] > 0 ? `${Math.min(980, Math.max(520, Math.round(vb[2] * 1.48)))}px` : '780px';
  } else if (vb.length === 4 && vb[2] > 0) {
    svg.style.maxWidth = `${Math.min(720, Math.max(360, vb[2]))}px`;
  }
  svg.setAttribute('role', 'img');
  return svg;
}

function svgIcon(paths, size = 13) {
  const s = document.createElementNS(SVG_NS, 'svg');
  s.setAttribute('width', String(size));
  s.setAttribute('height', String(size));
  s.setAttribute('viewBox', '0 0 16 16');
  s.setAttribute('fill', 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.45');
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    s.append(p);
  }
  return s;
}

/** A small drawing beside a word, in the colour of the word. */
function headingPicture([body, lines, solid]) {
  const s = document.createElementNS(SVG_NS, 'svg');
  s.setAttribute('class', 'dshv-cmp-picture');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  for (const [d, look] of [[body, { fill: 'currentColor', 'fill-opacity': '.14' }], [lines, {}], [solid, { fill: 'currentColor', stroke: 'none' }]]) {
    if (!d) continue;
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    for (const [name, value] of Object.entries(look)) p.setAttribute(name, value);
    s.append(p);
  }
  return s;
}

function stepZoomLevel(current, delta) {
  const idx = ZOOM_LEVELS.reduce((best, val, i) => (
    Math.abs(val - current) < Math.abs(ZOOM_LEVELS[best] - current) ? i : best
  ), 1);
  return ZOOM_LEVELS[Math.max(0, Math.min(ZOOM_LEVELS.length - 1, idx + delta))];
}

let uid = 0;

// Render the Markdown once to keep references and relative image paths intact.
// Only replace whole paragraphs we generated. If a placeholder got absorbed by
// a code or math block, leave the original document readable instead.
export function renderStudyMarkdown(container, source, path, renderMD) {
  source = withoutReviewMarkers(source);
  const marker = `STGDiagram${++uid}X`;
  const cards = [];
  let shown = [];
  const extract = () => extractVisualsFromText(source, {
    placeholder: index => `\n\n${marker}${index}\n\n`,
  });
  const clear = () => { for (const card of cards.splice(0)) card._dshvCleanup?.(); };
  paint(extract());
  // Repaint once a visual can be drawn that could not be before.
  const stop = onDiagramEngine(() => {
    if (!shown.length && !/(?:`{3,}|~{3,})/.test(source)) return;
    const next = extract();
    if (next.visuals.length !== shown.length || next.visuals.some((item, i) => item !== shown[i])) paint(next);
  });
  return () => { stop(); clear(); };

  function paint({ cleanedText, visuals }) {
    clear();
    shown = visuals;
    container.innerHTML = renderMD(cleanedText, path);
    if (!visuals.length) return;
    const targets = [...container.querySelectorAll('p')].filter(node => node.textContent.startsWith(marker));
    if (targets.length !== visuals.length || targets.some((node, i) => node.textContent !== marker + i)) {
      container.innerHTML = renderMD(source, path);
    } else {
      targets.forEach((node, i) => {
        const card = createVisualCardElement(visuals[i], { compact: true });
        node.replaceWith(card);
        cards.push(card);
      });
    }
  }
}

export function openDeskVisualLightbox(data, { initialStep = 0, onStepSync = null, probeGroup } = {}) {
  const t = (key, params) => i18n.t(key, params);
  const dialog = document.createElement('dialog');
  dialog.className = 'dshv-lightbox';
  dialog.setAttribute('closedby', 'any');

  const shell = document.createElement('div');
  shell.className = 'dshv-lightbox-shell';

  const head = document.createElement('header');
  head.className = 'dshv-lightbox-head';
  const heading = document.createElement('h2');
  heading.textContent = data.title;

  const tools = document.createElement('div');
  tools.className = 'dshv-lightbox-tools';

  let zoom = 1;
  let setCardZoom = null;

  const zoomCtrl = document.createElement('div');
  zoomCtrl.className = 'dshv-zoom-controls';
  zoomCtrl.setAttribute('role', 'group');
  zoomCtrl.setAttribute('aria-label', t('visual.zoom'));

  const outBtn = document.createElement('button');
  outBtn.type = 'button';
  outBtn.className = 'dshv-zoom-btn';
  outBtn.setAttribute('aria-label', t('visual.zoomOut'));
  outBtn.textContent = '−';

  const readout = document.createElement('button');
  readout.type = 'button';
  readout.className = 'dshv-zoom-readout';
  readout.title = t('visual.zoomReset');
  readout.textContent = '100%';

  const inBtn = document.createElement('button');
  inBtn.type = 'button';
  inBtn.className = 'dshv-zoom-btn';
  inBtn.setAttribute('aria-label', t('visual.zoomIn'));
  inBtn.textContent = '+';

  const paintZoom = next => {
    zoom = next;
    readout.textContent = `${Math.round(zoom * 100)}%`;
    outBtn.disabled = zoom <= ZOOM_LEVELS[0];
    inBtn.disabled = zoom >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1];
    setCardZoom?.(zoom);
  };
  outBtn.onclick = () => paintZoom(stepZoomLevel(zoom, -1));
  readout.onclick = () => paintZoom(1);
  inBtn.onclick = () => paintZoom(stepZoomLevel(zoom, 1));
  zoomCtrl.append(outBtn, readout, inBtn);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'dshv-lightbox-close';
  closeBtn.setAttribute('aria-label', t('common.close'));
  closeBtn.textContent = '×';
  closeBtn.onclick = () => dialog.close();
  tools.append(zoomCtrl, closeBtn);
  head.append(heading, tools);

  const body = document.createElement('div');
  body.className = 'dshv-lightbox-body';
  const card = createVisualCardElement(data, {
    allowZoom: false,
    expanded: true,
    initialStep,
    probeGroup,
    onZoomController: fn => { setCardZoom = fn; },
    onStepChange: (next, stepObj) => {
      if (data.type === 'walkthrough') {
        heading.textContent = `${data.title} · ${next + 1} / ${data.steps.length}${stepObj?.label ? ` · ${stepObj.label}` : ''}`;
      }
      onStepSync?.(next);
    },
  });
  body.append(card);

  dialog.addEventListener('keydown', event => {
    if (event.defaultPrevented) return;
    if (event.key === '+' || event.key === '=') { event.preventDefault(); paintZoom(stepZoomLevel(zoom, 1)); }
    else if (event.key === '-' || event.key === '_') { event.preventDefault(); paintZoom(stepZoomLevel(zoom, -1)); }
    else if (event.key === '0') { event.preventDefault(); paintZoom(1); }
    else if (card._dshvHandleKey && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      card._dshvHandleKey(event);
    }
  });
  dialog.addEventListener('wheel', event => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    paintZoom(stepZoomLevel(zoom, event.deltaY < 0 ? 1 : -1));
  }, { passive: false });

  shell.append(head, body);
  dialog.append(shell);
  const stopDismiss = attachDialogLightDismiss(dialog, () => dialog.close());
  const stopI18n = i18n.subscribe(() => {
    zoomCtrl.setAttribute('aria-label', t('visual.zoom'));
    outBtn.setAttribute('aria-label', t('visual.zoomOut'));
    readout.title = t('visual.zoomReset');
    inBtn.setAttribute('aria-label', t('visual.zoomIn'));
    closeBtn.setAttribute('aria-label', t('common.close'));
  });
  dialog.addEventListener('close', () => {
    stopI18n();
    stopDismiss();
    card._dshvCleanup?.();
    dialog.remove();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

export function createVisualCardElement(data, {
  onBookmark = null,
  saved = false,
  compact = false,
  allowZoom = true,
  expanded = false,
  initialStep = 0,
  onStepChange = null,
  onZoomController = null,
  probeGroup = {},
} = {}) {
  const t = (key, params) => i18n.t(key, params);
  const figure = document.createElement('figure');
  figure.className = `dshv-card${compact && !expanded ? ' dshv-card-compact' : ''}${expanded ? ' dshv-card-expanded' : ''}`;
  figure.dataset.type = data.type;
  figure.tabIndex = 0;

  const cleanups = [];
  const relabelFns = [];
  const stages = [];
  let zoom = 1;
  if (typeof onZoomController === 'function') {
    onZoomController(nextZoom => {
      zoom = nextZoom;
      for (const st of stages) {
        const s = st.querySelector('svg');
        if (s) applySvgSizing(st, s, { compact: compact && !expanded, expanded, zoom });
      }
    });
  }

  const isSvgVisual = ['draw', 'walkthrough', 'retell'].includes(data.type);
  let currentStep = Math.max(0, initialStep);
  let externalSync = null;

  const canZoom = Boolean(allowZoom && !expanded && isSvgVisual);
  const openZoom = canZoom ? () => openDeskVisualLightbox(data, {
    initialStep: currentStep,
    probeGroup,
    onStepSync: next => externalSync?.(next),
  }) : null;

  const head = document.createElement('div');
  head.className = 'dshv-head';
  const meta = document.createElement('div');
  meta.className = 'dshv-title-block';
  const titleRow = document.createElement('div');
  titleRow.className = 'dshv-title-row';

  const title = document.createElement('strong');
  title.textContent = data.title || t('visual.unavailable');
  if (!data.title) relabelFns.push(() => { title.textContent = t('visual.unavailable'); });
  titleRow.append(title);

  let stepCounter = null;
  if (data.type === 'walkthrough' || data.type === 'steps') {
    stepCounter = document.createElement('span');
    stepCounter.className = 'dshv-step-counter';
    titleRow.append(stepCounter);
  } else if (data.type === 'retell') {
    const verdict = document.createElement('span');
    verdict.className = 'dshv-verdict';
    verdict.dataset.verdict = data.verdict || 'right-with-gap';
    const dot = document.createElement('span');
    dot.className = 'dshv-verdict-dot';
    dot.setAttribute('aria-hidden', 'true');
    const verdictText = document.createTextNode('');
    const paintVerdict = () => {
      verdictText.data = data.verdict === 'exact'
        ? t('visual.verdictExact')
        : data.verdict === 'misconception'
          ? t('visual.verdictMisconception')
          : t('visual.verdictGap');
    };
    paintVerdict();
    relabelFns.push(paintVerdict);
    verdict.append(dot, verdictText);
    titleRow.append(verdict);
  } else if (data.type === 'bars' && data.unit) {
    const unit = document.createElement('span');
    unit.className = 'dshv-meta-unit';
    unit.textContent = data.unit;
    titleRow.append(unit);
  }

  const summary = document.createElement('p');
  summary.textContent = data.summary;
  meta.append(titleRow);
  if (data.summary) meta.append(summary);
  head.append(meta);

  const actions = document.createElement('div');
  actions.className = 'dshv-card-actions';

  if (canZoom) {
    const zoomBtn = document.createElement('button');
    zoomBtn.type = 'button';
    zoomBtn.className = 'dshv-action-btn';
    const zoomLabel = document.createTextNode('');
    const paintZoomBtn = () => {
      zoomBtn.title = t('visual.zoomTitle');
      zoomLabel.data = t('visual.zoom');
    };
    zoomBtn.append(
      svgIcon(['M9.5 2.5h4v4', 'M6.5 13.5h-4v-4', 'M13.5 2.5L9 7', 'M2.5 13.5L7 9']),
      zoomLabel
    );
    paintZoomBtn();
    relabelFns.push(paintZoomBtn);
    zoomBtn.onclick = openZoom;
    actions.append(zoomBtn);
  }

  const payload = visualBookmarkPayload(data);
  if (onBookmark && payload) {
    let isSaved = Boolean(saved);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dshv-bookmark';
    const paintBtn = () => {
      btn.setAttribute('aria-pressed', String(isSaved));
      btn.replaceChildren(
        svgIcon(isSaved ? ['M3.5 2.5h9v11.5l-4.5-3-4.5 3V2.5z'] : ['M3.5 2.5h9v11.5l-4.5-3-4.5 3V2.5z', 'M8 5.2v3.6', 'M6.2 7h3.6']),
        document.createTextNode(isSaved ? t('visual.saved') : t('visual.save'))
      );
    };
    paintBtn();
    relabelFns.push(paintBtn);
    // Keep existing cards and their current step when the shared library changes.
    figure._dshvSetSaved = next => {
      if (isSaved !== next) { isSaved = next; paintBtn(); }
    };
    const error = document.createElement('span');
    error.className = 'dshv-bookmark-error';
    error.setAttribute('role', 'status');
    error.hidden = true;
    btn.onclick = async () => {
      btn.disabled = true;
      error.hidden = true;
      try {
        const nextSaved = await onBookmark(payload, isSaved);
        if (typeof nextSaved === 'boolean') isSaved = nextSaved;
        paintBtn();
      } catch (cause) {
        error.textContent = t('visual.saveFailed');
        error.title = cause?.message || error.textContent;
        error.hidden = false;
      } finally {
        btn.disabled = false;
      }
    };
    actions.append(btn, error);
  }
  if (actions.childNodes.length) head.append(actions);
  if (!expanded && (data.title || data.summary || data.type !== 'views')) figure.append(head);
  else {
    const expSum = document.createElement('p');
    expSum.className = 'dshv-lightbox-summary';
    expSum.textContent = data.summary;
    if (data.summary) figure.append(expSum);
  }

  const prefix = `dshv${++uid}`;
  const mountStage = (rawSvg, stagePrefix, altText, { getStep = null, onMetrics = null, isCompact = compact } = {}) => {
    const stageEl = document.createElement('div');
    stageEl.className = `dshv-stage${isCompact && !expanded ? ' dshv-stage-compact' : ''}${expanded ? ' dshv-stage-expanded' : ''}${openZoom ? ' dshv-stage-zoomable' : ''}`;
    const paintStageLabels = () => {
      stageEl.dataset.scrollHint = t('visual.scrollHint');
      if (openZoom) stageEl.title = t('visual.dblClickZoom');
    };
    paintStageLabels();
    relabelFns.push(paintStageLabels);
    if (openZoom) stageEl.addEventListener('dblclick', e => {
      if (!e.target.closest('button,[role=button]')) openZoom();
    });
    const svg = sanitizeSvgElement(rawSvg, stagePrefix, { expanded });
    if (svg) {
      if (altText) svg.setAttribute('aria-label', altText);
      stageEl.append(svg);
      cleanups.push(enhanceSvgStage(stageEl, {
        getStepIndex: getStep,
        getSizingOptions: () => ({ compact: isCompact && !expanded, expanded, zoom }),
        onStepMetrics: metrics => onMetrics?.(metrics, stageEl),
        probeGroup: data.type === 'draw' ? probeGroup : null,
      }));
      if (expanded) cleanups.push(attachStagePan(stageEl));
    } else {
      const paintError = () => { stageEl.textContent = t('visual.unavailable'); };
      paintError();
      relabelFns.push(paintError);
      stageEl.classList.remove('dshv-stage-zoomable');
    }
    stages.push(stageEl);
    return stageEl;
  };

  let takeawayEl = null;

  if (data.type === 'views') {
    const children = [];
    mountViewGrid(figure, data, (cell, panel, i) => {
      const child = createVisualCardElement(panel, {
        compact: true, allowZoom, onBookmark, saved: Array.isArray(saved) && saved[i],
      });
      children.push(child);
      cleanups.push(() => child._dshvCleanup?.());
      cell.append(child);
    });
    figure._dshvSetSaved = states => children.forEach((child, i) => child._dshvSetSaved?.(Boolean(states?.[i])));
  } else if (data.type === 'pending') {
    figure.setAttribute('aria-busy', 'true');
    const note = document.createElement('p');
    note.className = 'dshv-pending';
    note.setAttribute('role', 'status');
    const paintNote = () => { note.textContent = t('visual.pending'); };
    paintNote();
    relabelFns.push(paintNote);
    figure.append(note);
  } else if (data.type === 'fallback') {
    const note = document.createElement('span');
    note.className = 'dshv-fallback-note';
    const paintNote = () => { note.textContent = t('visual.unavailable'); };
    paintNote();
    relabelFns.push(paintNote);
    if (data.title) titleRow.append(note);
    if (data.points?.length) {
      const points = document.createElement('ul');
      points.className = 'dshv-highlights';
      for (const text of data.points) {
        const li = document.createElement('li');
        li.textContent = text;
        points.append(li);
      }
      figure.append(points);
    }
  } else if (data.type === 'draw') {
    figure.append(mountStage(data.svg, prefix, data.alt || data.title));
  } else if (data.type === 'walkthrough') {
    const total = data.steps.length;
    currentStep = Math.max(0, Math.min(total - 1, currentStep));
    let stepMetrics = { hasAnySay: false, hasCurrentSay: false };

    const caption = document.createElement('div');
    caption.className = 'dshv-walk-caption';
    caption.setAttribute('aria-live', 'polite');
    const stepBadge = document.createElement('span');
    stepBadge.className = 'dshv-step-pill';
    const sayText = document.createElement('span');
    sayText.className = 'dshv-step-say';
    caption.append(stepBadge, sayText);

    const nav = document.createElement('div');
    nav.className = 'dshv-walk-nav';
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    const dots = document.createElement('div');
    dots.className = 'dshv-dots';
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    const dotEls = data.steps.map((s, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'dshv-dot';
      dot.title = s.label || s.say || `${idx + 1}`;
      dot.setAttribute('aria-label', `${idx + 1}/${total} ${dot.title}`);
      dot.onclick = () => { currentStep = idx; sync(); };
      dots.append(dot);
      return dot;
    });
    nav.append(prevBtn, dots, nextBtn);

    const updateCaption = () => {
      const current = data.steps[currentStep] || {};
      const compactText = text => String(text || '').replace(/^[①-⑳]\s*/, '').replace(/\s+/g, '');
      const seen = new Set(['', compactText(current.label), compactText(stepMetrics.embeddedText)]);
      const lines = [current.say, current.detail].filter(line => {
        const key = compactText(line);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      caption.hidden = !lines.length;
      if (lines.length) {
        stepBadge.textContent = `${currentStep + 1} / ${total}`;
        sayText.replaceChildren();
        lines.forEach((line, index) => {
          if (index) sayText.append(document.createElement('br'));
          sayText.append(document.createTextNode(line));
        });
      }
    };

    const paintNavLabels = () => {
      const isLast = currentStep >= total - 1;
      prevBtn.textContent = t('visual.prevStep');
      nextBtn.className = isLast ? 'dshv-step-replay' : 'dshv-step-next';
      if (isLast) {
        nextBtn.replaceChildren(
          svgIcon(['M3 8a5 5 0 1 1 1.5 3.6', 'M3 4.5v3.5h3.5']),
          document.createTextNode(t('visual.replay'))
        );
      } else {
        nextBtn.textContent = t('visual.nextStep');
      }
    };
    relabelFns.push(paintNavLabels);

    const stage = mountStage(data.svg, prefix, data.alt || data.title, {
      getStep: () => currentStep,
      onMetrics: (metrics, stageEl) => {
        stepMetrics = metrics;
        if (stageEl) stageEl.dataset.hasSay = metrics.hasAnySay ? 'true' : 'false';
        updateCaption();
      },
    });

    function sync() {
      const current = data.steps[currentStep] || {};
      const isLast = currentStep >= total - 1;
      if (stepCounter) {
        stepCounter.textContent = `${currentStep + 1} / ${total}${current.label ? ` · ${current.label}` : ''}`;
      }
      prevBtn.disabled = currentStep <= 0;
      paintNavLabels();
      dotEls.forEach((dot, idx) => {
        dot.setAttribute('aria-current', idx === currentStep ? 'step' : 'false');
        dot.tabIndex = idx === currentStep ? 0 : -1;
      });
      stepMetrics = applyWalkthroughStep(stage, currentStep);
      stage.dataset.hasSay = stepMetrics.hasAnySay ? 'true' : 'false';
      updateCaption();
      if (takeawayEl) takeawayEl.classList.toggle('dshv-takeaway-lit', isLast);
      onStepChange?.(currentStep, current);
    }
    externalSync = next => { currentStep = Math.max(0, Math.min(total - 1, next)); sync(); };
    prevBtn.onclick = () => { if (currentStep > 0) { currentStep--; sync(); } };
    nextBtn.onclick = () => { currentStep = currentStep >= total - 1 ? 0 : currentStep + 1; sync(); };
    const handleKey = event => {
      const wasDot = dots.contains(event.target);
      if (event.key === 'ArrowLeft' && currentStep > 0) { event.preventDefault(); currentStep--; sync(); }
      else if (event.key === 'ArrowRight' && currentStep < total - 1) { event.preventDefault(); currentStep++; sync(); }
      else if (event.key === 'Home') { event.preventDefault(); currentStep = 0; sync(); }
      else if (event.key === 'End') { event.preventDefault(); currentStep = total - 1; sync(); }
      if (wasDot && event.defaultPrevented) dotEls[currentStep].focus({ preventScroll: true });
    };
    figure._dshvHandleKey = handleKey;
    figure.addEventListener('keydown', handleKey);
    sync();
    figure.append(stage, caption, nav);
  } else if (data.type === 'retell') {
    if (Array.isArray(data.highlights) && data.highlights.length) {
      const ul = document.createElement('ul');
      ul.className = 'dshv-highlights';
      for (const item of data.highlights) {
        const li = document.createElement('li');
        li.textContent = item;
        ul.append(li);
      }
      figure.append(ul);
    }

    const grid = document.createElement('div');
    grid.className = 'dshv-retell-grid' + (data.corrected ? ' dshv-retell-pair' : ' dshv-retell-single');
    if (data.corrected) grid.style.gridTemplateColumns = pairColumns(data);
    const buildPanel = (panel, tone, idx) => {
      const box = document.createElement('section');
      box.className = 'dshv-retell-panel';
      box.dataset.tone = tone;
      const bar = document.createElement('header');
      bar.className = 'dshv-panel-bar';
      const lbl = document.createElement('span');
      lbl.className = 'dshv-panel-label';
      const dot = document.createElement('span');
      dot.className = `dshv-dot-mark ${tone === 'yours' ? 'dshv-dot-danger' : 'dshv-dot-ok'}`;
      dot.setAttribute('aria-hidden', 'true');
      const titleNode = document.createTextNode('');
      const subEl = document.createElement('small');
      subEl.className = 'dshv-panel-sub';
      const paintPanel = () => {
        titleNode.data = panel.title || (tone === 'yours' ? t('visual.yourModel') : t('visual.correctedModel'));
        subEl.textContent = tone === 'yours' ? t('visual.yourModelSub') : t('visual.correctedModelSub');
      };
      paintPanel();
      relabelFns.push(paintPanel);
      lbl.append(dot, titleNode);
      bar.append(lbl, subEl);
      const stage = mountStage(panel.svg, `${prefix}-${idx}`, panel.alt || panel.title, { isCompact: !expanded });
      box.append(bar, stage);
      return box;
    };
    grid.append(buildPanel(data.yours, 'yours', 0));
    if (data.corrected) grid.append(buildPanel(data.corrected, 'corrected', 1));
    figure.append(grid);
  } else if (data.type === 'compare') {
    const wrap = document.createElement('div');
    wrap.className = 'dshv-compare-wrap';
    const table = document.createElement('table');
    table.className = 'dshv-compare-table';
    const thead = document.createElement('thead');
    const htr = document.createElement('tr');
    const ath = document.createElement('th');
    ath.scope = 'col';
    ath.className = 'dshv-cmp-aspect';
    const paintAspect = () => { ath.textContent = data.aspectHeader || t('visual.aspect'); };
    paintAspect();
    if (!data.aspectHeader) relabelFns.push(paintAspect);
    htr.append(ath);
    const tones = columnTones(data.columns), headings = [];
    for (const [i, col] of data.columns.entries()) {
      const th = document.createElement('th');
      th.scope = 'col';
      if (tones[i]) th.dataset.tone = tones[i];
      const ct = document.createElement('span');
      ct.className = 'dshv-cmp-col-title';
      ct.textContent = col.label;
      headings.push(ct);
      th.append(ct);
      if (col.sub) {
        const cs = document.createElement('span');
        cs.className = 'dshv-cmp-col-sub';
        cs.textContent = col.sub;
        th.append(cs);
      }
      htr.append(th);
    }
    thead.append(htr);
    // The headings show what they name as soon as the drawings are there; the table does not wait for them.
    const drawHeadings = () => headingPictures(data.columns)?.forEach((paths, i) => paths && headings[i].prepend(headingPicture(paths)));
    if (diagramEngine()) drawHeadings(); else loadDiagramEngine().then(drawHeadings);
    const tbody = document.createElement('tbody');
    for (const row of data.rows) {
      const tr = document.createElement('tr');
      const rth = document.createElement('th');
      rth.scope = 'row';
      rth.className = 'dshv-cmp-aspect';
      rth.textContent = row.aspect;
      tr.append(rth);
      for (const val of row.values) {
        const td = document.createElement('td');
        td.textContent = val;
        tr.append(td);
      }
      tbody.append(tr);
    }
    table.append(thead, tbody);
    wrap.append(table);
    figure.append(wrap);
  } else if (data.type === 'steps') {
    const total = data.items.length;
    currentStep = Math.max(0, Math.min(total - 1, currentStep));
    const list = document.createElement('div');
    list.className = 'dshv-steps-buttons';
    list.setAttribute('role', 'group');
    const btns = data.items.map((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dshv-step-item-btn';
      const num = document.createElement('span');
      num.className = 'dshv-step-num';
      num.textContent = String(idx + 1);
      const lbl = document.createElement('span');
      lbl.textContent = item.label;
      btn.append(num, lbl);
      btn.onclick = () => { currentStep = idx; syncSteps(); };
      list.append(btn);
      return btn;
    });
    const caption = document.createElement('div');
    caption.className = 'dshv-walk-caption';
    caption.setAttribute('aria-live', 'polite');
    const stepBadge = document.createElement('span');
    stepBadge.className = 'dshv-step-pill';
    const sayText = document.createElement('span');
    sayText.className = 'dshv-step-say';
    caption.append(stepBadge, sayText);

    const nav = document.createElement('div');
    nav.className = 'dshv-walk-nav';
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    const dots = document.createElement('div');
    dots.className = 'dshv-dots';
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    const dotEls = data.items.map((item, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'dshv-dot';
      dot.title = item.label;
      dot.setAttribute('aria-label', `${idx + 1}/${total}`);
      dot.onclick = () => { currentStep = idx; syncSteps(); };
      dots.append(dot);
      return dot;
    });
    nav.append(prevBtn, dots, nextBtn);

    const paintStepNav = () => {
      const isLast = currentStep >= total - 1;
      prevBtn.textContent = t('visual.prevStep');
      nextBtn.className = isLast ? 'dshv-step-replay' : 'dshv-step-next';
      if (isLast) {
        nextBtn.replaceChildren(
          svgIcon(['M3 8a5 5 0 1 1 1.5 3.6', 'M3 4.5v3.5h3.5']),
          document.createTextNode(t('visual.replay'))
        );
      } else {
        nextBtn.textContent = t('visual.nextStep');
      }
    };
    relabelFns.push(paintStepNav);

    function syncSteps() {
      const item = data.items[currentStep] || data.items[0];
      const isLast = currentStep >= total - 1;
      if (stepCounter) stepCounter.textContent = `${currentStep + 1} / ${total}`;
      btns.forEach((b, idx) => b.setAttribute('aria-pressed', String(idx === currentStep)));
      dotEls.forEach((d, idx) => d.setAttribute('aria-current', idx === currentStep ? 'step' : 'false'));
      stepBadge.textContent = `${currentStep + 1} / ${total}`;
      sayText.textContent = item.detail;
      caption.hidden = !item.detail;
      prevBtn.disabled = currentStep <= 0;
      paintStepNav();
      if (takeawayEl) takeawayEl.classList.toggle('dshv-takeaway-lit', isLast);
    }
    prevBtn.onclick = () => { if (currentStep > 0) { currentStep--; syncSteps(); } };
    nextBtn.onclick = () => { currentStep = currentStep >= total - 1 ? 0 : currentStep + 1; syncSteps(); };
    syncSteps();
    figure.append(list, caption, nav);
  } else if (data.type === 'bars') {
    const max = Math.max(...data.items.map(i => i.value), 1);
    const list = document.createElement('div');
    list.className = 'dshv-bars-list';
    for (const item of data.items) {
      const row = document.createElement('div');
      row.className = 'dshv-bar-row';
      const headRow = document.createElement('div');
      headRow.className = 'dshv-bar-head';
      const lbl = document.createElement('strong');
      lbl.textContent = item.label;
      const val = document.createElement('span');
      val.textContent = `${item.value} ${data.unit || ''}`.trim();
      headRow.append(lbl, val);
      const track = document.createElement('div');
      track.className = 'dshv-bar-track';
      const fill = document.createElement('div');
      fill.className = 'dshv-bar-fill';
      fill.style.width = `${Math.max(4, Math.round((item.value / max) * 100))}%`;
      track.append(fill);
      const detail = document.createElement('small');
      detail.textContent = item.detail;
      row.append(headRow, track, detail);
      list.append(row);
    }
    figure.append(list);
    if (data.source) {
      const src = document.createElement('small');
      src.className = 'dshv-source';
      src.textContent = data.source;
      figure.append(src);
    }
  }

  if (data.takeaway) {
    takeawayEl = document.createElement('p');
    takeawayEl.className = `dshv-takeaway${data.type === 'retell' || (data.type === 'walkthrough' && currentStep >= data.steps.length - 1) || (data.type === 'steps' && currentStep >= data.items.length - 1) ? ' dshv-takeaway-lit' : ''}`;
    const tag = document.createElement('span');
    tag.className = 'dshv-takeaway-tag';
    const paintTag = () => { tag.textContent = data.type === 'retell' ? t('visual.remember') : t('visual.takeaway'); };
    paintTag();
    relabelFns.push(paintTag);
    const txt = document.createElement('span');
    txt.textContent = data.takeaway;
    takeawayEl.append(tag, txt);
    figure.append(takeawayEl);
  }

  cleanups.push(i18n.subscribe(() => {
    for (const fn of relabelFns) { try { fn(); } catch { /* ignore */ } }
  }));

  figure._dshvCleanup = () => {
    for (const fn of cleanups) { try { fn(); } catch { /* ignore */ } }
  };
  return figure;
}
