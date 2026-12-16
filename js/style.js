/* StyleLab stylometry: function-word profiles, Burrows' Delta, cosine Delta, consistency checks, marker words, a style map (PCA),
   extra style habits and reading-level helpers. Uses SLText (text.js) for words, sentences and readability.
   No page code here, so it can be tested on its own with Node. */
(function (root) {
  'use strict';
  var T = (typeof module !== 'undefined' && module.exports) ? require('./text.js') : root.SLText;

  // Function words: the small words that writers use without thinking. Their rates are a stable fingerprint of style.
  var FW_LIST = ('a about above after again against all almost along already also although always am among an and another any anything are around as at ' +
    'away be because been before being below besides between beyond both but by can cannot could did do does doing down during each either else enough ' +
    'even ever every few for from further had has have having he her here hers herself him himself his how however i if in indeed into is it its itself ' +
    'just least less many may me might more moreover most much must my myself neither never nevertheless no nor not nothing now of off often on once one ' +
    'only onto or other otherwise ought our ours ourselves out over own perhaps quite rather same shall she should since so some something sometimes still ' +
    'such than that the their theirs them themselves then thence there thereby therefore these they this those though through throughout thus till to too ' +
    'toward towards under unless until up upon us very was we well were what whatever when whenever where whereas whether which while whilst who whoever ' +
    'whole whom whose why will with within without would yet you your yours yourself yourselves').split(/\s+/);
  var FW = Object.create(null);
  FW_LIST.forEach(function (w) { FW[w] = 1; });

  // Plainer words for long or formal ones (used on the Readability tab).
  var PLAIN = {
    'utilise': 'use', 'utilize': 'use', 'utilised': 'used', 'utilized': 'used', 'utilisation': 'use', 'utilization': 'use', 'commence': 'start', 'commenced': 'started',
    'approximately': 'about', 'consequently': 'so', 'nevertheless': 'but, still', 'additionally': 'also', 'demonstrate': 'show', 'demonstrates': 'shows',
    'demonstrated': 'showed', 'sufficient': 'enough', 'facilitate': 'help', 'indispensable': 'essential', 'constitute': 'make up, be', 'constitutes': 'is, makes up',
    'contemporary': 'modern, today’s', 'residential': 'home', 'premises': 'building, home', 'terminate': 'end', 'terminating': 'ending', 'designated': 'called',
    'designate': 'call, name', 'impede': 'block', 'cessation': 'stop', 'subsequently': 'later', 'numerous': 'many', 'purchase': 'buy', 'assist': 'help',
    'assistance': 'help', 'endeavour': 'try', 'endeavor': 'try', 'require': 'need', 'requires': 'needs', 'obtain': 'get', 'individuals': 'people',
    'individual': 'person', 'sufficiently': 'enough', 'regarding': 'about', 'concerning': 'about', 'therefore': 'so', 'thereby': 'so, by this',
    'whereas': 'while', 'whilst': 'while', 'moreover': 'also', 'furthermore': 'also', 'implement': 'carry out', 'implemented': 'carried out',
    'expenditure': 'spending', 'principal': 'main', 'initial': 'first', 'initially': 'at first', 'ascertain': 'find out', 'comprehend': 'understand',
    'disseminate': 'spread', 'inform': 'tell', 'objective': 'aim', 'acquire': 'get', 'acquired': 'got', 'adequate': 'enough', 'anticipate': 'expect',
    'commencement': 'start', 'component': 'part', 'components': 'parts', 'currently': 'now', 'deactivating': 'switching off', 'deactivate': 'switch off',
    'eliminate': 'remove', 'equivalent': 'equal', 'exhibit': 'show', 'exhibits': 'shows', 'frequently': 'often', 'immediately': 'at once', 'inappropriate': 'wrong, unsafe',
    'magnitude': 'size', 'modification': 'change', 'necessitates': 'needs', 'necessitate': 'need', 'operate': 'work', 'operates': 'works', 'participate': 'take part',
    'permit': 'let', 'permits': 'lets', 'possess': 'have', 'possesses': 'has', 'proceed': 'go on', 'provision': 'supply', 'remainder': 'rest', 'substantially': 'a lot, greatly',
    'sustained': 'steady, long', 'transmit': 'send', 'unprecedented': 'never seen before', 'erroneous': 'wrong', 'mitigate': 'reduce', 'exacerbate': 'worsen',
    'formidable': 'great, hard', 'discernible': 'clear, visible', 'diminishing': 'reducing', 'imperative': 'vital, urgent', 'accompanied': 'joined, with',
    'cumulative': 'total', 'consumption': 'use', 'appreciate': 'understand', 'hazards': 'dangers', 'interaction': 'contact', 'expenditures': 'costs',
    'conservation': 'saving', 'conserve': 'save', 'distribute': 'give out', 'distributed': 'sent, given out', 'extensive': 'large, wide'
  };
  var PLAIN_PHRASES = [['in order to', 'to'], ['prior to', 'before'], ['a number of', 'some'], ['due to the fact that', 'because'], ['in the event that', 'if'],
    ['at this point in time', 'now'], ['with regard to', 'about'], ['in addition', 'also'], ['is able to', 'can'], ['are able to', 'can'], ['in the absence of', 'without'],
    ['it is of considerable importance', 'it matters'], ['with relative facility', 'easily'], ['a large number of', 'many'], ['in spite of the fact that', 'although']];

  var LINKERS = 'however moreover furthermore therefore nevertheless consequently thus hence accordingly additionally whereas besides nonetheless'.split(' ');
  var FILLERS = 'actually basically really just honestly literally obviously simply'.split(' ');
  var FIRST = { i: 1, me: 1, my: 1, mine: 1, myself: 1 };

  function isFW(w) { return !!FW[w]; }

  // ---------- small maths ----------
  function mean(a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : NaN; }
  function sdev(a) { if (a.length < 2) return 0; var m = mean(a); return Math.sqrt(a.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / (a.length - 1)); }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- features ----------
  // texts: analyses used to choose the words (usually the known texts). mode 'fw' = function words only, 'mfw' = any of the commonest words.
  function chooseFeatures(texts, mode, n) {
    var tot = Object.create(null);
    texts.forEach(function (a) { var N = a.words.length || 1; for (var w in a.lowFreq) { if (!/\p{L}/u.test(w)) continue; if (mode === 'fw' && !FW[w]) continue; tot[w] = (tot[w] || 0) + a.lowFreq[w] / N; } });
    return Object.keys(tot).sort(function (x, y) { return tot[y] - tot[x] || (x < y ? -1 : 1); }).slice(0, n || 100);
  }
  function rateVec(freq, N, words) { return words.map(function (w) { return N ? (freq[w] || 0) / N : 0; }); }
  function pool(list) {
    var f = Object.create(null), N = 0;
    list.forEach(function (a) { N += a.words.length; for (var w in a.lowFreq) f[w] = (f[w] || 0) + a.lowFreq[w]; });
    return { f: f, N: N };
  }
  function zOf(v, m, s) { return v.map(function (x, i) { return s[i] > 0 ? (x - m[i]) / s[i] : 0; }); }
  function delta(z1, z2, idx) {
    var s = 0, n = 0;
    (idx || z1.map(function (_, i) { return i; })).forEach(function (i) { s += Math.abs(z1[i] - z2[i]); n++; });
    return n ? s / n : NaN;
  }
  function cosDist(z1, z2, idx) {
    var d = 0, a = 0, b = 0;
    (idx || z1.map(function (_, i) { return i; })).forEach(function (i) { d += z1[i] * z2[i]; a += z1[i] * z1[i]; b += z2[i] * z2[i]; });
    return a && b ? 1 - d / Math.sqrt(a * b) : NaN;
  }

  /* Attribution.
     input: { cands: [{name, texts: [analysis]}], questioned: [{name, a}], mode, n, method: 'delta'|'cosine', runs }
     Returns feature words, distances of each questioned text to each candidate, checks of how firm the answer is,
     each candidate's own spread, and a test on the known texts. */
  function attribute(input) {
    var cands = input.cands.filter(function (c) { return c.texts.length; });
    var known = [];
    cands.forEach(function (c, ci) { c.texts.forEach(function (a) { if (a.words.length) known.push({ c: ci, a: a }); }); });
    var qs = (input.questioned || []).filter(function (q) { return q.a.words.length; });
    var method = input.method === 'cosine' ? 'cosine' : 'delta', dist = method === 'cosine' ? cosDist : delta;
    var base = known.length >= 3 ? known.map(function (k) { return k.a; }) : known.map(function (k) { return k.a; }).concat(qs.map(function (q) { return q.a; }));
    var feats = chooseFeatures(base, input.mode || 'fw', input.n || 100), extra = !!input.habits;
    function vecOf(a) { var v = rateVec(a.lowFreq, a.words.length, feats); return extra ? v.concat(extras(a)) : v; }
    var vecs = base.map(vecOf);
    var names = extra ? feats.concat(EXTRA_LABELS) : feats;
    var m = names.map(function (_, i) { return mean(vecs.map(function (v) { return v[i]; })); });
    var s = names.map(function (_, i) { return sdev(vecs.map(function (v) { return v[i]; })); });
    var keep = names.map(function (_, i) { return i; }).filter(function (i) { return s[i] > 0; });
    function zText(a) { return zOf(vecOf(a), m, s); }
    function zPool(list) {
      var p = pool(list), v = rateVec(p.f, p.N, feats);
      if (extra) { var ex = list.map(extras); EXTRA_KEYS.forEach(function (_, k) { v.push(mean(ex.map(function (e) { return e[k]; }))); }); }
      return zOf(v, m, s);
    }
    var profiles = cands.map(function (c) { return zPool(c.texts); });

    function nearestOf(z, profs, idx) {
      var d = profs.map(function (p) { return p ? dist(z, p, idx) : NaN; });
      var order = d.map(function (_, i) { return i; }).filter(function (i) { return isFinite(d[i]); }).sort(function (x, y) { return d[x] - d[y]; });
      return { d: d, order: order };
    }

    // Each candidate's own spread: how far each of its texts is from the rest of its texts.
    var own = cands.map(function (c, ci) {
      if (c.texts.length < 2) return null;
      var vals = c.texts.map(function (a, ti) {
        var rest = c.texts.filter(function (_, j) { return j !== ti; });
        return dist(zText(a), zPool(rest), keep);
      });
      return { vals: vals, mean: mean(vals), max: Math.max.apply(null, vals) };
    });

    // Test on the known texts: take each one out and see whether it goes back to its own candidate.
    var test = { rows: [], correct: 0, total: 0 };
    if (cands.length >= 2) {
      known.forEach(function (k) {
        var c = cands[k.c];
        if (c.texts.length < 2) return;
        var profs = cands.map(function (cc, ci) { return ci === k.c ? zPool(cc.texts.filter(function (a) { return a !== k.a; })) : profiles[ci]; });
        var r = nearestOf(zText(k.a), profs, keep), got = r.order[0];
        test.total++; if (got === k.c) test.correct++;
        test.rows.push({ c: k.c, got: got, a: k.a });
      });
    }

    // Consistency: repeat with random subsets of the words (70% each time) and with the other distance measure.
    var R = input.runs || 200, rand = rng(20261216), alt = method === 'cosine' ? delta : cosDist;
    var results = qs.map(function (q) {
      var z = zText(q.a), r = nearestOf(z, profiles, keep), best = r.order[0], second = r.order[1];
      var agree = 0, votes = cands.map(function () { return 0; });
      for (var run = 0; run < R; run++) {
        var idx = keep.filter(function () { return rand() < 0.7; });
        if (idx.length < 5) idx = keep;
        var rr = nearestOf(z, profiles, idx);
        votes[rr.order[0]]++;
        if (rr.order[0] === best) agree++;
      }
      var altD = profiles.map(function (p) { return alt(z, p, keep); });
      var altBest = altD.indexOf(Math.min.apply(null, altD.filter(isFinite)));
      // Compare with each candidate's own spread
      var fits = cands.map(function (c, ci) { return own[ci] ? r.d[ci] <= own[ci].max * 1.2 : null; });
      return {
        name: q.name, a: q.a, d: r.d, order: r.order, best: best, second: second,
        margin: isFinite(r.d[second]) ? (r.d[second] - r.d[best]) / r.d[best] : NaN,
        consistency: R ? agree / R : NaN, votes: votes, altD: altD, altAgrees: altBest === best, fits: fits, words: q.a.words.length
      };
    });
    return { feats: feats, names: names, habits: extra, used: keep.length, mean: m, sd: s, profiles: profiles, cands: cands, results: results, own: own, test: test, method: method, known: known.length };
  }

  // How firm is the answer for one questioned text: 'strong', 'moderate' or 'weak'.
  function strength(r, own) {
    if (r.order.length < 2) return 'none';
    var fitsBest = r.fits[r.best];
    var score = 0;
    if (r.consistency >= 0.9) score += 2; else if (r.consistency >= 0.7) score += 1;
    if (r.margin >= 0.15) score += 1;
    if (r.altAgrees) score += 1;
    if (fitsBest === false) score -= r.margin >= 0.3 ? 1 : 2;
    if (r.words < 500) score -= 2; else if (r.words < 1500) score -= 1;
    return score >= 4 ? 'strong' : score >= 2 ? 'moderate' : 'weak';
  }

  // Words that one candidate uses far more than the others (used in at least half of its texts).
  function markers(cands, opts) {
    opts = opts || {};
    var pools = cands.map(function (c) { return pool(c.texts); }), out = cands.map(function () { return []; });
    if (cands.length < 2) return out;
    var vocab = Object.create(null);
    pools.forEach(function (p) { for (var w in p.f) if (p.f[w] >= 3 && /\p{L}/u.test(w)) vocab[w] = 1; });
    Object.keys(vocab).forEach(function (w) {
      var rates = pools.map(function (p) { return p.N ? ((p.f[w] || 0) + 0.5) / p.N * 1000 : 0; });
      cands.forEach(function (c, ci) {
        var cnt = pools[ci].f[w] || 0;
        if (cnt < (opts.min || 4) || !c.texts.length) return;
        var inTexts = c.texts.filter(function (a) { return a.lowFreq[w]; }).length;
        if (inTexts < Math.max(c.texts.length > 1 ? 2 : 1, Math.ceil(c.texts.length / 2))) return;
        var other = Math.max.apply(null, rates.filter(function (_, j) { return j !== ci; }));
        var ratio = rates[ci] / other;
        if (ratio >= 3) out[ci].push({ w: w, ratio: ratio, rate: rates[ci], others: rates, count: cnt, inTexts: inTexts, fw: !!FW[w] });
      });
    });
    out.forEach(function (l) { l.sort(function (x, y) { return (y.fw - x.fw) || (y.ratio * Math.log(1 + y.count) - x.ratio * Math.log(1 + x.count)); }); });
    return out;
  }

  // The words that separate the candidates most (largest spread of candidate z-scores).
  function telling(att, k) {
    if (att.cands.length < 2) return [];
    var rows = att.feats.map(function (w, i) {
      var zs = att.profiles.map(function (p) { return p[i]; });
      return { w: w, i: i, spread: sdev(zs) };
    }).filter(function (r) { return att.sd[r.i] > 0; });
    rows.sort(function (x, y) { return y.spread - x.spread; });
    return rows.slice(0, k || 12).map(function (r) {
      return { w: r.w, cand: att.cands.map(function (c) { var p = pool(c.texts); return p.N ? (p.f[r.w] || 0) / p.N * 1000 : 0; }) };
    });
  }
  function per1000(a, w) { return a.words.length ? (a.lowFreq[w] || 0) / a.words.length * 1000 : 0; }

  // Style map: principal components of the z-scores of all texts.
  function pca(texts, feats) {
    var n = texts.length;
    if (n < 3) return null;
    var V = texts.map(function (a) { return rateVec(a.lowFreq, a.words.length, feats); });
    var m = feats.map(function (_, i) { return mean(V.map(function (v) { return v[i]; })); });
    var s = feats.map(function (_, i) { return sdev(V.map(function (v) { return v[i]; })); });
    var keep = feats.map(function (_, i) { return i; }).filter(function (i) { return s[i] > 0; });
    if (keep.length < 2) return null;
    var Z = V.map(function (v) { return keep.map(function (i) { return (v[i] - m[i]) / s[i]; }); });
    var G = Z.map(function (x) { return Z.map(function (y) { var t = 0; for (var k = 0; k < x.length; k++) t += x[k] * y[k]; return t; }); });
    var total = 0; for (var i = 0; i < n; i++) total += G[i][i];
    var comps = [], lambdas = [];
    for (var c = 0; c < 2; c++) {
      var v = []; for (var j = 0; j < n; j++) v.push(Math.sin(j * 1.7 + c + 1) + 0.1);
      var lam = 0;
      for (var it = 0; it < 300; it++) {
        var w = G.map(function (row) { var t = 0; for (var k = 0; k < n; k++) t += row[k] * v[k]; return t; });
        var norm = Math.sqrt(w.reduce(function (a, b) { return a + b * b; }, 0));
        if (!norm) break;
        v = w.map(function (x) { return x / norm; }); lam = norm;
      }
      comps.push(v); lambdas.push(lam);
      for (var a = 0; a < n; a++) for (var b = 0; b < n; b++) G[a][b] -= lam * v[a] * v[b];
    }
    // Loadings: which words push texts along each axis.
    var load = comps.map(function (v, ci) {
      var l = keep.map(function (fi, k) { var t = 0; for (var r = 0; r < n; r++) t += Z[r][k] * v[r]; return { w: feats[fi], v: t / Math.sqrt(lambdas[ci] || 1) }; });
      l.sort(function (x, y) { return y.v - x.v; });
      return { pos: l.slice(0, 5).map(function (x) { return x.w; }), neg: l.slice(-5).reverse().map(function (x) { return x.w; }) };
    });
    return {
      pts: texts.map(function (_, r) { return [comps[0][r] * Math.sqrt(lambdas[0]), comps[1][r] * Math.sqrt(lambdas[1])]; }),
      explained: lambdas.map(function (l) { return total ? l / total : 0; }), load: load
    };
  }

  // Habits used as extra features when asked: sentence length, word length and punctuation.
  var EXTRA_KEYS = ['sentMean', 'wordLen', 'commasPerSent', 'semis', 'colons', 'dashes', 'questions', 'exclaims', 'contractions'];
  var EXTRA_LABELS = ['(sentence length)', '(word length)', '(commas a sentence)', '(semicolons)', '(colons)', '(dashes)', '(questions)', '(exclamations)', '(contractions)'];
  function extras(a) {
    if (a._ex) return a._ex;
    var h = habits(a), N = a.words.length || 1, S = a.sentLens.length || 1;
    a._ex = [N / S, a.letters / N, h.commasPerSent, h.semis, h.colons, h.dashes, h.questions, h.exclaims, h.contractions];
    return a._ex;
  }

  // ---------- style habits beyond words ----------
  function habits(a) {
    var t = a.text, N = a.words.length || 1, S = a.sentLens.length || 1;
    function count(re) { var m = t.match(re); return m ? m.length : 0; }
    var commas = count(/,/g), semis = count(/;/g), colons = count(/:(?!\/\/)/g), dashes = count(/\s[-–—]{1,2}\s|—|–(?=\p{L})/gu), qm = count(/\?/g), ex = count(/!/g);
    var contr = 0, first = 0, link = 0, fill = 0, passive = 0, fw = 0;
    for (var i = 0; i < a.words.length; i++) {
      var w = a.words[i].toLowerCase();
      if (/[a-z]'(s|t|re|ve|ll|d|m)$/.test(w) && !/'s$/.test(w)) contr++;
      if (/n't$/.test(w) || /^(it|that|there|he|she|what|who|let)'s$/.test(w)) { if (/'s$/.test(w)) contr++; }
      if (FIRST[w]) first++;
      if (LINKERS.indexOf(w) >= 0) link++;
      if (FILLERS.indexOf(w) >= 0) fill++;
      if (FW[w]) fw++;
      if (/^(is|are|was|were|be|been|being)$/.test(w) && a.words[i + 1]) {
        var nx = a.words[i + 1].toLowerCase(), nx2 = (a.words[i + 2] || '').toLowerCase();
        if ((/(ed|en)$/.test(nx) && !/^(seen|been|often|even|open|given|taken)$/.test(nx) || /^(seen|given|taken|made|done|known|shown|built|kept|held|told|found|left|brought|caught|taught|thought|sold|paid|sent|spent|written|driven|chosen|spoken)$/.test(nx)) ||
          (/ly$/.test(nx) && /(ed|en)$/.test(nx2))) passive++;
      }
    }
    var k = 1000 / N;
    return { commasPerSent: commas / S, semis: semis * k, colons: colons * k, dashes: dashes * k, questions: qm * k, exclaims: ex * k,
      contractions: contr * k, firstPerson: first * k, linkers: link * k, fillers: fill * k, passive: passive * k, fwShare: fw / N };
  }

  // ---------- reading level ----------
  function grade(s) {
    var g = [s.fk, s.fog, s.smog, s.cli, s.ari].filter(isFinite);
    return g.length ? mean(g) : NaN;
  }
  function sentences(a) {
    var out = [], cur = -1, st = 0;
    for (var i = 0; i <= a.words.length; i++) {
      var si = i < a.words.length ? a.sent[i] : -2;
      if (si !== cur) {
        if (cur !== -1 && i > st) {
          var start = a.st[st], end = a.en[i - 1], tail = a.text.slice(end, end + 3).match(/^[.!?"'”’)\]]*/);
          var syl = 0, poly = 0;
          for (var j = st; j < i; j++) { var sy = T.syllables(a.words[j]); syl += sy; if (sy >= 3) poly++; }
          out.push({ text: a.text.slice(start, end + (tail ? tail[0].length : 0)).replace(/\s+/g, ' ').trim(), words: i - st, syl: syl, poly: poly });
        }
        cur = si; st = i;
      }
    }
    return out;
  }
  function hardSentences(a, k) {
    return sentences(a).map(function (s) { s.score = s.words + 2 * s.poly; return s; }).sort(function (x, y) { return y.score - x.score; }).slice(0, k || 3);
  }
  function longWords(a, k) {
    var c = Object.create(null);
    a.words.forEach(function (w) { var l = w.toLowerCase(); if (/^[a-z][a-z'-]*$/.test(l) && T.syllables(l) >= 3) c[l] = (c[l] || 0) + 1; });
    return Object.keys(c).sort(function (x, y) { return c[y] - c[x] || (x < y ? -1 : 1); }).slice(0, k || 12).map(function (w) { return { w: w, n: c[w], plain: PLAIN[w] || '' }; });
  }
  function plainSwaps(a) {
    var low = a.text.toLowerCase(), found = [];
    PLAIN_PHRASES.forEach(function (p) { var n = low.split(p[0]).length - 1; if (n) found.push({ w: p[0], plain: p[1], n: n }); });
    var seen = Object.create(null);
    a.words.forEach(function (w) { var l = w.toLowerCase(); if (PLAIN[l]) seen[l] = (seen[l] || 0) + 1; });
    Object.keys(seen).forEach(function (w) { found.push({ w: w, plain: PLAIN[w], n: seen[w] }); });
    return found.sort(function (x, y) { return y.n - x.n || (x.w < y.w ? -1 : 1); });
  }

  // Nearest known text to each text, by Delta over the given words (z-scores over all the texts).
  function nearestKnown(texts, known, feats) {
    var V = texts.map(function (a) { return rateVec(a.lowFreq, a.words.length, feats); });
    var m = feats.map(function (_, i) { return mean(V.map(function (v) { return v[i]; })); });
    var s = feats.map(function (_, i) { return sdev(V.map(function (v) { return v[i]; })); });
    var keep = feats.map(function (_, i) { return i; }).filter(function (i) { return s[i] > 0; });
    var Z = V.map(function (v) { return zOf(v, m, s); });
    return texts.map(function (_, i) {
      var best = -1, bd = Infinity;
      texts.forEach(function (__, j) { if (j === i || !known[j]) return; var dd = delta(Z[i], Z[j], keep); if (dd < bd) { bd = dd; best = j; } });
      return { j: best, d: bd };
    });
  }

  var api = {
    FW_LIST: FW_LIST, isFW: isFW, PLAIN: PLAIN, chooseFeatures: chooseFeatures, attribute: attribute, strength: strength, markers: markers, telling: telling,
    per1000: per1000, pca: pca, habits: habits, grade: grade, sentences: sentences, hardSentences: hardSentences, longWords: longWords, plainSwaps: plainSwaps,
    nearestKnown: nearestKnown, mean: mean, sdev: sdev, delta: delta, cosDist: cosDist, pool: pool
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SLStyle = api;
})(typeof window !== 'undefined' ? window : this);
