/* StyleLab charts: plain SVG and HTML, no chart library. Colours come from the CSS variables, so they follow light and dark themes. */
(function (root) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function fmt(v, dp) { return isFinite(v) ? Number(v.toFixed(dp == null ? 1 : dp)).toLocaleString('en-IN', { maximumFractionDigits: dp == null ? 1 : dp }) : '–'; }

  // Horizontal bars. rows: [{label, value, text, cls}]; o.ref: a value to mark with a dashed line, o.refLabel
  function bars(rows, o) {
    o = o || {};
    var max = o.max || rows.reduce(function (m, r) { return Math.max(m, r.value); }, 0) || 1;
    if (o.ref != null) max = Math.max(max, o.ref * 1.08);
    var ref = o.ref != null ? '<span class="refmark" style="left:' + (o.ref / max * 100).toFixed(1) + '%"></span>' : '';
    return '<div class="ranking' + (o.compact ? ' compact' : '') + '">' + rows.map(function (r) {
      var w = Math.max(0, Math.min(100, r.value / max * 100));
      return '<div class="rankrow"><span class="nm" title="' + esc(r.label) + '">' + (r.cls ? '<span class="swatch ' + r.cls + '"></span>' : '') + esc(r.label) + '</span><span class="bar">' + ref + '<span class="fill ' + (r.cls || 's1') + '" style="width:' + w.toFixed(1) + '%"></span></span><span class="val">' + esc(r.text != null ? r.text : fmt(r.value)) + '</span></div>';
    }).join('') + '</div>' + (o.ref != null && o.refLabel ? '<p class="small muted"><span class="refkey"></span>' + esc(o.refLabel) + '</p>' : '');
  }

  function histogram(groups, o) {
    o = o || {};
    var all = [];
    groups.forEach(function (g) { all = all.concat(g.values); });
    if (!all.length) return '';
    var step = o.step || 5, top = Math.min(o.cap || 80, Math.max.apply(null, all));
    var nb = Math.max(1, Math.ceil((top + 1) / step));
    var hist = groups.map(function (g) {
      var h = new Array(nb).fill(0);
      g.values.forEach(function (v) { h[Math.min(nb - 1, Math.floor(v / step))]++; });
      return h.map(function (c) { return g.values.length ? c / g.values.length * 100 : 0; });
    });
    var maxP = 0; hist.forEach(function (h) { h.forEach(function (p) { maxP = Math.max(maxP, p); }); });
    maxP = Math.ceil(maxP / 5) * 5 || 5;
    var W = 640, H = 240, l = 44, r = 10, t = 12, b = 42, pw = W - l - r, ph = H - t - b, bw = pw / nb, inner = bw * 0.84 / groups.length;
    var s = ['<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Sentence lengths') + '">'];
    for (var k = 0; k <= 4; k++) {
      var y = t + ph - ph * k / 4;
      s.push('<line class="grid" x1="' + l + '" x2="' + (W - r) + '" y1="' + y + '" y2="' + y + '"/><text class="tick" x="' + (l - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + Math.round(maxP * k / 4) + '%</text>');
    }
    hist.forEach(function (h, gi) {
      h.forEach(function (p, i) {
        var x = l + i * bw + bw * 0.08 + gi * inner, hh = ph * p / maxP;
        s.push('<rect class="bar-r ' + groups[gi].cls + '" x="' + x.toFixed(1) + '" y="' + (t + ph - hh).toFixed(1) + '" width="' + Math.max(1, inner - 1).toFixed(1) + '" height="' + hh.toFixed(1) + '"><title>' + esc(groups[gi].name) + ': ' + (i * step) + (i === nb - 1 ? '+' : '–' + (i * step + step - 1)) + ' words, ' + fmt(p) + '%</title></rect>');
      });
    });
    var every = nb > 12 ? 2 : 1;
    for (var i = 0; i < nb; i += every) s.push('<text class="tick" x="' + (l + i * bw + bw / 2).toFixed(1) + '" y="' + (t + ph + 16) + '" text-anchor="middle">' + (i * step) + (i === nb - 1 ? '+' : '') + '</text>');
    s.push('<text class="axis-title" x="' + (l + pw / 2) + '" y="' + (H - 4) + '" text-anchor="middle">' + esc(o.xTitle || 'Words in the sentence') + '</text></svg>');
    return '<div class="chart-box">' + s.join('') + '</div>';
  }

  // Dot plot: one row per word, a dot for each group's rate and a diamond for the chosen text.
  // rows: [{label, vals: [{v, cls, name}], q: {v, name}}]
  function dots(rows, o) {
    o = o || {};
    if (!rows.length) return '';
    var max = 0;
    rows.forEach(function (r) { r.vals.forEach(function (x) { max = Math.max(max, x.v); }); if (r.q) max = Math.max(max, r.q.v); });
    max = max > 0 ? niceMax(max) : 1;
    var W = 640, rowH = 26, l = 96, r = 14, t = 8, H = t + rows.length * rowH + 30, pw = W - l - r;
    var s = ['<svg class="chart dots" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Rates of telling words') + '">'];
    for (var k = 0; k <= 4; k++) {
      var x = l + pw * k / 4;
      s.push('<line class="grid" x1="' + x + '" x2="' + x + '" y1="' + t + '" y2="' + (t + rows.length * rowH) + '"/><text class="tick" x="' + x + '" y="' + (t + rows.length * rowH + 16) + '" text-anchor="middle">' + fmt(max * k / 4) + '</text>');
    }
    rows.forEach(function (row, i) {
      var y = t + i * rowH + rowH / 2;
      s.push('<text class="tick strong" x="' + (l - 10) + '" y="' + (y + 4) + '" text-anchor="end">' + esc(row.label) + '</text>');
      var xs = row.vals.map(function (v) { return l + pw * v.v / max; });
      s.push('<line class="dotline" x1="' + Math.min.apply(null, xs).toFixed(1) + '" x2="' + Math.max.apply(null, xs).toFixed(1) + '" y1="' + y + '" y2="' + y + '"/>');
      row.vals.forEach(function (v, j) { s.push('<circle class="dot ' + v.cls + '" cx="' + xs[j].toFixed(1) + '" cy="' + y + '" r="6"><title>' + esc(v.name + ': ' + fmt(v.v, 2) + ' per 1,000 words') + '</title></circle>'); });
      if (row.q) { var qx = l + pw * row.q.v / max; s.push('<path class="qmark" d="M' + qx.toFixed(1) + ' ' + (y - 7) + 'l7 7l-7 7l-7-7z"><title>' + esc(row.q.name + ': ' + fmt(row.q.v, 2) + ' per 1,000 words') + '</title></path>'); }
    });
    s.push('<text class="axis-title" x="' + (l + pw / 2) + '" y="' + (H - 2) + '" text-anchor="middle">' + esc(o.xTitle || 'Times per 1,000 words') + '</text></svg>');
    return '<div class="chart-box">' + s.join('') + '</div>';
  }
  function niceMax(v) { var p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }

  // Scatter for the style map. pts: [{x, y, cls, name, q (bool), label (bool)}]
  function scatter(pts, o) {
    o = o || {};
    if (!pts.length) return '';
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var px = (x1 - x0) * 0.08 || 1, py = (y1 - y0) * 0.1 || 1; x0 -= px; x1 += px; y0 -= py; y1 += py;
    var W = 640, H = 420, l = 16, r = 16, t = 14, b = 34, pw = W - l - r, ph = H - t - b;
    function X(v) { return l + (v - x0) / (x1 - x0) * pw; }
    function Y(v) { return t + ph - (v - y0) / (y1 - y0) * ph; }
    var s = ['<svg class="chart scatter" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Style map') + '">'];
    s.push('<rect class="plot-bg" x="' + l + '" y="' + t + '" width="' + pw + '" height="' + ph + '" rx="8"/>');
    if (x0 < 0 && x1 > 0) s.push('<line class="grid" x1="' + X(0).toFixed(1) + '" x2="' + X(0).toFixed(1) + '" y1="' + t + '" y2="' + (t + ph) + '"/>');
    if (y0 < 0 && y1 > 0) s.push('<line class="grid" x1="' + l + '" x2="' + (l + pw) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '"/>');
    var labels = [];
    pts.forEach(function (p) {
      var cx = X(p.x), cy = Y(p.y);
      if (p.q) s.push('<path class="qmark ' + p.cls + '" d="M' + cx.toFixed(1) + ' ' + (cy - 8).toFixed(1) + 'l8 8l-8 8l-8-8z"><title>' + esc(p.name) + '</title></path>');
      else s.push('<circle class="dot ' + p.cls + '" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="7"><title>' + esc(p.name) + '</title></circle>');
      if (p.label) labels.push({ x: cx, y: cy, t: p.short || p.name, q: p.q });
    });
    // Labels, nudged so they do not sit on top of each other.
    labels.sort(function (a, b) { return a.y - b.y; });
    var placed = [];
    labels.forEach(function (lb) {
      var w = Math.min(150, lb.t.length * 6.6), right = lb.x + 12 + w < W - r, lx = right ? lb.x + 11 : lb.x - 11, ly = lb.y + 4;
      for (var tries = 0; tries < 8; tries++) {
        var clash = placed.some(function (p) { return Math.abs(p.y - ly) < 13 && !(lx + (right ? w : 0) < p.x0 || lx - (right ? 0 : w) > p.x1); });
        if (!clash) break; ly += 13;
      }
      placed.push({ y: ly, x0: right ? lx : lx - w, x1: right ? lx + w : lx });
      s.push('<text class="plabel' + (lb.q ? ' strong' : '') + '" x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '"' + (right ? '' : ' text-anchor="end"') + '>' + esc(lb.t.length > 24 ? lb.t.slice(0, 23) + '…' : lb.t) + '</text>');
    });
    s.push('<text class="axis-title" x="' + (l + pw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(o.xTitle || '') + '</text></svg>');
    return '<div class="chart-box">' + s.join('') + '</div>';
  }

  // Range strip: a group's own texts as dots (their distance from the rest of the group), the checked texts as diamonds.
  // rows: [{label, cls, own: [values], qs: [{v, name}]}]
  function strip(rows, o) {
    o = o || {};
    if (!rows.length) return '';
    var max = 0;
    rows.forEach(function (r) { r.own.forEach(function (v) { max = Math.max(max, v); }); r.qs.forEach(function (q) { max = Math.max(max, q.v); }); });
    max = niceMax(max * 1.05 || 1);
    var W = 640, rowH = 46, l = 12, r = 14, t = 6, H = t + rows.length * rowH + 30, pw = W - l - r;
    function X(v) { return l + pw * v / max; }
    var s = ['<svg class="chart strip" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Distance from each group') + '">'];
    for (var k = 0; k <= 4; k++) s.push('<line class="grid" x1="' + X(max * k / 4) + '" x2="' + X(max * k / 4) + '" y1="' + t + '" y2="' + (t + rows.length * rowH) + '"/><text class="tick" x="' + X(max * k / 4) + '" y="' + (t + rows.length * rowH + 16) + '" text-anchor="middle">' + fmt(max * k / 4, 2) + '</text>');
    rows.forEach(function (row, i) {
      var y = t + i * rowH + 30;
      s.push('<text class="tick strong" x="' + l + '" y="' + (y - 16) + '">' + esc(row.label) + '</text>');
      if (row.own.length) {
        var lo = Math.min.apply(null, row.own), hi = Math.max.apply(null, row.own) * 1.2;
        s.push('<rect class="band ' + row.cls + '" x="' + X(0).toFixed(1) + '" y="' + (y - 7) + '" width="' + (X(hi) - X(0)).toFixed(1) + '" height="14" rx="7"><title>Within this range the text is as close as the group’s own texts are to each other</title></rect>');
        row.own.forEach(function (v) { s.push('<circle class="dot ' + row.cls + '" cx="' + X(v).toFixed(1) + '" cy="' + y + '" r="5"><title>One of the group’s own texts: ' + fmt(v, 2) + '</title></circle>'); });
      }
      row.qs.forEach(function (q) { var qx = X(q.v); s.push('<path class="qmark" d="M' + qx.toFixed(1) + ' ' + (y - 8) + 'l8 8l-8 8l-8-8z"><title>' + esc(q.name + ': ' + fmt(q.v, 2)) + '</title></path>'); });
    });
    s.push('<text class="axis-title" x="' + (l + pw / 2) + '" y="' + (H - 2) + '" text-anchor="middle">' + esc(o.xTitle || 'Distance in style (smaller is closer)') + '</text></svg>');
    return '<div class="chart-box">' + s.join('') + '</div>';
  }

  root.SLCharts = { esc: esc, fmt: fmt, bars: bars, histogram: histogram, dots: dots, scatter: scatter, strip: strip };
})(typeof window !== 'undefined' ? window : this);
