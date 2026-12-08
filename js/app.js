/* 웹앱: 교재 등록 → 직접 분석 → 미리보기/수정 → 질문 중심 교재 생성 → 학습·내보내기 */
(function () {
  'use strict';
  var P = window.QBSPlayer, X = window.QBSParsers, C = window.QBSConvert;
  var root = document.getElementById('root');

  /* ---------- DOM 도우미 ---------- */
  function h(tag, attrs) {
    var el = document.createElement(tag), k, v;
    if (attrs) for (k in attrs) {
      v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v; else if (k === 'checked') el.checked = true;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { add(el, x); });
    else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  function btn(label, fn, cls) { return h('button', { type: 'button', class: cls || '', onclick: fn, text: label }); }
  var toastT;
  function toast(msg) {
    var old = document.querySelector('.toast'); if (old) old.remove();
    var t = h('div', { class: 'toast', role: 'status', text: msg }); document.body.appendChild(t);
    clearTimeout(toastT); toastT = setTimeout(function () { t.remove(); }, 4200);
  }
  function modal(title, body) {
    var old = document.querySelector('.modal'); if (old) old.remove();
    var m = h('div', { class: 'modal' }, h('div', { class: 'box', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'mh' }, h('h2', { text: title }), h('button', { type: 'button', class: 'ghost', 'aria-label': '닫기', text: '✕', onclick: function () { m.remove(); } })), body));
    document.body.appendChild(m); return m;
  }
  function field(label, el) { var id = 'f' + Math.random().toString(36).slice(2, 8); el.id = id; return [h('label', { for: id, text: label }), el]; }
  function select(opts, val) { var s = h('select', null, opts.map(function (o) { return h('option', { value: Array.isArray(o) ? o[0] : o, text: Array.isArray(o) ? o[1] : o }); })); s.value = val; return s; }
  function copyText(s) {
    function fb() { var ta = h('textarea', { value: s }); document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('복사했습니다.'); } catch (e) { toast('복사하지 못했습니다.'); } ta.remove(); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(function () { toast('복사했습니다. 외부 AI에 붙여 넣으세요.'); }, fb); else fb();
  }
  function download(name, text) {
    var url = URL.createObjectURL(new Blob([text], { type: 'text/html;charset=utf-8' }));
    var a = h('a', { href: url, download: name }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('"' + name + '" 다운로드를 요청했습니다. iOS에서는 공유 → "파일에 저장"을 이용할 수 있습니다.');
  }
  function size(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.ceil(n / 1024) + 'KB'; }

  /* ---------- IndexedDB (실패 시 메모리) ---------- */
  var dbp = null, memdb = { books: {}, docs: {} }, idbOk = true;
  function db() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      var r = indexedDB.open('qbs-app', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('books', { keyPath: 'id' }); r.result.createObjectStore('docs', { keyPath: 'id' }); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    }).catch(function () { idbOk = false; return null; });
    return dbp;
  }
  function tx(store, mode, fn) {
    return db().then(function (d) {
      if (!d) return fn(null);
      return new Promise(function (res, rej) { var t = d.transaction(store, mode), rq = fn(t.objectStore(store)); t.oncomplete = function () { res(rq && rq.result); }; t.onerror = function () { rej(t.error); }; });
    });
  }
  var store = {
    put: function (s, v) { return tx(s, 'readwrite', function (o) { if (!o) { memdb[s][v.id] = v; return; } return o.put(v); }); },
    all: function (s) { return tx(s, 'readonly', function (o) { if (!o) return Object.keys(memdb[s]).map(function (k) { return memdb[s][k]; }); return o.getAll(); }).then(function (r) { return r || []; }); },
    del: function (s, id) { return tx(s, 'readwrite', function (o) { if (!o) { delete memdb[s][id]; return; } return o.delete(id); }); }
  };

  /* ---------- 플레이어 템플릿 ---------- */
  var assets = null, ASSET_V = '20261208p'; // 새 버전을 올릴 때 index.html의 ?v= 값과 함께 바꾼다(브라우저 캐시 방지)
  function playerAssets() {
    if (!assets) assets = Promise.all(['player/player.css', 'player/player.js'].map(function (u) { return fetch(u + '?v=' + ASSET_V).then(function (r) { if (!r.ok) throw new Error(u); return r.text(); }); }))
      .then(function (a) { return { css: a[0], js: a[1] }; })
      .catch(function () { assets = null; throw new Error('학습 템플릿을 불러오지 못했습니다. 이 앱은 웹 서버(https 또는 localhost)에서 열어야 합니다.'); });
    return assets;
  }
  function buildVariant(book, variant) {
    return playerAssets().then(function (a) {
      var d = variant === 'learner' ? P.stripLeader(book) : JSON.parse(JSON.stringify(book));
      d.variant = variant; delete d.seedRecords;
      return P.buildHtml(d, a.css, a.js);
    });
  }
  function overlay(html, opts) {
    var url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    var fr = h('iframe', { src: url, title: opts.title, allow: opts.preview ? null : 'microphone; web-share; clipboard-write', sandbox: opts.preview ? 'allow-scripts allow-modals' : null, class: opts.preview ? 'mobile' : '' });
    function tool(m) { m.qbs = 'tool'; fr.contentWindow.postMessage(m, '*'); }
    var o = h('div', { class: 'overlay' }, h('div', { class: 'obar' },
      btn('✕ 닫기', function () { window.removeEventListener('message', onMsg); o.remove(); URL.revokeObjectURL(url); render(); }, 'primary'),
      btn('번역', function () { tool({ cmd: 'translate' }); }), btn('A−', function () { tool({ cmd: 'font', delta: -1 }); }, '', '글자 작게'), btn('A+', function () { tool({ cmd: 'font', delta: 1 }); }, '', '글자 크게'),
      opts.preview ? [btn('모바일', function () { fr.className = 'mobile'; }), btn('전체 화면', function () { fr.className = ''; })] : null,
      h('span', { class: 'sp', text: opts.preview ? '' : opts.title })), h('div', { class: 'fw' }, fr));
    var lastY = 0, lock = 0;
    function onMsg(e) {
      var d = e.data; if (e.source !== fr.contentWindow || !d || d.qbs !== 'scroll') return;
      var y = +d.y || 0, bar = o.firstChild, now = Date.now(), was = bar.classList.contains('hide'), hide = was;
      if (now < lock) { lastY = y; return; }   /* 줄이 사라지며 화면 높이가 바뀔 때 생기는 되튐 무시 */
      if (y < 10) hide = false; else if (y > lastY + 6) hide = true; else if (y < lastY - 6) hide = false; else return;
      lastY = y;
      if (hide !== was) { bar.classList.toggle('hide', hide); lock = now + 350; }
    }
    window.addEventListener('message', onMsg);
    if (opts.tab) fr.addEventListener('load', function () { tool({ cmd: 'tab', tab: opts.tab }); });
    document.body.appendChild(o);
  }

  /* ---------- 상태 ---------- */
  var tab = 'home', more = false, books = [], docs = [];
  var W = newWizard();
  function newWizard() { return { files: [], doc: null, starts: {}, busy: false, ctrl: null, prog: null, error: '', encoding: 'auto', skip: {}, meta: { title: '', audience: '장년 소그룹', pattern: '장년 소그룹', showAnswers: true, minutes: 60, people: '4~7명', version: '' }, aiErrors: [], aiWarnings: [], aiRaw: '', preview: false, method: '', result: null, openBlocks: false }; }
  function refresh() {
    return Promise.all([store.all('books'), store.all('docs')]).then(function (r) {
      books = r[0].sort(function (a, b) { return (b.createdAt || '').localeCompare(a.createdAt || ''); }); docs = r[1];
      if (W.result) W.result = books.filter(function (b) { return b.id === W.result.id; })[0] || null;
      render();
    });
  }

  function render() {
    var y = window.scrollY;
    root.textContent = '';
    var open = more || tab === 'lib' || tab === 'help';
    add(root, h('header', { class: 'apphead' }, h('div', { class: 'brand' }, h('img', { src: 'img/logo.png', alt: '늘사랑교회', width: '600', height: '300' }), h('h1', { text: '늘사랑 - 모바일 성경학습' }),
      h('span', { class: 'acts' },
        h('button', { type: 'button', class: 'ghost sym home', 'aria-label': '홈 (처음 화면)', title: '홈 (처음 화면)', text: '🏠', onclick: function () {
          if (W.busy) return;
          if (W.result && !window.confirm('처음 화면으로 돌아갈까요? 방금 만든 교재는 저장되어 있습니다.')) return;
          if (!W.result && W.doc && !window.confirm('처음 화면으로 돌아갈까요? 지금 작업 중인 내용은 사라집니다.')) return;
          W = newWizard(); tab = 'home'; more = false; render(); window.scrollTo(0, 0);
        } }),
        h('button', { type: 'button', class: 'ghost sym moreb', 'aria-label': '자료집 · 안내 ' + (open ? '숨기기' : '보기'), 'aria-expanded': open ? 'true' : 'false', text: open ? '✕' : '⋯', onclick: function () { more = !open; tab = 'home'; render(); } }))),
      h('span', { class: 'meta', text: '기존 성경공부 교재를 4단계 질문 중심 자료로 바꾸고, 모바일 HTML로 학습·공유합니다.' })));
    if (open) add(root, h('div', { class: 'tabs', role: 'tablist' }, [['lib', '자료집'], ['help', '안내']].map(function (t) { return h('button', { type: 'button', role: 'tab', 'aria-selected': tab === t[0] ? 'true' : 'false', class: tab === t[0] ? 'on' : '', text: t[1], onclick: function () { tab = t[0]; render(); window.scrollTo(0, 0); } }); })));
    if (!idbOk) add(root, h('div', { class: 'note', text: '이 브라우저에서는 저장소(IndexedDB)를 사용할 수 없습니다. 교재는 이 화면을 닫으면 사라지니 HTML로 내려받아 보관하세요.' }));
    ({ home: viewHome, lib: viewLib, new: viewNew, help: viewHelp, pray: viewPray, one: viewOne })[tab]();
    add(root, h('nav', { class: 'bot appnav', 'aria-label': '주 메뉴' }, [['home', '홈'], ['ranch', '목장모임'], ['one', '일대일나눔'], ['book', '자료집'], ['pray', '기도제목']].map(function (t) {
      var on = (t[0] === 'home' && tab === 'home') || (t[0] === 'ranch' && tab === 'new') || (t[0] === 'one' && tab === 'one') || (t[0] === 'book' && tab === 'lib') || (t[0] === 'pray' && tab === 'pray');
      return h('button', { type: 'button', 'aria-current': on ? 'page' : null, text: t[1], onclick: function () { navGo(t[0]); } });
    })));
    window.scrollTo(0, y);
  }
  /* 하단 메뉴: 홈·교재는 이 화면, 학습·묵상·기록은 고른 교재를 그 화면으로 연다 */
  function curBook() {
    var id = null; try { id = localStorage.getItem('qbs-app-cur'); } catch (e) { }
    return (W.result && books.filter(function (b) { return b.id === W.result.id; })[0]) || books.filter(function (b) { return b.id === id; })[0] || books[0] || null;
  }
  function openBook(b, to) {
    try { localStorage.setItem('qbs-app-cur', b.id); } catch (e) { }
    buildVariant(b, 'integrated').then(function (html) { overlay(html, { title: b.title, tab: to || null }); }, fail);
  }
  function navGo(t) {
    if (W.busy) return;
    if (t === 'home') { tab = 'home'; more = false; render(); window.scrollTo(0, 0); return; }
    if (t === 'ranch') { tab = 'new'; more = false; render(); window.scrollTo(0, 0); return; }
    if (t === 'book') { tab = 'lib'; render(); window.scrollTo(0, 0); return; }
    if (t === 'one') { tab = 'one'; more = false; render(); window.scrollTo(0, 0); return; }
    if (t === 'pray') { tab = 'pray'; more = false; render(); window.scrollTo(0, 0); return; }
    var b = curBook();
    if (!b) { tab = 'lib'; render(); window.scrollTo(0, 0); toast('먼저 교재를 만들거나 불러오세요.'); return; }
    openBook(b, t);
  }

  /* ---------- 교재 불러오기 · 카톡 ---------- */
  function bookFromText(text) {
    var m = /<script[^>]*id=["']qbs-data["'][^>]*>([\s\S]*?)<\/script>/i.exec(text), b;
    try { b = JSON.parse(m ? m[1] : text); } catch (e) { throw new Error('이 앱에서 만든 교재 파일(.html)이 아닙니다.'); }
    var errs = P.validateBook(b); if (errs.length) throw new Error('교재 파일을 읽지 못했습니다: ' + errs[0]);
    return b;
  }
  function importFiles(files) {
    var list = Array.prototype.slice.call(files || []); if (!list.length) return;
    var ok = [], bad = [];
    list.reduce(function (p, f) {
      return p.then(function () { return f.text(); }).then(function (t) {
        var b = bookFromText(t);
        if (!b.id) b.id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        b.createdAt = new Date().toISOString(); if (!b.sourceName) b.sourceName = f.name;
        return store.put('books', b).then(function () { ok.push(b); });
      }).catch(function (e) { bad.push(f.name + ' — ' + (e.message || e)); });
    }, Promise.resolve()).then(function () {
      if (ok.length) { try { localStorage.setItem('qbs-app-cur', ok[ok.length - 1].id); } catch (e) { } tab = 'lib'; }
      return refresh();
    }).then(function () {
      window.scrollTo(0, 0);
      toast(ok.length ? '교재 ' + ok.length + '개를 불러와 "자료집"에 저장했습니다.' + (bad.length ? ' (실패 ' + bad.length + '개)' : '') : (bad[0] || '불러오지 못했습니다.'));
    });
  }
  function kakaoShare(say) {
    if (!books.length) { say('공유할 교재가 없습니다. 먼저 교재를 만들거나 불러오세요.'); return; }
    if (books.length === 1) { shareFile(books[0], 'integrated', say); return; }
    modal('카톡으로 공유할 교재', h('div', null, books.map(function (b) {
      return h('div', { class: 'row' }, h('button', { type: 'button', class: 'wide', text: b.title, onclick: function () { var m = document.querySelector('.modal'); if (m) m.remove(); shareFile(b, 'integrated', say); } }));
    })));
  }
  var kakaoGuide = false;
  function loadUi(shareFirst) {
    var status = h('div', { class: 'meta', role: 'status' });
    function say(t) { status.textContent = t; }
    var input = h('input', { type: 'file', multiple: true, accept: '.html,.htm,.json,text/html,application/json', style: 'display:none', 'aria-hidden': 'true', onchange: function () { var fs = input.files; importFiles(fs); input.value = ''; } });
    return h('div', { class: 'loadui' }, input,
      h('div', { class: 'row three' }, (function () {
        var recv = btn('카톡파일받기', function () { kakaoGuide = !kakaoGuide; render(); }, kakaoGuide ? 'on' : ''), share = btn('카톡공유', function () { kakaoShare(say); });
        return (shareFirst ? [share, recv] : [recv, share]).concat([btn('파일불러오기', function () { input.click(); })]);
      })()),
      kakaoGuide ? h('div', { class: 'info' },
        h('ol', null, ['카카오톡 대화방에서 받은 교재 파일(.html)을 눌러 "저장"(내려받기)합니다.', '아래 "받은 파일 고르기"를 눌러 그 파일을 고릅니다. 보통 "다운로드" 또는 "KakaoTalk" 폴더에 있습니다.', '고른 교재는 "자료집"에 저장됩니다.', '앱으로 설치했다면(안드로이드): 카카오톡에서 파일을 길게 눌러 "공유" → "늘사랑 성경학습"을 고르면 바로 들어옵니다.'].map(function (t) { return h('li', { text: t }); })),
        h('div', { class: 'row' }, btn('받은 파일 고르기', function () { input.click(); }, 'primary'))) : null,
      status);
  }

  function dateText(iso) {
    var d = iso ? new Date(iso) : null;
    return d && !isNaN(d) ? d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.' : '날짜 미확인';
  }

  /* ---------- 일대일나눔 (js/oneone.js) ---------- */
  var oneView = null;
  function viewOne() {
    if (!oneView) oneView = window.QBSOne({ h: h, add: add, btn: btn, field: field, select: select, toast: toast, download: download, copyText: copyText, render: render });
    oneView(root);
  }

  /* ---------- 기도제목 ---------- */
  /* 사람별 기도제목을 글로 적어 넣으면 카드로 정리해 보여 준다. 이 기기에만 저장하며, 번역을 고를 때만 번역 서비스로 보낸다. */
  var PRAY_KEY = 'qbs-app-prayer', PRAY_LANGS = [['', '🌐 번역'], ['zh-CN', '🌐 中文'], ['en', '🌐 English'], ['ja', '🌐 日本語'], ['vi', '🌐 Tiếng Việt'], ['ru', '🌐 Русский'], ['mn', '🌐 Монгол'], ['es', '🌐 Español']];
  var prayOpen = {}, prayTrOk = false;
  function prayLoad() {
    var d = null; try { d = JSON.parse(localStorage.getItem(PRAY_KEY)); } catch (e) { }
    if (!d || !Array.isArray(d.people)) d = { title: '', people: [] };
    return d;
  }
  function praySave(d) { try { localStorage.setItem(PRAY_KEY, JSON.stringify(d)); return true; } catch (e) { return false; } }
  function prayTitle() { var n = new Date(); return '기도제목 (' + n.getFullYear() + '. ' + (n.getMonth() + 1) + '. ' + n.getDate() + '.)'; }
  function prayParse(text) {
    var HAN = /[가-힣]/, BUL = /^\s*(?:[-–—•·*]|\d{1,2}[.)])\s*/, NAME = /^(.+?)\s*[（(]\s*([^()（）]*?)\s*[)）]\s*$/;
    var title = '', people = [], cur = null, item = null, blank = true;
    text.replace(/\r/g, '').split('\n').forEach(function (raw) {
      var line = raw.trim();
      if (!line) { blank = true; return; }
      var bullet = BUL.test(raw) && !/^\d{1,2}[.)]\s*\d/.test(line), ko = HAN.test(line), m = NAME.exec(line);
      var named = m && ko && !HAN.test(m[2]) && m[1].replace(/\s/g, '').length <= 10;
      if (!title && !people.length && /기도\s*제목|祷告/.test(line) && !bullet) title = line;
      else if (bullet) { if (cur) { item = { ko: raw.replace(BUL, '').trim(), tr: '' }; cur.items.push(item); } }
      else if (ko && (!cur || named || (blank && line.length <= 15))) { cur = { name: (named ? m[1] : line).trim(), alt: named ? m[2] : '', items: [] }; people.push(cur); item = null; }
      else if (ko) { if (cur) { item = { ko: line, tr: '' }; cur.items.push(item); } }
      else if (item) item.tr += (item.tr ? ' ' : '') + line;
      blank = false;
    });
    return { title: title, people: people };
  }
  function prayText(d) {
    var out = [d.title || prayTitle(), ''];
    d.people.forEach(function (p) {
      out.push(p.alt ? p.name + '(' + p.alt + ')' : p.name);
      p.items.forEach(function (it) { out.push(' - ' + it.ko); if (it.tr) out.push('   ' + it.tr); });
      out.push('');
    });
    return out.join('\n').trim() + '\n';
  }
  function prayTranslate(d, tl, say) {
    var items = []; d.people.forEach(function (p) { p.items.forEach(function (it) { items.push(it); }); });
    if (!items.length) { say('번역할 기도제목이 없습니다.'); return Promise.resolve(false); }
    if (!prayTrOk) {
      if (!window.confirm('기도제목 내용을 온라인 자동 번역(Google 번역)으로 보내 번역합니다. 개인적인 내용이 들어 있을 수 있습니다. 계속할까요?')) return Promise.resolve(false);
      prayTrOk = true;
    }
    say('번역 중…');
    return window.QBSTranslate.texts(items.map(function (it) { return it.ko; }), tl, function (n, total) { say('번역 중… ' + n + '/' + total); }).then(function (map) {
      var bad = 0, done = 0;
      items.forEach(function (it) { if (map[it.ko]) { it.tr = map[it.ko].replace(/\n/g, ' '); done++; } else bad++; });
      say(bad ? '⚠️ ' + bad + '개는 번역하지 못했습니다. 인터넷 연결을 확인해 주세요.' : '✅ 번역을 넣었습니다. "저장"을 누르면 반영됩니다.');
      return done > 0;
    });
  }
  function prayEditor(d) {
    var ta = h('textarea', { class: 'prayta', spellcheck: 'false', placeholder: prayTitle() + '\n\n홍길동\n - 가족의 건강을 위해\n - 새 직장에 잘 적응하도록\n\n김은혜\n - 말씀과 기도 생활을 꾸준히 하도록', value: d.people.length ? prayText(d) : '' });
    var status = h('div', { class: 'meta', role: 'status' }), lang = select(PRAY_LANGS, '');
    function say(t) { status.textContent = t; }
    function apply() {
      var r = prayParse(ta.value);
      if (!r.people.length && ta.value.trim()) { say('이름과 기도제목을 찾지 못했습니다. 이름을 한 줄에 쓰고, 아래 줄에 "- 기도제목"을 적어 주세요.'); return null; }
      if (!r.title) r.title = d.title || prayTitle();
      if (!praySave(r)) { say('저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.'); return null; }
      return r;
    }
    lang.addEventListener('change', function () {
      var tl = lang.value; if (!tl) return;
      var r = prayParse(ta.value); if (!r.title) r.title = d.title || prayTitle();
      ta.readOnly = true;
      prayTranslate(r, tl, say).then(function (ok) { ta.readOnly = false; if (ok) ta.value = prayText(r); lang.value = ''; });
    });
    var m = modal('기도제목 입력 · 수정', h('div', { class: 'prayed' },
      h('div', { class: 'row three' },
        btn('저장', function () { if (apply()) { m.remove(); render(); toast('기도제목을 저장했습니다.'); } }, 'primary'),
        lang,
        btn('카톡공유', function () { var r = apply(); if (r) prayShare(r, say); })),
      h('div', { class: 'meta', text: '이름을 한 줄에 쓰고, 그 아래에 "- 기도제목"을 한 줄씩 적습니다. 번역은 기도제목 바로 아래 줄에 들어갑니다.' }),
      status, ta));
  }
  function prayShare(d, say) {
    var text = prayText(d);
    function copy() { copyText(text); say('기도제목을 복사했습니다. 카카오톡 대화방에 붙여 넣으세요.'); }
    if (!d.people.length) { say('공유할 기도제목이 없습니다.'); return; }
    if (!navigator.share) { copy(); return; }
    navigator.share({ title: d.title || '기도제목', text: text }).then(function () { say('공유 메뉴로 보냈습니다.'); }, function (e) { if (e && e.name === 'AbortError') say('공유를 취소했습니다.'); else copy(); });
  }
  function viewPray() {
    var d = prayLoad(), status = h('div', { class: 'meta', role: 'status' });
    function say(t) { status.textContent = t; }
    function setAll(v) { d.people.forEach(function (p, i) { prayOpen[i] = v; }); render(); }
    var sec = h('section', { class: 'step first pray' }, h('h2', { text: d.title || prayTitle() }));
    add(sec, h('div', { class: 'row three' }, btn('모두 펼치기', function () { setAll(true); }), btn('모두 접기', function () { setAll(false); }), btn('카톡공유', function () { prayShare(d, say); })));
    add(sec, h('div', { class: 'row one' }, btn('✏️ 기도제목 입력', function () { prayEditor(d); }, 'primary')));
    add(sec, status);
    if (!d.people.length) add(sec, h('div', { class: 'card' }, h('p', { text: '아직 기도제목이 없습니다. "✏️ 기도제목 입력"을 눌러 이름과 기도제목을 적어 주세요.' }), h('span', { class: 'meta', text: '기도제목은 이 기기에만 저장됩니다.' })));
    else add(sec, h('div', { class: 'praynav' }, d.people.map(function (p, i) {
      return h('button', { type: 'button', text: (i + 1) + ' ' + p.name, onclick: function () { prayOpen[i] = true; render(); var el = document.getElementById('pray' + i); if (el) el.scrollIntoView({ block: 'start' }); } });
    })));
    d.people.forEach(function (p, i) {
      var det = h('details', { class: 'praycard', id: 'pray' + i, open: prayOpen[i] !== false },
        h('summary', null, h('span', { class: 'n', text: String(i + 1) }), h('span', { class: 't' }, p.name, p.alt ? h('span', { class: 'alt', text: ' ' + p.alt }) : null)),
        p.items.length ? h('ol', null, p.items.map(function (it) { return h('li', null, it.ko, it.tr ? h('div', { class: 'tr', text: it.tr }) : null); })) : h('p', { class: 'meta', text: '기도제목이 없습니다.' }));
      det.addEventListener('toggle', function () { prayOpen[i] = det.open; });
      sec.appendChild(det);
    });
    add(root, sec);
  }

  /* ---------- 내 교재 ---------- */
  function viewLib() {
    add(root, h('section', { class: 'step first' }, h('h2', { text: '자료집' }), loadUi(true)));
    var cur = curBook();
    if (!books.length) add(root, h('div', { class: 'card' }, h('p', { text: '아직 교재가 없습니다. 새 교재를 만들거나 받은 교재 파일을 불러오세요.' }),
      h('div', { class: 'row' }, btn('새 교재 만들기', function () { tab = 'new'; render(); }, 'primary'))));
    books.forEach(function (b) {
      add(root, h('div', { class: 'card' + (cur && cur.id === b.id ? ' cur' : '') }, h('h2', { text: b.title }),
        h('span', { class: 'meta', text: '생성: ' + dateText(b.createdAt) }),
        h('div', { class: 'row four' },
          btn('보기', function () { openBook(b, 'learn'); }, 'primary'),
          btn('카톡공유', function () { shareFile(b, 'integrated', toast); }),
          btn('편집', function () { editor(b); }),
          btn('삭제', function () { if (window.confirm('"' + b.title + '" 교재를 삭제할까요? 이 교재의 학습 기록은 브라우저에 남아 있을 수 있습니다.')) store.del('books', b.id).then(refresh); }))));
    });
  }
  function fail(e) { toast(e && e.message || String(e)); }

  /* ---------- 내보내기 / 번역 내장 ---------- */
  function exportDialog(b) {
    var variant = select([['integrated', '통합형 (학습자용/인도자용 선택 메뉴)'], ['learner', '학습자용 (인도자 해설 데이터 없음)'], ['leader', '인도자용']], 'integrated');
    var status = h('div', { class: 'meta', role: 'status' });
    var lang = select(Object.keys(P.LANGS).filter(function (l) { return l !== b.lang; }).map(function (l) { return [l, P.LANGS[l] + ((b.translations || {})[l] ? ' ✓ 내장됨' : '')]; }), 'zh-Hans');
    var ta = h('textarea', { class: 'sm', placeholder: '외부 AI가 돌려준 번역 JSON을 붙여 넣으세요' });
    function make(fn) { buildVariant(b, variant.value).then(function (html) { fn(html, P.fileName(b, variant.value)); }, fail); }
    var body = h('div', null, field('내보낼 파일', variant),
      h('div', { class: 'row' },
        btn('미리보기', function () { make(function (html, name) { overlay(html, { preview: true, title: name, name: name }); }); }),
        btn('HTML 다운로드', function () { make(function (html, name) { download(name, html); }); }, 'primary'),
        btn('세 파일 모두 다운로드', function () { ['integrated', 'learner', 'leader'].reduce(function (p, v, i) { return p.then(function () { return buildVariant(b, v); }).then(function (html) { return new Promise(function (r) { setTimeout(function () { download(P.fileName(b, v), html); r(); }, i ? 700 : 0); }); }); }, Promise.resolve()).catch(fail); }),
        btn('외부공유', function () { shareFile(b, variant.value, function (t) { status.textContent = t; }); })), status,
      h('div', { class: 'info', text: '내보낸 파일에는 개인 답변·기도 제목·학습 기록·API 주소가 들어가지 않습니다. 인터넷 없이 단독으로 열 수 있습니다.' }),
      h('h3', { text: '번역 내장 (오프라인 사용)' }),
      h('div', { class: 'meta', text: '번역 API가 연결되어 있지 않습니다. 외부 AI에 요청을 복사해 번역을 받은 뒤 결과를 붙여 넣으면 교재에 내장됩니다. 중국어 간체는 병음을 자동 생성하고(인터넷 필요 · 검토 필요 표시), 번체와 일본어 발음은 AI 결과에 포함된 읽기를 원문과 대조해 맞는 것만 내장합니다.' }),
      field('번역 언어', lang),
      h('div', { class: 'row' }, btn('번역 요청 복사', function () { copyText(C.trPrompt(b, lang.value, true)); })), ta,
      h('div', { class: 'row' }, btn('번역 결과 가져오기', function () {
        var l = lang.value, r;
        try { r = C.importTranslation(b, l, ta.value); } catch (e) { status.textContent = '번역 가져오기 실패: ' + e.message; return; }
        var done = function (py) {
          b.translations = b.translations || {}; b.translations[l] = r.translation;
          store.put('books', b).then(function () {
            status.textContent = P.LANGS[l] + ' 번역 ' + r.count + '개 블록 내장' + (r.missing ? ' · 미번역 ' + r.missing + '개(원문으로 표시)' : '') + (r.badReadings ? ' · 원문과 맞지 않는 발음 ' + r.badReadings + '개 제외' : '') + (py != null ? ' · 병음 ' + py + '개 블록 자동 생성(검토 필요)' : '') + ((l === 'ja' || l === 'zh-Hant') && !Object.keys(r.translation.readings).length ? ' · 발음 미생성(AI 결과에 readings 없음)' : '');
            refreshQuiet();
          });
        };
        if (l === 'zh-Hans' && !Object.keys(r.translation.readings).length) C.addPinyin(r.translation).then(done, function () { status.textContent = '병음 라이브러리를 불러오지 못해 발음 없이 내장합니다(발음 미생성).'; done(); }); else done();
      }), (b.translations && Object.keys(b.translations).length) ? btn('내장 번역 삭제', function () { if (window.confirm(P.LANGS[lang.value] + ' 내장 번역을 삭제할까요?')) { delete b.translations[lang.value]; store.put('books', b).then(function () { status.textContent = '삭제했습니다.'; refreshQuiet(); }); } }) : null));
    modal('내보내기 · 공유 — ' + b.title, body);
  }
  function refreshQuiet() { store.all('books').then(function (r) { books = r.sort(function (a, b) { return (b.createdAt || '').localeCompare(a.createdAt || ''); }); }); }

  /* ---------- 편집 ---------- */
  function editor(b) {
    var d = JSON.parse(JSON.stringify(b)), body = h('div'), status = h('div', { class: 'note', style: 'display:none' });
    function inp(obj, key, multi) { var el = multi ? h('textarea', { class: 'sm', value: obj[key] || '' }) : h('input', { type: 'text', value: obj[key] || '' }); el.addEventListener('input', function () { obj[key] = el.value; }); return el; }
    var sa = h('input', { type: 'checkbox', checked: !!d.showAnswers, onchange: function () { d.showAnswers = sa.checked; } });
    add(body, [field('교재 제목', inp(d, 'title')), field('성경 번역본 (모르면 비워 둠 → 미확인 표시)', inp(d, 'version')), h('label', { class: 'chk' }, sa, '질문과 답변 바로 표시')]);
    d.lessons.forEach(function (L, i) {
      var refs = h('input', { type: 'text', value: (L.references || []).join(', ') }); refs.addEventListener('input', function () { L.references = refs.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); });
      L.closing = L.closing || { summary: '', prayer: '' };
      add(body, h('details', { open: i === 0 }, h('summary', { text: (i + 1) + '과 · ' + L.title }),
        field('과 제목', inp(L, 'title')), field('읽을 말씀 (쉼표로 구분 · 원본 장절 그대로)', refs), field('학습 안내 (답을 미리 주지 않는 중립적 문장)', inp(L, 'guide', true)),
        L.stages.map(function (S, n) {
          S.levels = S.levels || { beginner: '', advanced: '' };
          return [field((n + 1) + '단계 핵심 질문 · 일반 (한 번에 한 가지)', inp(S, 'question', true)),
            field((n + 1) + '단계 답변 예시 ("질문과 답변 바로 표시"일 때 질문 아래에 표시)', inp(S, 'answer', true)),
            h('details', null, h('summary', { text: (n + 1) + '단계 난이도별 질문 (새신자 · 심화)' }), h('div', { class: 'meta', text: '같은 본문과 단계 목표를 유지하고 표현과 깊이만 바꿉니다. 비워 두면 그 난이도에서도 일반 질문을 보여 줍니다.' }),
              field('새신자 — 쉬운 단어와 관찰 중심', inp(S.levels, 'beginner', true)), field('심화 — 근거와 해석 차이 탐구', inp(S.levels, 'advanced', true)))];
        }),
        field('마무리 해설 (학습 완료 후 공개)', inp(L.closing, 'summary', true)), field('기도 예시', inp(L.closing, 'prayer', true)),
        (L.warnings || []).length ? h('ul', { class: 'warns' }, L.warnings.map(function (w) { return h('li', { text: w }); })) : null));
    });
    var json = h('textarea', { class: 'code', spellcheck: 'false' });
    add(body, h('details', null, h('summary', { text: '고급: 전체 데이터(JSON) 직접 편집 — 힌트·꼬리 질문·인도자용' }),
      h('div', { class: 'meta', text: '"JSON 불러오기"를 누르면 위 입력 내용이 반영된 현재 데이터를 표시합니다. 고친 뒤 "JSON 적용 후 저장"을 누르세요.' }),
      h('div', { class: 'row' }, btn('JSON 불러오기', function () { json.value = JSON.stringify(d, null, 1); }), btn('JSON 적용 후 저장', function () { try { commit(JSON.parse(json.value)); } catch (e) { say('JSON 오류: ' + e.message); } })), json));
    function say(t) { status.style.display = ''; status.textContent = t; }
    function commit(n) {
      var errs = P.validateBook(n); if (errs.length) return say('저장하지 못했습니다: ' + errs.join(' / '));
      n.id = b.id; n.lessons.forEach(function (L, i) { L.id = 'L' + (i + 1); });
      var oldB = P.collectBlocks(b, { leader: true }), newB = P.collectBlocks(n, { leader: true }), stale = 0;
      Object.keys(n.translations || {}).forEach(function (l) { var t = n.translations[l]; Object.keys(t.blocks || {}).forEach(function (k) { if (oldB[k] !== newB[k]) { delete t.blocks[k]; if (t.readings) delete t.readings[k]; stale++; } }); });
      n.version_id = (b.version_id || 1) + 1;
      var langs = Object.keys(n.translations || {}), again = stale && langs.length && window.confirm('바뀐 문장을 다시 번역해 넣을까요? (Google 번역으로 보냅니다)');
      (again ? translateBook(n, langs, say) : Promise.resolve([])).then(function (notes) {
        return store.put('books', n).then(function () { document.querySelector('.modal').remove(); toast('저장했습니다.' + (notes.length ? ' ' + notes.join(', ') : '')); refresh(); });
      }).catch(fail);
    }
    add(body, [status, h('div', { class: 'row' }, btn('저장', function () { commit(d); }, 'primary'))]);
    modal('교재 편집', body);
  }

  /* ---------- 새 교재: 파일 등록 → 원문 확인 → 학습 설정 → 변환(예상 결과 → A/B 선택) → 결과 HTML ---------- */
  var STAGES = ['도입', '관찰과 심화', '깊이 파고들기', '마무리'];
  var KIND = { rule: '규칙 기반 초안(AI 분석 아님)', ai: '외부 AI 변환 결과(검증 통과 · 검토 필요)', sample: '예시 교재', manual: '직접 편집' };
  /* 홈: 두 가지 교재 만들기를 안내한다 */
  function viewHome() {
    function box(title, text, label, to) {
      return h('div', { class: 'card homebox' }, h('h2', { text: title }), h('p', { text: text }), h('div', { class: 'row one' }, btn(label, function () { navGo(to); }, 'primary')));
    }
    add(root, h('section', { class: 'step first' },
      box('1. 목장 모임용: 모바일용 목장교재 만들기', '목장모임지 파일을 첨부하면 질문 중심의 모바일 교재를 만듭니다.', '목장모임으로 가기', 'ranch'),
      box('2. 일대일 양육용 : 모바일용 교재 만들기', '글·파일·사진을 넣으면 예수님 중심의 60분 일대일 대화 교재를 만듭니다.', '일대일나눔으로 가기', 'one'),
      installUi()));
  }
  function viewNew() {
    if (W.result) { stepResult(); if (W.doc) stepTrace(); return; }
    stepFile(); if (W.doc) { stepPreview(); stepTrace(); stepMeta(); stepGenerate(); }
  }
  function saveDoc() { return Promise.resolve(); } // 추출 결과는 화면에만 두고 따로 저장하지 않는다
  function progressUi() {
    return W.prog ? h('div', { class: 'card', role: 'status' }, h('span', { text: W.prog.label }), h('progress', { max: W.prog.total || 1, value: W.prog.done || 0 }),
      h('div', { class: 'row' }, btn('취소', function () { if (W.ctrl) W.ctrl.abort(); }))) : null;
  }
  function onProg(done, total, label) { W.prog = { done: done, total: total, label: label }; var p = root.querySelector('[data-prog]'); if (p) { p.textContent = ''; add(p, progressUi()); } }
  function stepFile() {
    var input = h('input', { type: 'file', multiple: true, accept: '.pdf,.docx,.hwpx,.md,.txt,.jpg,.jpeg,.png,image/jpeg,image/png', 'aria-label': '교재 파일 선택', onchange: function () {
      var fs = Array.prototype.slice.call(input.files); if (!fs.length) return;
      W = newWizard(); W.files = fs; W.meta.title = fs[0].name.replace(/\.[^.]+$/, ''); analyze();
    } });
    var enc = select([['auto', '인코딩 자동 (UTF-8 우선)'], ['utf-8', 'UTF-8'], ['euc-kr', 'EUC-KR / CP949'], ['utf-16le', 'UTF-16 LE']], W.encoding);
    enc.addEventListener('change', function () { W.encoding = enc.value; });
    var fs = W.files, f = fs[0], isText = f && /\.(md|txt)$/i.test(f.name), total = fs.reduce(function (a, x) { return a + x.size; }, 0);
    add(root, h('section', { class: 'step first' }, h('h2', { text: '모바일용 목장교재 만들기' }),
      h('div', { class: 'filebox' }, input, h('p', { class: 'lead', text: '성경공부 교재 파일을 첨부하세요 (예: 목장모임지, 전도지, 성경공부교재 파일 등)' }), h('p', { class: 'fmt', text: '(지원 양식: PDF · DOCX · HWPX · MD · TXT · JPG · PNG)' }),
        f ? h('p', null, h('strong', { text: f.name + (fs.length > 1 ? ' 외 ' + (fs.length - 1) + '개' : '') }), h('span', { class: 'meta', text: '크기 ' + size(total) })) : null,
        f ? h('div', { class: 'row fview' }, btn('파일 보기', viewFiles)) : null),
      h('div', { class: 'meta', text: '파일을 고르면 바로 분석합니다. 사진(JPG·PNG)은 글자 인식으로 읽으며 여러 장을 함께 고를 수 있습니다. 파일은 이 기기 안에서만 처리합니다.' }),
      isText ? field('텍스트 인코딩', enc) : null,
      W.error ? h('div', { class: 'note', role: 'alert' }, W.error, f ? h('div', { class: 'row' }, btn('재시도', analyze)) : null) : null,
      h('div', { 'data-prog': '1' }, progressUi())));
  }
  /* 고른 파일을 그대로 보여 준다: 사진·PDF·글은 원본, DOCX·HWPX는 읽어 낸 본문 */
  function viewFiles() {
    var urls = [], body = h('div', { class: 'fbody' });
    function u(f) { var x = URL.createObjectURL(f); urls.push(x); return x; }
    W.files.forEach(function (f) {
      var box = h('div', { class: 'fitem' }, W.files.length > 1 ? h('div', { class: 'meta', text: f.name }) : null);
      if (X.isImage(f)) box.appendChild(h('img', { src: u(f), alt: f.name }));
      else if (/\.pdf$/i.test(f.name)) { var p = u(f); add(box, [h('div', { class: 'row' }, h('a', { href: p, target: '_blank', rel: 'noopener', class: 'btnlink', text: 'PDF 새 창에서 열기' })), h('iframe', { src: p, title: f.name, class: 'pdf' })]); }
      else if (/\.(md|txt)$/i.test(f.name)) { var pre = h('pre', { text: '불러오는 중…' }); box.appendChild(pre); f.text().then(function (t) { pre.textContent = t; }); }
      else add(box, [h('div', { class: 'meta', text: '이 형식은 원본 모양 그대로 보여 줄 수 없어, 읽어 낸 본문을 보여 드립니다.' }), h('pre', { text: W.doc ? W.doc.blocks.map(function (b) { return b.text; }).join('\n\n') : '아직 분석이 끝나지 않았습니다.' })]);
      body.appendChild(box);
    });
    var o = h('div', { class: 'overlay fileview' }, h('div', { class: 'obar' },
      btn('✕ 닫기', function () { o.remove(); urls.forEach(function (x) { URL.revokeObjectURL(x); }); }, 'primary'),
      h('span', { class: 'sp', text: W.files[0].name + (W.files.length > 1 ? ' 외 ' + (W.files.length - 1) + '개' : '') })), body);
    document.body.appendChild(o);
  }
  /* 웹앱 설치 */
  function installUi() {
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (standalone || (!installEvt && !ios)) return null;
    return h('div', { class: 'row install' }, btn('📲 앱으로 설치', function () {
      if (installEvt) { var ev = installEvt; installEvt = null; ev.prompt(); if (ev.userChoice) ev.userChoice.then(function () { render(); }); }
      else window.alert('아이폰·아이패드: 사파리 아래의 공유 버튼을 누른 뒤 "홈 화면에 추가"를 고르면 앱으로 설치됩니다.');
    }));
  }
  function analyze() {
    if (!W.files.length || W.busy) return;
    W.busy = true; W.error = ''; W.doc = null; W.preview = false; W.method = ''; W.ctrl = new AbortController(); W.prog = { done: 0, total: 1, label: '형식 검사 중…' }; render();
    X.parse(W.files.length > 1 ? W.files : W.files[0], W.ctrl.signal, onProg, { encoding: W.encoding, askPassword: function (again) { return window.prompt(again ? '암호가 맞지 않습니다. PDF 암호를 다시 입력하세요.' : '암호로 보호된 PDF입니다. 암호를 입력하세요. (암호는 저장하지 않습니다)'); } })
      .then(function (doc) { doc = C.focusSharing(doc); doc.id = 'doc' + Date.now().toString(36); W.doc = doc; W.starts = C.autoStarts(doc.blocks); return saveDoc(); })
      .catch(function (e) { W.error = e.name === 'AbortError' ? '분석을 취소했습니다.' : (e.message || String(e)); })
      .then(function () { W.busy = false; W.prog = null; W.ctrl = null; render(); });
  }
  function runOcr() {
    if (W.busy) return;
    if (!window.confirm('스캔 페이지 ' + W.doc.ocrPages.length + '쪽을 글자 인식(OCR)합니다. 한국어·영어 인식 모델을 처음 한 번 인터넷에서 내려받으며(수십 MB), 문서는 기기 밖으로 보내지 않습니다. 시작할까요?')) return;
    W.busy = true; W.error = ''; W.ctrl = new AbortController(); W.prog = { done: 0, total: 1, label: 'OCR 준비 중…' }; render();
    X.ocrPdfPages(W.doc, W.doc.ocrPages.slice(), W.ctrl.signal, onProg).then(saveDoc)
      .catch(function (e) { W.error = e.name === 'AbortError' ? 'OCR을 취소했습니다.' : 'OCR 실패: ' + (e.message || e); })
      .then(function () { W.busy = false; W.prog = null; W.ctrl = null; render(); });
  }
  function stepPreview() {
    var doc = W.doc, sec = h('section', { class: 'step' }, h('h2', { text: '원문 확인' }));
    var refs = C.findRefs(doc.blocks.map(function (b) { return b.text; }).join('\n'));
    add(sec, [h('div', { class: 'info', text: doc.name + ' · 블록 ' + doc.blocks.length + '개 · ' + (doc.complete ? '추출 완료' : '일부 미완료') + (refs.length ? ' · 장절: ' + refs.slice(0, 4).join(', ') : ' · 장절을 찾지 못함') }),
    (doc.ocrPages || []).length && doc._pdf ? h('div', { class: 'row' }, btn('스캔 페이지 OCR 실행 (' + doc.ocrPages.length + '쪽)', runOcr)) : null,
    (doc.ocrPages || []).length && !doc._pdf ? h('div', { class: 'meta', text: 'OCR을 하려면 원본 PDF를 다시 등록해 주세요.' }) : null,
    doc.warnings.length ? h('details', null, h('summary', { text: '주의 사항 (' + doc.warnings.length + ')' }), h('ul', { class: 'warns' }, doc.warnings.map(function (w) { return h('li', { text: w }); }))) : null]);
    var list = h('div');
    add(sec, h('details', { open: W.openBlocks, ontoggle: function (e) { W.openBlocks = e.target.open; } }, h('summary', { text: '원문 블록 확인 · 수정 (' + doc.blocks.length + '개)' }),
      h('div', { class: 'meta', text: '틀린 글자는 "수정", 순서는 ↑↓, 새 과가 시작되는 곳은 "과 시작"을 표시하세요.' }), list,
      h('div', { class: 'row' }, btn('+ 누락된 내용 직접 추가', function () { doc.blocks.push({ id: 'u' + Date.now().toString(36), kind: 'paragraph', text: '(여기에 누락된 내용을 입력하세요)', location: '사용자 추가', edited: true }); saveDoc(); render(); }))));
    function draw() {
      list.textContent = '';
      doc.blocks.forEach(function (b, i) {
        var t = h('div', { class: 'bt', text: b.kind === 'image' && !b.text ? '(글자 없음 — 스캔/이미지 페이지)' : b.text });
        var chk = h('input', { type: 'checkbox', checked: !!W.starts[b.id], onchange: function () { W.starts[b.id] = chk.checked; saveDoc(); render(); } });
        var row = h('div', { class: 'blk' + (W.starts[b.id] ? ' start' : '') + (b.confidence != null && b.confidence < 70 ? ' low' : '') },
          h('div', { class: 'bh' }, h('label', { class: 'chk' }, chk, '과 시작'),
            h('span', { text: b.location + ' · ' + ({ heading: '제목', paragraph: '문단', table: '표', image: '그림' }[b.kind]) + (b.confidence != null ? ' · OCR 신뢰도 ' + b.confidence + '%' : '') + (b.edited ? ' · 수정됨' : '') }), h('span', { class: 'sp' }),
            btn('수정', function () {
              var ta = h('textarea', { value: b.text, 'aria-label': '블록 내용 수정' }); t.replaceWith(ta); ta.focus();
              add(row, h('div', { class: 'row' }, btn('저장', function () { b.text = ta.value; b.edited = true; saveDoc(); render(); }, 'primary'), btn('취소', draw)));
            }),
            h('button', { type: 'button', text: '↑', 'aria-label': '위로', disabled: i === 0, onclick: function () { doc.blocks.splice(i - 1, 0, doc.blocks.splice(i, 1)[0]); saveDoc(); draw(); } }),
            h('button', { type: 'button', text: '↓', 'aria-label': '아래로', disabled: i === doc.blocks.length - 1, onclick: function () { doc.blocks.splice(i + 1, 0, doc.blocks.splice(i, 1)[0]); saveDoc(); draw(); } }),
            btn('삭제', function () { if (window.confirm('이 블록을 변환 대상에서 뺄까요?')) { doc.blocks.splice(i, 1); saveDoc(); render(); } })), t);
        list.appendChild(row);
      });
    }
    draw();
    root.appendChild(sec);
  }
  /* 원본 반영 내역: 첨부한 원본의 어느 부분이 교재 어디에 어떻게 들어가는지 */
  var HOW = { title: '과의 제목이 되고, 1~4단계 질문에 들어갑니다.', ref: '과의 읽을 말씀과 질문에 들어갑니다. 앞의 3곳은 성경 본문을 함께 넣습니다.', quote: '따옴표로 묶인 글을 본문 보기·암송에 그대로 옮깁니다.', ask: '4단계 꼬리 질문으로 옮깁니다.', summary: '학습을 마친 뒤 보이는 마무리 해설과 인도자용 해설에 발췌합니다.', leader: '인도자용 해설에만 발췌합니다.' };
  function drawTrace(box) {
    box.textContent = '';
    var all = srcLessons(), on = all.filter(function (s, i) { return !W.skip[i]; }), built = on.length ? C.ruleBook(meta(), on, []).lessons : [];
    var excluded = W.doc.excluded || {}, k = 0;
    add(box, h('div', { class: 'meta', text: '1~4단계 핵심 질문, 꼬리 질문 틀, 힌트는 앱이 준비한 문장에 과 제목과 장절만 넣은 것입니다. 색 표시가 없는 줄은 교재에 넣지 않습니다.' }));
    all.forEach(function (src, i) {
      var name = (all.length > 1 ? (i + 1) + '. ' : '') + src.title;
      if (W.skip[i]) { add(box, h('div', { class: 'note', text: name + ' — 변환 범위에서 뺐으므로 반영하지 않습니다.' })); return; }
      var L = built[k++], lines = C.traceLines(src, L), used = lines.filter(function (l) { return l.tags.length; }).length;
      var items = Object.keys(C.USES).map(function (tag) {
        var hit = lines.filter(function (l) { return l.tags.indexOf(tag) >= 0; });
        return hit.length ? h('li', null, h('span', { class: 'use u-' + tag, text: C.USES[tag] }), ' 원문 ' + hit.length + '줄 — ' + HOW[tag]) : null;
      });
      add(box, h('details', { class: 'expect trace', open: all.length === 1 }, h('summary', { text: name + ' — 원문 ' + lines.length + '줄 중 ' + used + '줄 반영' }),
        h('ul', null, items),
        h('div', { class: 'src' }, lines.map(function (l) {
          return h('p', { class: l.tags.length ? 'u-' + l.tags[0] : 'off' }, l.tags.map(function (t) { return h('span', { class: 'use u-' + t, text: C.USES[t] }); }), l.text);
        }))));
    });
    var names = Object.keys(excluded);
    if (names.length) add(box, h('details', { class: 'expect trace' }, h('summary', { text: '제외한 원문: ' + names.join(', ') }),
      h('div', { class: 'src' }, names.map(function (n) { return [h('p', null, h('b', { text: n })), excluded[n].map(function (t) { return h('p', { class: 'off', text: t }); })]; }))));
  }
  function stepTrace() {
    var box = h('div', { 'data-trace': '1' }); drawTrace(box);
    add(root, h('section', { class: 'step' }, h('h2', { text: '원본 반영 내역' }), box));
  }
  function srcLessons() { return C.splitLessons(W.doc, W.starts); }
  function chosen() { return srcLessons().filter(function (L, i) { return !W.skip[i]; }); }
  function updExpect() { var box = root.querySelector('[data-expect]'); if (box) drawExpect(box); var t = root.querySelector('[data-trace]'); if (t) drawTrace(t); }
  /* 과의 읽을 말씀(최대 3곳)에 맞는 성경 본문을 교재에 넣는다. 알릴 말을 돌려준다. */
  function addPassages(book) {
    var notes = [], noKo = false, unknown = [];
    return book.lessons.reduce(function (p, L) {
      var list = [], blocks = [];
      return (L.references || []).slice(0, 3).reduce(function (q, ref) {
        return q.then(function () { return window.QBSBible.passage(ref); }).then(function (r) {
          if (!r || (!r.ko && !r.zh)) { unknown.push(ref); return; }
          if (r.ko) list.push({ ref: ref, text: r.ko.text, version: '개역한글 (대한성서공회, 1961)', pasted: true }); else noKo = true;
          if (r.zh) { blocks.push({ i: list.length, annot: r.zh.annot }); list.push({ ref: ref, text: r.zh.text, version: r.zh.version, pasted: true }); }
        }, function () { unknown.push(ref); });
      }, p).then(function () {
        if (!list.length) return;
        L.passages = list.concat(L.passages || []);
        blocks.forEach(function (x) {
          var key = L.id + '.p' + x.i;
          book.blockLang = book.blockLang || {}; book.blockLang[key] = 'zh-Hans';
          book.readings = book.readings || {}; book.readings[key] = { annot: x.annot, romanization: '', reviewStatus: 'auto' };
        });
      });
    }, Promise.resolve()).then(function () {
      if (noKo) notes.push('일부 장절은 우리말 본문을 넣지 못했습니다');
      if (unknown.length) notes.push('본문을 찾지 못한 장절: ' + unknown.join(', '));
      return notes;
    });
  }
  function stepMeta() {
    var m = W.meta, ls = srcLessons(), pd = h('div', { class: 'meta' });
    function bind(el, key, num) { function set() { m[key] = num ? +el.value : el.value; } el.addEventListener('input', set); el.addEventListener('change', function () { set(); updExpect(); }); return el; }
    function showPat() { pd.textContent = C.PATTERNS[m.pattern].desc; }
    var pat = bind(select(Object.keys(C.PATTERNS).map(function (k) { return [k, C.PATTERNS[k].name + ' — ' + k + ' 권장']; }), m.pattern), 'pattern');
    pat.addEventListener('change', showPat);
    var aud = bind(select(Object.keys(C.PATTERNS), m.audience), 'audience');
    aud.addEventListener('change', function () { m.pattern = m.audience; pat.value = m.pattern; showPat(); updExpect(); });
    var sa = h('input', { type: 'checkbox', checked: m.showAnswers, onchange: function () { m.showAnswers = sa.checked; updExpect(); } });
    showPat();
    add(root, h('section', { class: 'step' }, h('h2', { text: '학습 설정' }),
      field('교재 제목', bind(h('input', { type: 'text', value: m.title }), 'title')),
      field('대상', aud),
      field('질문 형태 (대상에 맞춰 자동 선택 · 바꿀 수 있음)', pat), pd,
      h('label', { class: 'chk' }, sa, '질문과 답변 바로 표시 (질문 아래에 답변 예시를 함께 보여 줍니다)'),
      field('시간', bind(select([[30, '30분'], [60, '60분'], [90, '90분']], m.minutes), 'minutes', true)),
      field('인원', bind(h('input', { type: 'text', value: m.people }), 'people')),
      field('성경 번역본 (모르면 비워 둠)', bind(h('input', { type: 'text', value: m.version, placeholder: '예: 개역한글' }), 'version')),
      h('div', { class: 'meta', text: '읽을 말씀의 본문(개역한글 · 当代译本)은 자동으로 넣습니다.' }),
      window.QBSTranslate.picker(h),
      ls.length > 1 ? [h('label', { text: '변환 범위 (' + ls.length + '개 과)' }),
        ls.map(function (L, i) { var c = h('input', { type: 'checkbox', checked: !W.skip[i], onchange: function () { W.skip[i] = !c.checked; updExpect(); } }); return h('label', { class: 'chk' }, c, (i + 1) + '. ' + L.title + (L.references.length ? ' — ' + L.references.slice(0, 2).join(', ') : ' — 장절 미확인')); })] : null));
  }
  function meta() { return Object.assign({}, W.meta, { title: W.meta.title || W.doc.name, sourceName: W.doc.name }); }
  function finish(book) { return store.put('books', book).then(function () { W.result = book; return refresh(); }).then(function () { window.scrollTo(0, 0); toast('교재를 만들어 "자료집"에 저장했습니다.'); }); }
  /* 고른 언어를 번역해 교재에 넣는다. 이미 번역된 문장은 건너뛴다. 알릴 말을 돌려준다. */
  function translateBook(book, langs, say) {
    var T = window.QBSTranslate, all = P.collectBlocks(book, { leader: true }), notes = [];
    book.translations = book.translations || {};
    /* 붙여 넣은 성경 본문은 번역 서비스로 보내지 않는다 */
    book.lessons.forEach(function (L) { (L.passages || []).forEach(function (p, i) { if (p.pasted) delete all[L.id + '.p' + i]; }); });
    return langs.reduce(function (p, l) {
      return p.then(function () {
        var old = book.translations[l] || { kind: 'machine', blocks: {}, readings: {} }, need = {};
        Object.keys(all).forEach(function (k) { if (!old.blocks[k]) need[k] = all[k]; });
        if (!Object.keys(need).length) return;
        return T.many(need, [l], say).then(function (r) {
          notes = notes.concat(r.notes);
          if (!r.done[l]) return;
          old.readings = old.readings || {};
          Object.assign(old.blocks, r.done[l].blocks); Object.assign(old.readings, r.done[l].readings);
          book.translations[l] = old;
        });
      });
    }, Promise.resolve()).then(function () { return notes; });
  }
  function makeBook() {
    var T = window.QBSTranslate, book = C.ruleBook(meta(), chosen(), W.doc.warnings), langs = T.chosen();
    if (langs.length && !T.agree()) langs = [];
    var status = h('div', { class: 'card', role: 'status', text: '교재를 만드는 중…' }), pick = root.querySelector('.row.pick');
    W.busy = true; if (pick) { pick.querySelector('button').disabled = true; pick.parentNode.insertBefore(status, pick); status.scrollIntoView({ block: 'center' }); }
    addPassages(book).then(function (first) {
      return translateBook(book, langs, function (t) { status.textContent = t; }).then(function (more) { return first.concat(more); });
    }).then(function (notes) {
      W.busy = false;
      return finish(book).then(function () { if (notes.length) toast('교재는 만들었습니다. ' + notes.join(', ')); });
    }).catch(function (e) { W.busy = false; render(); fail(e); });
  }
  /* 예상 결과: 현재 설정으로 만든 규칙 기반 초안을 그대로 보여 준다(B 방식의 실제 결과와 같다) */
  function drawExpect(box) {
    box.textContent = '';
    var ls = chosen(); if (!ls.length) { add(box, h('div', { class: 'note', text: '변환할 과를 하나 이상 선택하세요.' })); return; }
    var b = C.ruleBook(meta(), ls, []);
    add(box, h('div', { class: 'info', text: b.audience + ' · ' + b.pattern + ' · ' + b.minutes + '분 · ' + b.lessons.length + '개 과 · ' + (b.showAnswers ? '질문과 답변 함께 표시' : '질문만 표시') }));
    b.lessons.forEach(function (L, i) {
      add(box, h('details', { class: 'expect', open: i === 0 }, h('summary', { text: (i + 1) + '과 · ' + L.title + (L.references.length ? ' (' + L.references[0] + ')' : '') }),
        L.stages.map(function (S, n) { return h('div', { class: 'qa' }, h('span', { class: 'badge', text: (n + 1) + '단계 · ' + STAGES[n] }), h('p', { class: 'eq', text: 'Q. ' + S.question }), b.showAnswers ? h('p', { class: 'ea', text: 'A. ' + S.answer }) : null); })));
    });
  }
  function stepGenerate() {
    function need() { if (chosen().length) return false; toast('변환할 과를 선택하세요.'); return true; }
    var sec = h('section', { class: 'step' }, h('h2', { text: '질문 중심 교재 변환' }),
      h('div', { class: 'row' }, btn('질문중심교재 변환', function () { if (need()) return; W.preview = true; render(); var e = root.querySelector('[data-expect]'); if (e) e.scrollIntoView({ block: 'center' }); }, 'primary big')),
      W.preview ? null : h('div', { class: 'meta', text: '누르면 예상 결과를 먼저 보여 드립니다.' }));
    root.appendChild(sec);
    if (!W.preview) return;
    var box = h('div', { 'data-expect': '1' }); drawExpect(box);
    add(sec, [h('h3', { text: '예상 결과' }), box,
      h('div', { class: 'meta', text: '확인했으면 아래 버튼을 누르세요. 위 내용 그대로 교재가 만들어집니다.' }),
      W.files.length ? h('div', { class: 'row' }, btn('다시 분석', analyze)) : null,
      h('div', { class: 'row pick' }, btn('최종 만들기', function () { if (need() || W.busy) return; makeBook(); }, 'primary'))]);
  }
  /* 파일 공유(외부공유): 기기의 공유 메뉴로 HTML 파일을 넘긴다 */
  function shareFile(b, variant, say) {
    if (variant !== 'learner' && !window.confirm('인도자용 해설이 포함된 파일입니다. 학습자에게 미리 공개되지 않도록 받는 사람을 확인하셨나요?')) return;
    buildVariant(b, variant).then(function (html) {
      var f = new File([html], P.fileName(b, variant), { type: 'text/html' });
      if (!navigator.canShare || !navigator.canShare({ files: [f] })) { say('이 브라우저는 파일 공유를 지원하지 않습니다. "HTML 저장"으로 내려받아 메신저·메일로 보내 주세요.'); return; }
      navigator.share({ files: [f], title: b.title }).then(function () { say('공유 메뉴로 전달했습니다.'); }, function (e) { say(e && e.name === 'AbortError' ? '공유를 취소했습니다.' : '공유하지 못했습니다. "HTML 저장"으로 내려받아 보내 주세요.'); });
    }, fail);
  }
  function stepResult() {
    var b = W.result, status = h('div', { class: 'meta', role: 'status' }), name = h('strong');
    var variant = select([['integrated', '통합형 (학습자·인도자 겸용)'], ['learner', '학습자용'], ['leader', '인도자용']], 'integrated');
    function nm() { name.textContent = P.fileName(b, variant.value); }
    function make(fn) { buildVariant(b, variant.value).then(function (html) { fn(html, P.fileName(b, variant.value)); }, fail); }
    variant.addEventListener('change', nm); nm();
    add(root, h('section', { class: 'card result' }, h('h2', { text: '✓ 변환 완료' }),
      h('p', null, '📄 ', name),
      field('학습자료 양식 (학습자용/인도자용 선택)', variant),
      h('div', { class: 'row three' },
        btn('미리보기', function () { make(function (html, n) { overlay(html, { preview: true, title: n, name: n }); }); }, 'primary'),
        btn('수정보완', function () { editor(b); }),
        btn('외부공유', function () { shareFile(b, variant.value, function (t) { status.textContent = t; }); }, 'primary')), status));
  }

  /* ---------- 안내 ---------- */
  function viewHelp() {
    add(root, [h('div', { class: 'card' }, h('h2', { text: '사용 순서' }), h('ol', null, ['목장모임 메뉴에서 파일(문서 또는 사진)을 고르면 바로 분석합니다.', '학습 설정에서 대상을 고르면 그에 맞는 질문 형태가 정해집니다.', '"질문중심교재 변환"을 눌러 예상 결과를 확인하고 "최종 만들기"를 누릅니다.', '완성된 HTML을 미리보기·외부공유·저장하거나, 내 교재에서 학습합니다.'].map(function (t) { return h('li', { text: t }); }))),
    h('div', { class: 'card' }, h('h2', { text: '알아 둘 점' }), h('ul', null, [
      '문서 분석은 브라우저 안에서 이루어지며 문서를 외부로 보내지 않습니다.',
      '교재는 AI 분석이 아닌 규칙 기반 초안으로 만들어집니다. "수정보완"에서 본문에 맞게 고칠 수 있습니다.',
      '사진(JPG·PNG)과 스캔 문서는 글자 인식(OCR)으로 읽으므로 틀린 글자가 있을 수 있습니다.',
      '구형 HWP(바이너리), 암호화·DRM 문서는 지원하지 않습니다. HWPX로 저장해 등록하세요.',
      'PDF의 다단·표, DOCX의 텍스트 상자·각주, 그림 속 글자는 누락될 수 있어 원본 대조가 필요합니다. OCR 결과는 확정된 성경 본문이 아닙니다.',
      '성경 본문은 원본 교재에 실린 인용문만 그대로 옮깁니다. 번역본이 확인되지 않으면 "미확인"으로 표시합니다.',
      'V7 맞춤 학습: 내보낸 HTML의 메뉴 → "학습 설정 · AI 연결"에서 난이도(새신자·일반·심화)와 학습 시간을 고릅니다. AI 프록시를 연결하고 전송에 동의한 경우에만 답변에 맞춘 실시간 꼬리 질문과 요약 제안을 받으며, 연결하지 않으면 내장된 질문과 힌트만 사용합니다(준비된 질문을 AI 질문으로 표시하지 않습니다).',
      '암송은 교재에 실린 본문만 사용합니다. 알림(리마인더) 기능은 제공하지 않습니다.',
      '번역·발음·듣기·음성 답변 기능은 내보낸 HTML 안의 도구 모음에서 사용합니다. 내장되지 않은 언어는 "연결 필요"로 표시됩니다.',
      '분석 라이브러리(PDF.js, Mammoth.js, JSZip, Tesseract.js, DOMPurify, pinyin-pro)는 버전을 고정해 CDN에서 필요할 때 불러옵니다.'].map(function (t) { return h('li', { text: t }); })))]);
  }

  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; if (tab === 'home') render(); });
  window.addEventListener('appinstalled', function () { installEvt = null; toast('앱으로 설치했습니다. 홈 화면에서 여세요.'); render(); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  /* 공유 메뉴로 받은 파일: 교재 파일(.html·.json)은 목록에 저장하고, 그 밖의 파일은 새 교재 만들기로 넘긴다 */
  var sharedMark = /[?&]shared=/.test(location.search);
  function takeShared() {
    if (!sharedMark || !window.caches) return Promise.resolve([]);
    try { history.replaceState(null, '', location.pathname); } catch (e) { }
    return caches.open('qbs-share').then(function (c) {
      return c.keys().then(function (ks) {
        return Promise.all(ks.map(function (k) { return c.match(k).then(function (r) { return r.blob().then(function (bl) { var n = 'file'; try { n = decodeURIComponent(r.headers.get('X-Name') || 'file'); } catch (e) { } return new File([bl], n, { type: r.headers.get('Content-Type') || '' }); }); }); }));
      });
    }).then(function (fs) { return caches.delete('qbs-share').then(function () { return fs; }); }).catch(function () { return []; });
  }
  function useShared(fs) {
    if (!fs.length) { if (sharedMark) toast('받은 파일이 없습니다. 카카오톡에서 파일을 골라 다시 공유해 주세요.'); return; }
    var bk = fs.filter(function (f) { return /\.(html?|json)$/i.test(f.name) || /^(text\/html|application\/json)/.test(f.type); });
    var src = fs.filter(function (f) { return bk.indexOf(f) < 0; });
    if (bk.length) importFiles(bk);
    else if (src.length) { W = newWizard(); W.files = src; W.meta.title = src[0].name.replace(/\.[^.]+$/, ''); tab = 'new'; analyze(); }
  }
  refresh().then(takeShared).then(useShared).catch(function (e) { render(); fail(e); });
})();
