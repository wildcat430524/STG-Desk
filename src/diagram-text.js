export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Repeated labels, ticks and line-break trials use the same small alphabet.
// Keep units in a fixed table instead of testing three regexes per character
// or storing student text in an unbounded cache.
const widths = new Float64Array(128).fill(0.56);
widths[32] = 0.34;
for (let i = 65; i <= 90; i++) widths[i] = 0.68;
for (const c of 'MWmw@#%&') widths[c.charCodeAt(0)] = 0.9;
for (const c of "il1.,:;!|'`()[]") widths[c.charCodeAt(0)] = 0.36;

/** Estimate rendered pixel width of mixed CJK + ASCII string at `fontSize`. */
export function measureTextWidth(text, fontSize = 13) {
  let units = 0;
  const raw = String(text ?? '');
  for (let i = 0; i < raw.length; i++) {
    const code = raw.codePointAt(i);
    units += code < 128 ? widths[code] : code >= 0x2e80 ? 1.04 : 0.56;
    if (code > 0xffff) i++;
  }
  return Math.ceil(units * fontSize);
}

/** Wrap mixed CJK/Latin text cleanly into at most `maxLines` lines within `maxWidth`. */
// Chinese has no spaces, so the browser's own dictionary says where a word ends:
// a label breaks as 浏览器|渲染页面, not as 浏览|器渲染页面.
let words;
const seen = new Map();
function tokensOf(raw) {
  if (words === undefined) {
    try { words = typeof Intl === 'object' && Intl.Segmenter ? new Intl.Segmenter('zh', { granularity: 'word' }) : null; } catch { words = null; }
  }
  if (!/[\u2e80-\uffef]{3}/.test(raw) || raw.length > 400 || !words) return raw.match(/[（《「『“‘([]*(?:[A-Za-z0-9_./:+-]+|\s+|.)[，。、；：！？）》」』”’…,;!?)\]%]*/gu) || [];
  let out = seen.get(raw);
  if (out) return out;
  out = [];
  let open = '';
  for (const { segment } of words.segment(raw)) {
    const last = out[out.length - 1];
    // Punctuation stays with its word, and so does a number with what it counts.
    if (/^[（《「『“‘([]$/.test(segment)) open += segment;
    else if (last !== undefined && !open && (/^[，。、；：！？）》」』”’…,;!?)\]%℃°·]+$/.test(segment) || /[A-Za-z0-9_./:+-]$/.test(last) && /^[A-Za-z0-9_./:+-]/.test(segment)
      || /(?:^|[^A-Za-z])\d$/.test(last) && /^[\u2e80-\uffef]$/.test(segment) || last === '第')) out[out.length - 1] += segment;
    else { out.push(open + segment); open = ''; }
  }
  if (open) out.push(open);
  if (seen.size > 600) seen.clear();
  seen.set(raw, out);
  return out;
}

// Greedy line breaking: words and numbers stay together, and closing punctuation
// stays with the word before it, so no line starts with a comma.
function greedyLines(raw, maxWidth, fontSize) {
  const lines = [];
  let line = '';
  const tokens = tokensOf(raw);
  for (const tok of tokens) {
    const candidate = line ? line + tok : tok.trimStart();
    if (!candidate) continue;
    if (measureTextWidth(candidate, fontSize) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line.trim()) lines.push(line.trim());
    line = tok.trimStart();
    // Long identifiers also occur *after* a short introductory word.
    if (measureTextWidth(line, fontSize) > maxWidth) {
      let chunk = '';
      for (const ch of line) {
        if (chunk && measureTextWidth(chunk + ch, fontSize) > maxWidth) {
          lines.push(chunk);
          chunk = '';
        }
        chunk += ch;
      }
      line = chunk;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

// Even out wrapped lines (like CSS text-wrap: balance): the narrowest width
// that needs no extra line, so a label never ends on a lone character.
function balanceLines(raw, lines, maxWidth, fontSize) {
  let lo = measureTextWidth(raw, fontSize) / lines.length;
  let hi = maxWidth;
  let best = lines;
  for (let i = 0; i < 8 && hi - lo > 1; i++) {
    const mid = (lo + hi) / 2;
    const trial = greedyLines(raw, mid, fontSize);
    if (trial.length <= lines.length) {
      best = trial;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}

export function wrapText(text, maxWidth, fontSize = 12, maxLines = 3) {
  const raw = String(text ?? '').trim().replace(/\s+/g, ' ');
  if (!raw) return [];
  if (measureTextWidth(raw, fontSize) <= maxWidth) return [raw];
  const lines = greedyLines(raw, maxWidth, fontSize);
  if (lines.length <= maxLines) return lines.length > 1 ? balanceLines(raw, lines, maxWidth, fontSize) : lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > 1 && measureTextWidth(`${last}…`, fontSize) > maxWidth) {
    last = Array.from(last).slice(0, -1).join('');
  }
  kept[maxLines - 1] = `${last.trimEnd()}…`;
  return kept;
}

export function renderMultilineText(lines, x, centerY, { fontSize = 12.5, lineHeight = 16.5, fill = 'var(--ink)', weight = '', anchor = 'middle', struck = false } = {}) {
  if (!lines.length) return '';
  const totalH = (lines.length - 1) * lineHeight;
  const firstY = Math.round((centerY - totalH / 2) * 10) / 10;
  const attrs = [
    `x="${x}"`,
    `y="${firstY}"`,
    `font-size="${fontSize}"`,
    weight ? `font-weight="${weight}"` : '',
    `fill="${fill}"`,
    `text-anchor="${anchor}"`,
    'dominant-baseline="central"',
    struck ? 'text-decoration="line-through"' : '',
  ].filter(Boolean).join(' ');
  if (lines.length === 1) return `<text ${attrs}>${esc(lines[0])}</text>`;
  const tspans = lines.map((l, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : lineHeight}">${esc(l)}</tspan>`).join('');
  return `<text ${attrs}>${tspans}</text>`;
}
