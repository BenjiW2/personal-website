/* Karting debrief: draws every number, table and chart from karting-data.js. No libraries. */
(function () {
  window.KARTING_SITE = true;
  var data = window.KARTING_DATA || {}, draws = {}, started = false, width = window.innerWidth, timer;
  function run(name) {
    document.querySelectorAll('[data-draw="' + name + '"]').forEach(function (node) {
      try { draws[name](node); } catch (e) { console.error(e); }
    });
  }
  function all() { Object.keys(draws).forEach(run); }
  window.addEventListener('resize', function () {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    clearTimeout(timer);
    timer = setTimeout(all, 120);
  });
  var dash = {
    colors: ['var(--accent)'],
    data: function (id) { return data[id] ? { status: 'ok', data: data[id] } : { status: 'missing', data: [] }; },
    draw: function (name, fn) { if (fn) { draws[name] = fn; if (started) run(name); } else run(name); },
  };

  // Race debrief: every number is read from a dataset and drawn here. No libraries.
  const US = '6';
  const SITE = !!window.KARTING_SITE;                           // the standalone copy labels line ends instead of using a legend
  const ORDER = ['6', '18', '21', '11', '20', '10'];            // fixed colour slot per kart
  const NAME = { 6: 'Lance Stroll WCFC', 18: 'Noel Track Limits', 21: 'The Tinsel Tossers', 11: 'Sleigh My Name', 20: 'The Snow Jobs', 10: 'CHRIStmas' };
  const SVG = 'http://www.w3.org/2000/svg';
  const colour = (kart) => dash.colors[ORDER.indexOf(String(kart))] || 'var(--rd-chart-muted)';
  const fmt = (v, k) => {
    if (v == null || v === '') return '—';
    if (typeof v !== 'number') return String(v);
    const dp = k == null || k === '' ? null : +k;
    return (v === 0 ? 0 : v).toLocaleString('en-GB', dp == null ? {} : { minimumFractionDigits: dp, maximumFractionDigits: dp });
  };
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const svgEl = (tag, attrs, text) => {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach((k) => n.setAttribute(k, attrs[k]));
    if (text != null) n.textContent = text;
    return n;
  };
  const fail = (box, src) => { box.textContent = src.status === 'error' ? 'This part failed to load.' : '—'; };
  const scale = (d0, d1, r0, r1) => {
    const f = (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);
    f.invert = (p) => d0 + ((p - r0) / (r1 - r0 || 1)) * (d1 - d0);
    return f;
  };
  const ticksFor = (lo, hi, n) => {
    const raw = (hi - lo) / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    const step = (m >= 7.07 ? 10 : m >= 3.16 ? 5 : m >= 1.41 ? 2 : 1) * p, out = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
    return out;
  };
  const pathOf = (pts, X, Y, ok) => {
    let d = '', pen = false;
    pts.forEach((p) => {
      if (ok && !ok(p)) { pen = false; return; }
      d += (pen ? 'L' : 'M') + X(p).toFixed(1) + ',' + Y(p).toFixed(1);
      pen = true;
    });
    return d;
  };
  const nearest = (arr, key, v) => arr.reduce((a, b) => (Math.abs(key(b) - v) < Math.abs(key(a) - v) ? b : a));
  const pointerX = (ev, svg, W) => { const r = svg.getBoundingClientRect(); return ((ev.clientX - r.left) / (r.width || 1)) * W; };
  const hover = (svg, move, leave) => {
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerdown', move);
    svg.addEventListener('pointerleave', leave);
  };
  const frame = (W, H, label) => svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': label });
  const add = (parent, tag, attrs, text) => parent.appendChild(svgEl(tag, attrs, text));

  // Legend keys and the highlight colour take the same slot as the lines.
  document.querySelectorAll('.rd-key[data-kart]').forEach((k) => { k.style.borderTopColor = colour(k.dataset.kart); });
  document.querySelectorAll('.rd-table').forEach((t) => { t.style.setProperty('--rd-us', colour(US)); });

  // A single value from one row of a dataset, found by its number or by a column's value.
  dash.draw('v', (node) => {
    const src = dash.data(node.dataset.source);
    if (src.status !== 'ok') { node.textContent = '—'; return; }
    const w = node.dataset.where;
    let row = src.data[+node.dataset.row || 0];
    if (w) {
      const i = w.indexOf('='), col = decodeURIComponent(w.slice(0, i)), val = decodeURIComponent(w.slice(i + 1));
      row = src.data.find((r) => String(r[col]) === val);
    }
    node.textContent = row ? fmt(row[node.dataset.field], node.dataset.fmt) : '—';
  });

  // Tables: one row per record, cells in the order of the header.
  function table(name, id, key, cols, keep) {
    dash.draw(name, (body) => {
      const src = dash.data(id);
      if (src.status !== 'ok') {
        const td = el('td', 'rd-l rd-msg', src.status === 'loading' ? '' : src.status === 'error' ? 'This table failed to load.' : '—');
        td.colSpan = cols.length;
        const tr = el('tr'); tr.append(td);
        body.replaceChildren(tr);
        return;
      }
      body.replaceChildren(...(keep ? src.data.filter((r) => keep(r, body)) : src.data).map((r) => {
        const tr = el('tr', !keep && String(r.kart) === US ? 'rd-us' : '');
        tr.dataset.key = [].concat(key).map((k) => encodeURIComponent(String(r[k]))).join(',');
        cols.forEach(([field, f, cls]) => tr.append(el('td', cls || '', fmt(r[field], f))));
        return tr;
      }));
    });
  }
  table('results-rows', 'results', 'kart', [['pos'], ['kart'], ['team', null, 'rd-l rd-wrap'], ['laps'], ['laps_behind', 1], ['clean_lap_s', 2], ['stops'], ['stop_time_s']]);
  table('driver-rows', 'drivers', 'driver', [['driver', null, 'rd-l'], ['race_typical_s', 2], ['off_quickest_s', 2], ['pace_cost_s'], ['incident_s', 1], ['race_best_s', 2], ['practice_best_s', 2], ['laps'], ['minutes', 1], ['stints']]);
  table('stint-rows', 'stints', 'id', [['driver', null, 'rd-l'], ['stint'], ['typical_lap_s', 2], ['best5_s', 2], ['best_lap_s', 2], ['near_typical_pct'], ['late_minus_early_s', 2], ['incident_s', 1], ['laps'], ['pace_rank']], (r) => String(r.kart) === US);
  table('stintlaps', 'laps', ['kart', 'lap'], [['lap'], ['lap_s', 3], ['lost_s', 2], ['kind', null, 'rd-l']], (r, body) => String(r.kart) === US && String(r.stint) === body.dataset.stint);
  table('special-rows', 'special', 'order', [['order'], ['team', null, 'rd-l rd-wrap'], ['taken_on', null, 'rd-l rd-wrap'], ['loss_per_rival_s', 1], ['window_s'], ['start_min', 1], ['rivals_slowed']]);
  table('whatif-rows', 'whatif', 'n', [['scenario', null, 'rd-l rd-wrap'], ['seconds'], ['laps', 1], ['effect', null, 'rd-l rd-wrap']]);
  table('run-rows', 'runs', 'id', [['driver', null, 'rd-l'], ['step', null, 'rd-l rd-wrap'], ['change_s', 2], ['verdict', null, 'rd-l rd-wrap'], ['chance_pct', 1], ['before_s', 2], ['typical_s', 2]], (r) => r.change_s != null);
  table('third-rows', 'stints', 'id', [['driver', null, 'rd-l'], ['stint'], ['late_minus_early_s', 2], ['trend_verdict', null, 'rd-l rd-wrap'], ['trend_chance_pct', 1], ['third1_s', 2], ['third2_s', 2], ['third3_s', 2]], (r) => String(r.kart) === US);

  // The figures on a stint card: one labelled value per row of the facts dataset.
  dash.draw('stintfacts', (box) => {
    const F = dash.data('facts');
    if (F.status !== 'ok') { box.replaceChildren(); return; }
    box.replaceChildren(...F.data.filter((d) => String(d.stint) === box.dataset.stint).map((d) => {
      const wrap = el('div'), dd = el('dd'), num = el('span', '', fmt(d.value, d.dp));
      num.dataset.source = 'facts';
      num.dataset.field = 'value';
      num.dataset.where = 'id=' + d.id;
      dd.append(num, d.unit === '%' ? '%' : d.unit ? ' ' + d.unit : '');
      if (d.detail) dd.append(' ', el('small', '', d.detail));
      wrap.append(el('dt', '', d.label), dd);
      return wrap;
    }));
  });

  // Tooltip kept inside its chart.
  function tooltip(box) {
    const t = el('div', 'rd-tip');
    t.hidden = true;
    box.append(t);
    return {
      show(px, py, head, rows) {
        t.replaceChildren(el('div', 'rd-tip-head', head), ...rows.map(([key, val, name]) => {
          const r = el('div', 'rd-tip-row');
          if (key) { const k = el('span', 'rd-key'); k.style.borderTopColor = key; r.append(k); }
          r.append(el('span', 'rd-tip-val', val), el('span', 'rd-tip-name', name));
          return r;
        }));
        t.hidden = false;
        const w = t.offsetWidth, h = t.offsetHeight, W = box.clientWidth;
        let left = px + 14;
        if (left + w > W) left = px - 14 - w;
        if (left < 0) left = Math.max(0, Math.min(W - w, px - w / 2));
        let top = py - h - 12;
        if (top < 0) top = py + 16;
        t.style.left = left + 'px';
        t.style.top = top + 'px';
      },
      hide() { t.hidden = true; },
    };
  }

  // Gap to the winner over the race.
  dash.draw('trace', (box) => {
    const L = dash.data('laps'), S = dash.data('special');
    if (L.status === 'loading') return;
    box.classList.remove('dash-skeleton');
    if (L.status !== 'ok') { fail(box, L); return; }
    const W = Math.max(280, box.clientWidth), H = Math.round(Math.max(280, Math.min(420, W * 0.6)));
    const m = { t: 22, r: SITE ? 62 : 36, b: 42, l: 40 };
    const rows = L.data.map((d) => ({ kart: String(d.kart), lap: +d.lap, t: +d.end_min, gap: +d.gap_s }));
    const series = ORDER.map((k) => ({ kart: k, pts: [{ t: 0, gap: 0, lap: 0 }].concat(rows.filter((d) => d.kart === k).sort((a, b) => a.lap - b.lap)) })).filter((s) => s.pts.length > 1);
    const tMax = Math.max(...rows.map((d) => d.t)), yt = ticksFor(0, Math.max(...rows.map((d) => d.gap)), 4);
    const top = yt[yt.length - 1] + (yt[1] - yt[0]);
    if (top - (yt[1] - yt[0]) < Math.max(...rows.map((d) => d.gap))) yt.push(top);
    const x = scale(0, tMax, m.l, W - m.r), y = scale(0, yt[yt.length - 1], m.t, H - m.b);
    const svg = frame(W, H, 'Line chart of the gap from each team to the winner in seconds across the two-hour race. Lance Stroll WCFC falls behind at a steady rate from the start.');
    yt.forEach((d) => add(svg, 'line', { class: 'rd-grid', x1: m.l, x2: W - m.r, y1: y(d), y2: y(d) }));
    if (S.status === 'ok') {
      S.data.forEach((d) => add(svg, 'rect', { class: 'rd-band', x: x(+d.start_min), width: Math.max(2, x(+d.end_min) - x(+d.start_min)), y: m.t, height: H - m.b - m.t }));
    }
    yt.forEach((d) => add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'end', x: m.l - 6, y: y(d) + 4 }, fmt(d)));
    add(svg, 'text', { class: 'rd-tick', x: 0, y: 10 }, 'Seconds behind');
    for (let d = 0; d <= tMax; d += 30) add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'middle', x: x(d), y: H - m.b + 16 }, fmt(d));
    add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'middle', x: (m.l + W - m.r) / 2, y: H - 6 }, 'Race minute');
    const draw = series.slice().sort((a, b) => (a.kart === US) - (b.kart === US));       // ours on top
    draw.forEach((s) => {
      const p = add(svg, 'path', { class: 'rd-line' + (s.kart === US ? ' rd-line-us' : ''), d: pathOf(s.pts, (d) => x(d.t), (d) => y(d.gap)) });
      p.style.stroke = colour(s.kart);
    });
    const cross = add(svg, 'line', { class: 'rd-cross', y1: m.t, y2: H - m.b, visibility: 'hidden' });
    const ends = draw.map((s) => ({ kart: s.kart, p: s.pts[s.pts.length - 1] }));
    ends.forEach((d) => { add(svg, 'circle', { class: 'rd-ring', r: 4.5, cx: x(d.p.t), cy: y(d.p.gap) }).style.fill = colour(d.kart); });
    const lead = ends.reduce((a, b) => (b.p.gap < a.p.gap || (b.p.gap === a.p.gap && b.p.lap > a.p.lap) ? b : a));
    const named = (SITE ? ends : ends.filter((d) => d.kart === US || d === lead)).slice().sort((a, b) => a.p.gap - b.p.gap);
    const tags = [];                                                                     // ends that sit together share one label
    named.forEach((d) => {
      const last = tags[tags.length - 1], py = y(d.p.gap);
      if (last && py - last.y < 12) last.text += ' · #' + d.kart;
      else tags.push({ y: py, text: '#' + d.kart, x: x(d.p.t) });
    });
    tags.forEach((t) => add(svg, 'text', { class: 'rd-end', x: W - m.r + 8, y: t.y + 4 }, t.text));
    box.replaceChildren(svg);
    const tip = tooltip(box);
    hover(svg, (ev) => {
      const minute = Math.max(0, Math.min(tMax, x.invert(pointerX(ev, svg, W))));
      const at = series.map((s) => ({ kart: s.kart, p: nearest(s.pts, (d) => d.t, minute) })).sort((a, b) => a.p.gap - b.p.gap);
      cross.setAttribute('x1', x(minute)); cross.setAttribute('x2', x(minute)); cross.setAttribute('visibility', 'visible');
      const k = box.clientWidth / W, mean = at.reduce((a, d) => a + d.p.gap, 0) / at.length;
      tip.show(x(minute) * k, y(mean) * k, 'Minute ' + fmt(minute, 0),
        at.map((d) => [colour(d.kart), d.p.gap === 0 ? 'Leads' : '+' + fmt(d.p.gap, 0) + ' s', '#' + d.kart + ' ' + NAME[d.kart]]));
    }, () => { tip.hide(); cross.setAttribute('visibility', 'hidden'); });
  });

  // Laps lost to the winner, by cause.
  dash.draw('gapbars', (box) => {
    const G = dash.data('gap');
    if (G.status === 'loading') return;
    box.classList.remove('dash-skeleton');
    if (G.status !== 'ok') { fail(box, G); return; }
    const max = Math.max(...G.data.map((d) => +d.laps)) || 1;
    let tip;
    const made = G.data.map((d) => {
      const row = el('div', 'rd-bar-row');
      row.tabIndex = 0;
      const track = el('div', 'rd-bar-track'), fill = el('div', 'rd-bar-fill');
      fill.style.width = Math.max(0, (100 * d.laps) / max) + '%';
      fill.style.background = colour(US);
      track.append(fill);
      const val = el('div', 'rd-bar-val'), num = el('span', '', fmt(+d.laps, 1));
      num.dataset.source = 'gap';
      num.dataset.field = 'laps';
      num.dataset.where = 'cause=' + String(d.cause).replace(/[%&=]/g, encodeURIComponent);
      val.append(num, ' laps');
      row.append(el('div', 'rd-bar-label', d.cause), track, val);
      const show = () => tip.show(row.offsetLeft + row.offsetWidth / 2, row.offsetTop, String(d.cause), [[null, fmt(+d.seconds, 0) + ' s', String(d.detail)]]);
      const hide = () => tip.hide();
      row.addEventListener('pointerenter', show);
      row.addEventListener('pointerdown', show);
      row.addEventListener('focus', show);
      row.addEventListener('pointerleave', hide);
      row.addEventListener('blur', hide);
      return row;
    });
    box.replaceChildren(...made);
    tip = tooltip(box);
  });

  // Every stint in the race as a dot, one row per team.
  dash.draw('stintdots', (box) => {
    const S = dash.data('stints');
    if (S.status === 'loading') return;
    box.classList.remove('dash-skeleton');
    if (S.status !== 'ok') { fail(box, S); return; }
    const data = S.data.map((d) => Object.assign({}, d, { kart: String(d.kart), v: +d.typical_lap_s }));
    const karts = Array.from(new Set(data.map((d) => d.kart)));
    const W = Math.max(280, box.clientWidth), rowH = 44, m = { t: 6, r: 14, b: 42, l: 38 };
    const H = m.t + karts.length * rowH + m.b;
    const lo = Math.floor(Math.min(...data.map((d) => d.v)) * 2) / 2, hi = Math.ceil(Math.max(...data.map((d) => d.v)) * 2) / 2;
    const x = scale(lo, hi, m.l, W - m.r);
    const svg = frame(W, H, 'Dot plot of the typical lap time of every stint, one row per team. Every stint by Lance Stroll WCFC sits to the slow side of nearly every rival stint.');
    const xt = ticksFor(lo, hi, W < 460 ? 4 : 8);
    xt.forEach((d) => add(svg, 'line', { class: 'rd-grid', x1: x(d), x2: x(d), y1: m.t, y2: H - m.b }));
    xt.forEach((d) => add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'middle', x: x(d), y: H - m.b + 16 }, fmt(d, d % 1 ? 1 : 0)));
    add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'middle', x: (m.l + W - m.r) / 2, y: H - 6 }, 'Typical lap (seconds)');
    karts.forEach((k, i) => add(svg, 'text', { class: k === US ? 'rd-end' : 'rd-tick', x: 0, y: m.t + i * rowH + rowH / 2 + 4 }, '#' + k));
    const offsets = [0, -10, 10, -19, 19];
    karts.forEach((k, i) => {
      const placed = [];
      data.filter((d) => d.kart === k).sort((a, b) => a.v - b.v).forEach((d) => {
        d.cx = x(d.v);
        let lvl = offsets.findIndex((o, j) => !placed.some((p) => p.lvl === j && Math.abs(p.cx - d.cx) < 12));
        if (lvl < 0) lvl = 0;
        d.lvl = lvl;
        d.cy = m.t + i * rowH + rowH / 2 + offsets[lvl];
        placed.push(d);
      });
    });
    const order = data.slice().sort((a, b) => (a.kart === US) - (b.kart === US));
    order.forEach((d) => {
      d.dot = add(svg, 'circle', { class: 'rd-ring' + (d.kart === US ? '' : ' rd-dot-rival'), r: 5.5, cx: d.cx, cy: d.cy });
      if (d.kart === US) d.dot.style.fill = colour(US);
    });
    box.replaceChildren(svg);
    const tip = tooltip(box);
    const k = () => box.clientWidth / W;
    const hide = () => { order.forEach((o) => o.dot.classList.remove('rd-dot-on')); tip.hide(); };
    order.forEach((d) => {
      const hit = add(svg, 'circle', { class: 'rd-hit', r: 13, cx: d.cx, cy: d.cy, tabindex: 0, 'aria-label': '#' + d.kart + ' stint ' + d.stint + ': typical lap ' + fmt(d.v, 2) + ' seconds' });
      const show = () => {
        order.forEach((o) => o.dot.classList.toggle('rd-dot-on', o === d));
        tip.show(d.cx * k(), (d.cy - 8) * k(), '#' + d.kart + ' ' + (NAME[d.kart] || String(d.team)) + ', stint ' + d.stint + (d.driver ? ' (' + d.driver + ')' : ''), [
          [null, fmt(d.v, 2) + ' s', 'typical lap'],
          [null, fmt(+d.best_lap_s, 2) + ' s', 'best lap'],
          [null, fmt(+d.laps), 'laps in ' + fmt(+d.minutes, 1) + ' min'],
          [null, fmt(+d.pace_rank), 'pace rank'],
        ]);
      };
      ['pointerenter', 'pointerdown', 'focus'].forEach((e) => hit.addEventListener(e, show));
      ['pointerleave', 'blur'].forEach((e) => hit.addEventListener(e, hide));
    });
  });

  // Our laps, either the whole race or one stint (data-stint on the box).
  function lapChart(box) {
    const L = dash.data('laps'), S = dash.data('stints');
    if (L.status === 'loading' || S.status === 'loading') return;
    box.classList.remove('dash-skeleton');
    if (L.status !== 'ok') { fail(box, L); return; }
    const one = box.dataset.stint ? +box.dataset.stint : null;
    const ours = L.data.filter((d) => String(d.kart) === US)
      .map((d) => ({ lap: +d.lap, s: +d.lap_s, kind: String(d.kind), stint: d.stint == null ? null : +d.stint, driver: String(d.driver || ''), lost: +d.lost_s }))
      .sort((a, b) => a.lap - b.lap);
    const info = new Map((S.status === 'ok' ? S.data : []).filter((d) => String(d.kart) === US).map((d) => [+d.stint, d]));
    const rows = one ? ours.filter((d) => d.stint === one) : ours;
    if (!rows.length) { box.textContent = '—'; return; }
    const clean = ours.filter((d) => d.kind === 'Clean').map((d) => d.s);                // one scale for every stint
    const lo = Math.floor(Math.min(...clean) * 2) / 2, cap = Math.ceil(Math.max(...clean) * 2) / 2;
    const W = Math.max(260, box.clientWidth), H = one ? 230 : Math.round(Math.max(280, Math.min(400, W * 0.55)));
    const m = { t: one ? 24 : 40, r: one ? 44 : 12, b: 42, l: 34 };
    const a = rows[0].lap, b = rows[rows.length - 1].lap;
    const x = scale(a, b, m.l + (one ? 6 : 0), W - m.r - (one ? 6 : 0)), y = scale(lo, cap, H - m.b, m.t);
    const svg = frame(W, H, one
      ? 'Line chart of every lap time in stint ' + one + ' by ' + rows[0].driver + ', against the typical lap of the stint.'
      : 'Line chart of the lap time of every lap by Lance Stroll WCFC, split into six stints by driver.');
    for (let d = Math.ceil(lo); d <= cap + 0.01; d += 1) {
      add(svg, 'line', { class: 'rd-grid', x1: m.l, x2: W - m.r, y1: y(d), y2: y(d) });
      add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'end', x: m.l - 6, y: y(d) + 4 }, fmt(d));
    }
    ticksFor(a, b, W < 460 ? 4 : 8).filter((d) => d >= a && d % 1 === 0).forEach((d) => add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'middle', x: x(d), y: H - m.b + 16 }, fmt(d)));
    add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'middle', x: (m.l + W - m.r) / 2, y: H - 6 }, 'Lap');
    const groups = [];
    rows.filter((d) => d.stint != null).forEach((d) => {
      const g = groups[groups.length - 1];
      if (g && g.stint === d.stint) { g.pts.push(d); g.b = d.lap; } else groups.push({ stint: d.stint, driver: d.driver, pts: [d], a: d.lap, b: d.lap });
    });
    if (!one) {
      rows.filter((d) => d.kind === 'Driver change').forEach((d) => add(svg, 'line', { class: 'rd-axis', x1: x(d.lap), x2: x(d.lap), y1: 18, y2: H - m.b }));
      groups.forEach((g) => add(svg, 'text', { class: 'rd-end', 'text-anchor': 'middle', x: x((g.a + g.b) / 2), y: 12 }, g.driver));
    }
    groups.filter((g) => info.has(g.stint)).forEach((g) => {
      const t = +info.get(g.stint).typical_lap_s;
      add(svg, 'line', { class: 'rd-ref', x1: one ? m.l : x(g.a), x2: one ? W - m.r : x(g.b), y1: y(t), y2: y(t) });
      if (one) add(svg, 'text', { class: 'rd-tick', x: W - m.r + 4, y: y(t) + 4 }, fmt(t, 2));
    });
    groups.forEach((g) => { add(svg, 'path', { class: 'rd-line', d: pathOf(g.pts, (d) => x(d.lap), (d) => y(d.s), (d) => d.s <= cap) }).style.stroke = colour(US); });
    if (one) {
      const on = rows.filter((d) => d.s <= cap), best = on.reduce((p, d) => (d.s < p.s ? d : p), on[0]);
      on.forEach((d) => { add(svg, 'circle', { class: 'rd-ring', r: d === best ? 5 : 3, cx: x(d.lap), cy: y(d.s) }).style.fill = colour(US); });
      const below = y(best.s) + 18 < H - m.b;
      add(svg, 'text', { class: 'rd-end', 'text-anchor': x(best.lap) > W - m.r - 40 ? 'end' : x(best.lap) < m.l + 40 ? 'start' : 'middle', x: x(best.lap), y: y(best.s) + (below ? 17 : -9) }, 'best ' + fmt(best.s, 2));
    }
    rows.filter((d) => d.s > cap).forEach((d) => add(svg, 'path', {
      class: d.kind === 'Spin' || d.kind === 'Incident' ? 'rd-off rd-off-inc' : 'rd-off', d: 'M0,-5 L4.5,3 L-4.5,3 Z',
      transform: 'translate(' + x(d.lap).toFixed(1) + ',' + (m.t - 8) + ')',
    }));
    const cross = add(svg, 'line', { class: 'rd-cross', y1: one ? m.t - 12 : 18, y2: H - m.b, visibility: 'hidden' });
    box.replaceChildren(svg);
    const tip = tooltip(box);
    hover(svg, (ev) => {
      const d = nearest(rows, (r) => r.lap, x.invert(pointerX(ev, svg, W)));
      cross.setAttribute('x1', x(d.lap)); cross.setAttribute('x2', x(d.lap)); cross.setAttribute('visibility', 'visible');
      const k = box.clientWidth / W, out = [[null, fmt(d.s, 2) + ' s', d.kind === 'Clean' ? 'clean lap' : d.kind.toLowerCase()]];
      if (d.kind !== 'Clean') out.push([null, '+' + fmt(Math.max(0, d.lost), 1) + ' s', 'against typical']);
      if (info.has(d.stint)) out.push([null, fmt(+info.get(d.stint).typical_lap_s, 2) + ' s', 'stint typical']);
      tip.show(x(d.lap) * k, y(Math.min(cap, Math.max(lo, d.s))) * k, 'Lap ' + fmt(d.lap) + ', ' + d.driver, out);
    }, () => { tip.hide(); cross.setAttribute('visibility', 'hidden'); });
  }
  dash.draw('lapchart', lapChart);
  dash.draw('stintchart', lapChart);

  // Improvement over time. A change is drawn in colour when shuffled laps match it under 5% of the time.
  const tone = (pct) => (pct != null && +pct < 5 ? colour(US) : 'var(--rd-chart-muted)');
  const signed = (v, k) => (v > 0 ? '+' : '') + fmt(v, k);

  // Each driver's typical lap, run by run: practice, then each race stint.
  dash.draw('runchart', (box) => {
    const R = dash.data('runs');
    if (R.status === 'loading') return;
    box.classList.remove('dash-skeleton');
    if (R.status !== 'ok') { fail(box, R); return; }
    const rows = R.data.map((d) => Object.assign({}, d, { order: +d.order, v: +d.typical_s })).sort((a, b) => a.order - b.order);
    if (!rows.length) { box.textContent = '—'; return; }
    const drivers = Array.from(new Set(rows.map((d) => String(d.driver)))).map((name) => rows.filter((d) => String(d.driver) === name));
    const W = Math.max(280, box.clientWidth), H = 290, m = { t: 34, r: 86, b: 12, l: 34 };
    const lo = Math.floor(Math.min(...rows.map((d) => d.v)) * 2) / 2, hi = Math.ceil(Math.max(...rows.map((d) => d.v)) * 2) / 2;
    const x = (i) => m.l + 26 + (i / 2) * (W - m.l - m.r - 40), y = scale(lo, hi, H - m.b, m.t);
    const svg = frame(W, H, 'Slope chart of the typical lap of each driver in practice and in each race stint. Lower is quicker.');
    ticksFor(lo, hi, 5).forEach((d) => {
      add(svg, 'line', { class: 'rd-grid', x1: m.l, x2: W - m.r, y1: y(d), y2: y(d) });
      add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'end', x: m.l - 6, y: y(d) + 4 }, fmt(d, 1));
    });
    (W < 340 ? ['Practice', '1st stint', '2nd stint'] : ['Practice', 'First stint', 'Second stint']).forEach((t, i) => add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'middle', x: x(i), y: 12 }, t));
    const steps = drivers.flatMap((runs) => runs.slice(1).map((d, i) => ({ from: runs[i], to: d })));
    steps.sort((a, b) => (tone(a.to.chance_pct) === colour(US)) - (tone(b.to.chance_pct) === colour(US)));   // clear changes on top
    steps.forEach((s) => {
      add(svg, 'line', { class: 'rd-line', x1: x(s.from.order), y1: y(s.from.v), x2: x(s.to.order), y2: y(s.to.v) }).style.stroke = tone(s.to.chance_pct);
    });
    rows.forEach((d) => { add(svg, 'circle', { class: 'rd-ring', r: 4.5, cx: x(d.order), cy: y(d.v) }).style.fill = colour(US); });
    let above = null;                                                                      // end labels in one column keep apart
    drivers.map((runs) => runs[runs.length - 1]).sort((a, b) => a.order - b.order || b.v - a.v).forEach((d) => {
      let ty = y(d.v) + 4;
      if (above && above.order === d.order && ty - above.ty < 14) ty = above.ty + 14;
      add(svg, 'text', { class: 'rd-end', x: x(d.order) + 10, y: ty }, d.driver + ' ' + fmt(d.v, 2));
      above = { order: d.order, ty };
    });
    box.replaceChildren(svg);
    const tip = tooltip(box);
    const k = () => box.clientWidth / W;
    rows.forEach((d) => {
      const what = d.driver + ', ' + String(d.run).toLowerCase();
      const hit = add(svg, 'circle', { class: 'rd-hit', r: 11, cx: x(d.order), cy: y(d.v), tabindex: 0, 'aria-label': what + ': typical lap ' + fmt(d.v, 2) + ' seconds' });
      const show = () => {
        const out = [[null, fmt(d.v, 2) + ' s', 'typical lap'], [null, fmt(+d.best_s, 2) + ' s', 'best lap'], [null, fmt(+d.laps), 'laps counted']];
        if (d.change_s != null) out.push([null, signed(+d.change_s, 2) + ' s', String(d.verdict).toLowerCase()]);
        tip.show(x(d.order) * k(), (y(d.v) - 8) * k(), what, out);
      };
      ['pointerenter', 'pointerdown', 'focus'].forEach((e) => hit.addEventListener(e, show));
      ['pointerleave', 'blur'].forEach((e) => hit.addEventListener(e, () => tip.hide()));
    });
  });

  // First, middle and last third of each of our stints, in race order.
  dash.draw('thirdschart', (box) => {
    const S = dash.data('stints');
    if (S.status === 'loading') return;
    box.classList.remove('dash-skeleton');
    if (S.status !== 'ok') { fail(box, S); return; }
    const mine = S.data.filter((d) => String(d.kart) === US && d.third1_s != null).sort((a, b) => a.stint - b.stint);
    if (!mine.length) { box.textContent = '—'; return; }
    const pts = mine.map((d) => [+d.third1_s, +d.third2_s, +d.third3_s]), all = [].concat(...pts);
    const W = Math.max(280, box.clientWidth), H = 250, m = { t: 30, r: 10, b: 32, l: 34 };
    const lo = Math.floor(Math.min(...all) * 2) / 2, hi = Math.ceil(Math.max(...all) * 2) / 2;
    const band = (W - m.l - m.r) / mine.length, y = scale(lo, hi, H - m.b, m.t);
    const px = (i, j) => m.l + band * (i + 0.2 + 0.3 * j);
    const svg = frame(W, H, 'Line chart of the typical lap in the first, middle and last third of each stint by Lance Stroll WCFC, in race order. Lower is quicker.');
    ticksFor(lo, hi, 4).forEach((d) => {
      add(svg, 'line', { class: 'rd-grid', x1: m.l, x2: W - m.r, y1: y(d), y2: y(d) });
      add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'end', x: m.l - 6, y: y(d) + 4 }, fmt(d, 1));
    });
    mine.forEach((d, i) => {
      if (i) add(svg, 'line', { class: 'rd-axis', x1: m.l + band * i, x2: m.l + band * i, y1: 18, y2: H - m.b });
      add(svg, 'text', { class: 'rd-end', 'text-anchor': 'middle', x: m.l + band * (i + 0.5), y: 12 }, d.driver);
    });
    add(svg, 'text', { class: 'rd-tick', 'text-anchor': 'middle', x: (m.l + W - m.r) / 2, y: H - 8 }, 'First, middle and last third of each stint');
    mine.forEach((d, i) => {
      add(svg, 'path', { class: 'rd-line', d: 'M' + pts[i].map((v, j) => px(i, j).toFixed(1) + ',' + y(v).toFixed(1)).join('L') }).style.stroke = tone(d.trend_chance_pct);
      pts[i].forEach((v, j) => { add(svg, 'circle', { class: 'rd-ring', r: 4, cx: px(i, j), cy: y(v) }).style.fill = colour(US); });
    });
    box.replaceChildren(svg);
    const tip = tooltip(box);
    const nth = (d) => { const same = mine.filter((o) => o.driver === d.driver); return same.length < 2 ? 'race stint' : same.indexOf(d) ? 'second stint' : 'first stint'; };
    hover(svg, (ev) => {
      const i = Math.max(0, Math.min(mine.length - 1, Math.floor((pointerX(ev, svg, W) - m.l) / band))), d = mine[i], k = box.clientWidth / W;
      tip.show(px(i, 1) * k, (y(Math.max(...pts[i])) - 8) * k, d.driver + ', ' + nth(d), [
        [null, fmt(pts[i][0], 2) + ' s', 'first third'],
        [null, fmt(pts[i][1], 2) + ' s', 'middle third'],
        [null, fmt(pts[i][2], 2) + ' s', 'last third'],
        [null, signed(+d.late_minus_early_s, 2) + ' s', String(d.trend_verdict).toLowerCase()],
      ]);
    }, () => tip.hide());
  });

  started = true;
  all();
})();
