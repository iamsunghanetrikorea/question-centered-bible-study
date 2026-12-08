/* 교재를 만들 때 미리 번역해 파일에 넣는다. 보는 사람은 인터넷 없이 바로 번역문을 본다.
   여러 줄을 묶어 Google 번역에 보내고, 중국어는 병음, 일본어는 후리가나를 [글자|읽기] 형식으로 붙인다. */
(function () {
  'use strict';
  var LANGS = [['en', 'English'], ['zh-Hans', '中文(简体)'], ['ja', '日本語'], ['vi', 'Tiếng Việt'], ['es', 'Español']];
  var CODE = { 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' }, KEY = 'qbs-app-trlangs', CDN = 'https://cdn.jsdelivr.net/npm/';
  var cache = {}, libs = {};
  function name(l) { var x = LANGS.filter(function (a) { return a[0] === l; })[0]; return x ? x[1] : l; }

  function post(lines, lang) {
    var ctrl = new AbortController(), t = setTimeout(function () { ctrl.abort(); }, 15000);
    return fetch('https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl=ko&tl=' + (CODE[lang] || lang), { method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: 'q=' + encodeURIComponent(lines.join('\n')) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { clearTimeout(t); return (d[0] || []).map(function (s) { return s[0] || ''; }).join('').split('\n').map(function (s) { return s.trim(); }); }, function (e) { clearTimeout(t); throw e; });
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  /* 한 묶음: 실패하면 한 번 더, 줄 수가 어긋나면 한 줄씩 다시 보낸다 */
  function batch(lines, lang) {
    return post(lines, lang).catch(function () { return wait(1500).then(function () { return post(lines, lang); }); }).then(function (out) {
      if (out.length === lines.length) return out;
      if (lines.length === 1) return [out.join(' ')];
      return lines.reduce(function (p, l) { return p.then(function (acc) { return batch([l], lang).then(function (x) { return acc.concat(x); }); }); }, Promise.resolve([]));
    });
  }
  /* 문장 목록을 번역해 { 원문: 번역문 }으로 돌려준다. 번역하지 못한 문장은 빠진다. */
  function texts(list, lang, onProgress) {
    var memo = cache[lang] = cache[lang] || {}, need = [];
    list.forEach(function (s) { String(s).split('\n').forEach(function (l) { l = l.trim(); if (l && !memo[l] && need.indexOf(l) < 0) need.push(l); }); });
    var chunks = [], cur = [], n = 0, done = 0, at = 0;
    need.forEach(function (l) { if (cur.length && n + l.length > 1200) { chunks.push(cur); cur = []; n = 0; } cur.push(l); n += l.length; });
    if (cur.length) chunks.push(cur);
    function worker() {
      if (at >= chunks.length) return Promise.resolve();
      var c = chunks[at++];
      return batch(c, lang).then(function (out) { c.forEach(function (l, i) { if (out[i]) memo[l] = out[i]; }); }, function () { })
        .then(function () { done++; if (onProgress) onProgress(done, chunks.length); return worker(); });
    }
    return Promise.all([worker(), worker(), worker()]).then(function () {
      var out = {};
      list.forEach(function (s) {
        var lines = String(s).split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
        if (lines.length && lines.every(function (l) { return memo[l]; })) out[s] = lines.map(function (l) { return memo[l]; }).join('\n');
      });
      return out;
    });
  }

  function script(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.crossOrigin = 'anonymous'; s.onload = res; s.onerror = function () { s.remove(); rej(new Error(src)); }; document.head.appendChild(s); });
  }
  var KANJI = /[㐀-鿿豈-﫿々〆]/;
  function hira(s) { return s.replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }); }
  function furiToken(surface, reading) {
    if (!reading || reading === '*' || !KANJI.test(surface)) return surface;
    var r = hira(reading), a = 0, b = 0;
    while (a < surface.length && surface[a] === r[a]) a++;
    while (b < surface.length - a && surface[surface.length - 1 - b] === r[r.length - 1 - b]) b++;
    var mid = surface.slice(a, surface.length - b), read = r.slice(a, r.length - b);
    return mid && read ? surface.slice(0, a) + '[' + mid + '|' + read + ']' + surface.slice(surface.length - b) : surface;
  }
  /* 발음 표기를 만드는 함수를 준비한다. 중국어·일본어가 아니면 null. */
  function annotator(lang) {
    if (/^zh/.test(lang)) {
      if (!libs.zh) libs.zh = (window.pinyinPro ? Promise.resolve() : script(CDN + 'pinyin-pro@3.19.6/dist/index.js')).then(function () {
        return function (text) { return window.pinyinPro.pinyin(text, { type: 'all' }).map(function (c) { return c.isZh ? '[' + c.origin + '|' + c.pinyin + ']' : c.origin; }).join(''); };
      });
      return libs.zh.catch(function (e) { delete libs.zh; throw e; });
    }
    if (lang === 'ja') {
      if (!libs.ja) libs.ja = (window.kuromoji ? Promise.resolve() : script(CDN + 'kuromoji@0.1.2/build/kuromoji.js')).then(function () {
        return new Promise(function (res, rej) { window.kuromoji.builder({ dicPath: CDN + 'kuromoji@0.1.2/dict/' }).build(function (e, tk) { if (e) rej(e); else res(tk); }); });
      }).then(function (tk) {
        return function (text) { return text.split('\n').map(function (ln) { return tk.tokenize(ln).map(function (x) { return furiToken(x.surface_form, x.reading); }).join(''); }).join('\n'); };
      });
      return libs.ja.catch(function (e) { delete libs.ja; throw e; });
    }
    return Promise.resolve(null);
  }

  /* { 키: 원문 } → 교재에 넣는 번역 형식. 하나도 번역하지 못하면 실패로 알린다. */
  function blocks(src, lang, say) {
    var keys = Object.keys(src), label = name(lang);
    say = say || function () { };
    say(label + ' 번역 중…');
    return texts(keys.map(function (k) { return src[k]; }), lang, function (d, n) { say(label + ' 번역 중… ' + d + '/' + n); }).then(function (map) {
      var t = { kind: 'machine', blocks: {}, readings: {} }, missing = 0, ruby = /^zh/.test(lang) || lang === 'ja';
      keys.forEach(function (k) {
        var v = map[src[k]];
        if (!v) { missing++; return; }
        /* 발음 표기에 쓰는 기호([ ] |)가 번역문에 있으면 전각 문자로 바꾼다 */
        t.blocks[k] = ruby ? v.replace(/\[/g, '［').replace(/\]/g, '］').replace(/\|/g, '｜') : v;
      });
      if (keys.length && missing === keys.length) throw new Error(label + ' 번역에 실패했습니다.');
      if (!ruby) return { translation: t, missing: missing, noReading: false };
      say(lang === 'ja' ? '후리가나를 붙이는 중… (처음 한 번 사전 약 18MB)' : '병음을 붙이는 중…');
      return annotator(lang).then(function (fn) {
        Object.keys(t.blocks).forEach(function (k) { t.readings[k] = { annot: fn(t.blocks[k]), romanization: '', reviewStatus: 'auto' }; });
        return { translation: t, missing: missing, noReading: false };
      }, function () { return { translation: t, missing: missing, noReading: true }; });
    });
  }

  /* 여러 언어를 차례로 번역한다. 결과: { done: { 언어: 번역 }, notes: [알릴 말] } */
  function many(src, langs, say) {
    var done = {}, notes = [];
    return langs.reduce(function (p, l) {
      return p.then(function () { return blocks(src, l, say); }).then(function (r) {
        done[l] = r.translation;
        if (r.missing) notes.push(name(l) + ' ' + r.missing + '문장 번역 실패');
        if (r.noReading) notes.push(name(l) + ' 발음 표기 실패');
      }).catch(function () { notes.push(name(l) + ' 번역 실패(번역 서버가 요청을 막았거나 인터넷 연결 문제)'); });
    }, Promise.resolve()).then(function () { return { done: done, notes: notes }; });
  }

  function chosen() {
    var a = []; try { a = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { }
    return LANGS.map(function (l) { return l[0]; }).filter(function (l) { return a.indexOf(l) >= 0; });
  }
  /* 만들 때 넣을 언어를 고르는 체크박스. 고른 값은 다음에도 기억한다. */
  function picker(h) {
    var on = chosen();
    return h('fieldset', { class: 'trpick' }, h('legend', { text: '번역해 넣을 언어 (선택)' }),
      LANGS.map(function (l) {
        var c = h('input', { type: 'checkbox', value: l[0], checked: on.indexOf(l[0]) >= 0, onchange: function () {
          var a = chosen().filter(function (x) { return x !== l[0]; }); if (c.checked) a.push(l[0]);
          try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { }
        } });
        return h('label', { class: 'chk' }, c, l[1]);
      }),
      h('div', { class: 'meta', text: '고른 언어는 만들 때 한 번 번역해 파일에 넣습니다. 받는 사람은 인터넷 없이 바로 볼 수 있습니다.' }));
  }
  function agree() { return window.confirm('교재의 글을 온라인 자동 번역(Google 번역)으로 보내 번역한 뒤 파일에 넣습니다. 계속할까요?\n(취소하면 번역 없이 만듭니다)'); }

  /* 붙여 넣은 중국어 본문에 병음을 붙인다. 기기 안에서 처리하며 본문은 밖으로 보내지 않는다. */
  function pinyin(text) {
    var t = String(text).replace(/\r/g, '').replace(/\[/g, '［').replace(/\]/g, '］').replace(/\|/g, '｜');
    return annotator('zh-Hans').then(function (fn) { return { text: t, annot: fn(t) }; });
  }

  window.QBSTranslate = { pinyin: pinyin, LANGS: LANGS, name: name, texts: texts, blocks: blocks, many: many, chosen: chosen, picker: picker, agree: agree };
})();
