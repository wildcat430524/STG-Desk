import { measureTextWidth } from './diagram-text.js';
import { diagramEngine } from './diagram-engine.js';

/** Colours of the things a table compares, in the order the diagrams use. */
const TONES = ['info', 'accent', 'teal', 'warn', 'ok'];
/** The colour each column wears; what the tutor chose wins. */
export const columnTones = columns =>
  columns.map((col, i) => col.tone || (columns.length <= TONES.length && !columns.some(c => c.tone) ? TONES[i] : ''));

/** The widths at which a table can change over to lines; the style sheet has a rule for each. */
export const COMPARE_FITS = Object.freeze([340, 400, 480, 560, 640, 740]);
/** Below which width a comparison is told line by line. Short words may stand side by side much longer than sentences. */
export function compareFit({ columns, rows }) {
  const most = columns.length > 2 ? 740 : 480;
  const room = texts => {
    const widest = Math.max(...texts.map(text => measureTextWidth(text || '', 13.5)));
    return Math.max(48, widest / (widest > 330 ? 3 : widest > 165 ? 2 : 1)) + 26;
  };
  // The value columns share three quarters of the width evenly, the first column has the rest.
  const values = Math.max(...columns.map((col, i) => room([col.label, ...rows.map(row => row.values[i])])));
  const need = Math.max(values * columns.length / 0.76, room(rows.map(row => row.aspect)) / 0.24);
  return COMPARE_FITS.find(width => width >= need && width < most) || most;
}

/** Small drawings for the headings of a table, as path data, once the engine is there; null when too few words have one. */
export const headingPictures = columns => diagramEngine()?.pictogramPaths?.(columns.map(col => col.label)) || null;

const widthOf = svg => Number(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)/.exec(svg || '')?.[1]) || 0;

/** Use the real width of each panel. A small key or table can sit next to
 * a wider plot without making the larger picture unreadable. */
export function viewBasis(v) {
  return `${Math.max(226, Math.ceil(widthOf(v.svg) * 0.88) + 24)}px`;
}

/** DOM counterpart of the conversation's two-view grid. Each child retains
 * its own safe SVG, keyboard handling, zoom, bookmark and disposal. */
export function mountViewGrid(figure, data, mount) {
  const grid = figure.ownerDocument.createElement('div');
  grid.className = 'stg-view-grid';
  grid.dataset.shared = String(data.shared);
  data.panels.forEach((panel, i) => {
    const cell = figure.ownerDocument.createElement('div');
    cell.style.flexBasis = viewBasis(panel);
    grid.append(cell);
    mount(cell, panel, i);
  });
  figure.append(grid);
}
/** Two pictures stand side by side where both can be read whole, otherwise one above the other. */
export function pairColumns({ yours, corrected }) {
  const widest = Math.max(widthOf(yours?.svg), widthOf(corrected?.svg));
  return `repeat(auto-fit,minmax(min(100%,${Math.ceil(Math.max(238, widest * 0.86) + 32)}px),1fr))`;
}
