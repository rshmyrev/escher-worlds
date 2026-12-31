/* The parts of the page about the techniques that a visitor can move. Without this script their still pictures stay. */
const PAPER = [244, 238, 224], INK = [27, 23, 22], RED = '#d3402f', BLUE = '#3f74b5';
const { PI, abs, sin, cos, sqrt, hypot, min, max, round, floor } = Math;
const clip = (x, low, high) => min(max(x, low), high);
const rgb = c => `rgb(${c.map(round).join()})`;
const said = (number, digits) => number.toLocaleString(document.documentElement.lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const filled = (words, values) => words.replace(/\{(\w+)\}/g, (_, key) => values[key]);

/* Frames made beforehand: a palm pulled to its outline, a stitch that becomes a house, a walk round the house */
for (const walk of document.querySelectorAll('.walk')) {
  const picture = walk.querySelector('img'), range = walk.querySelector('input'), value = walk.querySelector('output');
  const frame = i => picture.dataset.frames + String(i).padStart(2, '0') + '.jpg';
  const values = value && Object.entries(JSON.parse(value.dataset.values)); // for every frame, as decimals
  const show = () => {
    picture.src = frame(range.value);
    if (!value) return;
    const now = values.map(([name, all]) => [name, said(+all[range.value], (all[range.value].split('.')[1] ?? '').length)]);
    value.textContent = range.ariaValueText = filled(value.dataset.said, Object.fromEntries(now));
  };
  for (const part of walk.querySelectorAll('[hidden]')) part.hidden = false;
  range.addEventListener('input', show);
  if (value) show();
  near(walk, () => { walk.frames = Array.from({ length: +range.max + 1 }, (_, i) => Object.assign(new Image(), { src: frame(i) })); });
}

function near(element, start) {
  new IntersectionObserver((seen, watcher) => {
    if (!seen.some(entry => entry.isIntersecting)) return;
    watcher.disconnect();
    start();
  }, { rootMargin: '600px' }).observe(element);
}

const plays = { fingers, wall, ball };
for (const play of document.querySelectorAll('.play')) {
  near(play, () => {
    for (const part of play.querySelectorAll('[hidden]')) part.hidden = false;
    plays[play.dataset.play](play, play.querySelector('.stage'), name => play.querySelector(`[name=${name}]`));
  });
}

function canvasIn(stage, shape, draw) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', stage.dataset.label);
  stage.replaceChildren(canvas);
  let asked = 0;
  const again = () => { asked ||= requestAnimationFrame(() => { asked = 0; if (canvas.width) draw(pen, canvas.width, canvas.height); }); };
  new ResizeObserver(() => {
    const wide = round(stage.clientWidth * min(devicePixelRatio, 2));
    Object.assign(canvas, { width: wide, height: round(wide / shape) });
    again();
  }).observe(stage);
  return [canvas, again];
}

/* Vice Versa: one line between light and dark fingers. The dark hand is always the light one after half a turn about
   (0, 3.5); only when h(x) + h(-x) = 1 do the two outlines meet. */
