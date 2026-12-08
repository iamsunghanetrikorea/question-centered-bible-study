/* 장절 표기에 맞는 성경 본문을 가져온다. 두 본문 모두 앱에 담아 배포한다.
   - 개역한글(1961, 저작재산권 만료): data/krv/ (tools/build-krv.js)
   - 중국어 당대역본(Biblica OCCB, CC BY-SA 4.0): data/ccb/, 병음 포함 (tools/build-ccb.js)
   개역개정은 대한성서공회 저작권이 있어 쓰지 않는다. */
(function () {
  'use strict';
  var ZH_CREDIT = '当代译本 · Biblica® 圣经当代译本开放资源 © Biblica, Inc. · CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0) · eBible.org · 병음 자동 표기';
  var MAX_VERSES = 80, books = null, cache = {}, koCache = {};

  function getJson(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(url); return r.json(); }); }
  function loadBooks() {
    if (!books) books = getJson('data/ccb/books.json').catch(function (e) { books = null; throw e; });
    return books;
  }
  /* "마태복음 18:21~35", "마 18:21-22", "요한복음 3장 16절", "마태복음 5:1~7:29" */
  function parse(ref, list) {
    var m = /^\s*([^\d:：]*)(\d{1,3})\s*(?:[:：장편]\s*(\d{1,3})?)?\s*절?\s*(?:[~\-–∼～]\s*(?:(\d{1,3})\s*[:：장]\s*)?(\d{1,3}))?/.exec(String(ref));
    if (!m) return null;
    var name = m[1].replace(/[\s(\[“"']/g, ''), bi = -1;
    list.forEach(function (b, i) { if (bi < 0 && (b.ko === name || b.abbr === name)) bi = i; });
    if (bi < 0) return null;
    var c1 = +m[2], v1 = m[3] ? +m[3] : 1, c2 = c1, v2 = m[3] ? v1 : 999;
    if (m[5]) { if (m[4]) { c2 = +m[4]; v2 = +m[5]; } else if (m[3]) v2 = +m[5]; }
    return { bi: bi, c1: c1, v1: v1, c2: c2, v2: v2 };
  }
  /* 본문(books[책][장][절])에서 해당 절을 뽑는다 */
  function pick(chapters, r) {
    var out = [];
    for (var c = r.c1; c <= r.c2 && out.length < MAX_VERSES; c++) {
      var ch = chapters[c - 1]; if (!ch) break;
      for (var v = c === r.c1 ? r.v1 : 1; v <= (c === r.c2 ? Math.min(r.v2, ch.length) : ch.length) && out.length < MAX_VERSES; v++) {
        if (ch[v - 1]) out.push({ c: c, v: v, text: ch[v - 1] });
      }
    }
    return out;
  }
  function label(x, r) { return (r.c1 === r.c2 ? '' : x.c + ':') + x.v + ' '; }
  /* 한자마다 [글자|병음]을 붙인다. 수가 맞지 않는 절은 병음 없이 둔다. */
  function annotate(text, pinyin) {
    var syl = String(pinyin || '').split(/\s+/).filter(Boolean), han = text.match(/\p{Script=Han}/gu) || [], i = 0;
    if (han.length !== syl.length) return text;
    return text.replace(/\p{Script=Han}/gu, function (c) { return '[' + c + '|' + syl[i++] + ']'; });
  }
  function safe(s) { return String(s).replace(/\[/g, '［').replace(/\]/g, '］').replace(/\|/g, '｜'); }

  function chinese(r, id) {
    if (!cache[id]) cache[id] = getJson('data/ccb/' + id + '.json').catch(function (e) { delete cache[id]; throw e; });
    return cache[id].then(function (d) {
      var vs = pick(d.t, r); if (!vs.length) return null;
      return {
        text: vs.map(function (x) { return label(x, r) + safe(x.text); }).join('\n'),
        annot: vs.map(function (x) { return label(x, r) + annotate(safe(x.text), (d.p[x.c - 1] || [])[x.v - 1]); }).join('\n'),
        version: ZH_CREDIT
      };
    });
  }

  function korean(r, id) {
    if (!koCache[id]) koCache[id] = getJson('data/krv/' + id + '.json').catch(function (e) { delete koCache[id]; throw e; });
    return koCache[id].then(function (d) {
      var vs = pick(d.t, r);
      return vs.length ? { text: vs.map(function (x) { return label(x, r) + x.text; }).join('\n') } : null;
    });
  }

  /* 장절 하나의 본문: { ref, ko: {text}|null, zh: {text, annot, version}|null }. 장절을 알 수 없으면 null. */
  function passage(ref) {
    return loadBooks().then(function (list) {
      var r = parse(ref, list); if (!r) return null;
      return Promise.all([
        korean(r, list[r.bi].id).catch(function () { return null; }),
        chinese(r, list[r.bi].id).catch(function () { return null; })
      ]).then(function (a) { return { ref: ref, ko: a[0], zh: a[1] }; });
    });
  }

  window.QBSBible = { parse: parse, passage: passage };
})();
