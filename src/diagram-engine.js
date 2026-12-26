/**
 * Door to the computed-diagram engine in ./diagram/.
 *
 * The engine is a script of its own: nothing of it is fetched or parsed until
 * a lesson contains a diagram the classic layouts do not draw. Callers stay
 * synchronous. While the script is on its way a visual resolves to a `pending`
 * card, and `onDiagramEngine` tells the page when it can be drawn.
 */
const ATTEMPTS = 2;
const listeners = new Set();
let engine = null, arriving = null, failures = 0, revision = 0, repaints = false, translator = zh => zh;

/** The loaded engine, or null. */
export const diagramEngine = () => engine;
/** Changes whenever a visual may resolve differently than before: another engine, another language. */
export const diagramEngineRevision = () => revision + translator('zh', 'en');
/** The language of the words the engine adds to a picture. */
export const diagramEngineLanguage = () => translator('zh', 'en');

/** Bookmarks can be the first diagram opened. Load their readout control
 * with the drawing code, leaving ordinary text and static SVG pages alone. */
export function attachProbe(stage, svg, group) {
  if (!svg.hasAttribute('data-vp')) return;
  if (engine) return engine.attachProbe(stage, svg, group);
  let disposed = false, detach;
  loadDiagramEngine().then(module => {
    if (!disposed && svg.parentNode === stage) detach = module?.attachProbe(stage, svg, group);
  });
  return () => { disposed = true; detach?.(); };
}

export function onDiagramEngine(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Pages that repaint cards call this once; elsewhere nothing is ever left pending. */
export function repaintWithDiagramEngine(on = true) { repaints = on; revision++; }
export const diagramEngineExpected = () => repaints && !engine && failures < ATTEMPTS;

export function setDiagramEngineTranslator(fn) {
  translator = fn;
  engine?.setDiagramTranslator(fn);
}

/** Tell every page to look at its visuals again. */
export function redrawDiagrams() {
  revision++;
  for (const listener of [...listeners]) listener();
}

/** Fetch the engine once. Resolves to it, or to null when this host cannot deliver it. */
export function loadDiagramEngine() {
  if (engine || failures >= ATTEMPTS) return Promise.resolve(engine);
  arriving ||= import('./diagram/index.js').then(module => {
    engine = module;
    engine.setDiagramTranslator(translator);
  }, () => { failures++; }).then(() => {
    arriving = null;
    redrawDiagrams();
    return engine;
  });
  return arriving;
}
