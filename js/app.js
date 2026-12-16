/* StyleLab app: screens, saving and reports. The text engine is text.js, the stylometry style.js, the examples templates.js. */
(function () {
  'use strict';

  var M = window.SLText, S = window.SLStyle, D = window.SLData, C = window.SLCharts, esc = C.esc;
  var STORE = 'sl-studies-v1', THEME = 'sl-theme';
  var main = document.getElementById('main');

  var STEPS = [['texts', 'Texts'], ['style', 'Style'], ['read', 'Readability'], ['habits', 'Word habits'], ['author', 'Authorship'], ['map', 'Style map'], ['report', 'Report']];
  var MAX_CHARS = 3000000, MAX_TEXTS = 200, MAX_GROUPS = 6;
  var CLS = ['s1', 's2', 's6', 's7', 's5', 's4'];
  var STRENGTH = { strong: 'Clear', moderate: 'Likely', weak: 'Uncertain', none: '–' };

  // ---------- saving ----------
  var items = load();
  function load() {
    try {
      var a = JSON.parse(localStorage.getItem(STORE) || '[]');
      return Array.isArray(a) ? a.map(clean).filter(Boolean) : [];
    } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(items)); }
    catch (e) { toast('This device has no room to save more texts. Save the study as a file, or delete an old study.'); }
  }
  var saveTimer = null;
  function touch(d) { d.updated = new Date().toISOString(); attCache = {}; clearTimeout(saveTimer); saveTimer = setTimeout(save, 300); }
  function find(id) { for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
  function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function str(v, max, d) { return typeof v === 'string' ? v.slice(0, max) : (d || ''); }
  function pick(v, list, d) { return list.indexOf(v) >= 0 ? v : d; }

  function cleanGroup(g, def, used) {
    g = g || {};
    return {
      id: typeof g.id === 'string' && /^[a-z0-9]{4,20}$/.test(g.id) ? g.id : uid(),
      name: str(g.name, 80, def) || def,
      texts: (Array.isArray(g.texts) ? g.texts : []).slice(0, MAX_TEXTS).map(function (t) {
        t = t || {};
        var body = str(t.text, Math.max(0, MAX_CHARS - used.n));
        used.n += body.length;
        return { id: str(t.id, 20) || uid(), name: str(t.name, 120, 'Text') || 'Text', text: body, v: 0 };
      })
    };
  }
  function clean(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var Df = D.DEFAULTS, d = {}, used = { n: 0 };
    d.id = typeof raw.id === 'string' && /^[a-z0-9]{4,20}$/.test(raw.id) ? raw.id : uid();
    d.title = str(raw.title, 120, 'Style study') || 'Style study';
    d.template = str(raw.template, 20, 'custom');
    d.guide = str(raw.guide, 1500);
    d.created = str(raw.created, 40, new Date().toISOString());
    d.updated = str(raw.updated, 40, d.created);
    d.example = !!raw.example; d.hideExample = !!raw.hideExample;
    d.groups = (Array.isArray(raw.groups) ? raw.groups : []).slice(0, MAX_GROUPS).map(function (g, i) { return cleanGroup(g, 'Writer ' + (i + 1), used); });
    if (!d.groups.length) d.groups.push(cleanGroup({}, 'Writer 1', used));
    d.Q = cleanGroup(raw.Q, 'Texts to check', used);
    var o = raw.opt || {};
    d.opt = { lower: true, numbers: typeof o.numbers === 'boolean' ? o.numbers : Df.opt.numbers };
    var a = raw.att || {}, ad = Df.att;
    var ids = d.groups.map(function (g) { return g.id; });
    d.att = { mode: pick(a.mode, ['fw', 'mfw'], ad.mode), n: pick(a.n, [30, 50, 100, 150, 200], ad.n), habits: typeof a.habits === 'boolean' ? a.habits : ad.habits,
      method: pick(a.method, ['delta', 'cosine'], ad.method), focus: pick(a.focus, ids, '') };
    var r = raw.read || {};
    d.read = { target: pick(r.target, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], Df.read.target), text: str(r.text, 20) };
    var h = raw.habit || {};
    d.habit = { q: str(h.q, 20) };
    return d;
  }

  function fetchText(file) {
    return fetch(file).then(function (r) { if (!r.ok) throw new Error('missing'); return r.text(); });
  }
  function startsWithAny(name, p) { return (Array.isArray(p) ? p : [p]).some(function (x) { return name.indexOf(x) === 0; }); }
  function loadFiles(files) {
    return Promise.all(files.map(function (f) {
      return fetchText(f.file).then(function (txt) {
        var parts = f.split ? M.splitText(txt, f.split, 'Text') : [{ name: f.name, text: txt.trim() }];
        if (f.prefix) parts = parts.filter(function (p) { return startsWithAny(p.name, f.prefix); });
        return parts;
      });
    })).then(function (res) { var out = []; res.forEach(function (r) { out = out.concat(r); }); return out; });
  }
  function fromTemplate(t) {
    var now = new Date().toISOString(), Df = D.DEFAULTS;
    var raw = {
      id: uid(), title: t.id === 'custom' ? 'New style study' : t.title, template: t.id, guide: t.guide, created: now, updated: now, example: t.id !== 'custom',
      groups: t.groups.map(function (g) { return { id: uid(), name: g.name, texts: [] }; }), Q: { name: t.Q.name, texts: [] },
      opt: copy(Df.opt), att: Object.assign(copy(Df.att), t.att), read: Object.assign(copy(Df.read), t.read), habit: copy(Df.habit)
    };
    if (typeof raw.att.focus === 'number') raw.att.focus = raw.groups[raw.att.focus].id;
    var jobs = t.groups.map(function (g, i) { return loadFiles(g.files).then(function (parts) { raw.groups[i].texts = parts.map(function (p) { return { id: uid(), name: p.name, text: p.text }; }); }); });
    jobs.push(loadFiles(t.Q.files).then(function (parts) { raw.Q.texts = parts.map(function (p) { return { id: uid(), name: p.name, text: p.text }; }); }));
    return Promise.all(jobs).then(function () { return clean(raw); });
  }

  // ---------- analysis (kept in memory) ----------
  var cache = {}, attCache = {};
  function an(d, t) {
    var key = t.id + ':' + t.v + ':' + t.text.length + ':' + (d.opt.numbers ? 'n' : 'w');
    if (!cache[key]) cache[key] = M.analyse(t.text, { lower: true, numbers: d.opt.numbers });
    return cache[key];
  }
  function gIndex(d, g) { return d.groups.indexOf(g); }
  function clsOf(d, g) { return g === d.Q ? 'sq' : CLS[gIndex(d, g) % CLS.length]; }
  function textItems(d, g) { return g.texts.map(function (t) { return { t: t, a: an(d, t), g: g, name: t.name }; }).filter(function (x) { return x.a.words.length > 0; }); }
  function knownGroups(d) { return d.groups.filter(function (g) { return textItems(d, g).length; }); }
  function allItems(d) { var out = []; d.groups.concat([d.Q]).forEach(function (g) { out = out.concat(textItems(d, g)); }); return out; }
  function qItems(d) { return textItems(d, d.Q); }
  function hasAny(d) { return allItems(d).length > 0; }
  function totalChars(d) { var n = 0; d.groups.concat([d.Q]).forEach(function (g) { g.texts.forEach(function (t) { n += t.text.length; }); }); return n; }
  function textCount(d) { var n = 0; d.groups.concat([d.Q]).forEach(function (g) { n += g.texts.length; }); return n; }

  function attData(d) {
    var kg = knownGroups(d), qs = qItems(d);
    var key = d.id + '|' + JSON.stringify(d.att) + '|' + allItems(d).map(function (x) { return x.t.id + x.t.v + x.t.text.length; }).join(',') + '|' + kg.map(function (g) { return g.id; }).join(',');
    if (attCache[key]) return attCache[key];
    var att = S.attribute({ cands: kg.map(function (g) { return { name: g.name, texts: textItems(d, g).map(function (x) { return x.a; }) }; }), questioned: qs.map(function (x) { return { name: x.name, a: x.a }; }),
      mode: d.att.mode, n: d.att.n, method: d.att.method, habits: d.att.habits });
    var out = { att: att, groups: kg, qs: qs };
    out.results = att.results.map(function (r, i) { r.item = qs[i]; r.strength = S.strength(r); r.group = kg[r.best]; return r; });
    attCache = {}; attCache[key] = out;
    return out;
  }

  // ---------- formatting ----------
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  function plural(n, one, many) { return n0(n) + ' ' + (n === 1 ? one : many); }
  function n0(v) { return isFinite(v) ? Math.round(v).toLocaleString('en-IN') : '–'; }
  function n1(v) { return isFinite(v) ? (Math.round(v * 10) / 10).toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '–'; }
  function n2(v) { return isFinite(v) ? v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '–'; }
  function pct(v) { return isFinite(v) ? Math.round(v * 100) + '%' : '–'; }
  function q(s) { return '“' + s + '”'; }
  function listPlain(arr) { if (arr.length <= 1) return arr.join(''); return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1]; }
  function slug(s) { return (s || 'style-study').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'style-study'; }
  function dateText(iso) { try { return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function short(name) { return name.length > 40 ? name.slice(0, 38) + '…' : name; }
  function gname(g) { return g.name.replace(/\s*\([^)]*\)\s*$/, '') || g.name; }
  function disp(w) { return w === 'i' ? 'I' : w.replace(/^i(?=['’])/, 'I'); }
  function classText(g) {
    if (!isFinite(g)) return '–';
    if (g < 1.5) return 'Class 1';
    if (g <= 12.5) return 'Class ' + Math.round(g);
    if (g <= 16) return 'college level';
    return 'above college level';
  }
  function levelPhrase(g) { return !isFinite(g) ? 'at an unknown level' : g > 16 ? 'above college level' : g > 12.5 ? 'at college level' : 'at about ' + classText(g); }
  function targetText(t) { return t === 13 ? 'college' : 'Class ' + t; }
  function toast(msg) {
    var t = document.getElementById('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(function () { t.hidden = true; }, 3400);
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function csv(rows) {
    return '﻿' + rows.map(function (r) {
      return r.map(function (v) {
        var s = v == null ? '' : String(v);
        if (/^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s)) s = "'" + s;
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n');
  }

  // ---------- small building blocks ----------
  function seg(path, cur, opts, redraw) {
    return '<div class="seg" role="group">' + opts.map(function (o) {
      return '<button type="button" data-act="set" data-path="' + path + '" data-val="' + esc(o[0]) + '" data-kind="' + (typeof o[0] === 'number' ? 'num' : 'str') + '" data-redraw="' + (redraw || 'step') + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function selectEl(path, cur, opts, redraw, label) {
    return '<select data-path="' + path + '" data-kind="' + (typeof opts[0][0] === 'number' ? 'num' : 'str') + '" data-redraw="' + (redraw || 'res') + '"' + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' +
      opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
  }
  function check(path, on, label, redraw) {
    return '<label class="check"><input type="checkbox" data-path="' + path + '" data-kind="bool" data-redraw="' + (redraw || 'res') + '"' + (on ? ' checked' : '') + '> ' + esc(label) + '</label>';
  }
  function tiles(list) {
    return '<div class="tiles">' + list.map(function (t) {
      return '<div class="tile' + (t.cls ? ' ' + t.cls : '') + '"><span class="t-label">' + esc(t.label) + '</span><span class="t-value">' + esc(t.value) + '</span>' + (t.sub ? '<span class="t-sub">' + esc(t.sub) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function plainBox(sentences) {
    sentences = sentences.filter(Boolean);
    return sentences.length ? '<div class="plain-words"><p class="eyebrow">In plain words</p>' + sentences.map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') + '</div>' : '';
  }
  function needTexts(d) {
    if (hasAny(d)) return '';
    return '<div class="card"><p>There are no texts yet.</p><p><a class="primary btn" href="#/s/' + esc(d.id) + '/texts">Add texts</a></p></div>';
  }
  function swatchName(d, g, name) { return '<span class="swatch ' + clsOf(d, g) + '"></span>' + esc(name); }
  function badge(st) { return '<span class="badge b-' + st + '">' + esc(STRENGTH[st]) + '</span>'; }

  // ---------- results: style ----------
  var HABITS = [
    ['sentMean', 'Words a sentence', 1, 'longer sentences', 'shorter sentences', 'words a sentence'],
    ['wordLen', 'Letters a word', 2, 'longer words', 'shorter words', 'letters a word'],
    ['sttr', 'Different words in each 100', 0, 'a more varied vocabulary', 'a narrower vocabulary', 'different words in each 100'],
    ['longPct', 'Long words (7+ letters)', 'pct', 'more long words', 'fewer long words', 'of words are long'],
    ['commasPerSent', 'Commas a sentence', 1, 'more commas', 'fewer commas', 'commas a sentence'],
    ['semis', 'Semicolons per 1,000 words', 1, 'more semicolons', 'fewer semicolons', 'per 1,000 words'],
    ['contractions', 'Short forms (don’t, it’s) per 1,000', 1, 'more words shortened with an apostrophe (“don’t”, “o’er”)', 'fewer shortened words', 'per 1,000 words'],
    ['firstPerson', 'I, me, my per 1,000', 1, 'more “I”, “me” and “my”', 'less “I”', 'per 1,000 words'],
    ['linkers', 'However, moreover… per 1,000', 1, 'more linking words such as “however” and “moreover”', 'fewer linking words', 'per 1,000 words'],
    ['fillers', 'Actually, basically… per 1,000', 1, 'more filler words such as “actually” and “basically”', 'fewer filler words', 'per 1,000 words'],
    ['passive', 'Likely passive verbs per 1,000', 1, 'more passive verbs (“is used”, “was made”)', 'fewer passive verbs', 'per 1,000 words'],
    ['questions', 'Questions per 1,000 words', 1, 'more questions', 'fewer questions', 'per 1,000 words']
  ];
  function measures(list) {
    var st = M.styleOf(list), h = { commasPerSent: 0, semis: 0, contractions: 0, firstPerson: 0, linkers: 0, fillers: 0, passive: 0, questions: 0 }, N = 0;
    list.forEach(function (a) { var x = S.habits(a), w = a.words.length; N += w; for (var k in h) h[k] += (x[k] || 0) * w; });
    for (var k in h) h[k] = N ? h[k] / N : NaN;
    var out = { tokens: st.tokens, sentences: st.sentences, sentMean: st.sentMean, wordLen: st.wordLen, sttr: st.sttr * 100, longPct: st.longPct, yule: st.yule, sentLens: st.sentLens, st: st };
    for (var j in h) out[j] = h[j];
    return out;
  }
  function fmtH(v, kind) { return kind === 'pct' ? pct(v) : kind === 0 ? n0(v) : kind === 2 ? n2(v) : n1(v); }
  function styleData(d) {
    var kg = knownGroups(d), qs = qItems(d);
    return {
      groups: kg.map(function (g) { return { g: g, m: measures(textItems(d, g).map(function (x) { return x.a; })) }; }),
      qs: qs.map(function (x) { return { x: x, m: measures([x.a]) }; }),
      texts: allItems(d).map(function (x) { return { x: x, m: measures([x.a]) }; })
    };
  }
  function styleWords(d, sd) {
    var out = [], G = sd.groups;
    if (G.length >= 2) {
      var ranked = HABITS.map(function (h) {
        var vals = G.map(function (r) { return r.m[h[0]]; }).filter(isFinite);
        var hi = Math.max.apply(null, vals), lo = Math.min.apply(null, vals);
        var floor = h[0] === 'sentMean' ? 1 : h[0] === 'wordLen' ? 0.2 : h[0] === 'sttr' ? 2 : h[0] === 'longPct' ? 0.02 : 1.5;
        return { h: h, ratio: (hi + floor) / (lo + floor), hi: hi, lo: lo };
      }).sort(function (a, b) { return b.ratio - a.ratio; });
      ranked.slice(0, 3).forEach(function (r, i) {
        if (r.ratio < 1.15) return;
        var top = G.filter(function (x) { return x.m[r.h[0]] === r.hi; })[0], bot = G.filter(function (x) { return x.m[r.h[0]] === r.lo; })[0];
        out.push((i === 0 ? 'The biggest difference: ' : '') + gname(top.g) + ' uses ' + r.h[3] + ' (' + fmtH(r.hi, r.h[2]) + ' ' + r.h[5] + ') than ' + gname(bot.g) + ' (' + fmtH(r.lo, r.h[2]) + ').');
      });
      if (!out.length) out.push('The groups are close on every measure here: their differences lie in smaller habits, shown on Word habits and Authorship.');
    } else if (G.length === 1) out.push(gname(G[0].g) + ' writes ' + n1(G[0].m.sentMean) + ' words a sentence on average, with ' + n2(G[0].m.wordLen) + ' letters a word.');
    var qs = sd.qs;
    if (qs.length && G.length) {
      function nearestBy(v) { var best = null, bd = Infinity; G.forEach(function (r) { var dd = Math.abs(r.m.sentMean - v); if (dd < bd) { bd = dd; best = r; } }); return best; }
      if (qs.length <= 4) qs.forEach(function (r) {
        var nb = nearestBy(r.m.sentMean);
        out.push(short(r.x.name) + ': ' + n1(r.m.sentMean) + ' words a sentence, nearest to ' + gname(nb.g) + ' (' + n1(nb.m.sentMean) + ').');
      });
      else {
        var all = measures(qs.map(function (r) { return r.x.a; })), nb = nearestBy(all.sentMean);
        out.push('The ' + plural(qs.length, 'text', 'texts') + ' to check average ' + n1(all.sentMean) + ' words a sentence, nearest to ' + gname(nb.g) + ' (' + n1(nb.m.sentMean) + ').');
      }
    }
    out.push('Sentence length and punctuation are easy to see but also easy to change. Authorship rests mainly on the small words, which writers rarely choose on purpose.');
    return out;
  }
  function styleTable(d, sd) {
    var rows = sd.groups.map(function (r) { return { name: r.g.name + ' (all)', g: r.g, m: r.m, bold: true }; })
      .concat(sd.texts.map(function (r) { return { name: r.x.name, g: r.x.g, m: r.m }; }));
    var cols = HABITS.filter(function (h) { return rows.some(function (r) { return r.m[h[0]] > 0.05 || h[0] === 'sentMean'; }); });
    return '<div class="table-wrap"><table class="data"><thead><tr><th>Text</th><th class="num">Words</th>' + cols.map(function (h) { return '<th class="num">' + esc(h[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr' + (r.bold ? ' class="total"' : '') + '><td>' + swatchName(d, r.g, short(r.name)) + '</td><td class="num">' + n0(r.m.tokens) + '</td>' + cols.map(function (h) { return '<td class="num">' + fmtH(r.m[h[0]], h[2]) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function styleCharts(d, sd) {
    var rows = sd.texts.map(function (r) { return { label: short(r.x.name), value: r.m.sentMean, text: n1(r.m.sentMean), cls: clsOf(d, r.x.g) }; });
    var html = '<h3>Words a sentence, text by text</h3>' + C.bars(rows.slice(0, 40), { compact: rows.length > 12 });
    var hg = sd.groups.slice(0, 4).map(function (r) { return { name: gname(r.g), values: r.m.sentLens, cls: clsOf(d, r.g) }; });
    if (sd.qs.length) hg.push({ name: d.Q.name, values: measures(sd.qs.map(function (r) { return r.x.a; })).sentLens, cls: 'sq' });
    if (hg.length) html += '<h3>How long the sentences are</h3><p class="small muted">Share of each group’s sentences by length.</p>' + legend(hg) + C.histogram(hg, { label: 'Sentence lengths' });
    return html;
  }
  function legend(list) { return '<ul class="legend">' + list.map(function (x) { return '<li><span class="swatch ' + x.cls + '"></span>' + esc(x.name) + '</li>'; }).join('') + '</ul>'; }

  // ---------- results: readability ----------
  function readData(d) {
    return allItems(d).map(function (x) { var s = M.styleOf([x.a]); return { x: x, s: s, grade: S.grade(s) }; });
  }
  function verdict(gr, target) {
    if (!target || !isFinite(gr)) return null;
    var t = target === 13 ? 14 : target, diff = gr - t;
    if (diff > 3) return { cls: 'bad', text: 'Too hard' };
    if (diff > 1.5) return { cls: 'warn', text: 'A little hard' };
    if (diff < -3) return { cls: 'warn', text: 'Very easy' };
    return { cls: 'good', text: 'Suits' };
  }
  function readWords(d, rd) {
    var out = [], tg = d.read.target, qs = rd.filter(function (r) { return r.x.g === d.Q; }), ks = rd.filter(function (r) { return r.x.g !== d.Q; });
    var focus = qs.length ? qs : rd;
    if (!rd.length) return out;
    var kgroups = knownGroups(d).map(function (g) { var l = textItems(d, g).map(function (x) { return x.a; }); return { g: g, grade: S.grade(M.styleOf(l)) }; });
    (focus.length <= 6 ? focus : []).forEach(function (r) {
      var s = r.s, line = short(r.x.name) + ' reads ' + levelPhrase(r.grade) + ' (grade ' + n1(r.grade) + '; Flesch reading ease ' + n0(s.fre) + ', ' + M.fleschBand(s.fre) + ').';
      var v = verdict(r.grade, tg);
      if (v) {
        if (v.text === 'Too hard') line += ' That is well above ' + targetText(tg) + ': its sentences average ' + n0(s.sentMean) + ' words and ' + pct(r.x.a.poly / Math.max(1, s.tokens)) + ' of its words have three or more syllables.';
        else if (v.text === 'A little hard') line += ' That is a little above ' + targetText(tg) + '.';
        else if (v.text === 'Very easy') line += ' That is well below ' + targetText(tg) + ', so it may feel childish.';
        else line += ' That suits ' + targetText(tg) + '.';
      }
      if (r.x.g === d.Q && kgroups.length >= 2) {
        var nb = kgroups.slice().sort(function (a, b) { return Math.abs(a.grade - r.grade) - Math.abs(b.grade - r.grade); })[0];
        line += ' Its level is closest to ' + gname(nb.g) + '.';
      }
      out.push(line);
    });
    if (focus.length > 6) {
      var gs = focus.map(function (r) { return r.grade; }), lo = Math.min.apply(null, gs), hi = Math.max.apply(null, gs);
      out.push('The texts range from ' + classText(lo) + ' to ' + classText(hi) + '.');
      if (kgroups.length >= 2) out.push(kgroups.map(function (k) { return gname(k.g) + ' reads ' + levelPhrase(k.grade) + ' (grade ' + n1(k.grade) + ')'; }).join('; ') + '.');
    } else if (qs.length && ks.length && kgroups.length >= 2 && !tg) {
      out.push(kgroups.map(function (k) { return gname(k.g) + ' reads ' + levelPhrase(k.grade); }).join('; ') + '.');
    }
    if (!tg) out.push('Choose the class a text is meant for to see whether it suits that class.');
    out.push('The grade is the average of five formulas (Flesch–Kincaid, Gunning fog, SMOG, Coleman–Liau and the automated readability index). A school grade is roughly the same as an Indian class. Formulas count lengths, not ideas: read the hardest sentences below before deciding.');
    return out;
  }
  function readTable(d, rd) {
    var tg = d.read.target;
    return '<div class="table-wrap"><table class="data"><thead><tr><th>Text</th><th class="num">Grade</th><th>Level</th>' + (tg ? '<th>For ' + esc(targetText(tg)) + '</th>' : '') +
      '<th class="num">Flesch ease</th><th class="num">Flesch–Kincaid</th><th class="num">Fog</th><th class="num">SMOG</th><th class="num">Coleman–Liau</th><th class="num">ARI</th></tr></thead><tbody>' +
      rd.map(function (r) {
        var v = verdict(r.grade, tg), s = r.s;
        return '<tr><td>' + swatchName(d, r.x.g, short(r.x.name)) + '</td><td class="num"><strong>' + n1(r.grade) + '</strong></td><td>' + esc(cap(classText(r.grade))) + '</td>' + (tg ? '<td>' + (v ? '<span class="pill ' + v.cls + '">' + esc(v.text) + '</span>' : '') + '</td>' : '') +
          '<td class="num">' + n0(s.fre) + '</td><td class="num">' + n1(s.fk) + '</td><td class="num">' + n1(s.fog) + '</td><td class="num">' + n1(s.smog) + '</td><td class="num">' + n1(s.cli) + '</td><td class="num">' + n1(s.ari) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function readChart(d, rd) {
    var tg = d.read.target, rows = rd.slice(0, 40).map(function (r) { return { label: short(r.x.name), value: Math.max(0, r.grade), text: n1(r.grade), cls: clsOf(d, r.x.g) }; });
    return C.bars(rows, { compact: rows.length > 12, ref: tg ? (tg === 13 ? 14 : tg) : null, refLabel: tg ? 'Dashed line: ' + targetText(tg) : '' });
  }
  function readDetail(d, rd, forFile) {
    var pickR = rd.filter(function (r) { return r.x.t.id === d.read.text; })[0];
    if (!pickR) { var qs = rd.filter(function (r) { return r.x.g === d.Q; }); pickR = (qs.length ? qs : rd).slice().sort(function (a, b) { return b.grade - a.grade; })[0]; }
    if (!pickR) return '';
    var a = pickR.x.a, hs = S.hardSentences(a, 3), lw = S.longWords(a, 12), sw = S.plainSwaps(a).slice(0, 14);
    var html = forFile ? '<h3>Hardest parts of ' + esc(pickR.x.name) + '</h3>' :
      '<label class="field wide"><span>Text to look at closely</span>' + selectEl('read.text', pickR.x.t.id, rd.map(function (r) { return [r.x.t.id, short(r.x.name) + ' (grade ' + n1(r.grade) + ')']; }), 'res', 'Text to look at closely') + '</label>';
    html += '<h3>The hardest sentences</h3><ol class="hard-list">' + hs.map(function (s) { return '<li><p>' + esc(s.text.length > 600 ? s.text.slice(0, 600) + '…' : s.text) + '</p><span class="muted small">' + plural(s.words, 'word', 'words') + ', ' + plural(s.poly, 'long word', 'long words') + ' (three or more syllables)</span></li>'; }).join('') + '</ol>';
    if (sw.length) html += '<h3>Plainer words to try</h3><div class="table-wrap"><table class="mini"><thead><tr><th>Instead of</th><th>Try</th><th class="num">Times</th></tr></thead><tbody>' +
      sw.map(function (x) { return '<tr><td>' + esc(x.w) + '</td><td><strong>' + esc(x.plain) + '</strong></td><td class="num">' + n0(x.n) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    if (lw.length) html += '<h3>Commonest long words</h3><p class="chips">' + lw.map(function (x) { return '<span class="chip">' + esc(x.w) + (x.n > 1 ? ' <b>' + x.n + '</b>' : '') + '</span>'; }).join('') + '</p>';
    var tips = [];
    if (pickR.s.sentMean > 18) tips.push('Split sentences of more than 20 words into two; aim for about ' + (d.read.target && d.read.target <= 8 ? '10 to 12' : '15 to 18') + ' words a sentence.');
    if (sw.length >= 3) tips.push('Swap formal words for the plainer ones above; they mean the same and every reader knows them.');
    if (pickR.x.a.poly / Math.max(1, pickR.s.tokens) > 0.15) tips.push('Explain or replace long technical words the first time they appear.');
    if (tips.length) html += plainBox(tips);
    return html;
  }

  // ---------- results: word habits ----------
  function habitData(d) {
    var A = attData(d), kg = A.groups;
    var tell = S.telling(A.att, 12), mk = S.markers(kg.map(function (g) { return { texts: textItems(d, g).map(function (x) { return x.a; }) }; }));
    var qx = A.qs.filter(function (x) { return x.t.id === d.habit.q; })[0] || A.qs[0] || null;
    return { A: A, kg: kg, tell: tell, mk: mk, qx: qx };
  }
  function habitWords(d, h) {
    var out = [];
    if (h.kg.length < 2) return ['Word habits compare two or more known groups. Add texts to at least two groups on the Texts tab.'];
    h.tell.slice(0, 3).forEach(function (t, i) {
      var parts = h.kg.map(function (g, j) { return gname(g) + ' ' + n2(t.cand[j]); });
      out.push((i === 0 ? 'The small words that separate the groups most: ' : '') + q(disp(t.w)) + ' per 1,000 words: ' + parts.join(', ') + '.');
    });
    var mkText = h.kg.map(function (g, j) { var l = h.mk[j].slice(0, 4).map(function (x) { return q(disp(x.w)); }); return l.length ? gname(g) + ' favours ' + listPlain(l) : ''; }).filter(Boolean);
    if (mkText.length) out.push('Marker words (used at least three times as often as by the others): ' + mkText.join('; ') + '.');
    if (h.qx) {
      var votes = h.kg.map(function () { return 0; });
      h.tell.forEach(function (t) {
        var v = S.per1000(h.qx.a, t.w), best = 0;
        t.cand.forEach(function (c, j) { if (Math.abs(c - v) < Math.abs(t.cand[best] - v)) best = j; });
        votes[best]++;
      });
      out.push('Of these ' + h.tell.length + ' telling words, ' + short(h.qx.name) + ' is closer to ' + listPlain(h.kg.map(function (g, j) { return gname(g) + ' on ' + votes[j]; }).filter(function (x, j) { return votes[j] > 0; })) + '.');
      var used = [];
      h.kg.forEach(function (g, j) { h.mk[j].slice(0, 6).forEach(function (m) { var v = S.per1000(h.qx.a, m.w); if (v > 0) used.push(q(disp(m.w)) + ' (' + gname(g) + ')'); }); });
      if (used.length) out.push(short(h.qx.name) + ' uses these marker words: ' + used.slice(0, 6).join(', ') + '.');
      else if (h.mk.some(function (l) { return l.length; })) out.push(short(h.qx.name) + ' uses none of the top marker words.');
    }
    return out;
  }
  function habitBlocks(d, h, forFile) {
    if (h.kg.length < 2) return '';
    var rows = h.tell.map(function (t) {
      return { label: disp(t.w), vals: h.kg.map(function (g, j) { return { v: t.cand[j], cls: clsOf(d, g), name: g.name }; }), q: h.qx ? { v: S.per1000(h.qx.a, t.w), name: h.qx.name } : null };
    });
    var lg = h.kg.map(function (g) { return { name: g.name, cls: clsOf(d, g) }; });
    var html = '<h3>Telling words</h3><p class="small muted">Times per 1,000 words. Dots: each known group. ' + (h.qx ? 'Diamond: ' + esc(h.qx.name) + '.' : '') + '</p>' + legend(lg) + C.dots(rows);
    html += '<h3>Marker words</h3><div class="mk-grid">' + h.kg.map(function (g, j) {
      var l = h.mk[j].slice(0, 10);
      return '<div><p class="div-title"><span class="swatch ' + clsOf(d, g) + '"></span>' + esc(g.name) + '</p>' + (l.length ? '<div class="table-wrap"><table class="mini"><thead><tr><th>Word</th><th class="num">Per 1,000</th><th class="num">Others</th>' + (h.qx ? '<th class="num" title="' + esc(h.qx.name) + '">' + esc(h.qx.name.length > 16 ? h.qx.name.slice(0, 15) + '…' : h.qx.name) + '</th>' : '') + '</tr></thead><tbody>' +
        l.map(function (m) { var oth = m.others.filter(function (_, k) { return k !== j; }); return '<tr><td>' + esc(disp(m.w)) + '</td><td class="num">' + n2(m.rate) + '</td><td class="num">' + n2(Math.max.apply(null, oth)) + '</td>' + (h.qx ? '<td class="num">' + n2(S.per1000(h.qx.a, m.w)) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted small">No word stands out.</p>') + '</div>';
    }).join('') + '</div>';
    if (!forFile) html += '<p class="small muted">Marker words must appear in at least half of the group’s texts, so topic words that come up in one text only are left out. Words to do with the subject (names, places) can still appear: ignore those.</p>';
    return html;
  }

  // ---------- results: authorship ----------
  function authWords(d, A) {
    var out = [], kg = A.groups, res = A.results, att = A.att;
    if (kg.length < 1) return ['Add texts by at least one known writer (or level, or translator) on the Texts tab.'];
    if (!res.length) return ['Add the texts you want to check to “' + d.Q.name + '” on the Texts tab.'];
    var focus = kg.filter(function (g) { return g.id === d.att.focus; })[0], fi = focus ? kg.indexOf(focus) : -1;
    if (fi >= 0) {
      var own = att.own[fi];
      res.forEach(function (r) {
        var dv = r.d[fi];
        if (!own) out.push(short(r.name) + ' is ' + n2(dv) + ' from ' + gname(focus) + '. Add a second text by ' + gname(focus) + ' to see how far their own texts are from each other.');
        else if (r.fits[fi]) out.push(short(r.name) + ' fits ' + gname(focus) + '’s own writing: its distance (' + n2(dv) + ') is within the range of their own texts from each other (' + n2(Math.min.apply(null, own.vals)) + ' to ' + n2(own.max) + ').' + (r.best === fi ? ' It is also closer to ' + gname(focus) + ' than to anyone else.' : ' Even so, it is a little closer to ' + gname(kg[r.best]) + '.'));
        else out.push(short(r.name) + ' is further from ' + gname(focus) + '’s own writing (' + n2(dv) + ') than any of their texts is from the rest (at most ' + n2(own.max) + ').' + (r.best !== fi ? ' Its closest match is ' + gname(kg[r.best]) + '.' : '') + ' This is a reason to talk about how it was written, not proof that someone else wrote it.');
      });
    } else if (kg.length >= 2) {
      var counts = kg.map(function () { return 0; });
      res.forEach(function (r) { counts[r.best]++; });
      if (res.length > 2) out.push('StyleLab places ' + kg.map(function (g, j) { return counts[j] ? n0(counts[j]) + ' of the ' + n0(res.length) + ' texts closest to ' + gname(g) : ''; }).filter(Boolean).join(' and ') + '.');
      var shown = res.length > 4 ? res.filter(function (r) { return r.strength === 'weak' || res.length > 12; }) : res;
      shown.slice(0, 6).forEach(function (r) {
        var b = kg[r.best], sc = kg[r.second];
        var line = short(r.name) + ' is closest in style to ' + gname(b) + ' (' + n2(r.d[r.best]) + ' against ' + n2(r.d[r.second]) + ' for ' + gname(sc) + ').';
        if (r.strength === 'strong') line += ' This is clear: the same answer in ' + pct(r.consistency) + ' of ' + n0(200) + ' re-runs with different sets of words, and the other measure agrees.';
        else if (r.strength === 'moderate') line += ' This is likely: the same answer in ' + pct(r.consistency) + ' of re-runs' + (r.altAgrees ? ', and the other measure agrees.' : ', but the other measure disagrees.');
        else if (r.fits[r.best] === false && r.consistency >= 0.9) line += ' The same group comes out closest in ' + pct(r.consistency) + ' of re-runs, but this text is further from that group than its own texts are from each other, so treat it as undecided.';
        else line += ' This is a close call (' + pct(r.consistency) + ' of re-runs' + (r.altAgrees ? '' : '; the other measure disagrees') + '), so treat it as undecided.';
        out.push(line);
      });
      if (res.length > 4) {
        var firm = res.filter(function (r) { return r.strength !== 'weak'; }).length;
        out.push(n0(firm) + ' of the ' + n0(res.length) + ' answers are clear or likely' + (firm < res.length ? '; the uncertain ones are named above.' : '.'));
      }
    } else out.push('With one known group StyleLab can only say how close each text is to it. Add a second group to compare.');
    if (att.test.total) {
      var acc = att.test.correct / att.test.total;
      out.push('Check on the known texts: each was taken out in turn and matched again; ' + n0(att.test.correct) + ' of ' + n0(att.test.total) + ' went back to the right group' + (acc >= 0.85 ? ', so the method works well on these writers.' : acc >= 0.7 ? ', so the method works fairly well here.' : '. Treat the results with care: more or longer texts would help.'));
    }
    var shortT = res.filter(function (r) { return r.words < 1000; });
    if (shortT.length) out.push((shortT.length === res.length ? 'All the texts to check are' : plural(shortT.length, 'text is', 'texts are')) + ' under 1,000 words. Style measures need length: below about 1,000 words read the result as a hint, not a finding.');
    out.push('“Closest in style” is never proof of who wrote a text. Topic, genre, editing and time all change how a person writes.');
    return out;
  }
  function authTable(d, A) {
    var kg = A.groups;
    return '<div class="table-wrap"><table class="data"><thead><tr><th>Text</th><th class="num">Words</th>' + kg.map(function (g) { return '<th class="num">' + swatchName(d, g, short(gname(g))) + '</th>'; }).join('') +
      '<th>Closest</th><th class="num">Same in re-runs</th><th>How sure</th></tr></thead><tbody>' +
      A.results.map(function (r) {
        return '<tr><td>' + swatchName(d, d.Q, short(r.name)) + '</td><td class="num">' + n0(r.words) + '</td>' + r.d.map(function (v, j) { return '<td class="num' + (j === r.best ? ' best' : '') + '">' + n2(v) + '</td>'; }).join('') +
          '<td>' + swatchName(d, kg[r.best], gname(kg[r.best])) + '</td><td class="num">' + pct(r.consistency) + '</td><td>' + badge(r.strength) + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="small muted">Numbers are ' + (A.att.method === 'cosine' ? 'cosine Delta' : 'Burrows’ Delta') + ' distances: smaller means closer in style. Re-runs repeat the comparison 200 times, each with a random 70% of the words.</p>';
  }
  function authCharts(d, A) {
    var kg = A.groups, html = '';
    var focus = kg.filter(function (g) { return g.id === d.att.focus; })[0];
    var rows = (focus ? [focus] : kg).slice(0, 4).map(function (g) {
      var j = kg.indexOf(g), own = A.att.own[j];
      return { label: g.name + (own ? ': its own texts (dots) and the texts to check (diamonds)' : ''), cls: clsOf(d, g), own: own ? own.vals : [], qs: A.results.slice(0, 20).map(function (r) { return { v: r.d[j], name: r.name }; }) };
    });
    if (rows.length) html += '<h3>Distance from each group</h3><p class="small muted">Dots: each of the group’s own texts, measured against the rest of the group. Band: the range a text by the same writer usually falls in. Diamonds: the texts to check.</p>' + C.strip(rows);
    return html;
  }
  function testTable(d, A) {
    var t = A.att.test, kg = A.groups;
    if (!t.total) return '';
    var wrong = t.rows.filter(function (r) { return r.got !== r.c; });
    return '<p class="small">' + n0(t.correct) + ' of ' + n0(t.total) + ' known texts matched back to their own group.' + (wrong.length ? ' Missed: ' + esc(wrong.map(function (r) { var it = allItems(d).filter(function (x) { return x.a === r.a; })[0]; return (it ? it.name : '?') + ' (went to ' + gname(kg[r.got]) + ')'; }).join('; ')) + '.' : '') + '</p>';
  }

  // ---------- results: style map ----------
  function mapData(d) {
    var A = attData(d), items = allItems(d);
    if (items.length < 3) return null;
    var feats = A.att.feats, known = items.map(function (x) { return x.g !== d.Q; });
    var p = S.pca(items.map(function (x) { return x.a; }), feats);
    if (!p) return null;
    var near = S.nearestKnown(items.map(function (x) { return x.a; }), known, feats);
    return { items: items, p: p, near: near, known: known };
  }
  function mapWords(d, m) {
    var out = [];
    if (!m) return ['The style map needs at least three texts.'];
    var same = 0, tot = 0;
    m.items.forEach(function (x, i) { if (!m.known[i] || m.near[i].j < 0 || textItems(d, x.g).length < 2) return; tot++; if (m.items[m.near[i].j].g === x.g) same++; });
    if (tot >= 3 && knownGroups(d).length >= 2) out.push(same === tot ? 'Every known text’s nearest neighbour is from its own group, so the groups really do write differently.' :
      same >= tot * 0.7 ? n0(same) + ' of ' + n0(tot) + ' known texts have a nearest neighbour from their own group: the groups mostly keep apart.' : 'Only ' + n0(same) + ' of ' + n0(tot) + ' known texts have a nearest neighbour from their own group, so the groups overlap a lot.');
    var qi = m.items.map(function (x, i) { return i; }).filter(function (i) { return !m.known[i]; });
    if (qi.length && qi.length <= 6) qi.forEach(function (i) { var n = m.near[i]; if (n.j >= 0) out.push(short(m.items[i].name) + ' sits nearest to ' + short(m.items[n.j].name) + ' (' + gname(m.items[n.j].g) + ').'); });
    else if (qi.length) {
      var cnt = {};
      qi.forEach(function (i) { var n = m.near[i]; if (n.j >= 0) { var g = gname(m.items[n.j].g); cnt[g] = (cnt[g] || 0) + 1; } });
      out.push('Nearest known text for each of the ' + plural(qi.length, 'text', 'texts') + ' to check: ' + Object.keys(cnt).map(function (g) { return n0(cnt[g]) + ' from ' + g; }).join(', ') + '.');
    }
    out.push('The map squeezes many word counts into two directions, so texts close on the map are usually close in style, but not always. The Authorship tab measures distances in full.');
    return out;
  }
  function mapChart(d, m) {
    if (!m) return '';
    var many = m.items.length > 24;
    var pts = m.items.map(function (x, i) { return { x: m.p.pts[i][0], y: m.p.pts[i][1], cls: clsOf(d, x.g), name: x.name + ' (' + x.g.name + ')', short: x.name.replace(/:.*$/, ''), q: !m.known[i], label: !many || !m.known[i] }; });
    var lg = knownGroups(d).map(function (g) { return { name: g.name, cls: clsOf(d, g) }; });
    if (qItems(d).length) lg.push({ name: d.Q.name + ' (diamonds)', cls: 'sq' });
    var L = m.p.load[0];
    return legend(lg) + C.scatter(pts, { xTitle: 'Left: more “' + L.neg.slice(0, 3).join('”, “') + '” · Right: more “' + L.pos.slice(0, 3).join('”, “') + '”' }) +
      '<p class="small muted">The two directions explain ' + pct(m.p.explained[0]) + ' and ' + pct(m.p.explained[1]) + ' of the differences between the texts (principal component analysis of the word rates used on Authorship). Up: more “' + esc(m.p.load[1].pos.slice(0, 3).join('”, “')) + '”; down: more “' + esc(m.p.load[1].neg.slice(0, 3).join('”, “')) + '”.</p>';
  }

  // ---------- screens ----------
  var current = { d: null, step: null };
  function route() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    window.scrollTo(0, 0);
    if (parts[0] === 's' && parts[1]) {
      var d = find(parts[1]);
      if (!d) { go('#/'); return; }
      var step = STEPS.some(function (s) { return s[0] === parts[2]; }) ? parts[2] : 'texts';
      renderItem(d, step);
    } else if (parts[0] === 'about') renderAbout();
    else renderHome();
  }
  function headline(d) {
    var words = 0;
    allItems(d).forEach(function (x) { words += x.a.words.length; });
    return plural(knownGroups(d).length, 'known group', 'known groups') + ' · ' + plural(qItems(d).length, 'text to check', 'texts to check') + ' · ' + plural(words, 'word', 'words');
  }
  function renderHome() {
    current.d = null;
    document.title = 'StyleLab';
    var list = items.slice().sort(function (a, b) { return a.updated < b.updated ? 1 : -1; }), html = [];
    html.push('<section class="hero"><h1>Every writer leaves fingerprints. StyleLab finds them.</h1>' +
      '<p>Compare writing styles from the small words people use without thinking, their sentences and their punctuation. See whose writing a text is closest to, whether a new essay matches a student’s earlier work, how two translations differ, and whether a chapter suits the class it is written for.</p>' +
      '<div class="hero-actions"><button type="button" class="primary" data-act="new" data-t="custom">New style study</button>' +
      '<button type="button" class="secondary" data-act="import">Open a study file</button></div></section>');
    html.push('<section class="install-banner" id="install-banner" hidden><div><strong>Install StyleLab</strong><p>Add it to your home screen. It works without internet.</p></div><button type="button" class="primary" id="install-main">Install app</button></section>');
    if (list.length) {
      html.push('<h2 class="section-title">Your studies</h2><ul class="decision-list">');
      list.forEach(function (d) {
        html.push('<li class="decision-card"><a href="#/s/' + esc(d.id) + '/texts"><strong>' + esc(d.title) + '</strong><span class="muted small">' + esc(d.groups.map(function (g) { return g.name; }).join(', ')) + ' · ' + esc(dateText(d.updated)) + '</span>' +
          '<span class="small res-line">' + esc(headline(d)) + '</span></a><button type="button" class="icon-btn" data-act="delete" data-id="' + esc(d.id) + '" aria-label="Delete ' + esc(d.title) + '" title="Delete">✕</button></li>');
      });
      html.push('</ul>');
    }
    html.push('<h2 class="section-title">Start from a real-life example</h2><ul class="template-grid">');
    D.TEMPLATES.forEach(function (t) {
      html.push('<li><button type="button" class="template" data-act="new" data-t="' + t.id + '"><span class="t-mark" aria-hidden="true">' + esc(t.mark) + '</span><strong>' + esc(t.title) + '</strong><span class="muted small">' + esc(t.blurb) + '</span></button></li>');
    });
    html.push('</ul><p class="footnote">Your texts are kept on this device only. Nothing is sent anywhere. The Federalist Papers and the Iliad translations are in the public domain; the essays and textbook passages are invented samples. <a href="#/about">How StyleLab works</a></p>');
    main.innerHTML = html.join('');
    refreshInstall();
  }
  function renderAbout() {
    current.d = null;
    document.title = 'How it works · StyleLab';
    main.innerHTML = '<article class="prose"><p><a href="#/" class="back">← All studies</a></p><h1>How StyleLab works</h1>' +
      '<h2>The idea</h2><p>Writers choose their nouns and verbs on purpose, to suit the topic. The small words (the, of, upon, whilst, but, which, very) and habits such as sentence length and punctuation are used without thinking, and stay much the same from one text to the next. Stylometry compares these unconscious habits. It is the method used in the famous Federalist Papers study (Mosteller and Wallace 1964) and in modern authorship research.</p>' +
      '<h2>Words and sentences</h2><p>A word is a run of letters, with apostrophes and hyphens inside it kept. Capitals are ignored. A sentence ends at a full stop, question mark or exclamation mark followed by a space, or at a blank line; common abbreviations and initials do not end a sentence.</p>' +
      '<h2>Which words are compared</h2><p>By default, the commonest function words (a built-in list of about 200 articles, pronouns, prepositions, conjunctions, auxiliary verbs and similar words) in the known texts; you can choose 30 to 200 of them, or the commonest words of any kind. With “Add sentence and punctuation habits” on, nine more measures join them: words a sentence, letters a word, commas a sentence, and semicolons, colons, dashes, questions, exclamations and short forms per 1,000 words.</p>' +
      '<h2>Burrows’ Delta</h2><p>Each word’s rate in each text is turned into a z-score: (rate − mean rate in the known texts) ÷ standard deviation. A group’s profile is the same for all its texts pooled together. Delta between a text and a group is the mean absolute difference of their z-scores (Burrows 2002); smaller means closer. Cosine Delta is 1 − the cosine of the angle between the two lists of z-scores (Smith and Aldridge 2011); it often does better when texts differ in length. StyleLab reports one and checks it against the other.</p>' +
      '<h2>How sure the answer is</h2><p>Re-runs: the comparison is repeated 200 times, each time with a random 70% of the words, and StyleLab counts how often the same group comes out closest. Margin: how much further the second-closest group is. Own range: each of a group’s texts is measured against the rest of the group; a text within 1.2 times the largest of these distances is “within the range” of that writer. Check on known texts: each known text is taken out in turn and matched again, to show how well the method separates these particular writers. The answer is called clear, likely or uncertain from these checks and from the length of the text (under 500 words counts against it, under 1,500 a little).</p>' +
      '<h2>Marker and telling words</h2><p>Telling words are the compared words whose group profiles differ most. Marker words are any words that one group uses at least three times as often as every other group, at least four times in all, and in at least half of its texts.</p>' +
      '<h2>Style map</h2><p>Principal component analysis of the z-scores of all the texts, found by power iteration. The two directions that spread the texts most are drawn across and up; the words that push texts each way are named.</p>' +
      '<h2>Reading level</h2><p>Flesch reading ease = 206.835 − 1.015 × (words ÷ sentences) − 84.6 × (syllables ÷ words); Flesch–Kincaid grade = 0.39 × (words ÷ sentences) + 11.8 × (syllables ÷ words) − 15.59; Gunning fog = 0.4 × (words ÷ sentences + 100 × words of three or more syllables ÷ words); SMOG = 1.043 × √(words of three or more syllables × 30 ÷ sentences) + 3.1291; Coleman–Liau = 0.0588 × letters per 100 words − 0.296 × sentences per 100 words − 15.8; automated readability index = 4.71 × letters per word + 0.5 × words per sentence − 21.43. StyleLab’s grade is the mean of the last five, and a US school grade is taken as roughly the same Indian class. Syllables are counted by a rule of thumb. The formulas were made for modern prose, so treat them as a guide for verse and old texts.</p>' +
      '<h2>Example texts</h2><p>The Federalist Papers are from Project Gutenberg (eBook 18, by way of the GITenberg copy); the authors given for the known papers are those in that edition. The Iliad translations of Samuel Butler (eBook 2199) and Alexander Pope (eBook 6130) are from the same source, with Pope’s summaries, picture captions and note numbers removed. All are in the public domain. The essays and the textbook passages were written for StyleLab; the students in them are not real.</p>' +
      '<p class="muted">StyleLab measures habits; it cannot read minds. “Closest in style” is evidence to weigh with everything else you know, never proof.</p></article>';
  }
  function itemHeader(d, step) {
    var tabs = STEPS.map(function (s, i) {
      return '<a href="#/s/' + esc(d.id) + '/' + s[0] + '" class="tab' + (s[0] === step ? ' active' : '') + '"' + (s[0] === step ? ' aria-current="page"' : '') + '><span class="n">' + (i + 1) + '</span>' + s[1] + '</a>';
    }).join('');
    return '<div class="dhead"><a href="#/" class="back">← All studies</a>' +
      '<div class="title-row"><input class="title-input" data-path="title" data-kind="str" data-redraw="none" value="' + esc(d.title) + '" aria-label="Study name" maxlength="120">' +
      '<details class="menu"><summary aria-label="More actions">⋯</summary><div class="menu-list">' +
      '<button type="button" data-act="export">Save as a file</button><button type="button" data-act="csv">Download the tables (CSV)</button>' +
      '<button type="button" data-act="duplicate">Make a copy</button><button type="button" data-act="delete" data-id="' + esc(d.id) + '">Delete</button></div></details></div>' +
      '<nav class="tabs" aria-label="Steps">' + tabs + '</nav></div>' +
      (d.example && !d.hideExample ? '<div class="example-banner" role="note"><p>This is a ready-made example. Change the texts or add your own.</p><div><button type="button" class="link-btn" data-act="hide-example">Hide this</button></div></div>' : '');
  }
  function stepNav(d, step) {
    var i = STEPS.findIndex(function (s) { return s[0] === step; }), prev = STEPS[i - 1], next = STEPS[i + 1];
    return '<div class="step-nav">' + (prev ? '<a class="secondary btn" href="#/s/' + esc(d.id) + '/' + prev[0] + '">← ' + prev[1] + '</a>' : '<span></span>') +
      (next ? '<a class="primary btn" href="#/s/' + esc(d.id) + '/' + next[0] + '">' + next[1] + ' →</a>' : '<span></span>') + '</div>';
  }
  function renderItem(d, step) {
    current.d = d; current.step = step;
    document.title = d.title + ' · StyleLab';
    main.innerHTML = itemHeader(d, step) + '<div id="step" class="step"></div>' + stepNav(d, step);
    renderStep();
    var act = main.querySelector('.tab.active');
    if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  var STEP_FN = {}, RES_FN = {};
  function renderStep() {
    var el = document.getElementById('step');
    if (!el || !current.d) return;
    var y = window.scrollY;
    el.innerHTML = STEP_FN[current.step](current.d);
    window.scrollTo(0, y);
  }
  function refreshResults() {
    var el = document.getElementById('res');
    if (!el || !current.d) { renderStep(); return; }
    if (RES_FN[current.step]) el.innerHTML = RES_FN[current.step](current.d);
    else renderStep();
  }

  // Texts
  var splitMode = 'one';
  function groupKey(d, g) { return g === d.Q ? 'Q' : 'groups.' + gIndex(d, g); }
  function groupCard(d, g) {
    var key = groupKey(d, g), isQ = g === d.Q, words = 0, gi = gIndex(d, g);
    g.texts.forEach(function (t) { words += an(d, t).words.length; });
    var targets = d.groups.filter(function (x) { return x !== g; }).map(function (x) { return [groupKey(d, x), x.name]; });
    if (!isQ) targets.push(['Q', d.Q.name]);
    var rows = g.texts.map(function (t, i) {
      return '<li class="text-row"><div class="text-top"><input class="name-in" data-path="' + key + '.texts.' + i + '.name" data-kind="str" data-redraw="none" value="' + esc(t.name) + '" aria-label="Name of text ' + (i + 1) + '" maxlength="120">' +
        '<span class="wc">' + plural(an(d, t).words.length, 'word', 'words') + '</span>' +
        (targets.length ? '<select class="move-sel" data-act-change="move" data-from="' + key + '" data-i="' + i + '" aria-label="Move ' + esc(t.name) + ' to another group"><option value="">Move…</option>' + targets.map(function (o) { return '<option value="' + esc(o[0]) + '">To ' + esc(short(o[1])) + '</option>'; }).join('') + '</select>' : '') +
        '<button type="button" class="icon-btn" data-act="del-text" data-g="' + key + '" data-i="' + i + '" title="Remove" aria-label="Remove ' + esc(t.name) + '">✕</button></div>' +
        '<details' + (t.text ? '' : ' open') + '><summary>Read or edit</summary><textarea data-path="' + key + '.texts.' + i + '.text" data-kind="body" aria-label="Text of ' + esc(t.name) + '" placeholder="Paste the text here">' + esc(t.text) + '</textarea></details></li>';
    }).join('');
    return '<section class="card corpus-card ' + clsOf(d, g) + (isQ ? ' q-card' : '') + '"><h2><span class="group-dot"></span>' + (isQ ? 'Texts to check' : 'Known group ' + (gi + 1)) +
      (!isQ && d.groups.length > 1 ? '<button type="button" class="link-btn right" data-act="del-group" data-i="' + gi + '">Remove group</button>' : '') + '</h2>' +
      '<label class="field"><span>' + (isQ ? 'Name for these texts' : 'Name (a writer, translator or level)') + '</span><input class="name-in" data-path="' + key + '.name" data-kind="str" data-redraw="none" value="' + esc(g.name) + '" maxlength="80"></label>' +
      '<p class="muted small">' + plural(g.texts.length, 'text', 'texts') + ' · ' + plural(words, 'word', 'words') + '</p>' +
      (rows ? '<ul class="text-list">' + rows + '</ul>' : '<p class="muted">' + (isQ ? 'Optional. Put here the texts whose writer or level you want to check.' : 'Add texts you know this writer wrote, or that belong to this level.') + '</p>') +
      '<div class="add-row"><button type="button" class="secondary small-btn" data-act="add-text" data-g="' + key + '">Paste a text</button><button type="button" class="secondary small-btn" data-act="open-txt" data-g="' + key + '">Open .txt files</button></div></section>';
  }
  STEP_FN.texts = function (d) {
    var kg = knownGroups(d), words = [], total = 0;
    allItems(d).forEach(function (x) { total += x.a.words.length; });
    if (!hasAny(d)) words.push('Put texts you know into the known groups (one group for each writer, translator or level), and the texts you want to check into “Texts to check”.');
    else {
      words.push(plural(kg.length, 'known group', 'known groups') + ' with ' + plural(kg.reduce(function (s, g) { return s + textItems(d, g).length; }, 0), 'text', 'texts') + '; ' + plural(qItems(d).length, 'text', 'texts') + ' to check; ' + plural(total, 'word', 'words') + ' in all.');
      var thin = kg.filter(function (g) { return textItems(d, g).length < 2; });
      if (thin.length) words.push('Give each known group at least two texts (three or more is better), so StyleLab can see how much a writer varies.');
      var shortQ = qItems(d).filter(function (x) { return x.a.words.length < 1000; });
      if (shortQ.length) words.push(plural(shortQ.length, 'text', 'texts') + ' to check ' + (shortQ.length === 1 ? 'is' : 'are') + ' under 1,000 words. Results for short texts are only a rough guide.');
    }
    return (d.guide ? '<div class="guide"><p class="eyebrow">About this example</p><p>' + esc(d.guide) + '</p></div>' : '') + plainBox(words) +
      d.groups.map(function (g) { return groupCard(d, g); }).join('') +
      (d.groups.length < MAX_GROUPS ? '<div class="btn-row"><button type="button" class="secondary" data-act="add-group">Add another known group</button></div>' : '') +
      groupCard(d, d.Q) +
      '<section class="card"><h2>Opening files</h2><label class="field wide"><span>When opening a .txt file</span>' +
      '<select id="split-mode" aria-label="How to split a file"><option value="one"' + (splitMode === 'one' ? ' selected' : '') + '>Each file is one text</option><option value="heading"' + (splitMode === 'heading' ? ' selected' : '') + '>Start a new text at each line beginning ###</option><option value="blank"' + (splitMode === 'blank' ? ' selected' : '') + '>Each paragraph is a text</option></select></label>' +
      '<p class="small muted">Plain text files (.txt) in UTF-8. You can select several files at once. To use a Word or PDF file, copy its text and paste it. Leave out titles, headings, quotations by other people and reference lists: they are not the writer’s own style.</p></section>';
  };

  // Style
  STEP_FN.style = function (d) {
    if (needTexts(d)) return needTexts(d);
    var sd = styleData(d);
    return '<section class="card"><h2>Style at a glance</h2>' + plainBox(styleWords(d, sd)) + styleCharts(d, sd) + '<h3>All the measures</h3>' + styleTable(d, sd) + '</section>';
  };

  // Readability
  var TARGETS = [[0, 'No class chosen']].concat([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (c) { return [c, 'Class ' + c]; })).concat([[13, 'College']]);
  STEP_FN.read = function (d) {
    if (needTexts(d)) return needTexts(d);
    return '<section class="card"><h2>Reading level</h2><div class="controls"><label class="field"><span>Meant for</span>' + selectEl('read.target', d.read.target, TARGETS, 'res', 'Class the texts are meant for') + '</label></div><div id="res">' + RES_FN.read(d) + '</div></section>';
  };
  RES_FN.read = function (d) {
    var rd = readData(d);
    return plainBox(readWords(d, rd)) + '<h3>Grade of each text</h3>' + readChart(d, rd) + readTable(d, rd) + '<h3 class="mt2">A closer look</h3>' + readDetail(d, rd, false);
  };

  // Word habits
  STEP_FN.habits = function (d) {
    if (needTexts(d)) return needTexts(d);
    var qs = qItems(d);
    return '<section class="card"><h2>Word habits</h2><p class="small muted">The small words that tell the known groups apart, and which of them each text uses.</p>' +
      (qs.length ? '<div class="controls"><label class="field"><span>Text to compare</span>' + selectEl('habit.q', (qs.filter(function (x) { return x.t.id === d.habit.q; })[0] || qs[0]).t.id, qs.map(function (x) { return [x.t.id, short(x.name)]; }), 'res', 'Text to compare') + '</label></div>' : '') +
      '<div id="res">' + RES_FN.habits(d) + '</div></section>';
  };
  RES_FN.habits = function (d) { var h = habitData(d); return plainBox(habitWords(d, h)) + habitBlocks(d, h, false); };

  // Authorship
  STEP_FN.author = function (d) {
    if (needTexts(d)) return needTexts(d);
    var kg = knownGroups(d);
    return '<section class="card"><h2>Authorship</h2><p class="small muted">Which known group each text is closest to in style, and how sure that is.</p>' +
      '<div class="controls"><label class="field"><span>Words to compare</span>' + selectEl('att.mode', d.att.mode, [['fw', 'Function words'], ['mfw', 'Commonest words of any kind']], 'res', 'Words to compare') + '</label>' +
      '<label class="field"><span>How many</span>' + selectEl('att.n', d.att.n, [[30, '30'], [50, '50'], [100, '100'], [150, '150'], [200, '200']], 'res', 'How many words') + '</label>' +
      '<label class="field"><span>Measure</span>' + selectEl('att.method', d.att.method, [['delta', 'Burrows’ Delta'], ['cosine', 'Cosine Delta']], 'res', 'Distance measure') + '</label>' +
      '<label class="field"><span>Check against one writer</span>' + selectEl('att.focus', d.att.focus, [['', 'No, compare them all']].concat(kg.map(function (g) { return [g.id, g.name]; })), 'res', 'Check against one writer') + '</label></div>' +
      check('att.habits', d.att.habits, 'Add sentence and punctuation habits', 'res') +
      '<div id="res">' + RES_FN.author(d) + '</div></section>';
  };
  RES_FN.author = function (d) {
    var A = attData(d);
    if (!A.groups.length || !A.results.length) return plainBox(authWords(d, A));
    return plainBox(authWords(d, A)) + authCards(d, A) + authCharts(d, A) + '<h3>All the distances</h3>' + authTable(d, A) + '<h3>Check on the known texts</h3>' + (testTable(d, A) || '<p class="small muted">Needs two or more groups with at least two texts each.</p>');
  };
  function authCards(d, A) {
    var kg = A.groups;
    return '<ul class="verdicts">' + A.results.slice(0, 30).map(function (r) {
      var max = Math.max.apply(null, r.d.filter(isFinite));
      return '<li class="verdict"><div class="v-top"><strong>' + esc(r.name) + '</strong>' + badge(r.strength) + '</div><p class="small">Closest: ' + swatchName(d, kg[r.best], kg[r.best].name) + ' · ' + plural(r.words, 'word', 'words') + '</p>' +
        '<div class="v-bars">' + kg.map(function (g, j) { return '<div class="v-row"><span class="nm">' + esc(short(gname(g))) + '</span><span class="bar"><span class="fill ' + clsOf(d, g) + '" style="width:' + (r.d[j] / max * 100).toFixed(1) + '%"></span></span><span class="val">' + n2(r.d[j]) + '</span></div>'; }).join('') + '</div></li>';
    }).join('') + '</ul><p class="small muted">Shorter bar = closer in style.</p>';
  }

  // Style map
  STEP_FN.map = function (d) {
    if (needTexts(d)) return needTexts(d);
    var m = mapData(d);
    return '<section class="card"><h2>Style map</h2><p class="small muted">Every text placed by its word habits: texts written alike sit close together.</p>' + plainBox(mapWords(d, m)) + mapChart(d, m) + '</section>';
  };

  // Report
  function reportBody(d) {
    var parts = [];
    parts.push('<header class="r-head"><p class="r-brand">StyleLab report</p><h1>' + esc(d.title) + '</h1><p class="muted">' + esc(dateText(new Date().toISOString())) + ' · ' + esc(headline(d)) + '</p></header>');
    if (d.guide) parts.push('<p>' + esc(d.guide) + '</p>');
    var groups = d.groups.concat([d.Q]).filter(function (g) { return g.texts.length; });
    parts.push('<section><h2>Texts</h2><div class="table-wrap"><table class="mini"><thead><tr><th>Group</th><th class="num">Texts</th><th class="num">Words</th><th>Texts</th></tr></thead><tbody>' +
      groups.map(function (g) { var l = textItems(d, g); return '<tr><td>' + swatchName(d, g, g.name) + '</td><td class="num">' + n0(l.length) + '</td><td class="num">' + n0(l.reduce(function (s, x) { return s + x.a.words.length; }, 0)) + '</td><td class="small">' + esc(l.map(function (x) { return x.name; }).join('; ')) + '</td></tr>'; }).join('') + '</tbody></table></div></section>');
    if (!hasAny(d)) return '<article class="report">' + parts.join('') + '</article>';
    var A = attData(d);
    if (A.groups.length && A.results.length) parts.push('<section><h2>Authorship</h2>' + plainBox(authWords(d, A)) + authTable(d, A) + authCharts(d, A) + (testTable(d, A) ? '<h3>Check on the known texts</h3>' + testTable(d, A) : '') +
      '<p class="small muted">Compared: ' + (A.att.mode === 'fw' ? 'the ' + n0(A.att.feats.length) + ' commonest function words' : 'the ' + n0(A.att.feats.length) + ' commonest words') + (A.att.habits ? ', with sentence and punctuation habits' : '') + '.</p></section>');
    var sd = styleData(d);
    parts.push('<section><h2>Style</h2>' + plainBox(styleWords(d, sd)) + styleCharts(d, sd) + styleTable(d, sd) + '</section>');
    var rd = readData(d);
    parts.push('<section><h2>Reading level' + (d.read.target ? ' (meant for ' + esc(targetText(d.read.target)) + ')' : '') + '</h2>' + plainBox(readWords(d, rd)) + readChart(d, rd) + readTable(d, rd) + readDetail(d, rd, true) + '</section>');
    var h = habitData(d);
    if (h.kg.length >= 2) parts.push('<section><h2>Word habits</h2>' + plainBox(habitWords(d, h)) + habitBlocks(d, h, true) + '</section>');
    var m = mapData(d);
    if (m) parts.push('<section><h2>Style map</h2>' + plainBox(mapWords(d, m)) + mapChart(d, m) + '</section>');
    parts.push('<footer class="r-foot"><p>Made with StyleLab. Style distances by Burrows’ Delta (Burrows 2002) and cosine Delta (Smith and Aldridge 2011) over function-word rates and, where chosen, sentence and punctuation habits; firmness from 200 re-runs on random 70% subsets of the words, the margin to the next group, each group’s own range and a leave-one-out check on the known texts. Reading level by the Flesch, Flesch–Kincaid, Gunning fog, SMOG, Coleman–Liau and automated readability formulas. ' +
      (d.example ? 'The example texts are public-domain works from Project Gutenberg (the Federalist Papers; the Iliad translated by Samuel Butler and by Alexander Pope) or invented samples (the essays and textbook passages). ' : '') + '“Closest in style” is evidence to weigh, never proof of who wrote a text.</p></footer>');
    return '<article class="report">' + parts.join('') + '</article>';
  }
  STEP_FN.report = function (d) {
    return '<div class="btn-row report-actions"><button type="button" class="primary" data-act="report-download">Download report</button><button type="button" class="secondary" data-act="print">Print or save as PDF</button>' +
      '<button type="button" class="secondary" data-act="csv">Download tables (CSV)</button><button type="button" class="secondary" data-act="export">Save study as a file</button></div>' +
      '<p class="small muted">The report is a web page you can open on any device, email or print. It uses the settings you chose on each tab. The CSV opens in Excel or Google Sheets. The study file, with all the texts, opens again in StyleLab.</p>' + reportBody(d);
  };
  var reportCss = null;
  function getReportCss() {
    if (reportCss) return Promise.resolve(reportCss);
    return fetch('css/report.css').then(function (r) { return r.text(); }).then(function (t) { reportCss = t; return t; });
  }

  // CSV
  function csvAll(d) {
    var rows = [['StyleLab', d.title], []];
    if (!hasAny(d)) return rows;
    var A = attData(d);
    if (A.groups.length && A.results.length) {
      rows.push(['Authorship (' + (A.att.method === 'cosine' ? 'cosine Delta' : "Burrows' Delta") + '; smaller is closer)']);
      rows.push(['Text', 'Words'].concat(A.groups.map(function (g) { return g.name; })).concat(['Closest', 'Same in re-runs', 'How sure']));
      A.results.forEach(function (r) { rows.push([r.name, r.words].concat(r.d.map(function (v) { return v.toFixed(3); })).concat([A.groups[r.best].name, (r.consistency * 100).toFixed(0) + '%', STRENGTH[r.strength]])); });
      rows.push([]);
    }
    var sd = styleData(d);
    rows.push(['Style'], ['Text', 'Group', 'Words', 'Sentences'].concat(HABITS.map(function (h) { return h[1]; })));
    sd.texts.forEach(function (r) { rows.push([r.x.name, r.x.g.name, r.m.tokens, r.m.sentences].concat(HABITS.map(function (h) { var v = r.m[h[0]]; return isFinite(v) ? (h[2] === 'pct' ? (v * 100).toFixed(1) : v.toFixed(2)) : ''; }))); });
    rows.push([], ['Reading level'], ['Text', 'Group', 'Grade (mean)', 'Flesch reading ease', 'Flesch-Kincaid', 'Gunning fog', 'SMOG', 'Coleman-Liau', 'ARI']);
    readData(d).forEach(function (r) { var s = r.s; rows.push([r.x.name, r.x.g.name, r.grade.toFixed(1), s.fre.toFixed(1), s.fk.toFixed(1), s.fog.toFixed(1), s.smog.toFixed(1), s.cli.toFixed(1), s.ari.toFixed(1)]); });
    var h = habitData(d);
    if (h.kg.length >= 2) {
      rows.push([], ['Telling words (per 1,000 words)'], ['Word'].concat(h.kg.map(function (g) { return g.name; })).concat(h.A.qs.map(function (x) { return x.name; })));
      h.tell.forEach(function (t) { rows.push([t.w].concat(t.cand.map(function (v) { return v.toFixed(3); })).concat(h.A.qs.map(function (x) { return S.per1000(x.a, t.w).toFixed(3); }))); });
    }
    return rows;
  }

  // ---------- input ----------
  function setPath(obj, path, val) {
    var ks = path.split('.'), o = obj;
    for (var i = 0; i < ks.length - 1; i++) { o = o[/^\d+$/.test(ks[i]) ? +ks[i] : ks[i]]; if (o == null) return; }
    o[/^\d+$/.test(ks[ks.length - 1]) ? +ks[ks.length - 1] : ks[ks.length - 1]] = val;
  }
  function getPath(obj, path) { return path.split('.').reduce(function (o, k) { return o == null ? o : o[/^\d+$/.test(k) ? +k : k]; }, obj); }
  function redraw(kind) {
    if (kind === 'none') return;
    if (kind === 'step') renderStep(); else refreshResults();
  }
  function applyInput(t, final) {
    var d = current.d, path = t.getAttribute('data-path');
    if (!d || !path) return;
    var kind = t.getAttribute('data-kind'), val;
    if (kind === 'bool') val = t.checked;
    else if (kind === 'num') val = Number(t.value);
    else if (kind === 'body') {
      if (!final) return;
      var tx = getPath(d, path.replace(/\.text$/, ''));
      if (!tx) return;
      var room = MAX_CHARS - totalChars(d) + tx.text.length;
      tx.text = t.value.slice(0, Math.max(0, room)); tx.v = (tx.v || 0) + 1;
      if (t.value.length > room) toast('That is more text than StyleLab can keep in one study. The end was cut.');
      touch(d); renderStep(); return;
    } else val = t.value;
    if (path === 'title') { d.title = String(val).slice(0, 120) || 'Style study'; document.title = d.title + ' · StyleLab'; touch(d); return; }
    setPath(d, path, val);
    if (path === 'opt.numbers') cache = {};
    touch(d);
    if (final || kind === 'bool') redraw(t.getAttribute('data-redraw') || 'res');
  }
  main.addEventListener('input', function (e) { if (e.target.matches('[data-path]')) applyInput(e.target, false); });
  main.addEventListener('change', function (e) {
    if (e.target.id === 'split-mode') { splitMode = e.target.value; return; }
    if (e.target.matches('select.move-sel')) {
      var d = current.d, from = e.target.getAttribute('data-from'), to = e.target.value, i = +e.target.getAttribute('data-i');
      if (!d || !to) return;
      var src = getPath(d, from), dst = getPath(d, to);
      if (src && dst) { var mv = src.texts.splice(i, 1)[0]; if (mv) dst.texts.push(mv); touch(d); renderStep(); toast('Moved to ' + dst.name + '.'); }
      return;
    }
    if (e.target.matches('[data-path]')) applyInput(e.target, true);
  });
  main.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.matches('input[data-path]')) { e.preventDefault(); applyInput(e.target, true); e.target.blur(); }
  });

  function closeMenus() { main.querySelectorAll('details.menu[open]').forEach(function (m) { m.open = false; }); }
  var pendingGroup = 'Q';
  document.addEventListener('click', function (e) {
    if (!e.target.closest('details.menu')) closeMenus();
    var btn = e.target.closest('[data-act]');
    if (!btn || btn.tagName === 'SELECT') return;
    var act = btn.getAttribute('data-act'), d = current.d;
    if (act === 'new') {
      var t = D.TEMPLATES.filter(function (x) { return x.id === btn.getAttribute('data-t'); })[0] || D.TEMPLATES[D.TEMPLATES.length - 1];
      btn.disabled = true;
      if (t.id !== 'custom') toast('Loading the texts…');
      fromTemplate(t).then(function (nd) { items.push(nd); save(); document.getElementById('toast').hidden = true; go('#/s/' + nd.id + '/texts'); })
        .catch(function () { btn.disabled = false; toast('The example texts could not be loaded. Open StyleLab once with internet so it can keep them.'); });
    } else if (act === 'import') document.getElementById('import-file').click();
    else if (act === 'delete') {
      var id = btn.getAttribute('data-id'), it = find(id);
      if (it && confirm('Delete “' + it.title + '”? This cannot be undone.')) { items = items.filter(function (x) { return x.id !== id; }); save(); closeMenus(); go('#/'); }
    } else if (act === 'export' && d) {
      download(slug(d.title) + '.stylelab.json', JSON.stringify({ app: 'StyleLab', version: 1, study: d }), 'application/json'); closeMenus();
    } else if (act === 'csv' && d) { download(slug(d.title) + '.csv', csv(csvAll(d)), 'text/csv;charset=utf-8'); closeMenus(); }
    else if (act === 'duplicate' && d) {
      var cp = clean(copy(d)); cp.id = uid(); cp.title = d.title + ' (copy)'; cp.created = cp.updated = new Date().toISOString();
      items.push(cp); save(); closeMenus(); go('#/s/' + cp.id + '/texts'); toast('Copy made.');
    } else if (act === 'hide-example' && d) { d.hideExample = true; touch(d); var bn = main.querySelector('.example-banner'); if (bn) bn.remove(); }
    else if (act === 'set' && d) {
      var path = btn.getAttribute('data-path'), val = btn.getAttribute('data-val');
      setPath(d, path, btn.getAttribute('data-kind') === 'num' ? Number(val) : val); touch(d); redraw(btn.getAttribute('data-redraw') || 'step');
    } else if (act === 'add-text' && d) {
      var gk = btn.getAttribute('data-g'), G = getPath(d, gk);
      if (textCount(d) >= MAX_TEXTS) { toast('A study can hold up to ' + MAX_TEXTS + ' texts.'); return; }
      G.texts.push({ id: uid(), name: 'Text ' + (G.texts.length + 1), text: '', v: 0 }); touch(d); renderStep();
      var tas = main.querySelectorAll('textarea[data-path^="' + gk + '.texts."]'); if (tas.length) tas[tas.length - 1].focus();
    } else if (act === 'open-txt' && d) { pendingGroup = btn.getAttribute('data-g'); document.getElementById('txt-file').click(); }
    else if (act === 'del-text' && d) {
      var gg = getPath(d, btn.getAttribute('data-g')), ii = +btn.getAttribute('data-i'), tt = gg && gg.texts[ii];
      if (tt && (!tt.text || confirm('Remove “' + tt.name + '”?'))) { gg.texts.splice(ii, 1); touch(d); renderStep(); }
    } else if (act === 'add-group' && d) {
      if (d.groups.length >= MAX_GROUPS) return;
      d.groups.push({ id: uid(), name: 'Writer ' + (d.groups.length + 1), texts: [] }); touch(d); renderStep();
    } else if (act === 'del-group' && d) {
      var gi = +btn.getAttribute('data-i'), grp = d.groups[gi];
      if (grp && d.groups.length > 1 && (!grp.texts.length || confirm('Remove “' + grp.name + '” and its ' + plural(grp.texts.length, 'text', 'texts') + '?'))) {
        d.groups.splice(gi, 1); if (d.att.focus === grp.id) d.att.focus = ''; touch(d); renderStep();
      }
    } else if (act === 'print') window.print();
    else if (act === 'report-download' && d) {
      getReportCss().then(function (css) {
        var html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(d.title) + ' · StyleLab report</title><style>' + css + '</style></head><body>' + reportBody(d) + '</body></html>';
        download(slug(d.title) + '-report.html', html, 'text/html');
      }).catch(function () { toast('The report could not be made. Try again.'); });
    }
  });

  document.getElementById('txt-file').addEventListener('change', function (e) {
    var files = Array.prototype.slice.call(e.target.files || []), d = current.d, G = d && getPath(d, pendingGroup);
    e.target.value = '';
    if (!d || !G || !files.length) return;
    var room = MAX_CHARS - totalChars(d), added = 0, skipped = 0;
    Promise.all(files.map(function (f) {
      return new Promise(function (res) {
        if (f.size > 4e6) { skipped++; res(null); return; }
        var r = new FileReader();
        r.onload = function () { res({ name: f.name.replace(/\.[^.]+$/, ''), text: String(r.result || '') }); };
        r.onerror = function () { skipped++; res(null); };
        r.readAsText(f);
      });
    })).then(function (list) {
      list.forEach(function (f) {
        if (!f) return;
        var parts = splitMode === 'one' ? [{ name: f.name, text: f.text.trim() }] : M.splitText(f.text, splitMode, f.name);
        parts.forEach(function (p) {
          if (!p.text || textCount(d) >= MAX_TEXTS || p.text.length > room) { skipped++; return; }
          room -= p.text.length;
          G.texts.push({ id: uid(), name: p.name.slice(0, 120), text: p.text, v: 0 }); added++;
        });
      });
      touch(d); renderStep();
      toast(plural(added, 'text', 'texts') + ' added' + (skipped ? '; ' + plural(skipped, 'file or part', 'files or parts') + ' left out (too large or too many)' : '') + '.');
    });
  });

  document.getElementById('import-file').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 8e6) { toast('That file is too large to be a StyleLab study.'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!data || data.app !== 'StyleLab' || !data.study) throw new Error('bad');
        var d = clean(data.study);
        if (!d) throw new Error('bad');
        if (find(d.id)) d.id = uid();
        items.push(d); save(); toast('Opened “' + d.title + '”.'); go('#/s/' + d.id + '/texts');
      } catch (err) { toast('That file is not a StyleLab study.'); }
    };
    reader.readAsText(file);
  });

  // ---------- theme ----------
  var themeBtn = document.getElementById('theme');
  function applyTheme(t) {
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme');
    themeBtn.textContent = t === 'light' ? 'Light' : t === 'dark' ? 'Dark' : 'Auto';
    themeBtn.setAttribute('aria-label', 'Theme: ' + themeBtn.textContent + '. Change theme');
  }
  themeBtn.addEventListener('click', function () {
    var cur = localStorage.getItem(THEME) || 'auto', next = cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto';
    try { localStorage.setItem(THEME, next); } catch (e) {}
    applyTheme(next);
  });
  applyTheme(localStorage.getItem(THEME) || 'auto');

  // ---------- install ----------
  var installPrompt = null, workerReady = !('serviceWorker' in navigator), ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function isInstalled() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
  function refreshInstall() {
    var can = !isInstalled() && ((installPrompt !== null && workerReady) || isIOS);
    var banner = document.getElementById('install-banner'), top = document.getElementById('install-top');
    if (banner) banner.hidden = !can;
    if (top) top.hidden = !can || !!banner;
  }
  function startInstall() {
    if (installPrompt) { var p = installPrompt; p.prompt(); p.userChoice.then(function (c) { if (c && c.outcome === 'accepted') installPrompt = null; refreshInstall(); }); return; }
    if (isIOS) { var dlg = document.getElementById('ios-install'); if (dlg && dlg.showModal) dlg.showModal(); else alert('To install: tap Share, then Add to Home Screen.'); }
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installPrompt = e; refreshInstall(); });
  window.addEventListener('appinstalled', function () { installPrompt = null; refreshInstall(); });
  document.addEventListener('click', function (e) { var t = e.target; if (t && (t.id === 'install-main' || t.id === 'install-top')) startInstall(); });
  window.addEventListener('hashchange', function () { refreshInstall(); });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
    navigator.serviceWorker.ready.then(function () { workerReady = true; refreshInstall(); });
  }

  window.addEventListener('hashchange', route);
  route();
})();
