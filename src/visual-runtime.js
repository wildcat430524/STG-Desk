/**
 * Post-mount SVG runtime helpers for STG Desk teaching visuals:
 * - Zero-clipping viewBox guard in root SVG coordinates
 * - Overlap-aware cumulative vs slot-replacing `[data-say]` walkthrough stepping
 * - Aspect-ratio & container-aware sizing + narrow-sidebar readability floor
 * - Zoomable Lightbox drag-to-pan + Modern Web Guidance `<dialog closedby>` fallback
 */

const SKIP_BBOX_ANCESTOR = 'defs, clipPath, mask, pattern, marker, symbol';
const GRAPHIC_SELECTOR = 'rect, circle, ellipse, line, polyline, polygon, path, text, use';

export const ZOOM_LEVELS = [0.75, 1, 1.25, 1.5, 2, 2.5];

export function parseStepRange(raw) {
  const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(String(raw ?? ''));
  if (!match) return null;
  const start = Number(match[1]);
  const end = match[2] != null ? Number(match[2]) : null;
  if (!Number.isSafeInteger(start) || start < 1) return null;
  if (end !== null && (!Number.isSafeInteger(end) || end < start)) return null;
  return { start, end };
}

export function isStepVisible(raw, stepIndex) {
  const range = parseStepRange(raw);
  if (!range) return true;
  const page = stepIndex + 1;
  return page >= range.start && (range.end === null || page <= range.end);
}

export function parseViewBox(svg) {
  const raw = (svg?.getAttribute('viewBox') || '').trim();
  const nums = raw.split(/[\s,]+/).map(Number);
  if (nums.length !== 4 || nums.some(n => !Number.isFinite(n)) || nums[2] <= 0 || nums[3] <= 0) return null;
  return nums;
}

function transformedBox(el, rootInverse) {
  if (!el || typeof el.getBBox !== 'function') return null;
  let b;
  try { b = el.getBBox(); } catch { return null; }
  if (!b || (b.width === 0 && b.height === 0 && el.tagName.toLowerCase() !== 'line')) return null;
  const elCtm = typeof el.getScreenCTM === 'function' ? el.getScreenCTM() : null;
  let x1 = b.x, y1 = b.y, x2 = b.x + b.width, y2 = b.y + b.height;
  if (rootInverse && elCtm) {
    const m = rootInverse.multiply(elCtm);
    const pts = [[x1, y1], [x2, y1], [x1, y2], [x2, y2]].map(([px, py]) => ({
      x: m.a * px + m.c * py + m.e,
      y: m.b * px + m.d * py + m.f,
    }));
    x1 = Math.min(...pts.map(p => p.x));
    x2 = Math.max(...pts.map(p => p.x));
    y1 = Math.min(...pts.map(p => p.y));
    y2 = Math.max(...pts.map(p => p.y));
  }
  if (![x1, y1, x2, y2].every(Number.isFinite)) return null;
  return { x1, y1, x2, y2 };
}

function withAllStepsMeasurable(svg, fn) {
  const prev = svg.getAttribute('data-dshv-measure');
  svg.setAttribute('data-dshv-measure', '1');
  try {
    return fn();
  } finally {
    if (prev === null) svg.removeAttribute('data-dshv-measure');
    else svg.setAttribute('data-dshv-measure', prev);
  }
}

export function guardSvgViewBox(svg) {
  if (!svg || !svg.isConnected || svg.dataset.dshvVbGuarded === '1') return false;
  const vb = parseViewBox(svg);
  if (!vb) return false;
  const rootCtm = typeof svg.getScreenCTM === 'function' ? svg.getScreenCTM() : null;
  if (!rootCtm) return false;
  let rootInverse = null;
  try { rootInverse = rootCtm.inverse(); } catch { return false; }

  const [vbX, vbY, vbW, vbH] = vb;
  svg.dataset.dshvOrigVb = vb.join(' ');

  const bounds = withAllStepsMeasurable(svg, () => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const view = svg.ownerDocument?.defaultView;
    for (const el of svg.querySelectorAll(GRAPHIC_SELECTOR)) {
      if (el.closest(SKIP_BBOX_ANCESTOR)) continue;
      const box = transformedBox(el, rootInverse);
      if (!box) continue;
      let pad = 0;
      if (view) {
        const cs = view.getComputedStyle(el);
        if (cs.stroke && cs.stroke !== 'none') {
          const sw = Number.parseFloat(cs.strokeWidth);
          if (Number.isFinite(sw) && sw > 0) pad = Math.min(6, sw / 2);
        }
      }
      if (el.hasAttribute('marker-start') || el.hasAttribute('marker-end')) pad = Math.max(pad, 4);
      minX = Math.min(minX, box.x1 - pad);
      minY = Math.min(minY, box.y1 - pad);
      maxX = Math.max(maxX, box.x2 + pad);
      maxY = Math.max(maxY, box.y2 + pad);
    }
    return { minX, minY, maxX, maxY };
  });

  svg.dataset.dshvVbGuarded = '1';
  if (!Number.isFinite(bounds.minX)) return false;

  const maxExpand = Math.min(140, Math.round(Math.max(vbW, vbH) * 0.28));
  const breath = 10;
  let nextX = vbX, nextY = vbY, nextRight = vbX + vbW, nextBottom = vbY + vbH;
  let changed = false;

  if (bounds.minX < vbX + 2) {
    nextX = vbX - Math.min(maxExpand, Math.ceil((vbX - bounds.minX) + breath));
    changed = true;
  }
  if (bounds.minY < vbY + 2) {
    nextY = vbY - Math.min(maxExpand, Math.ceil((vbY - bounds.minY) + breath));
    changed = true;
  }
  if (bounds.maxX > nextRight - 2) {
    nextRight += Math.min(maxExpand, Math.ceil((bounds.maxX - nextRight) + breath));
    changed = true;
  }
  if (bounds.maxY > nextBottom - 2) {
    nextBottom += Math.min(maxExpand, Math.ceil((bounds.maxY - nextBottom) + breath));
    changed = true;
  }

  if (changed) {
    svg.setAttribute('viewBox', `${nextX} ${nextY} ${nextRight - nextX} ${nextBottom - nextY}`);
  }
  return changed;
}

