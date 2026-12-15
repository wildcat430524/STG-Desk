const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

const MODELS_REL = '.stg-desk/mental-models.json';
const MAX_MODELS = 200;
const MODELS_LIMIT = 4 * 1024 * 1024;
const MAX_SVG_BYTES = 20_000;
const VALID_KINDS = new Set(['draw', 'walkthrough', 'retell']);

const FORBIDDEN_TAG = /<\s*\/?\s*(?:script|style|image|foreignobject|a|iframe|object|embed|link|meta|handler|animate|set|animatetransform|animatemotion|discard)\b/i;
const EVENT_ATTR = /\bon[a-z]{2,}\s*=/i;
const DANGEROUS_PROTOCOL = /(?:javascript|vbscript|data)\s*:/i;
const EXTERNAL_HREF = /\b(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const URL_REF = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
const VIEWBOX_ATTR = /\bviewBox\s*=\s*(?:"([^"]*)"|'([^']*)')/i;
const DATA_STEP_ATTR = /\bdata-step\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const DATA_SAY_ATTR = /\bdata-say\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

const queues = new Map();
function serialized(key, task) {
  const prev = queues.get(key) || Promise.resolve();
  const next = prev.catch(() => {}).then(task);
  queues.set(key, next);
  next.finally(() => { if (queues.get(key) === next) queues.delete(key); }).catch(() => {});
  return next;
}

function parseStepRange(raw) {
  const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(String(raw ?? ''));
  if (!match) return null;
  const start = Number(match[1]);
  const end = match[2] != null ? Number(match[2]) : null;
  if (!Number.isSafeInteger(start) || start < 1) return null;
  if (end !== null && (!Number.isSafeInteger(end) || end < start)) return null;
  return { start, end };
}

function validateSafeSvg(raw, { maxBytes = MAX_SVG_BYTES, maxSteps = null } = {}) {
  if (typeof raw !== 'string') return { ok: false, reason: 'SVG must be a string' };
  const svg = raw.trim();
  if (!svg || Buffer.byteLength(svg, 'utf8') > maxBytes || svg.length > maxBytes) {
    return { ok: false, reason: 'SVG is empty or exceeds size limit' };
  }
  if (!/^<svg[\s>]/i.test(svg) || !/<\/svg>\s*$/i.test(svg)) {
    return { ok: false, reason: 'SVG must be wrapped in a single <svg>…</svg>' };
  }
  if (svg.includes('-->')) return { ok: false, reason: 'SVG cannot contain comment terminators' };
  if (FORBIDDEN_TAG.test(svg)) return { ok: false, reason: 'SVG contains forbidden elements' };
  if (EVENT_ATTR.test(svg)) return { ok: false, reason: 'SVG cannot contain event handlers' };
  if (DANGEROUS_PROTOCOL.test(svg)) return { ok: false, reason: 'SVG cannot contain script/data URIs' };

  for (const match of svg.matchAll(EXTERNAL_HREF)) {
    const value = (match[1] ?? match[2] ?? '').trim();
    if (!value.startsWith('#')) return { ok: false, reason: 'SVG href must reference a local #id' };
  }
  for (const match of svg.matchAll(URL_REF)) {
    const value = (match[2] ?? '').trim();
    if (!value.startsWith('#')) return { ok: false, reason: 'SVG url() must reference a local #id' };
  }

  const vbMatch = VIEWBOX_ATTR.exec(svg);
  if (!vbMatch) return { ok: false, reason: 'SVG is missing a viewBox' };
  const nums = (vbMatch[1] ?? vbMatch[2] ?? '').trim().split(/[\s,]+/).map(Number);
  if (nums.length !== 4 || nums.some(n => !Number.isFinite(n)) || nums[2] <= 0 || nums[3] <= 0 || nums[2] > 2400 || nums[3] > 2400) {
    return { ok: false, reason: 'SVG viewBox dimensions are invalid' };
  }

  const stepMarks = [];
  for (const match of svg.matchAll(DATA_STEP_ATTR)) {
    const rawMark = match[1] ?? match[2] ?? '';
    const parsed = parseStepRange(rawMark);
    if (!parsed) return { ok: false, reason: `Invalid data-step: ${rawMark}` };
    if (maxSteps !== null && (parsed.start > maxSteps || (parsed.end !== null && parsed.end > maxSteps))) {
      return { ok: false, reason: `data-step exceeds steps count: ${rawMark}` };
    }
    stepMarks.push(parsed);
  }

  let hasSay = false;
  for (const match of svg.matchAll(DATA_SAY_ATTR)) {
    const num = Number((match[1] ?? match[2] ?? '').trim());
    if (!Number.isSafeInteger(num) || num < 1 || (maxSteps !== null && num > maxSteps)) {
      return { ok: false, reason: `Invalid data-say: ${match[1] ?? match[2]}` };
    }
    hasSay = true;
  }

  return { ok: true, svg, width: nums[2], height: nums[3], stepMarks, hasSay };
}

function cleanText(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
}

function optionalText(value, max) {
  if (value === undefined || value === null || value === '') return '';
  if (!cleanText(value, max)) return null;
  return value.trim();
}

function modelIdFor(kind, title, svg) {
  // Same fingerprint as dsh-stg. Different diagrams can have identical titles.
  return `mm-${crypto.createHash('sha256').update(`${kind}\0${title}\0${svg}`).digest('hex').slice(0, 24)}`;
}

