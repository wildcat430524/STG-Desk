import { i18n } from './i18n.js';
import { attachRelations, attachSequenceNotes } from './visual-relations.js';
import { attachProbe } from './diagram-engine.js';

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
  // Most generated figures already include breathing room on every side.
  // One aggregate measurement can prove that the per-element guard below
  // cannot change the viewBox (stroke padding is capped at six units).
  if (typeof svg.getBBox === 'function') {
    let box;
    try { box = svg.getBBox(); } catch { /* use transformed element bounds */ }
    if (box && box.width > 0 && box.height > 0) {
      const left = box.x - vb[0], right = vb[0] + vb[2] - box.x - box.width;
      if (Math.min(left, right, box.y - vb[1], vb[1] + vb[3] - box.y - box.height) >= 8 &&
          Math.min(left, right) - 14 <= vb[2] * 0.08) {
        svg.dataset.dshvOrigVb = vb.join(' ');
        svg.dataset.dshvVbGuarded = '1';
        return false;
      }
    }
  }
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
  const changed = stage.dataset.page !== String(page);
  stage.dataset.page = String(page);
  svg.querySelectorAll('[data-step]').forEach(el => {
    el.classList.toggle('dshv-off', !isStepVisible(el.getAttribute('data-step'), stepIndex));
  });
  const sayNodes = svg.querySelectorAll('[data-say]');
  let hasCurrentSay = false;
  const narration = [];
  sayNodes.forEach(el => {
    const n = Number.parseInt(el.getAttribute('data-say'), 10);
    if (!Number.isFinite(n)) return;
    if (n === page && !el.parentElement.closest('.dshv-off')) {
      hasCurrentSay = true;
      narration.push(el.textContent);
    }
    const isFuture = page < n;
    const isNow = page === n;
    const isPast = page > n;
    const overlapAtRaw = el.dataset.dshvOverlapAt;
    // Before geometry is measured, hide past say nodes to guarantee zero overlap on frame 1.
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
  if (changed) {
    stage.dispatchEvent(new Event('dshv-step'));
    followStep(stage, svg);
  }
  return { hasAnySay: sayNodes.length > 0, hasCurrentSay, embeddedText: narration.join(' ') };
}

function followStep(stage, svg) {
  if (stage.dataset.scrollable !== 'true' || stage.dataset.zoomed === 'true' || !stage.dataset.page) return;
  const targets = [...svg.querySelectorAll('[data-step]')].filter(el =>
    parseInt(el.getAttribute('data-step'), 10) === Number(stage.dataset.page) && !el.closest('.dshv-off')
  );
  if (!targets.length) return;
  const boxes = targets.map(el => el.getBoundingClientRect());
  const { left, right } = stage.getBoundingClientRect();
  const start = Math.min(...boxes.map(b => b.left));
  const end = Math.max(...boxes.map(b => b.right));
  if (start < left + 6 || end > right - 6) {
    stage.scrollLeft += end - start > right - left - 12 ? start - left - 10 : (start + end - left - right) / 2;
  }
}

/**
 * Aspect-ratio & container-aware sizing for inline stages and zoomable lightboxes.
 */
export function applySvgSizing(stage, svg, { compact = false, expanded = false, zoom = 1 } = {}) {
  if (!stage || !svg) return;
  const view = svg.ownerDocument?.defaultView;
  const style = view?.getComputedStyle(stage);
  const innerW = stage.clientWidth - (parseFloat(style?.paddingLeft) || 0) - (parseFloat(style?.paddingRight) || 0);
  if (!expanded && svg.dataset.vw && svg.dataset.dshvVbGuarded && innerW > 0) {
    const full = svg.dataset.dshvFull || svg.getAttribute('viewBox');
    const box = full.trim().split(/[\s,]+/).map(Number);
    const splitAt = Number(svg.dataset.vw);
    const stacked = splitAt >= 150 && splitAt < box[2] && innerW < box[2] * 0.88;
    svg.dataset.dshvFull = full;
    stage.dataset.stacked = String(stacked);
    if (stacked) box[2] = splitAt;
    svg.setAttribute('viewBox', stacked ? box.join(' ') : full);
  }
  const vb = parseViewBox(svg);
  if (!vb) return;
  const [, , vbW, vbH] = vb;
  const aspect = vbW / vbH;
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

  const hasText = svg.querySelector('text') !== null;
  // Give compact illustrations the same readable labels as larger plots.
  const scale = vbW < 320 && vbH < 340 ? (compact ? 1.31 : 1.4) : (compact ? 1.16 : 1.24);
  const naturalMax = Math.min(compact ? 760 : 900, Math.round(vbW * scale));
  const heightBudget = compact ? 370 : 520;
  // Keep text near its designed size when a tall diagram has enough room.
  const textFloor = vbH < 750 && hasText ? vbW : 0;
  const maxW = Math.min(naturalMax, Math.max(260, textFloor, Math.round(heightBudget * aspect)));

  svg.style.width = '100%';
  svg.style.maxWidth = `${maxW}px`;

  const minReadable = Math.round(vbW * 0.86);
  const wide = innerW > 0 && innerW < minReadable - 20 && hasText;
  // Readouts remain full-sized below the plot. Keep the whole motion
  // visible by default, with the same manual text-size override as before.
  const fitByDefault = svg.hasAttribute('data-vp') && (stage.dataset.probe === 'projection' || innerW >= vbW * 0.66)
    || svg.hasAttribute('data-vplate') && innerW >= vbW * 0.57;
  const fitting = stage.dataset.fit === undefined ? fitByDefault : stage.dataset.fit === 'true';
  const scroll = wide && !fitting;
  if (wide) {
    const button = stage.querySelector('.dshv-fit');
    const text = fitting ? i18n.t('visual.enlargeText') : i18n.t('visual.fit');
    if (button && button.textContent !== text) button.textContent = text;
  }
  const newlyScrollable = scroll && stage.dataset.scrollable !== 'true';
  stage.dataset.wide = String(wide);
  stage.dataset.scrollable = String(scroll);
  svg.style.minWidth = scroll ? `${minReadable}px` : '';
  if (newlyScrollable) followStep(stage, svg);
}

/**
 * Full post-mount enhancement pipeline with disconnected-mount safety (for Tiptap
 * node views that are built before ProseMirror appends them to the document) and
 * ResizeObserver responsiveness. Returns a cleanup function.
 */
export function enhanceSvgStage(stage, {
  compact = false,
  expanded = false,
  zoom = 1,
  getStepIndex = null,
  getSizingOptions = null,
  onStepMetrics = null,
  probeGroup = null,
} = {}) {
  const svg = stage?.querySelector('svg');
  if (!stage || !svg) return () => {};

  let disposed = false;
  let rafId = 0;
  let ro = null;

  const sizingOpts = () => (typeof getSizingOptions === 'function' ? getSizingOptions() : { compact, expanded, zoom });
  const currentStep = () => (typeof getStepIndex === 'function' ? getStepIndex() : null);
  const detachRelations = attachRelations(stage, svg);
  const detachNotes = !sizingOpts().expanded && attachSequenceNotes(stage, svg);
  const detachProbe = attachProbe(stage, svg, probeGroup);

  const fit = stage.ownerDocument.createElement('button');
  fit.type = 'button';
  fit.className = 'dshv-fit';
  fit.textContent = i18n.t('visual.fit');
  fit.addEventListener('click', () => {
    stage.dataset.fit = stage.dataset.scrollable;
    applySvgSizing(stage, svg, sizingOpts());
  });
  if (!sizingOpts().expanded) {
    stage.setAttribute('role', 'group');
    stage.append(fit);
  }

  const syncStep = () => {
    const idx = currentStep();
    if (idx !== null && idx !== undefined) {
      const metrics = applyWalkthroughStep(stage, idx);
      onStepMetrics?.(metrics);
    }
  };

  // Measure a connected card once, before mutating its width. The
  // observer also fires when only the height of a caption changes.
  let measuredWidth = 0;
  const run = (attempt = 0) => {
    if (disposed) return;
    const width = svg.isConnected ? stage.clientWidth : 0;
    if (!width) {
      if (attempt === 0) {
        // Desk and document node views are built off-DOM. Set a width
        // cap now so the first connected paint won't resize the page.
        applySvgSizing(stage, svg, sizingOpts());
        syncStep();
      }
      if (attempt < 8 && typeof requestAnimationFrame === 'function')
        rafId = requestAnimationFrame(() => run(attempt + 1));
      return;
    }
    const guarded = svg.dataset.dshvVbGuarded === '1';
    if (guarded && measuredWidth === width) return;
    measuredWidth = width;
    if (!guarded) {
      guardSvgViewBox(svg);
      classifyDataSayOverlaps(svg);
    }
    applySvgSizing(stage, svg, sizingOpts());
    if (!guarded || attempt === 0) syncStep();
  };
  run();

  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => {
      if (!disposed && svg.isConnected && stage.clientWidth) run();
    });
    ro.observe(stage);
  }

  return () => {
    disposed = true;
    detachRelations?.();
    detachProbe?.();
    if (detachNotes) detachNotes();
    fit.remove();
    if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
    ro?.disconnect();
  };
}

/**
 * Enable drag-to-pan on a scrollable lightbox stage when zoomed in (`data-zoomed="true"`).
 */
export function attachStagePan(stage) {
  if (!stage) return () => {};
  let dragging = false;
  let startX = 0, startY = 0, originLeft = 0, originTop = 0;

  const onDown = event => {
    if (event.button !== 0 || stage.dataset.zoomed !== 'true' || event.target.closest('button,[role=button]')) return;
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
