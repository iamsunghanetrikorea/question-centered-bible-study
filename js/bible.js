/* 장절 표기에 맞는 성경 본문을 가져온다.
   - 중국어 당대역본(Biblica OCCB, CC BY-SA 4.0): data/ccb/ 에 함께 배포한다. 병음 포함.
   - 개역개정(대한성서공회 저작권): 공개 저장소에는 담지 않는다(.gitignore). data/nkrv.json 이 있으면 자동으로 쓰고,
     없으면 사용자가 가진 파일을 한 번 불러와 이 기기에만 저장한다. */
(function () {
  'use strict';
  var ZH_CREDIT = '当代译本 · Biblica® 圣经当代译本开放资源 © Biblica, Inc. · CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0) · eBible.org · 병음 자동 표기';
  var MAX_VERSES = 80, books = null, cache = {};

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

  /* ---------- 개역개정: 이 기기에 저장 ---------- */
  function db(mode, fn) {
    return new Promise(function (res, rej) {
      var o = indexedDB.open('qbs-bible', 1);
      o.onupgradeneeded = function () { o.result.createObjectStore('bible'); };
      o.onerror = function () { rej(o.error); };
      o.onsuccess = function () {
        var d = o.result, t = d.transaction('bible', mode), q = fn(t.objectStore('bible'));
        t.oncomplete = function () { d.close(); res(q.result); };
        t.onerror = function () { d.close(); rej(t.error); };
      };
    });
  }
  var nk = null;
  function korean() {
    if (!nk) nk = db('readonly', function (s) { return s.get('nkrv'); }).catch(function () { return null; }).then(function (d) {
      return d || getJson('data/nkrv.json').then(function (x) { return x && x.id === 'nkrv' && x.books.length === 66 ? { books: x.books } : null; }).catch(function () { return null; });
    });
    return nk;
  }
  function importKorean(file) {
    return file.text().then(function (t) {
      var d; try { d = JSON.parse(t); } catch (e) { throw new Error('성경 파일(nkrv.json)이 아닙니다.'); }
      if (!d || d.id !== 'nkrv' || !Array.isArray(d.books) || d.books.length !== 66) throw new Error('개역개정 성경 파일(nkrv.json)이 아닙니다.');
      return db('readwrite', function (s) { return s.put({ books: d.books }, 'nkrv'); }).then(function () { nk = null; });
    });
  }

  /* 장절 하나의 본문: { ref, ko: {text}|null, zh: {text, annot, version}|null }. 장절을 알 수 없으면 null. */
  function passage(ref) {
    return loadBooks().then(function (list) {
      var r = parse(ref, list); if (!r) return null;
      return Promise.all([
        korean().then(function (d) { if (!d) return null; var vs = pick(d.books[r.bi], r); return vs.length ? { text: vs.map(function (x) { return label(x, r) + x.text; }).join('\n') } : null; }),
        chinese(r, list[r.bi].id).catch(function () { return null; })
      ]).then(function (a) { return { ref: ref, ko: a[0], zh: a[1] }; });
    });
  }

  /* 설정 화면의 성경 안내와 개역개정 불러오기 */
  function box(h, onChange) {
    var state = h('p', { class: 'meta', text: '개역개정: 확인 중…' }), input = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none', 'aria-hidden': 'true' });
    var b = h('button', { type: 'button', text: '개역개정 성경 파일 불러오기', onclick: function () { input.click(); } });
    function show() { korean().then(function (d) { state.textContent = d ? '개역개정: 사용 중 ✓ (장절에 맞는 본문을 자동으로 넣습니다)' : '개역개정: 아직 없음 — 가지고 계신 nkrv.json 파일을 한 번 불러오면 이 기기에만 저장합니다.'; b.textContent = d ? '개역개정 파일 다시 불러오기' : '개역개정 성경 파일 불러오기'; }); }
    input.addEventListener('change', function () {
      var f = input.files[0]; input.value = ''; if (!f) return;
      state.textContent = '개역개정을 저장하는 중…';
      importKorean(f).then(function () { show(); if (onChange) onChange(); }, function (e) { state.textContent = e.message || String(e); });
    });
    show();
    return h('fieldset', { class: 'trpick' }, h('legend', { text: '성경 본문' }), state, input, h('div', { class: 'row' }, b),
      h('p', { class: 'meta', text: '중국어 당대역본(병음)은 앱에 들어 있어 자동으로 넣습니다. 성경 본문은 번역 서비스로 보내지 않습니다.' }));
  }

  window.QBSBible = { hasKorean: function () { return korean().then(function (d) { return !!d; }); }, parse: parse, passage: passage, importKorean: importKorean, box: box };
})();
