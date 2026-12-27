// A diagram carries only a few sampled locations and their readouts. The
// browser moves an overlay on the existing picture. No recompile on input.
const active = new WeakMap();
const zoomGroups = new WeakMap();
const NS = 'http://www.w3.org/2000/svg';

export function attachProbe(stage, svg, group) {
  const raw = svg.getAttribute('data-vp');
  if (!raw || raw.length > 8000) return;
  let spec;
  try { spec = JSON.parse(raw); } catch { return; }
  if (!Array.isArray(spec)) return;
  const [label, rows, initial, key, mode] = spec;
  const finite = n => Number.isFinite(n) && Math.abs(n) < 10000;
  const line = v => typeof v === 'string' && v.length <= 120;
  const readout = v => line(v) || (Array.isArray(v) && v.length >= 1 && v.length <= 4 && v.every(line));
  if (typeof label !== 'string' || !label || label.length > 50 || !Array.isArray(rows) || rows.length < 2 || rows.length > 81 ||
      !Number.isInteger(initial) || initial < 0 || initial >= rows.length || typeof key !== 'string' || key.length > 32 ||
      rows.some(r => !Array.isArray(r) || (r.length !== 3 && r.length !== 5) || !finite(r[0]) || !finite(r[1])
        || !readout(r[2]) || !r.slice(3).every(finite))) return;

  if (mode && (!['area', 'radius', 'projection', 'pair', 'pool', 'span', 'pack'].includes(mode) || rows.some(row => row.length !== 5))) return;
  if (mode === 'pool' && rows.some(([, , , l, r], i) =>
    !Number.isInteger(l) || !Number.isInteger(r) || l < 0 || l > i || r < i || r >= rows.length)) return;
  const items = [];
  if (mode === 'pack') {
    if (rows.length > 17 || rows.some(r => !Number.isInteger(r[3]) || r[3] < 0 || r[3] > 255 || r[4] <= 0)) return;
    for (const el of svg.querySelectorAll('g[data-vitem]')) {
      const [idx, weight, height] = el.dataset.vitem.split(' ').map(Number);
      if (items.length >= 8 || !Number.isInteger(idx) || idx < 0 || idx > 7 ||
          !Number.isInteger(weight) || weight < 1 || weight >= rows.length ||
          !finite(height) || height < 5 || height > 100) return;
      items.push({ el, idx, weight, height, transform: el.getAttribute('transform'), opacity: el.getAttribute('opacity') });
    }
  }
  const doc = stage.ownerDocument, host = doc.createElement('div'), caption = doc.createElement('span');
  const slider = doc.createElement('input'), value = doc.createElement('output');
  host.className = 'stg-probe';
  caption.textContent = label;
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(rows.length - 1);
  slider.step = '1';
  slider.setAttribute('aria-label', label);
  host.append(caption, value, slider);
  stage.setAttribute('role', 'group');
  stage.dataset.probe = mode || 'samples';
  stage.append(host);

  const pin = doc.createElementNS(NS, 'g'), guide = doc.createElementNS(NS, 'path');
  const dot = doc.createElementNS(NS, 'circle'), mate = doc.createElementNS(NS, 'circle');
  pin.setAttribute('data-vh', 'probe');
  pin.setAttribute('aria-hidden', 'true');
  pin.setAttribute('pointer-events', 'none');
  guide.setAttribute('fill', 'none');
  const accent = 'var(--d2, var(--accent))', blue = 'var(--r-contains)';
  guide.setAttribute('stroke', blue);
  guide.setAttribute('stroke-dasharray', '3 4');
  guide.setAttribute('stroke-width', '1.5');
  for (const point of [dot, mate]) {
    point.setAttribute('r', '5.6');
    point.setAttribute('fill', accent);
    point.setAttribute('stroke', 'var(--sheet)');
    point.setAttribute('stroke-width', '2');
  }
  pin.append(guide, dot);
  if (mode === 'projection' || mode === 'pair') pin.append(mate);
  const fill = ['area', 'radius', 'projection', 'pool', 'span', 'pack'].includes(mode) ? doc.createElementNS(NS, 'path') : null;
  const base = mode === 'area' && svg.querySelector('[data-vref="shade"]');
  const originals = [...svg.querySelectorAll('[data-vref="original"]')];
  const liveText = [...svg.querySelectorAll('g[data-vread] > text')].map(el =>
    ({ el, index: Number(el.parentElement.dataset.vread), original: el.textContent }));
  const radius = ['radius', 'projection', 'pool', 'pack'].includes(mode) ? doc.createElementNS(NS, 'path') : null;
  if (radius) {
    radius.setAttribute('stroke', mode === 'pool' ? accent : blue);
    radius.setAttribute('stroke-width', '2.8');
    radius.setAttribute('fill', 'none');
    guide.setAttribute('stroke', accent);
    guide.setAttribute('stroke-width', '2');
    pin.prepend(radius);
  }
  if (fill) {
    fill.setAttribute('fill', mode === 'area' || mode === 'radius' ? blue : accent);
    fill.setAttribute('opacity', mode === 'area' ? '0.3' : '0.17');
    fill.setAttribute('stroke', 'none');
    pin.prepend(fill);
    if (base) base.style.visibility = 'hidden';
  }
  if (['radius', 'span', 'pack'].includes(mode)) guide.removeAttribute('stroke-dasharray');
  if (mode === 'span') guide.setAttribute('stroke', 'var(--d3, var(--r-needs))');
  let previous = -1;
  const show = i => {
    if (i === previous || !Number.isInteger(i) || !rows[i]) return;
    previous = i;
    const [x, y, details, x2, y2] = rows[i];
    const lines = [].concat(details);
    const text = mode === 'radius' && lines.length === 4 ? lines[2] : lines.join('  ·  ');
    for (const g of originals) g.style.visibility = i === initial ? '' : 'hidden';
    for (const field of liveText) {
      field.el.textContent = i === initial ? field.original : lines[field.index] ?? field.original;
    }
    slider.value = String(i);
    slider.style.setProperty('--read', `${i / (rows.length - 1) * 100}%`);
    slider.setAttribute('aria-valuetext', text);
    value.textContent = text;
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    if (mate.parentNode && x2 !== undefined) { mate.setAttribute('cx', x2); mate.setAttribute('cy', y2); }
    if (mode === 'pool') {
      const left = rows[x2], right = rows[y2], w = (rows[1][0] - rows[0][0]) / 2 - 2;
      const crest = ([cx, cy]) => `M${cx - w} ${cy}h${2 * w}`;
      radius.setAttribute('d', crest(left) + crest(right));
      guide.setAttribute('d', `M${left[0]} ${y}H${right[0]}`);
      fill.setAttribute('d', `M${x - w} ${y}h${2 * w}V0H${x - w}Z`);
    } else if (mode === 'span') {
      const box = `M${x2} 0V${y}H${y2}V0Z`;
      fill.setAttribute('d', box);
      guide.setAttribute('d', box);
    } else if (mode === 'pack') {
      const width = rows[1][0] - rows[0][0], unit = y2 / (rows.length - 1);
      let used = 0, trace = '';
      for (const { el, idx, weight } of items) {
        const selected = (x2 & (1 << idx)) !== 0;
        el.setAttribute('opacity', +selected);
        if (selected) {
          el.setAttribute('transform', `translate(${used * unit} 0)`);
          used += weight;
        }
      }
      let col = i;
      for (let j = items.length - 1; j >= 0; j--) {
        const { idx, weight, height } = items[j];
        if (!(x2 & (1 << idx)) || col < weight) continue;
        trace += `M${rows[col][0] - width / 2 + 2} ${(idx + 2) * height + 2}h${width - 4}v${height - 4}h${4 - width}Z`;
        col -= weight;
      }
      fill.setAttribute('d', `M${x - width / 2} 0h${width}V${y - 10}h${-width}Z`);
      radius.setAttribute('d', i === initial ? '' : trace);
      guide.setAttribute('d', `M${unit * i} -51v38`);
    } else if (!mode || mode === 'pair' || mode === 'area') {
      guide.setAttribute('d', x2 === undefined ? '' : `M${x} ${y}L${x2} ${y2}`);
    }
    if (mode === 'area') {
      const contour = rows.slice(0, i + 1).map(p => `L${p[0]} ${p[1]}`).join('');
      fill.setAttribute('d', `M${rows[0][0]} ${y2}${contour}V${y2}Z`);
    }
    if (mode === 'radius') {
      const angle = Math.atan2(-y, x);
      const arc = angle ? `M26 0A26 26 0 ${+(angle < 0)} 0 ${26 * Math.cos(angle)} ${-26 * Math.sin(angle)}` : '';
      fill.setAttribute('d', i === initial ? '' : `M0 0H${x}V${y}Z`);
      radius.setAttribute('d', `M0 0L${x} ${y}M0 0H${x}${arc}`);
      guide.setAttribute('d', `M${x} ${y}V0`);
    }
    if (mode === 'projection') {
      radius.setAttribute('d', `M0 0L${x2} ${y2}`);
      guide.setAttribute('d', `M${x2} 0V${y2}H${x}V0`);
      fill.setAttribute('d', `M0 0H${x2}V${y2}Z`);
    }
    if (!pin.parentNode) svg.append(pin);
    if (stage.dataset.scrollable === 'true' && stage.dataset.zoomed !== 'true') {
      const box = svg.viewBox.baseVal;
      const localX = (x - box.x) / box.width * svg.clientWidth;
      if (localX < stage.scrollLeft + 10 || localX > stage.scrollLeft + stage.clientWidth - 10)
        stage.scrollLeft = localX - stage.clientWidth / 2;
    }
  };
  // One scope per mounted card, not per SVG string: identical figures in
  // two lessons must remain independent, even when a lightbox is open.
  const members = (group && zoomGroups.get(group)) || new Set();
  if (group) zoomGroups.set(group, members);
  const source = members.values().next().value;
  const instance = { host, slider, show };
  members.add(instance);
  const display = i => { for (const member of members) member.show(i); };
  // Two views can follow the same observation. Never link unrelated panels
  // just because their labels, point counts or scales happen to match.
  const select = i => {
    display(i);
    if (!key) return;
    for (const member of members) {
      const grid = member.host.closest('.stg-view-grid[data-shared="true"]');
      if (!grid) continue;
      for (const other of grid.querySelectorAll('.stg-probe')) {
        const peer = active.get(other);
        if (other !== member.host && peer?.key === key && peer.size === rows.length) peer.display(i);
      }
    }
  };
  active.set(host, { key, size: rows.length, display });
  slider.addEventListener('input', () => select(slider.valueAsNumber));
  slider.addEventListener('keydown', event => {
    if (/^(?:Arrow|Home|End|Page)/.test(event.key)) event.stopPropagation();
  });
  host.addEventListener('dblclick', event => event.stopPropagation());
  const pick = event => {
    if (event.detail > 1 || stage.dataset.zoomed === 'true' || event.target.closest('[role="button"]')) return;
    const m = svg.getScreenCTM();
    if (!m) return;
    let nearest = -1, distance = 28 * 28;
    function visit(x, y, i) {
      const d = (m.a * x + m.c * y + m.e - event.clientX) ** 2 + (m.b * x + m.d * y + m.f - event.clientY) ** 2;
      if (d < distance) { distance = d; nearest = i; }
    }
    rows.forEach(([x, y, , x2, y2], i) => {
      visit(x, y, i);
      if (mate.parentNode) visit(x2, y2, i);
    });
    if (nearest >= 0) select(nearest);
  };
  svg.addEventListener('click', pick);
  show(source && source.slider.max === slider.max ? source.slider.valueAsNumber : initial);
  return () => {
    members.delete(instance);
    delete stage.dataset.probe;
    active.delete(host);
    svg.removeEventListener('click', pick);
    if (base) base.style.removeProperty('visibility');
    for (const g of originals) g.style.removeProperty('visibility');
    for (const field of liveText) field.el.textContent = field.original;
    for (const { el, transform, opacity } of items) {
      for (const [name, attr] of [['transform', transform], ['opacity', opacity]])
        if (attr === null) el.removeAttribute(name); else el.setAttribute(name, attr);
    }
    pin.remove();
    host.remove();
  };
}