function fingers(play, stage, control) {
  const REACH = { 0: 1.95, 2: 2.75, 4: 3.05, 6: 2.6 }, KNOTS = [-2, -1.3, -0.65, 0.65, 1.3, 2], FINGER = 4;
  let wave = 0.030; // 0: straight sides
  const base = x => 0.5 - 0.062 * x - wave * sin(2.3 * x);
  let moved = 2; // the point moved last
  const added = Object.fromEntries(KNOTS.map(x => [x, 0]));
  const points = () => [[-3.6, added[-2]], ...KNOTS.slice(0, 3).map(x => [x, added[x]]), [0, 0], ...KNOTS.slice(3).map(x => [x, added[x]]), [3.6, added[2]]];

  function curve(x, p) { // a smooth line through the points that never swings beyond them, so a point moves only its surroundings
    const i = clip(p.findIndex(q => q[0] > x) - 1, 0, p.length - 2);
    const rise = j => (p[j + 1][1] - p[j][1]) / (p[j + 1][0] - p[j][0]);
    const slope = j => {
      if (j <= 0 || j >= p.length - 1) return 0;
      const before = rise(j - 1), after = rise(j);
      return before * after > 0 ? 2 * before * after / (before + after) : 0;
    };
    const [x0, y0] = p[i], [x1, y1] = p[i + 1], w = x1 - x0, t = (x - x0) / w;
    return y0 * (1 + 2 * t) * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) + w * (slope(i) * t * (1 - t) ** 2 - slope(i + 1) * t * t * (1 - t));
  }
  const tip = y => { y = (y % 8 + 8) % 8; return y % 2 ? -REACH[(15 - y) % 8] : REACH[y]; };
  function outline(h) { // down the sheet, round the tip of every finger
    const line = [];
    for (let low = -4; low < 12; low++) {
      const x0 = tip(low), x1 = tip(low + 1), even = low % 2 === 0;
      for (let i = 0; i < 90; i++) {
        const x = x0 + (x1 - x0) * (1 - cos(i / 90 * PI)) / 2; // more points at the tips
        let y = even ? low + h(x) : low + 1 - h(x);
        for (const [end, middle] of [[x0, low], [x1, low + 1]])
          if (abs(x - end) < 0.62) y = middle + (y - middle) * sqrt(max(0, 1 - (1 - abs(x - end) / 0.62) ** 2.3));
        line.push([x, y]);
      }
    }
    return line;
  }

  const SVG = 'http://www.w3.org/2000/svg';
  const make = (name, attributes, parent) => {
    const element = document.createElementNS(SVG, name);
    for (const key in attributes) element.setAttribute(key, attributes[key]);
    return parent.appendChild(element);
  };
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '-5 -0.55 10 8.1');
  stage.replaceChildren(svg);
  const cut = make('path', {}, make('clipPath', { id: 'light-hand' }, svg));
  make('rect', { x: -3.6, y: -0.5, width: 7.2, height: 8, fill: BLUE }, svg);
  const dark = make('path', { fill: rgb(INK) }, svg), light = make('path', { fill: rgb(PAPER) }, svg);
  const both = make('path', { fill: RED, 'clip-path': 'url(#light-hand)' }, svg);
  make('circle', { cx: 0, cy: 3.5, r: 0.09, fill: BLUE, stroke: 'white', 'stroke-width': 0.03 }, svg);
  const handles = KNOTS.map(x => {
    const handle = make('g', { class: 'handle', tabindex: 0, role: 'slider', 'aria-label': `h(${said(x, 2)})`, 'aria-valuemin': 0.2, 'aria-valuemax': 0.8 }, svg);
    make('circle', { r: 0.38, fill: 'transparent' }, handle);
    make('circle', { r: 0.14, fill: RED, stroke: 'white', 'stroke-width': 0.04 }, handle);
    const put = h => {
      moved = x;
      added[x] = clip(h, 0.2, 0.8) - base(x);
      if (control('keep').checked) added[-x] = -added[x];
      draw();
    };
    const under = event => { // the half width that the pointer shows
      const box = svg.getBoundingClientRect();
      return (event.clientY - box.top) / box.height * 8.1 - 0.55 - FINGER;
    };
    let held = 0;
    handle.addEventListener('pointerdown', event => {
      if (event.button) return;
      held = base(x) + added[x] - under(event);
      handle.setPointerCapture(event.pointerId);
      event.preventDefault();
      handle.focus({ preventScroll: true });
    });
    handle.addEventListener('touchstart', event => event.preventDefault(), { passive: false });
    handle.addEventListener('pointermove', event => {
      if (!handle.hasPointerCapture(event.pointerId)) return;
      put(under(event) + held);
    });
    handle.addEventListener('keydown', event => {
      const step = { ArrowUp: -0.02, ArrowDown: 0.02 }[event.key];
      if (!step) return;
      event.preventDefault();
      put(base(x) + added[x] + step);
    });
    return handle;
  });

  function draw() {
    const p = points(), h = x => base(x) + curve(x, p);
    const line = outline(h), turned = line.map(([x, y]) => [-x, 7 - y]);
    const area = (points, edge) => `M${edge} -9L${points.map(q => q.map(c => c.toFixed(3)).join(' ')).join('L')}L${edge} 16Z`;
    const lightArea = area(line, -6), darkArea = area(turned.reverse(), 6);
    cut.setAttribute('d', lightArea);
    light.setAttribute('d', lightArea);
    for (const path of [dark, both]) path.setAttribute('d', darkArea);
    KNOTS.forEach((x, i) => {
      handles[i].setAttribute('transform', `translate(${x} ${FINGER + h(x)})`);
      handles[i].setAttribute('aria-valuenow', h(x).toFixed(2));
    });
    const sums = Array.from({ length: 200 }, (_, i) => h(i / 80) + h(-i / 80));
    const found = [['overlap', RED, max(...sums) > 1.005], ['gap', BLUE, min(...sums) < 0.995]].filter(([, , there]) => there);
    play.querySelector('output').replaceChildren(...found.length ? found.map(([name, colour]) => {
      const line = document.createElement('span');
      line.className = 'key';
      line.style.setProperty('--colour', colour);
      line.textContent = play.dataset[name];
      return line;
    }) : [play.dataset.met]);
  }
  control('keep').addEventListener('change', event => {
    if (event.target.checked) for (const x of KNOTS) if (x * moved > 0) added[-x] = -added[x];
    draw();
  });
  for (const [name, size] of [['reset', 0.030], ['straight', 0]]) control(name).addEventListener('click', () => {
    wave = size;
    for (const x of KNOTS) added[x] = 0;
    control('keep').checked = true;
    draw();
  });
  draw();
}