export function classifyDataSayOverlaps(svg) {
  if (!svg || !svg.isConnected || svg.dataset.dshvSayClassified === '1') return false;
  const nodes = [...svg.querySelectorAll('[data-say]')];
  if (!nodes.length) {
    svg.dataset.dshvSayClassified = '1';
    return false;
  }
  const rootCtm = typeof svg.getScreenCTM === 'function' ? svg.getScreenCTM() : null;
  if (!rootCtm) return false;
  let rootInverse = null;
  try { rootInverse = rootCtm.inverse(); } catch { return false; }

  withAllStepsMeasurable(svg, () => {
    const entries = nodes.map(el => ({
      el,
      step: Number.parseInt(el.getAttribute('data-say'), 10),
      box: transformedBox(el, rootInverse),
    })).filter(entry => Number.isFinite(entry.step) && entry.box);

    const tol = 4;
    for (const a of entries) {
      let earliestOverlap = null;
      for (const b of entries) {
        if (b.step <= a.step) continue;
        const overlaps =
          a.box.x1 - tol < b.box.x2 &&
          a.box.x2 + tol > b.box.x1 &&
          a.box.y1 - tol < b.box.y2 &&
          a.box.y2 + tol > b.box.y1;
        if (overlaps && (earliestOverlap === null || b.step < earliestOverlap)) {
          earliestOverlap = b.step;
        }
      }
      a.el.dataset.dshvOverlapAt = earliestOverlap !== null ? String(earliestOverlap) : 'none';
    }
  });

  svg.dataset.dshvSayClassified = '1';
  return true;
}

export function applyWalkthroughStep(stage, stepIndex) {
  const svg = stage?.querySelector('svg');
  if (!svg) return { hasAnySay: false, hasCurrentSay: false };
  const page = stepIndex + 1;
  svg.querySelectorAll('[data-step]').forEach(el => {
    el.classList.toggle('dshv-off', !isStepVisible(el.getAttribute('data-step'), stepIndex));
  });
  const sayNodes = svg.querySelectorAll('[data-say]');
  let hasCurrentSay = false;
  sayNodes.forEach(el => {
    const n = Number.parseInt(el.getAttribute('data-say'), 10);
    if (!Number.isFinite(n)) return;
    if (n === page) hasCurrentSay = true;
    const isFuture = page < n;
    const isNow = page === n;
    const isPast = page > n;
    const overlapAtRaw = el.dataset.dshvOverlapAt;
    const overlapAt = overlapAtRaw === 'none'
      ? null
      : (overlapAtRaw ? Number.parseInt(overlapAtRaw, 10) : n + 1);
    const shouldHidePast = isPast && overlapAt !== null && page >= overlapAt;
    const shouldDimPast = isPast && !shouldHidePast;
    el.classList.toggle('dshv-off', isFuture);
    el.classList.toggle('dshv-now', isNow);
    el.classList.toggle('dshv-said-hide', shouldHidePast);
    el.classList.toggle('dshv-said-dim', shouldDimPast);
  });
  return { hasAnySay: sayNodes.length > 0, hasCurrentSay };
}

