/* JB Style text engine (shared with JB Corpus): words, sentences, syllables, readability and word counts.
   No page code here, so it can be tested on its own with Node. */
(function (root) {
  'use strict';

  var STOP_LIST = ('a about above after again against ago all almost along also although always am among an and another any anybody anyone anything ' +
    'are around as at away be became because become been before being below beside besides between beyond both but by can cannot could did do does ' +
    'doing done down during each either else enough even ever every everyone everything few for from further get gets got had has have having he her ' +
    'here hers herself him himself his how however i if in indeed into is it its itself just least less let like made make many may me might mine more most ' +
    'much must my myself neither never no nobody none nor not nothing now of off often on once one only onto or other others otherwise ought our ours ourselves ' +
    'out over own perhaps quite rather really said same say says shall she should since so some somebody someone something sometimes still such than that ' +
    'the their theirs them themselves then there therefore these they thing things this those though through thus till to together too toward towards ' +
    'under unless until up upon us very was we well were what whatever when whenever where whether which while who whoever whole whom whose why will with ' +
    'within without would yes yet you your yours yourself yourselves ' +
    "i'm i've i'd i'll you're you've you'd you'll he's he'd he'll she's she'd she'll it's we're we've we'd we'll they're they've they'd they'll " +
    "that's there's what's who's isn't aren't wasn't weren't hasn't haven't hadn't doesn't don't didn't won't wouldn't shan't shouldn't can't couldn't mustn't let's o oh mr mrs miss sir").split(/\s+/);
  var STOP = Object.create(null);
  STOP_LIST.forEach(function (w) { STOP[w] = true; });
  var TITLES = Object.create(null);
  'mr mrs miss ms sir madam lady lord dr st god i'.split(' ').forEach(function (w) { TITLES[w] = 1; });

  function isStop(w) { return !!STOP[w]; }

  var ABBR = /(?:^|[\s(])(?:mr|mrs|ms|dr|st|prof|sr|jr|vs|etc|no|vol|fig|pp|ed|rev|gen|col|capt|lt|hon|esq|inc|ltd|co|dept|approx|e\.g|i\.e|viz|cf)\.$/i;

  // ---------- tokens and sentences ----------
  var WORD_RE = /\p{L}{1,2}\.\p{L}+(?:\.\p{L}+)*|[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*/gu;
  var WORD_NUM_RE = /\p{L}{1,2}\.\p{L}+(?:\.\p{L}+)*|[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*|\d+(?:[.,]\d+)*/gu;

  function syllables(word) {
    var w = String(word).toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (w.length <= 3) return 1;
    w = w.replace(/(?:[^laeiouy]es|[^laeiouy]ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    var m = w.match(/[aeiouy]{1,2}/g);
    return m ? m.length : 1;
  }

  // Sentence ends as character offsets.
  function sentenceEnds(text) {
    var ends = [], re = /[.!?]+["'”’)\]]*(?=\s|$)|\n[ \t]*\n/g, m;
    while ((m = re.exec(text))) {
      var s = m[0];
      if (s.charAt(0) === '.' && s.length === 1) {
        var before = text.slice(Math.max(0, m.index - 12), m.index + 1);
        if (ABBR.test(before)) continue;
        if (/(?:^|\s)[A-Z]\.$/.test(before)) continue; // an initial, as in "J. Smith"
        var after = text.slice(re.lastIndex).match(/^\s*(\S)/);
        if (after && /[a-z]/.test(after[1])) continue; // next word in lower case: not a sentence end
      }
      ends.push(m.index + s.length);
    }
    return ends;
  }

  // Analyse one text. opts: { lower: bool, numbers: bool }
  function analyse(text, opts) {
    opts = opts || {};
    text = String(text || '').replace(/\r\n?/g, '\n');
    var re = opts.numbers ? WORD_NUM_RE : WORD_RE, m;
    var words = [], st = [], en = [], sent = [], caps = Object.create(null), mid = Object.create(null);
    var ends = sentenceEnds(text), si = 0, lastSent = -1, startOfSentence = true;
    var syl = 0, poly = 0, letters = 0, longW = 0, sentLens = [], cur = 0;
    re.lastIndex = 0;
    while ((m = re.exec(text))) {
      while (si < ends.length && ends[si] <= m.index) { si++; }
      if (si !== lastSent) { if (cur) sentLens.push(cur); cur = 0; lastSent = si; startOfSentence = true; }
      var raw = m[0].replace(/’/g, "'"), w = opts.lower === false ? raw : raw.toLowerCase();
      var low = raw.toLowerCase();
      words.push(w); st.push(m.index); en.push(m.index + m[0].length); sent.push(si);
      if (!startOfSentence) { mid[low] = (mid[low] || 0) + 1; if (/^\p{Lu}/u.test(raw) && raw.length > 1 && low !== 'i') caps[low] = (caps[low] || 0) + 1; }
      startOfSentence = false;
      cur++;
      if (/\p{L}/u.test(raw)) {
        var sy = syllables(raw); syl += sy; if (sy >= 3) poly++;
        var L = raw.replace(/[^\p{L}]/gu, '').length; letters += L; if (L >= 7) longW++;
      }
    }
    if (cur) sentLens.push(cur);
    var freq = Object.create(null), lowFreq = Object.create(null);
    for (var i = 0; i < words.length; i++) { freq[words[i]] = (freq[words[i]] || 0) + 1; var lw = words[i].toLowerCase(); lowFreq[lw] = (lowFreq[lw] || 0) + 1; }
    return { text: text, words: words, st: st, en: en, sent: sent, sentLens: sentLens, freq: freq, lowFreq: lowFreq, caps: caps, mid: mid, syl: syl, poly: poly, letters: letters, longW: longW };
  }

  // ---------- style and readability ----------
  function readability(N, S, syl, poly, letters) {
    if (!N || !S) return { fre: NaN, fk: NaN, fog: NaN, smog: NaN, cli: NaN, ari: NaN };
    var wps = N / S, spw = syl / N;
    return {
      fre: 206.835 - 1.015 * wps - 84.6 * spw,
      fk: 0.39 * wps + 11.8 * spw - 15.59,
      fog: 0.4 * (wps + 100 * poly / N),
      smog: 1.043 * Math.sqrt(poly * 30 / S) + 3.1291,
      cli: 0.0588 * (letters / N * 100) - 0.296 * (S / N * 100) - 15.8,
      ari: 4.71 * (letters / N) + 0.5 * wps - 21.43
    };
  }

  function styleOf(list) {
    // list: analyses (one text or a whole corpus)
    var N = 0, S = 0, syl = 0, poly = 0, letters = 0, longW = 0, lens = [], freq = Object.create(null), sttrSum = 0, sttrN = 0;
    list.forEach(function (a) {
      N += a.words.length; S += a.sentLens.length; syl += a.syl; poly += a.poly; letters += a.letters; longW += a.longW;
      lens = lens.concat(a.sentLens);
      for (var k in a.lowFreq) freq[k] = (freq[k] || 0) + a.lowFreq[k];
      for (var c = 0; c + 100 <= a.words.length; c += 100) {
        var seen = Object.create(null), v = 0;
        for (var j = c; j < c + 100; j++) { var w = a.words[j].toLowerCase(); if (!seen[w]) { seen[w] = 1; v++; } }
        sttrSum += v / 100; sttrN++;
      }
    });
    var V = 0, hapax = 0, content = 0, spec = Object.create(null);
    for (var w in freq) { V++; if (freq[w] === 1) hapax++; if (!STOP[w]) content += freq[w]; spec[freq[w]] = (spec[freq[w]] || 0) + 1; }
    var sum2 = 0; for (var f in spec) sum2 += spec[f] * f * f;
    var mean = S ? N / S : NaN, sd = NaN;
    if (lens.length > 1) { var ss = 0; lens.forEach(function (l) { ss += (l - mean) * (l - mean); }); sd = Math.sqrt(ss / (lens.length - 1)); }
    var r = readability(N, S, syl, poly, letters);
    return {
      tokens: N, types: V, ttr: N ? V / N : NaN, sttr: sttrN ? sttrSum / sttrN : NaN, hapax: hapax, hapaxPct: V ? hapax / V : NaN,
      density: N ? content / N : NaN, wordLen: N ? letters / N : NaN, longPct: N ? longW / N : NaN, yule: N ? 10000 * (sum2 - N) / (N * N) : NaN,
      sentences: S, sentMean: mean, sentSd: sd, sentMax: lens.length ? Math.max.apply(null, lens) : 0, sentLens: lens,
      fre: r.fre, fk: r.fk, fog: r.fog, smog: r.smog, cli: r.cli, ari: r.ari, syllablesPerWord: N ? syl / N : NaN
    };
  }

  function fleschBand(fre) {
    if (!isFinite(fre)) return '';
    if (fre >= 90) return 'very easy';
    if (fre >= 80) return 'easy';
    if (fre >= 70) return 'fairly easy';
    if (fre >= 60) return 'plain English';
    if (fre >= 50) return 'fairly difficult';
    if (fre >= 30) return 'difficult';
    return 'very difficult';
  }

  // ---------- word lists and n-grams ----------
  function ngramsOf(a, n, stop) {
    var out = Object.create(null);
    for (var i = 0; i + n <= a.words.length; i++) {
      if (n > 1) {
        if (a.sent[i] !== a.sent[i + n - 1]) continue;
        var broken = false;
        for (var j = i; j < i + n - 1; j++) if (/[^\s'’"“”]/.test(a.text.slice(a.en[j], a.st[j + 1]))) { broken = true; break; }
        if (broken) continue;
      }
      var g = a.words.slice(i, i + n).join(' ').toLowerCase();
      if (stop) {
        if (n === 1 && STOP[g]) continue;
        if (n > 1 && (STOP[a.words[i].toLowerCase()] || STOP[a.words[i + n - 1].toLowerCase()])) continue;
      }
      out[g] = (out[g] || 0) + 1;
    }
    return out;
  }

  // list: analyses; returns rows sorted by frequency
  function wordList(list, o) {
    o = o || {};
    var n = o.n || 1, total = 0, freq = Object.create(null), docs = Object.create(null);
    list.forEach(function (a) {
      total += a.words.length;
      var g = ngramsOf(a, n, !!o.stop);
      for (var k in g) { freq[k] = (freq[k] || 0) + g[k]; docs[k] = (docs[k] || 0) + 1; }
    });
    var rows = [];
    for (var k in freq) if (freq[k] >= (o.minFreq || 1)) rows.push({ item: k, freq: freq[k], per1000: total ? freq[k] / total * 1000 : 0, docs: docs[k] });
    rows.sort(function (x, y) { return y.freq - x.freq || y.docs - x.docs || (x.item < y.item ? -1 : 1); });
    return { rows: rows, total: total, texts: list.length, distinct: rows.length };
  }

  // ---------- searching ----------
  function patternRegex(word) {
    var s = String(word).toLowerCase().replace(/’/g, "'").replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
    return new RegExp('^' + s + '$');
  }
  function parseQuery(q) {
    var parts = String(q || '').trim().toLowerCase().replace(/’/g, "'").split(/\s+/).filter(Boolean).slice(0, 6);
    return parts.map(function (p) { return /[*?]/.test(p) ? patternRegex(p) : p; });
  }
  function matchAt(a, i, pats) {
    for (var k = 0; k < pats.length; k++) {
      var w = a.words[i + k];
      if (w === undefined) return false;
      w = w.toLowerCase();
      var p = pats[k];
      if (typeof p === 'string' ? w !== p : !p.test(w)) return false;
    }
    return true;
  }

  function clip(s) { return s.replace(/\s+/g, ' '); }

  // items: [{a, name, group}] ; o: {q, width, sort, withWord, span}
  function concordance(items, o) {
    var pats = parseQuery(o.q), width = o.width || 6, lines = [], perText = [];
    var withPats = o.withWord ? parseQuery(o.withWord) : null, span = o.span || 4;
    if (!pats.length) return { lines: [], perText: [], total: 0, tokens: 0 };
    var tokens = 0;
    items.forEach(function (it, ti) {
      var a = it.a, n = 0, pos = [];
      tokens += a.words.length;
      for (var i = 0; i < a.words.length; i++) {
        if (!matchAt(a, i, pats)) continue;
        var j = i + pats.length - 1;
        if (withPats) {
          var found = false;
          for (var x = Math.max(0, i - span); x <= Math.min(a.words.length - 1, j + span) && !found; x++) {
            if (x >= i && x <= j) continue;
            if (matchAt(a, x, withPats)) found = true;
          }
          if (!found) continue;
        }
        n++; pos.push(i / Math.max(1, a.words.length));
        var l0 = Math.max(0, i - width), r1 = Math.min(a.words.length - 1, j + width);
        lines.push({
          t: ti, i: i, text: it.name, group: it.group,
          left: clip(a.text.slice(a.st[l0], a.st[i])),
          key: clip(a.text.slice(a.st[i], a.en[j])),
          right: clip(a.text.slice(a.en[j], a.en[r1])),
          L1: (a.words[i - 1] || '').toLowerCase(), L2: (a.words[i - 2] || '').toLowerCase(), L3: (a.words[i - 3] || '').toLowerCase(),
          R1: (a.words[j + 1] || '').toLowerCase(), R2: (a.words[j + 2] || '').toLowerCase(), R3: (a.words[j + 3] || '').toLowerCase()
        });
        i = j;
      }
      perText.push({ name: it.name, group: it.group, hits: n, tokens: a.words.length, per1000: a.words.length ? n / a.words.length * 1000 : 0, pos: pos });
    });
    var sort = o.sort || 'text';
    if (sort !== 'text') {
      var keys = sort === 'L1' ? ['L1', 'L2', 'L3'] : sort === 'L2' ? ['L2', 'L1'] : sort === 'R2' ? ['R2', 'R1'] : ['R1', 'R2', 'R3'];
      lines.sort(function (x, y) {
        for (var k = 0; k < keys.length; k++) { if (x[keys[k]] < y[keys[k]]) return -1; if (x[keys[k]] > y[keys[k]]) return 1; }
        return x.t - y.t || x.i - y.i;
      });
    }
    return { lines: lines, perText: perText, total: lines.length, tokens: tokens };
  }

  // Count each term of a list: hits and number of texts containing it.
  function termCounts(items, terms) {
    var total = 0; items.forEach(function (it) { total += it.a.words.length; });
    return terms.map(function (t) {
      var pats = parseQuery(t), hits = 0, docs = 0;
      if (pats.length) items.forEach(function (it) {
        var a = it.a, n = 0;
        for (var i = 0; i < a.words.length; i++) if (matchAt(a, i, pats)) { n++; i += pats.length - 1; }
        hits += n; if (n) docs++;
      });
      return { term: t, hits: hits, docs: docs, per1000: total ? hits / total * 1000 : 0 };
    }).sort(function (x, y) { return y.docs - x.docs || y.hits - x.hits; });
  }

  // ---------- statistics ----------
  function xlogx(o, e) { return o > 0 ? o * Math.log(o / e) : 0; }
  function erfc(x) {
    var z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    var r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }
  function chi1p(x) { return x > 0 ? erfc(Math.sqrt(x / 2)) : 1; }
  // Log-likelihood (G2) for a word with a hits in corpus of size c, and b hits in corpus of size d (Rayson and Garside 2000).
  function logLik(a, b, c, d) {
    var e1 = c * (a + b) / (c + d), e2 = d * (a + b) / (c + d);
    return 2 * (xlogx(a, e1) + xlogx(b, e2));
  }

  // fa, fb: frequency maps; na, nb: sizes. o: {minFreq, p, caps (map lower->capitalised count), lowA}
  function keyness(fa, na, fb, nb, o) {
    o = o || {};
    var rows = [], seen = Object.create(null), minF = o.minFreq || 3, crit = o.p ? critFor(o.p) : 0;
    function add(w) {
      if (seen[w]) return; seen[w] = 1;
      var a = fa[w] || 0, b = fb[w] || 0;
      if (a + b < minF) return;
      if (o.stop && STOP[w]) return;
      var ll = logLik(a, b, na, nb), ra = a / na, rb = b / nb;
      var lr = Math.log2(((a || 0.5) / na) / ((b || 0.5) / nb));
      var pd = rb > 0 ? (ra - rb) / rb * 100 : Infinity;
      var capsN = o.caps ? (o.caps[w] || 0) : 0, midN = o.mid ? (o.mid[w] || 0) : 0;
      rows.push({ item: w, a: a, b: b, pa: ra * 1000, pb: rb * 1000, ll: ll, p: chi1p(ll), lr: lr, pdiff: pd, dir: ra >= rb ? 'A' : 'B', name: capsN >= 2 && capsN >= 0.9 * midN && !TITLES[w] });
    }
    for (var w in fa) add(w);
    for (var v in fb) add(v);
    rows.sort(function (x, y) { return y.ll - x.ll; });
    var sig = rows.filter(function (r) { return r.ll >= crit; });
    return { all: rows, A: sig.filter(function (r) { return r.dir === 'A'; }), B: sig.filter(function (r) { return r.dir === 'B'; }), crit: crit, tested: rows.length };
  }
  function critFor(p) { return p <= 0.0001 ? 15.13 : p <= 0.001 ? 10.83 : p <= 0.01 ? 6.63 : 3.84; }

  // Collocations around a node word. items: [{a}] ; o: {q, L, R, minO, stop}
  function collocates(items, o) {
    var pats = parseQuery(o.q), L = o.L == null ? 4 : o.L, R = o.R == null ? 4 : o.R, span = L + R;
    var N = 0, fc = Object.create(null), O = Object.create(null), left = Object.create(null), fn = 0;
    if (pats.length !== 1 || !span) return { rows: [], fn: 0, N: 0 };
    items.forEach(function (it) {
      var a = it.a;
      N += a.words.length;
      for (var i = 0; i < a.words.length; i++) { var w = a.words[i].toLowerCase(); fc[w] = (fc[w] || 0) + 1; }
      for (var j = 0; j < a.words.length; j++) {
        if (!matchAt(a, j, pats)) continue;
        fn++;
        for (var x = j - L; x <= j + R; x++) {
          if (x === j || x < 0 || x >= a.words.length) continue;
          var c = a.words[x].toLowerCase();
          if (matchAt(a, x, pats)) continue;
          O[c] = (O[c] || 0) + 1;
          if (x < j) left[c] = (left[c] || 0) + 1;
        }
      }
    });
    var rows = [], minO = o.minO || 2;
    for (var c in O) {
      var o11 = O[c];
      if (o11 < minO) continue;
      if (o.stop && STOP[c]) continue;
      var f2 = fc[c], E = fn * f2 * span / N;
      var o12 = Math.max(0, fn * span - o11), o21 = Math.max(0, f2 - o11), o22 = Math.max(0, N - fn * span - f2 + o11);
      var r1 = o11 + o12, r2 = o21 + o22, c1 = o11 + o21, c2 = o12 + o22, T = r1 + r2;
      var ll = T ? 2 * (xlogx(o11, r1 * c1 / T) + xlogx(o12, r1 * c2 / T) + xlogx(o21, r2 * c1 / T) + xlogx(o22, r2 * c2 / T)) : 0;
      rows.push({
        item: c, O: o11, fc: f2, E: E, mi: Math.log2(o11 / E), t: (o11 - E) / Math.sqrt(o11), dice: 14 + Math.log2(2 * o11 / (fn + f2)), ll: ll,
        leftShare: (left[c] || 0) / o11
      });
    }
    return { rows: rows, fn: fn, N: N, span: span };
  }

  // ---------- similarity ----------
  function burrowsDelta(list, top) {
    // list: analyses. Uses the most frequent words over all texts.
    var all = Object.create(null);
    list.forEach(function (a) { for (var w in a.lowFreq) all[w] = (all[w] || 0) + a.lowFreq[w] / a.words.length; });
    var feats = Object.keys(all).sort(function (x, y) { return all[y] - all[x]; }).slice(0, top || 100);
    var z = list.map(function () { return []; }), used = 0;
    feats.forEach(function (w) {
      var vals = list.map(function (a) { return a.words.length ? (a.lowFreq[w] || 0) / a.words.length : 0; });
      var m = vals.reduce(function (s, v) { return s + v; }, 0) / vals.length;
      var sd = Math.sqrt(vals.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / Math.max(1, vals.length - 1));
      if (!(sd > 0)) return;
      used++;
      vals.forEach(function (v, i) { z[i].push((v - m) / sd); });
    });
    var M = list.map(function (_, i) {
      return list.map(function (__, j) {
        if (i === j) return 0;
        var s = 0; for (var k = 0; k < z[i].length; k++) s += Math.abs(z[i][k] - z[j][k]);
        return z[i].length ? s / z[i].length : NaN;
      });
    });
    return { matrix: M, features: used, words: feats.slice(0, 20) };
  }

  function contentVector(a) {
    var v = Object.create(null);
    for (var w in a.lowFreq) if (!STOP[w] && w.length > 2 && /\p{L}/u.test(w)) v[w] = a.lowFreq[w];
    return v;
  }
  function cosine(u, v) {
    var dot = 0, nu = 0, nv = 0, k;
    for (k in u) { nu += u[k] * u[k]; if (v[k]) dot += u[k] * v[k]; }
    for (k in v) nv += v[k] * v[k];
    return nu && nv ? dot / Math.sqrt(nu * nv) : 0;
  }
  function cosineMatrix(list) {
    var vecs = list.map(contentVector);
    return vecs.map(function (u, i) { return vecs.map(function (v, j) { return i === j ? 1 : cosine(u, v); }); });
  }

  // Compare texts against one model text: key terms covered.
  function modelCoverage(model, others, nTerms) {
    var mv = contentVector(model);
    var terms = Object.keys(mv).sort(function (x, y) { return mv[y] - mv[x] || (x < y ? -1 : 1); });
    var repeated = terms.filter(function (t) { return mv[t] >= 2; });
    terms = (repeated.length >= 8 ? repeated : terms).slice(0, nTerms || 25);
    return {
      terms: terms,
      rows: others.map(function (a) {
        var have = terms.filter(function (t) { return a.lowFreq[t]; });
        return { covered: have, missing: terms.filter(function (t) { return !a.lowFreq[t]; }), share: terms.length ? have.length / terms.length : 0, cos: cosine(mv, contentVector(a)), tokens: a.words.length };
      })
    };
  }

  // Split one file into texts: at lines starting with ### (the rest of the line is the name), or at blank lines.
  function splitText(text, mode, prefix) {
    text = String(text || '').replace(/\r\n?/g, '\n');
    var out = [];
    if (mode === 'heading') {
      var parts = text.split(/^###[ \t]*/m);
      parts.forEach(function (p, i) {
        if (!p.trim()) return;
        var nl = p.indexOf('\n'), name = i === 0 && !/^###/m.test(text.slice(0, 3)) ? '' : (nl < 0 ? p : p.slice(0, nl)).trim();
        var body = i === 0 && !name ? p : (nl < 0 ? '' : p.slice(nl + 1));
        if (body.trim()) out.push({ name: name || (prefix || 'Text') + ' ' + (out.length + 1), text: body.trim() });
      });
    } else {
      text.split(/\n[ \t]*\n+/).forEach(function (p) { if (p.trim()) out.push({ name: (prefix || 'Text') + ' ' + (out.length + 1), text: p.trim() }); });
    }
    return out;
  }

  var api = {
    splitText: splitText,
    STOP_LIST: STOP_LIST, isStop: isStop, syllables: syllables, analyse: analyse, styleOf: styleOf, readability: readability, fleschBand: fleschBand,
    wordList: wordList, ngramsOf: ngramsOf, parseQuery: parseQuery, concordance: concordance, termCounts: termCounts,
    logLik: logLik, chi1p: chi1p, keyness: keyness, critFor: critFor, collocates: collocates,
    burrowsDelta: burrowsDelta, cosineMatrix: cosineMatrix, modelCoverage: modelCoverage, cosine: cosine, contentVector: contentVector
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SLText = api;
})(typeof window !== 'undefined' ? window : this);