/* The Border: the wall of border/shape.py, turned by hand, and a runner who needs two laps of the line */
function wall(play, stage, control) {
  const R = 11, HALF = 2.1, THICK = 0.4, PARTS = 168, START = 1.5 * PI, FULL = 4 * PI;
  const EDGES = [-2.1, -1.68, -1.26, -0.84, -0.42, -0.2, 0.2, 0.42, 0.84, 1.26, 1.68, 2.1];
  const SUN = [-0.45, -0.55, 0.7];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let around = -PI / 2, above = 38 * PI / 180, turn = 95 * PI / 180, gone = 0, running = !still, seen = false, last = 0;

  const twist = a => {
    const t = clip((a - PI) / turn, -1, 1), s = (t + 1) / 2;
    return [PI * (s ** 3 * (10 - 15 * s + 6 * s * s) - 1), HALF + cos(t * PI / 2) ** 2];
  };
  const place = (a, v, n) => {
    const [f, middle] = twist(a), r = R + v * sin(f) + n * cos(f);
    return [r * cos(a), r * sin(a), middle + v * cos(f) - n * sin(f)];
  };
  // How far along the line, from the painter, this place of the wall lies: the second lap runs on the other face
  const along = (a, n) => n > 0 ? (a >= START ? a - START : FULL - START + a) : 2 * PI - START + a;

  let blocks, length;
  function build() {
    blocks = [];
    const add = (corners, out, look) => blocks.push({ corners, out, ...look });
    const outward = (a, v, n) => { const p = place(a, v, n), q = place(a, v * 1.01, n * 1.01), o = place(a, 0, 0); return n ? minus(place(a, 0, n), o) : minus(q, p); };
    for (let i = 0; i < PARTS; i++) {
      const a = i / PARTS * 2 * PI, b = (i + 1) / PARTS * 2 * PI, middle = (a + b) / 2;
      const ring = (v, n) => [[a, v[0], n[0]], [b, v[0], n[0]], [b, v[1], n[1]], [a, v[1], n[1]]].map(q => place(...q));
      for (const n of [THICK, -THICK]) {
        for (let k = 0; k + 1 < EDGES.length; k++) {
          const v = [EDGES[k], EDGES[k + 1]], row = floor(abs(v[0] + v[1]) / 2 / 0.42), stone = floor((i + row % 2) / 2);
          const grain = abs(sin(stone * 12.9898 + (row + (v[0] > 0 ? 40 : 0)) * 78.233) * 43758.5453) % 1;
          add(ring(v, [n, n]), outward(middle, 0, n), { grain, painted: k === 5 ? along(middle, n) : null, end: (i + row) % 2 === 1, bed: k !== 4 && k !== 5 && k !== 6 });
        }
      }
      for (const v of [HALF, -HALF]) {
        const out = minus(place(middle, v, 0), place(middle, 0, 0));
        add(ring([v, v], [THICK, -THICK]), out, { grain: 0.5, bed: true });
        if (i % 4 < 2 && out[2] / HALF > 0.75) { // battlements, wherever the edge looks up
          const top = v * 1.3, side = d => minus(place(d > 0 ? b : a, v, 0), place(d > 0 ? a : b, v, 0));
          add(ring([top, top], [THICK, -THICK]), out, { grain: 1, ends: i % 4 });
          for (const n of [THICK, -THICK]) add(ring([v, top], [n, n]), outward(middle, 0, n), { grain: 0.6, ends: i % 4 });
          if (i % 4 === 0) add([[a, v, THICK], [a, top, THICK], [a, top, -THICK], [a, v, -THICK]].map(q => place(...q)), side(-1), { grain: 0.4, bed: true });
          if (i % 4 === 1) add([[b, v, THICK], [b, top, THICK], [b, top, -THICK], [b, v, -THICK]].map(q => place(...q)), side(1), { grain: 0.4, bed: true });
        }
      }
    }
    for (const block of blocks) {
      const [p, q, , s] = block.corners;
      const normal = cross(minus(q, p), minus(s, p)), size = hypot(...normal) || 1;
      block.normal = normal.map(c => c / size * (dot(normal, block.out) < 0 ? -1 : 1));
      block.middle = [0, 1, 2].map(k => block.corners.reduce((sum, c) => sum + c[k], 0) / 4);
      const light = clip(0.42 + 0.58 * dot(block.normal, SUN), 0.16, 1) * (0.86 + 0.14 * block.grain);
      block.colour = rgb(PAPER.map((c, k) => INK[k] + (c - INK[k]) * light));
    }
    length = 0;
    for (let i = 0; i < 2000; i++) length += 2 * hypot(...minus(place((i + 1) / 2000 * 2 * PI, 0, 0), place(i / 2000 * 2 * PI, 0, 0)));
  }

  const [canvas, again] = canvasIn(stage, 1.42, (pen, wide, high) => {
    const eye = [cos(above) * cos(around), cos(above) * sin(around), sin(above)];
    const right = [-sin(around), cos(around), 0], up = [-sin(above) * cos(around), -sin(above) * sin(around), cos(above)];
    const scale = min(wide / 29, high / (27.5 * sin(above) + 5.5 * cos(above))), middle = [0, 0, 1.6];
    const flat = p => { const q = minus(p, middle); return [wide / 2 + dot(q, right) * scale, high / 2 - dot(q, up) * scale]; };
    const path = points => { pen.beginPath(); points.forEach((p, i) => pen[i ? 'lineTo' : 'moveTo'](...p)); };
    pen.clearRect(0, 0, wide, high);
    pen.fillStyle = 'rgba(27, 23, 22, .13)';
    pen.beginPath();
    for (const r of [R + 1.1, R - 1.1]) for (let i = 0; i <= 90; i++) pen[i ? 'lineTo' : 'moveTo'](...flat([r * cos(i / 45 * PI), r * sin(i / 45 * PI), 0]));
    pen.fill('evenodd');

    const at = (START + gone) % (2 * PI), face = gone < 2 * PI - START || gone >= FULL - START ? 1 : -1;
    const runner = place(at, 0, face * (THICK + 0.5));
    const shown = blocks.filter(block => dot(block.normal, eye) > 0).map(block => [dot(block.middle, eye), block]);
    shown.push([dot(runner, eye) + 0.3, null]);
    shown.sort((one, other) => one[0] - other[0]);
    pen.lineJoin = 'round';
    for (const [, block] of shown) {
      if (!block) {
        pen.beginPath();
        pen.arc(...flat(runner), 0.55 * scale, 0, 2 * PI);
        pen.fillStyle = RED;
        pen.fill();
        pen.lineWidth = 0.12 * scale;
        pen.strokeStyle = rgb(PAPER);
        pen.stroke();
        continue;
      }
      const corners = block.corners.map(flat);
      path(corners);
      pen.closePath();
      pen.fillStyle = pen.strokeStyle = block.painted == null ? block.colour : block.painted < gone ? RED : rgb(INK);
      pen.lineWidth = 1;
      pen.fill();
      pen.stroke();
      pen.strokeStyle = 'rgba(27, 23, 22, .62)';
      pen.lineWidth = 0.05 * scale;
      if (block.bed) { path([corners[0], corners[1]]); pen.stroke(); path([corners[3], corners[2]]); pen.stroke(); }
      if (block.ends != null) { // the outline of a battlement two parts long
        const sides = [[0, 1], [3, 2], block.ends ? [1, 2] : [0, 3]];
        for (const [p, q] of sides) { path([corners[p], corners[q]]); pen.stroke(); }
      }
      if (block.end && block.painted == null) { path([corners[1], corners[2]]); pen.stroke(); }
    }
    play.querySelector('output').textContent = filled(play.dataset.said, { lap: gone < 2 * PI ? 1 : 2, metres: said(gone / FULL * length, 0), all: said(length, 0) });
  });

  const step = now => {
    if (!running || !seen) { last = 0; return; }
    if (last) gone = (gone + min(now - last, 60) / 18000 * FULL) % FULL;
    last = now;
    again();
    requestAnimationFrame(step);
  };
  const go = control('go'), label = () => { go.textContent = running ? go.dataset.stop : go.dataset.start; };
  go.addEventListener('click', () => { running = !running; label(); requestAnimationFrame(step); });
  new IntersectionObserver(([entry]) => { if (seen !== entry.isIntersecting) { seen = entry.isIntersecting; requestAnimationFrame(step); } }).observe(canvas);

  const range = control('turn'), shown = play.querySelector('.turn');
  const twisted = () => { turn = range.value / 2 * PI / 180; shown.textContent = range.ariaValueText = `${range.value}°`; build(); again(); };
  range.addEventListener('input', twisted);

  const look = (dx, dy) => { around -= dx; above = clip(above + dy, 0.06, PI / 2); again(); };
  dragged(canvas, 'pan-y', (dx, dy) => look(dx * 0.008, dy * 0.008));
  arrows(canvas, (dx, dy) => look(dx * 0.1, dy * 0.1));
  control('reset').addEventListener('click', () => { gone = 0; around = -PI / 2; above = 38 * PI / 180; range.value = range.defaultValue; twisted(); });
  label();
  twisted();
}