export function applySvgSizing(stage, svg, { compact = false, expanded = false, zoom = 1 } = {}) {
  if (!stage || !svg) return;
  const vb = parseViewBox(svg);
  if (!vb) return;
  const [, , vbW, vbH] = vb;
  const aspect = vbW / vbH;
  const view = svg.ownerDocument?.defaultView;

  if (expanded) {
    const stageAvailW = stage.clientWidth > 120 ? stage.clientWidth - 28 : 900;
    const naturalMax = Math.min(980, Math.max(520, Math.round(vbW * 1.48)));
    const vh = view?.innerHeight || 900;
    const heightBudget = Math.max(300, Math.min(560, Math.round(vh * 0.56)));
    const heightCappedW = Math.max(280, Math.round(heightBudget * aspect));
    const fitW = Math.max(260, Math.min(stageAvailW, naturalMax, heightCappedW));

    if (zoom > 1.001) {
      const targetW = Math.round(fitW * zoom);
      svg.style.width = `${targetW}px`;
      svg.style.minWidth = `${targetW}px`;
      svg.style.maxWidth = 'none';
      stage.dataset.zoomed = 'true';
    } else if (zoom < 0.999) {
      const targetW = Math.max(220, Math.round(fitW * zoom));
      svg.style.width = `${targetW}px`;
      svg.style.minWidth = '';
      svg.style.maxWidth = `${targetW}px`;
      stage.dataset.zoomed = 'false';
    } else {
      svg.style.width = '100%';
      svg.style.minWidth = '';
      svg.style.maxWidth = `${fitW}px`;
      stage.dataset.zoomed = 'false';
    }
    stage.dataset.scrollable = zoom > 1.001 ? 'true' : 'false';
    return;
  }

  const naturalMax = compact
    ? Math.min(480, Math.max(300, vbW))
    : Math.min(720, Math.max(360, vbW));
  const heightBudget = compact ? 340 : 460;
  const maxW = naturalMax / aspect > heightBudget
    ? Math.max(260, Math.round(heightBudget * aspect))
    : naturalMax;

  svg.style.width = '100%';
  svg.style.maxWidth = `${maxW}px`;

  const innerW = stage.clientWidth > 0 ? Math.max(0, stage.clientWidth - 20) : 0;
  if (innerW > 0 && vbW >= 540 && (Math.min(maxW, innerW) / vbW) < 0.68) {
    const minReadableW = Math.min(vbW, Math.round(vbW * 0.72));
    svg.style.minWidth = `${minReadableW}px`;
    stage.dataset.scrollable = 'true';
  } else {
    svg.style.minWidth = '';
    stage.dataset.scrollable = 'false';
  }
}

export function enhanceSvgStage(stage, {
  compact = false,
  expanded = false,
  zoom = 1,
  getStepIndex = null,
  getSizingOptions = null,
  onStepMetrics = null,
} = {}) {
  const svg = stage?.querySelector('svg');
  if (!stage || !svg) return () => {};

  let disposed = false;
  let rafId = 0;
  let ro = null;

  const sizingOpts = () => (typeof getSizingOptions === 'function' ? getSizingOptions() : { compact, expanded, zoom });
  const currentStep = () => (typeof getStepIndex === 'function' ? getStepIndex() : null);

  const syncStep = () => {
    const idx = currentStep();
    if (idx !== null && idx !== undefined) {
      const metrics = applyWalkthroughStep(stage, idx);
      onStepMetrics?.(metrics);
    }
  };

  const run = (attempt = 0) => {
    if (disposed) return;
    if (!svg.isConnected || stage.clientWidth === 0) {
      if (attempt < 8 && typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(() => run(attempt + 1));
      } else {
        applySvgSizing(stage, svg, sizingOpts());
        syncStep();
      }
      return;
    }
    guardSvgViewBox(svg);
    classifyDataSayOverlaps(svg);
    applySvgSizing(stage, svg, sizingOpts());
    syncStep();
  };

  applySvgSizing(stage, svg, sizingOpts());
  syncStep();
  run(0);

  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => {
      if (disposed) return;
      if (svg.isConnected && stage.clientWidth > 0) {
        if (svg.dataset.dshvVbGuarded !== '1') {
          guardSvgViewBox(svg);
          classifyDataSayOverlaps(svg);
          syncStep();
        }
        applySvgSizing(stage, svg, sizingOpts());
      }
    });
    ro.observe(stage);
  }

  return () => {
    disposed = true;
    if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
    ro?.disconnect();
  };
}

export function attachStagePan(stage) {
  if (!stage) return () => {};
  let dragging = false;
  let startX = 0, startY = 0, originLeft = 0, originTop = 0;

  const onDown = event => {
    if (event.button !== 0 || stage.dataset.zoomed !== 'true') return;
    dragging = true;
    startX = event.clientX;
    startY = event.clientY;
    originLeft = stage.scrollLeft;
    originTop = stage.scrollTop;
    stage.dataset.panning = 'true';
    stage.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };
  const onMove = event => {
    if (!dragging) return;
    stage.scrollLeft = originLeft - (event.clientX - startX);
    stage.scrollTop = originTop - (event.clientY - startY);
  };
  const onEnd = event => {
    if (!dragging) return;
    dragging = false;
    stage.dataset.panning = 'false';
    try { stage.releasePointerCapture?.(event.pointerId); } catch { /* ignore */ }
  };

  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onEnd);
  stage.addEventListener('pointercancel', onEnd);
  return () => {
    stage.removeEventListener('pointerdown', onDown);
    stage.removeEventListener('pointermove', onMove);
    stage.removeEventListener('pointerup', onEnd);
    stage.removeEventListener('pointercancel', onEnd);
  };
}

export function attachDialogLightDismiss(dialog, onDismiss = () => dialog?.close()) {
  if (!dialog) return () => {};
  if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) {
    return () => {};
  }
  const onClick = event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (!inside) onDismiss();
  };
  dialog.addEventListener('click', onClick);
  return () => dialog.removeEventListener('click', onClick);
}
