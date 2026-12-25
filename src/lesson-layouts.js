import { esc, measureTextWidth, renderMultilineText, wrapText } from './diagram-text.js';

// Data diagrams are intentionally stricter than sketches. Dropping a row,
// rounding a boundary or guessing a missing value can change the lesson.
export const lessonLayouts = ['trace', 'timeline', 'fractions', 'numberline', 'plot', 'venn'];
const series = (a, min, max) => Array.isArray(a) && a.length >= min && a.length <= max;
const scalar = v => Number.isFinite(v) || (typeof v === 'string' && v.trim() && [...v].length <= 64);
const numeric = v => Number.isFinite(v) && Math.abs(v) <= 1e9 && (v === 0 || Math.abs(v) >= 1e-8);
const point = p => series(p, 2, 2) && p.every(numeric);
const words = row => row.map(v => String(v).trim());

export function prepareLesson(spec) {
  const { layout } = spec;
  if (layout === 'plot' && spec.quadratic !== undefined) {
    if (spec.plot != null || spec.data != null || !series(spec.quadratic, 5, 5) || !spec.quadratic.every(numeric)) return null;
    const [a, b, c, left, right] = spec.quadratic;
    if (a === 0 || left >= right) return null;
    const vertex = -b / (2 * a);
    const xs = [left, right];
    if (vertex > left && vertex < right) xs.splice(1, 0, vertex);
    const points = xs.map(x => [x, (a * x + b) * x + c]);
    if (!points.every(p => p.every(Number.isFinite))) return null;
    return { ...spec, rows: points, axes: ['x', 'y'] };
  }
  const rows = spec[layout] ?? spec.data;
  if (!Array.isArray(rows)) return null;
  switch (layout) {
    case 'trace': {
      if (!series(rows, 3, 13) || !series(rows[0], 2, 6)) return null;
      const size = rows[0].length;
      if (!rows.every(r => series(r, size, size) && r.every(scalar))) return null;
      const [columns, ...states] = rows.map(words);
      const changes = states.map((row, i) => row.map((v, j) => i > 0 && v !== states[i - 1][j]));
      // A state table supplies all of its own captions, including unchanged steps.
      const steps = spec.steps ?? states.map((row, i) => {
        const say = row.slice(1).flatMap((v, j) => {
          const k = j + 1;
          if (i && !changes[i][k]) return [];
          return [columns[k] + '  ' + (i ? states[i - 1][k] + ' → ' : '') + v];
        }).join(' · ') || row[0];
        return { label: row[0], say: say.length <= 400 ? say : row[0] };
      });
      return { ...spec, columns, states, changes, steps };
    }
    case 'timeline':
      if (!series(rows, 2, 12) || !rows.every(r => series(r, 2, 3) && r.every(scalar))) return null;
      return { ...spec, rows: rows.map(words) };
    case 'fractions': {
      const parts = point(rows) ? [rows] : rows;
      if (!series(parts, 1, 6) || !parts.every(r => series(r, 2, 3) && Number.isInteger(r[0]) && Number.isInteger(r[1])
        && r[1] > 0 && r[1] <= 24 && r[0] >= 0 && r[0] <= r[1]
        && (r.length === 2 || (scalar(r[2]) && measureTextWidth(r[2], 14) <= 114)))) return null;
      return { ...spec, rows: parts };
    }
    case 'numberline': {
      const intervals = Array.isArray(rows[0]) ? rows : [rows];
      if (!series(intervals, 1, 5) || !intervals.every(r => series(r, 2, 3) && numeric(r[0]) && numeric(r[1])
        && r[0] < r[1] && (r.length === 2 || ['[]', '[)', '(]', '()'].includes(r[2])))) return null;
      return { ...spec, rows: intervals };
    }
    case 'plot':
      if (!series(rows, 2, 48) || !rows.every(point)) return null;
      if (spec.axes != null && !(series(spec.axes, 2, 2) && spec.axes.every(a => scalar(a) && measureTextWidth(a, 13) < 140))) return null;
      return { ...spec, rows };
    case 'venn': {
      if (!series(rows, 2, 2) || !rows.every(r => series(r, 2, 2) && scalar(r[0])
        && series(r[1], 0, 16) && r[1].every(scalar))) return null;
      // Two indistinguishable labels must not imply false membership.
      const values = rows.flatMap(r => r[1]);
      if (new Set(values).size !== new Set(words(values)).size) return null;
      const [a, b] = rows.map(r => new Set(words(r[1])));
      const regions = [[...a].filter(x => !b.has(x)), [...a].filter(x => b.has(x)), [...b].filter(x => !a.has(x))];
      if (regions.some(list => list.length > 6 || list.some(x => measureTextWidth(x, 14) > 78))) return null;
      return { ...spec, names: rows.map(r => String(r[0])), regions };
    }
    default: return null;
  }
}