/* The engraver: `lines` of studio/engrave.py on a ball, for every pixel anew */
function ball(play, stage, control) {
  const light = [-0.5, 0.6, 0.65].map(c => c / hypot(0.5, 0.6, 0.65)); // to the right, to the viewer, up
  const lines = (u, ink, pixels) => {
    const away = abs(u - round(u));
    return clip((ink / 2 - away) * pixels + 0.5, 0, 1) * clip(ink * pixels, 0, 1);
  };
  const [canvas, again] = canvasIn(stage, 1, (pen, wide) => {
    const picture = pen.createImageData(wide, wide), data = picture.data, radius = wide * 0.46;
    const density = +control('density').value, tilt = control('tilt').value * PI / 180, crossed = control('crossed').checked;
    const first = [0.5 * sin(tilt), -0.866 * sin(tilt), cos(tilt)], second = [-0.458, 0.458, 0.763];
    const cut = (m, x, deep, z, ink) => { // planes across the direction m; `pixels` from how fast u changes on the sheet
      const u = (m[0] * x + m[1] * deep + m[2] * z) * density;
      return lines(u, ink, radius / density / max(hypot(m[0] - m[1] * x / deep, m[2] - m[1] * z / deep), 0.02));
    };
    for (let j = 0, i = 0; j < wide; j++) {
      for (let k = 0; k < wide; k++, i += 4) {
        const x = (k + 0.5 - wide / 2) / radius, z = -(j + 0.5 - wide / 2) / radius, far = hypot(x, z);
        let ink = clip(1.4 - abs(far - 1) * radius / (wide / 640), 0, 1);
        if (far < 0.9995) {
          const deep = sqrt(1 - far * far);
          const tone = clip(0.12 + 0.88 * max(0, x * light[0] + deep * light[1] + z * light[2]), 0, 1), dark = clip(1.02 - tone ** 0.8, 0, 1);
          ink = max(ink, cut(first, x, deep, z, clip(dark * 1.05, 0, 0.86)));
          if (crossed && dark > 0.42) ink = max(ink, cut(second, x, deep, z, clip((dark - 0.42) * 1.3, 0, 0.8)));
        }
        for (let c = 0; c < 3; c++) data[i + c] = PAPER[c] + (INK[c] - PAPER[c]) * ink;
        data[i + 3] = 255;
      }
    }
    pen.putImageData(picture, 0, 0);
    pen.beginPath();
    pen.arc(wide / 2 + light[0] * radius, wide / 2 - light[2] * radius, wide * 0.02, 0, 2 * PI);
    pen.fillStyle = RED;
    pen.fill();
    pen.lineWidth = wide * 0.005;
    pen.strokeStyle = 'white';
    pen.stroke();
  });
  const shine = (x, z) => {
    const far = max(1, hypot(x, z) / 0.97);
    light[0] = x / far;
    light[2] = z / far;
    light[1] = sqrt(max(0, 1 - light[0] ** 2 - light[2] ** 2));
    again();
  };
  const spot = event => {
    const box = canvas.getBoundingClientRect(), radius = box.width * 0.46;
    return [(event.clientX - box.left - box.width / 2) / radius, -(event.clientY - box.top - box.height / 2) / radius];
  };
  // A finger that starts away from the red point scrolls the page
  const caught = event => { const [x, z] = spot(event); return hypot(x - light[0], z - light[2]) < 0.25; };
  canvas.addEventListener('click', event => shine(...spot(event)));
  canvas.addEventListener('touchstart', event => { if (caught(event.touches[0])) event.preventDefault(); }, { passive: false });
  dragged(canvas, 'pan-y', (dx, dy, event) => shine(...spot(event)), event => event.pointerType === 'mouse' || caught(event));
  arrows(canvas, (dx, dy) => shine(light[0] + dx * 0.08, light[2] - dy * 0.08));
  for (const name of ['tilt', 'density', 'crossed']) control(name).addEventListener('input', again);
}

function dragged(element, touch, move, starts = () => true) {
  let from = null;
  element.style.touchAction = touch;
  element.addEventListener('pointerdown', event => {
    if (event.button || !starts(event)) return;
    from = [event.clientX, event.clientY];
    element.setPointerCapture(event.pointerId);
  });
  element.addEventListener('pointermove', event => {
    if (!from) return;
    move(event.clientX - from[0], event.clientY - from[1], event);
    from = [event.clientX, event.clientY];
  });
  for (const end of ['pointerup', 'pointercancel']) element.addEventListener(end, () => { from = null; });
}

function arrows(element, move) {
  element.addEventListener('keydown', event => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!way) return;
    event.preventDefault();
    move(...way);
  });
}

function dot(p, q) { return p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; }
function minus(p, q) { return [p[0] - q[0], p[1] - q[1], p[2] - q[2]]; }
function cross(p, q) { return [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; }
