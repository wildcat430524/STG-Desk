// A diagram carries only a few sampled locations and their readouts. The
// browser moves a single marker. No formula parser or second SVG on input.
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

  if (mode && (!['area', 'radius', 'projection', 'pair'].includes(mode) || rows.some(row => row.length !== 5))) return;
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
  guide.setAttribute('stroke', 'var(--ink-heading)');
  guide.setAttribute('stroke-dasharray', '3 4');
  guide.setAttribute('stroke-width', '1.5');
  for (const point of [dot, mate]) {
    point.setAttribute('r', '5.2');
    point.setAttribute('fill', 'var(--ink-heading)');
    point.setAttribute('stroke', 'var(--sheet)');
    point.setAttribute('stroke-width', '2');
  }
  pin.append(guide, dot);
  if (mode === 'projection' || mode === 'pair') pin.append(mate);
  const fill = mode === 'area' || mode === 'radius' ? doc.createElementNS(NS, 'path') : null;
  const base = mode === 'area' && svg.querySelector('[data-vref="shade"]');
  const originals = [...svg.querySelectorAll('[data-vref="original"]')];
  const liveText = [...svg.querySelectorAll('g[data-vread] > text')].map(el =>
    ({ el, index: Number(el.parentElement.dataset.vread), original: el.textContent }));
  const radius = mode === 'radius' || mode === 'projection' ? doc.createElementNS(NS, 'path') : null;
  if (radius) {
    radius.setAttribute('stroke', 'var(--r-contains)');
    radius.setAttribute('stroke-width', '2.4');
    radius.setAttribute('fill', 'none');
    guide.setAttribute('stroke', 'var(--d2, var(--accent))');
    guide.setAttribute('stroke-width', '2');
    pin.prepend(radius);
  }
  if (fill) {
    fill.setAttribute('fill', 'var(--r-contains)');
    fill.setAttribute('opacity', '0.22');
    fill.setAttribute('stroke', 'none');
    pin.prepend(fill);
    if (base) base.style.visibility = 'hidden';
  }
  const show = i => {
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
    guide.setAttribute('d', x2 === undefined ? '' : `M${x} ${y}L${x2} ${y2}`);
    if (mode === 'area') {
      const contour = rows.slice(0, i + 1).map(p => `L${p[0]} ${p[1]}`).join('');
      fill.setAttribute('d', `M${rows[0][0]} ${y2}${contour}V${y2}Z`);
    }
    if (mode === 'radius') {
      fill.setAttribute('d', `M0 0H${x}V${y}Z`);
      radius.setAttribute('d', `M0 0L${x} ${y}M0 0H${x}`);
      guide.setAttribute('d', `M${x} ${y}V0`);
    }
    if (mode === 'projection') {
      radius.setAttribute('d', `M0 0L${x2} ${y2}`);
      guide.setAttribute('d', `M${x2} 0V${y2}H${x}V0`);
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
    pin.remove();
    host.remove();
  };
}