const ink = 'var(--ink-heading)', muted = 'var(--ink-2)', hair = 'var(--rule-strong)';
const accent = 'var(--accent)', blue = 'var(--r-contains)', teal = 'var(--r-needs)';
const colors = [blue, teal, accent];
const n = v => Math.round(v * 100) / 100;
const svg = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg"><g text-anchor="middle" dominant-baseline="central" fill="${ink}" font-size="14">${body}</g></svg>`;
const path = (d, stroke = hair, width = 1, extra = '') => `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="none"${extra}/>`;
const dot = (x, y, r, stroke, fill = stroke) => `<circle cx="${x}" cy="${y}" r="${r}" stroke="${stroke}" stroke-width="2.2" fill="${fill}"/>`;
const text = (value, x, y, attrs = '') => `<text x="${x}" y="${y}"${attrs}>${esc(value)}</text>`;
const rect = (x, y, w, h, fill, radius = 5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}"/>`;
const mark = (step, focus = false) => step ? ` data-step="${step}${focus ? '-' + step : ''}"` : '';
const page = (i, total, count) => count > 1 ? Math.min(count, Math.floor(i * count / total) + 1) : 0;

function trace({ columns, states, changes }, count) {
  const widths = columns.map((h, j) => Math.max(j && columns.length > 4 ? 50 : 76, Math.min(j === 0 ? 164 : 122,
    26 + Math.max(...[h, ...states.map(row => row[j])].map(v => measureTextWidth(v, 14))))));
  const w = widths.reduce((a, b) => a + b, 0) + 28;
  let y = 10, body = '';
  for (const [i, row] of [columns, ...states].entries()) {
    const lines = row.map((v, j) => wrapText(v, widths[j] - 20, 14, Infinity));
    const h = 24 + Math.max(...lines.map(l => l.length)) * 18;
    const step = i ? page(i - 1, states.length, count) : 0;
    if (i) body += path(`M14 ${y + h}H${w - 14}`, 'var(--rule)');
    body += `<g${mark(step)}>`;
    if (i === 0) body += rect(6, y, w - 12, h, 'var(--paper)');
    else {
      if (step) body += `<g${mark(step, true)}>${rect(6, y, w - 12, h, 'var(--accent-soft)')}${rect(6, y + 5, 4, h - 10, accent, 2)}</g>`;
    }
    let x = 14;
    lines.forEach((l, j) => {
      const changed = i && j && changes[i - 1][j];
      const cx = x + widths[j] / 2;
      if (changed) body += rect(x + 5, y + 5, widths[j] - 10, h - 10, 'var(--r-needs-soft)')
        + path(`M${cx - 10} ${y + h - 6}h20`, teal, 2.5);
      const fill = changed ? 'var(--r-needs-text)' : i === 0 ? muted : ink;
      const weight = !i || changed || !j ? 600 : 400;
      body += l.length === 1
        ? text(l[0], cx, y + h / 2, ` fill="${fill}" font-weight="${weight}"`)
        : renderMultilineText(l, cx, y + h / 2, { fontSize: 14, lineHeight: 18, fill, weight });
      x += widths[j];
    });
    body += '</g>';
    y += h;
  }
  return svg(w, y + 10, body);
}

// Dates are categories, not a continuous time scale. Let long events determine
// each row's height and never re-sort a historical or causal account.
function timeline({ rows }, count) {
  let body = '', y = 8, last;
  rows.forEach(([when, event, detail], i) => {
    const step = page(i, rows.length, count);
    const date = wrapText(when, 92, 13, Infinity);
    const name = wrapText(event, 256, 15, Infinity);
    const note = wrapText(detail, 256, 13, Infinity);
    const cy = y + 18;
    body += `<g${mark(step)}>`;
    if (last) body += path(`M120 ${last + 6}V${cy - 6}`, hair, 2);
    if (step) body += `<g${mark(step, true)}>${dot(120, cy, 10, accent, 'var(--sheet)')}</g>`;
    body += dot(120, cy, 4, i === rows.length - 1 ? teal : blue)
      + renderMultilineText(date, 99, cy + (date.length - 1) * 9, { anchor: 'end', fontSize: 13, lineHeight: 18, fill: muted, weight: 600 })
      + renderMultilineText(name, 142, cy + (name.length - 1) * 10, { anchor: 'start', fontSize: 15, lineHeight: 20, weight: 600, fill: ink })
      + renderMultilineText(note, 142, cy + name.length * 20 + (note.length - 1) * 9 + 2, { anchor: 'start', fontSize: 13, lineHeight: 18, fill: muted })
      + '</g>';
    last = cy;
    y += Math.max(date.length * 18, name.length * 20 + note.length * 18) + 22;
  });
  return svg(412, y, body);
}