function normalizeModel(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid mental model payload');
  const kind = VALID_KINDS.has(raw.kind) ? raw.kind : 'draw';
  if (!cleanText(raw.title, 120) || !cleanText(raw.summary, 600)) throw new Error('Model title and summary are required');
  const alt = optionalText(raw.alt, 300);
  const takeaway = optionalText(raw.takeaway, 320);
  const courseId = optionalText(raw.courseId, 512);
  const courseTitle = optionalText(raw.courseTitle, 160);
  const sourcePath = optionalText(raw.sourcePath, 512);
  if ([alt, takeaway, courseId, courseTitle, sourcePath].some(v => v === null)) throw new Error('Invalid model metadata');
  for (const ref of [courseId,sourcePath]) {
    if (ref && (ref.split(/[\\/]/).includes('..') || path.isAbsolute(ref) || /^[a-z]+:/i.test(ref))) throw new Error('Invalid model path');
  }

  let steps;
  if (kind === 'walkthrough') {
    if (!Array.isArray(raw.steps) || raw.steps.length < 2 || raw.steps.length > 12) throw new Error('Walkthrough model requires 2..12 steps');
    steps = raw.steps.map(step => {
      if (!step || typeof step !== 'object' || Array.isArray(step)) throw new Error('Invalid walkthrough step');
      const say = optionalText(step.say, 400);
      const label = optionalText(step.label, 80);
      const detail = optionalText(step.detail, 400);
      if (say === null || label === null || detail === null || (!say && !detail)) throw new Error('Invalid walkthrough step text');
      return { ...(label ? { label } : {}), ...(say ? { say } : {}), ...(detail ? { detail } : {}) };
    });
  }

  const checked = validateSafeSvg(raw.svg, { maxSteps: steps ? steps.length : null });
  if (!checked.ok) throw new Error(`Invalid model SVG: ${checked.reason}`);

  const title = raw.title.trim();
  const id = modelIdFor(kind, title, checked.svg);
  const createdAt = typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt))
    ? raw.createdAt
    : new Date().toISOString();

  return {
    id,
    kind,
    title,
    summary: raw.summary.trim(),
    ...(alt ? { alt } : {}),
    ...(takeaway ? { takeaway } : {}),
    svg: checked.svg,
    ...(steps ? { steps } : {}),
    ...(courseId ? { courseId } : {}),
    ...(courseTitle ? { courseTitle } : {}),
    ...(sourcePath ? { sourcePath } : {}),
    createdAt,
  };
}

async function safeMetaPaths(root) {
  if (!root || typeof root !== 'string') throw new Error('Workspace root is required');
  const realRoot = await fs.realpath(root);
  const metaDir = path.join(realRoot, '.stg-desk');
  const filePath = path.join(realRoot, MODELS_REL);
  try {
    const stat = await fs.lstat(metaDir);
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error('Internal .stg-desk directory cannot be a symlink');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  try {
    const stat = await fs.lstat(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) throw new Error('Mental models file cannot be a symlink');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return { realRoot, metaDir, filePath };
}

async function atomicWrite(filePath, content) {
  const tmp = `${filePath}.${crypto.randomUUID()}.tmp`;
  try {
    await fs.writeFile(tmp, content, 'utf8');
    await fs.rename(tmp, filePath);
  } finally {
    await fs.unlink(tmp).catch(() => {});
  }
}

async function readMentalModels(root, { forWrite = false } = {}) {
  const { filePath } = await safeMetaPaths(root);
  let raw;
  try {
    raw = await fs.readFile(filePath, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return { items: [] };
    throw err;
  }
  if (Buffer.byteLength(raw, 'utf8') > MODELS_LIMIT) throw new Error('Mental models file exceeds size limit');
  const parsed = JSON.parse(raw);
  if (parsed?.schema !== 1 || !Array.isArray(parsed.items)) throw new Error('Invalid model library');
  const items = [];
  for (const row of parsed.items) {
    // Show the readable cards, but never overwrite a library we cannot fully read.
    try { items.push(normalizeModel(row)); } catch (error) { if (forWrite) throw error; }
  }
  items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return { items };
}

async function saveMentalModel(root, rawModel) {
  const item = normalizeModel(rawModel);
  const { realRoot, metaDir, filePath } = await safeMetaPaths(root);
  return serialized(filePath, async () => {
    const current = await readMentalModels(realRoot, { forWrite: true });
    const rest = current.items.filter(existing => existing.id !== item.id);
    const items = [item, ...rest].slice(0, MAX_MODELS);
    const payload = `${JSON.stringify({ schema: 1, items }, null, 2)}\n`;
    if (Buffer.byteLength(payload, 'utf8') > MODELS_LIMIT) throw new Error('Mental models library is full');
    await fs.mkdir(metaDir, { recursive: true });
    await atomicWrite(filePath, payload);
    return { item, items };
  });
}

async function deleteMentalModel(root, id) {
  if (typeof id !== 'string' || !/^mm-[a-f0-9]{24}$/.test(id)) throw new Error('Invalid mental model id');
  const { realRoot, metaDir, filePath } = await safeMetaPaths(root);
  return serialized(filePath, async () => {
    const current = await readMentalModels(realRoot, { forWrite: true });
    const items = current.items.filter(existing => existing.id !== id);
    if (items.length === current.items.length) return { removed: false, items };
    await fs.mkdir(metaDir, { recursive: true });
    await atomicWrite(filePath, `${JSON.stringify({ schema: 1, items }, null, 2)}\n`);
    return { removed: true, items };
  });
}

module.exports = {
  MODELS_REL,
  validateSafeSvg,
  parseStepRange,
  readMentalModels,
  saveMentalModel,
  deleteMentalModel,
};