function fractions({ rows }, count) {
  const names = Math.max(...rows.map(r => measureTextWidth(r[2] ?? '', 14)));
  const offset = names ? names + 12 : 0;
  const left = offset + 76, width = 288;
  let body = '';
  rows.forEach(([a, b, label], i) => {
    const y = 18 + i * 54, color = colors[i % (names ? 2 : colors.length)];
    const fill = n(width * a / b);
    body += `<g${mark(page(i, rows.length, count))}>`
      + (label == null ? '' : text(label, 12, y + 15, ' text-anchor="start" font-weight="600"'))
      + text(a, offset + 39, y + 4, ' font-weight="600"') + path(`M${offset + 23} ${y + 15}h32`, muted, 1.4) + text(b, offset + 39, y + 27)
      + rect(left, y, width, 30, 'var(--paper)', 0);
    if (a) body += rect(left, y, fill, 30, color, 0);
    let divisions = '', bright = '';
    for (let j = 1; j < b; j++) {
      const line = `M${n(left + width * j / b)} ${y}v30`;
      if (j < a) bright += line;
      else divisions += line;
    }
    body += path(`M${left} ${y}h${width}v30H${left}z`, color, 1.3);
    if (divisions) body += path(divisions, muted, 1.1);
    if (bright) body += path(bright, 'var(--sheet)', 1.4);
    body += `</g>`;
  });
  return svg(offset + 384, 54 * rows.length + 12, body);
}

// Use a bounded integer tick index. Repeated addition can stall for large
// offsets with tiny ranges, or accumulate visible decimal error near zero.
function scale(values, start, end, target) {
  const low = Math.min(...values), high = Math.max(...values);
  const span = high - low || Math.abs(low) || 1;
  const step0 = span / target;
  const unit = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].find(v => v * unit >= step0) * unit;
  const first = Math.floor(low / step) - (low === high ? 2 : 0);
  const last = Math.ceil(high / step) + (low === high ? 2 : 0);
  if (![first, last].every(Number.isSafeInteger) || last - first > 12 || last <= first) return null;
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
  if (ticks.some((v, i) => (i && v <= ticks[i - 1]) || !Number.isFinite(v))) return null;
  const at = v => n(start + (v - ticks[0]) / (ticks.at(-1) - ticks[0]) * (end - start));
  return { ticks, at };
}

function numberline({ rows }, count) {
  const x = scale(rows.flatMap(r => r.slice(0, 2)), 42, 382, 5);
  if (!x || rows.some(([a, b]) => x.at(b) - x.at(a) < 16)) return null;
  const axis = 60 * rows.length + 14;
  let body = path(`M20 ${axis}H404l-6 -4m6 4l-6 4`, muted, 1.6);
  for (const value of x.ticks) {
    if (measureTextWidth(value, 13) + 6 > Math.min(78, 340 / (x.ticks.length - 1))) return null;
    const cx = x.at(value);
    body += path(`M${cx} ${axis - 5}v10`, muted, 1.4) + text(value, cx, axis + 19, ' font-size="13"');
  }
  rows.forEach(([a, b, ends = '[]'], i) => {
    const y = 42 + i * 60, color = colors[i % colors.length];
    const left = x.at(a), right = x.at(b);
    const label = `${ends[0]}${a}, ${b}${ends[1]}`;
    const margin = measureTextWidth(label, 14) / 2 + 10;
    const cx = Math.min(424 - margin, Math.max(margin, (left + right) / 2));
    body += `<g${mark(page(i, rows.length, count))}>`
      + path(`M${left} ${y}V${axis - 6}M${right} ${y}V${axis - 6}`, hair, 1, ' stroke-dasharray="3 5"')
      + path(`M${left} ${y}H${right}`, color, 4)
      + dot(left, y, 5.5, color, ends[0] === '[' ? color : 'var(--sheet)')
      + dot(right, y, 5.5, color, ends[1] === ']' ? color : 'var(--sheet)')
      + text(label, cx, y - 22, ' font-weight="600" paint-order="stroke" stroke="var(--sheet)" stroke-width="5"') + '</g>';
  });
  return svg(424, axis + 40, body);
}

function plot({ rows, axes = ['x', 'y'], scatter, quadratic }, count) {
  const x = scale(rows.map(r => r[0]), 70, 410, 5);
  const y = scale(rows.map(r => r[1]), 231, 44, 4);
  if (!x || !y) return null;
  let body = text(axes[1], 70, 18, ' text-anchor="start" font-weight="600"')
    + text(axes[0], 410, 277, ' text-anchor="end" font-weight="600"');
  for (const v of x.ticks) {
    if (measureTextWidth(v, 13) + 8 > Math.min(68, 340 / (x.ticks.length - 1))) return null;
    body += path(`M${x.at(v)} 44V231`, v === 0 ? muted : hair, v === 0 ? 1.5 : 1)
      + text(v, x.at(v), 250, ' font-size="13"');
  }
  for (const v of y.ticks) {
    if (measureTextWidth(v, 13) > 54) return null;
    body += path(`M70 ${y.at(v)}H410`, v === 0 ? muted : hair, v === 0 ? 1.5 : 1)
      + text(v, 58, y.at(v), ' text-anchor="end" font-size="13"');
  }
  const points = rows.map(([a, b]) => [x.at(a), y.at(b)]);
  if (quadratic) {
    // An affine transform preserves a quadratic Bézier. Its control point
    // lies at the intersection of the two endpoint tangents, not on the curve.
    const [a, b, c, left, right] = quadratic;
    const mid = (left + right) / 2;
    const control = 2 * ((a * mid + b) * mid + c) - (rows[0][1] + rows.at(-1)[1]) / 2;
    body += path(`M${points[0].join(' ')}Q${x.at(mid)} ${y.at(control)} ${points.at(-1).join(' ')}`, blue, 2.6);
    if (points.length === 3) {
      const [vx, vy] = points[1];
      body += path(`M${vx} 44V231`, teal, 1.6, ' stroke-dasharray="4 5"');
    }
  }
  // Label small, separated series directly. The original value (including
  // its sign) matters when convergence is faster than the grid spacing.
  const separated = !scatter && points.length <= 8 && points.every(([cx], i) =>
    points.every(([other], j) => i === j || Math.abs(cx - other) >= 58));
  let marks = '';
  points.forEach(([cx, cy], i) => {
    const step = page(i, points.length, count);
    if (i && !scatter && !quadratic) body += path(`M${points[i - 1].join(' ')}L${cx} ${cy}`, blue, 2.6, mark(step));
    const vertex = quadratic && points.length === 3 && i === 1;
    const label = vertex ? `(${rows[i][0]}, ${rows[i][1]})` : String(rows[i][1]);
    marks += `<g${mark(step)}>` + dot(cx, cy, vertex ? 4 : 3, vertex ? accent : blue);
    if (separated && (!quadratic || vertex) && measureTextWidth(label, 13) <= 49) {
      const below = cy < 59 || (cy < 215 && rows[i][1] < 0);
      const tx = Math.max(92, Math.min(410, cx));
      marks += text(label, tx, cy + (below ? 20 : -20),
        ' font-size="13" font-weight="600" paint-order="stroke" stroke="var(--sheet)" stroke-width="5"');
    }
    marks += '</g>';
    if (step) marks += `<g${mark(step, true)}>${dot(cx, cy, 6, accent, 'none')}</g>`;
  });
  return svg(450, 296, body + marks);
}

function venn({ names, regions }, count) {
  if (names.some(name => measureTextWidth(name, 14) > 180)) return null;
  const circles = [blue, teal].map((color, i) => {
    const cx = 136 + i * 116;
    return `<circle cx="${cx}" cy="160" r="116" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity=".08"/>`
      + text(names[i], 95 + 198 * i, 20, ' font-weight="600"');
  }).join('');
  const words = regions.map((values, i) => {
    const lines = values.length ? values : ['∅'];
    return `<g${mark(page(i, 3, count))}>` + renderMultilineText(lines, 78 + 116 * i, 160,
      { fontSize: 14, lineHeight: 20, weight: i === 1 ? 650 : 500, fill: values.length ? ink : muted }) + '</g>';
  }).join('');
  return svg(388, 294, circles + words);
}

export function compileLesson(spec, stepCount) {
  return ({ trace, timeline, fractions, numberline, plot, venn })[spec.layout](spec, stepCount);
}
