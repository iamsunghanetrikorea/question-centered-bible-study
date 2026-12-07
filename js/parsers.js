/* 문서 직접 분석 (지침 14절): PDF / 스캔 PDF(OCR) / DOCX / HWPX / MD / TXT → 공통 ParsedDocument
   type Block = { id, kind:'heading'|'paragraph'|'table'|'image', text, location, rows?, confidence? }
   type ParsedDocument = { name, format, blocks, warnings, complete, ocrPages? } */
(function () {
  'use strict';
  var LIB = {
    pdf: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
    pdfWorker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js',
    pdfCmaps: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/',
    jszip: 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
    mammoth: 'https://cdn.jsdelivr.net/npm/mammoth@1.6.0/mammoth.browser.min.js',
    purify: 'https://cdn.jsdelivr.net/npm/dompurify@3.0.6/dist/purify.min.js',
    tesseract: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.0.4/dist/tesseract.min.js',
    pinyin: 'https://cdn.jsdelivr.net/npm/pinyin-pro@3.19.6/dist/index.js'
  };
  var LIMIT = { file: 30 * 1024 * 1024, pdfPages: 200, zipBytes: 150 * 1024 * 1024, zipEntries: 5000 };
  var loaded = {};
  function loadScript(url) {
    if (!loaded[url]) loaded[url] = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = url; s.crossOrigin = 'anonymous';
      s.onload = res; s.onerror = function () { delete loaded[url]; rej(new Error('라이브러리를 불러오지 못했습니다(인터넷 연결 확인): ' + url.split('/npm/')[1])); };
      document.head.appendChild(s);
    });
    return loaded[url];
  }
  function aborted(signal) { if (signal && signal.aborted) { var e = new Error('분석을 취소했습니다.'); e.name = 'AbortError'; throw e; } }
  function ext(name) { var m = /\.([A-Za-z0-9]+)$/.exec(name || ''); return m ? m[1].toLowerCase() : ''; }
  function sniff(u8) {
    if (u8.length >= 4 && u8[0] === 0x50 && u8[1] === 0x4b && u8[2] === 3 && u8[3] === 4) return 'zip';
    if (u8.length >= 8 && u8[0] === 0xd0 && u8[1] === 0xcf && u8[2] === 0x11 && u8[3] === 0xe0) return 'ole';
    var head = String.fromCharCode.apply(null, u8.subarray(0, Math.min(1024, u8.length)));
    if (head.indexOf('%PDF-') >= 0) return 'pdf';
    return 'other';
  }
  function maker(doc) { var n = 0; return function (kind, text, location, more) { var b = Object.assign({ id: 'b' + (++n), kind: kind, text: text, location: location }, more || {}); doc.blocks.push(b); return b; }; }
  var HEAD_RE = /^\s*(제\s*\d+\s*(과|장|강|주차?)|\d+\s*과(\s|[.:]|$)|Lesson\s+\d+|Chapter\s+\d+)/i;

  /* ---------- ZIP 안전 검사 ---------- */
  function openZip(buf) {
    return loadScript(LIB.jszip).then(function () { return window.JSZip.loadAsync(buf); }).then(function (zip) {
      var names = Object.keys(zip.files), total = 0;
      if (names.length > LIMIT.zipEntries) throw new Error('압축 항목이 너무 많습니다(' + names.length + '개). 안전을 위해 열지 않습니다.');
      names.forEach(function (n) {
        if (/(^|[\\/])\.\.([\\/]|$)/.test(n) || /^[\\/]/.test(n) || /^[A-Za-z]:/.test(n)) throw new Error('압축 파일에 허용되지 않는 경로가 있습니다: ' + n);
        var d = zip.files[n]._data; total += (d && d.uncompressedSize) || 0;
      });
      if (total > LIMIT.zipBytes) throw new Error('압축을 풀면 ' + Math.round(total / 1048576) + 'MB로 제한(150MB)을 넘습니다. 안전을 위해 열지 않습니다.');
      return zip;
    }, function (e) { throw new Error(/라이브러리|압축|경로/.test(e.message) ? e.message : '파일이 손상되었거나 올바른 문서 형식이 아닙니다.'); });
  }
  function parseXml(str, what) {
    if (/<!DOCTYPE/i.test(str.slice(0, 4000)) || /<!ENTITY/i.test(str)) throw new Error(what + '에 DOCTYPE/ENTITY 선언이 있어 안전을 위해 거부했습니다.');
    var d = new DOMParser().parseFromString(str, 'application/xml');
    if (d.getElementsByTagName('parsererror').length) throw new Error(what + ' XML을 읽을 수 없습니다(손상 가능).');
    return d;
  }
  function kids(el, name) { return Array.prototype.filter.call(el.children, function (c) { return c.localName === name; }); }
  function desc(el, name) { return Array.prototype.filter.call(el.getElementsByTagName('*'), function (c) { return c.localName === name; }); }

  /* ---------- PDF ---------- */
  function pdfLib() {
    return loadScript(LIB.pdf).then(function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIB.pdfWorker; return window.pdfjsLib; });
  }
  function pageLines(tc) {
    var items = tc.items.filter(function (i) { return i.str && i.str.trim(); }).map(function (i) { return { s: i.str, x: i.transform[4], y: i.transform[5], h: Math.abs(i.transform[3]) || i.height || 10, w: i.width || 0 }; });
    items.sort(function (a, b) { return b.y - a.y; });
    var lines = [], cur = null;
    items.forEach(function (i) { // 위첨자(절 번호)처럼 작은 글자는 같은 줄로 묶는다
      if (cur && Math.abs(cur.y - i.y) <= Math.max(cur.h, i.h) * 0.5) { cur.items.push(i); if (i.h > cur.h) { cur.h = i.h; cur.y = i.y; } }
      else { cur = { items: [i], y: i.y, h: i.h }; lines.push(cur); }
    });
    lines.forEach(function (l) {
      l.items.sort(function (a, b) { return a.x - b.x; });
      var end = null; l.text = '';
      l.items.forEach(function (i) { l.text += (end != null && i.x - end > l.h * 0.25 ? ' ' : '') + i.s; end = i.x + i.w; });
    });
    return lines;
  }
  function parsePdf(file, buf, signal, onProgress, opts) {
    var doc = { name: file.name, format: 'pdf', blocks: [], warnings: [], complete: true, ocrPages: [] }, mk = maker(doc);
    return pdfLib().then(function (lib) {
      var task = lib.getDocument({ data: buf.slice(0), cMapUrl: LIB.pdfCmaps, cMapPacked: true });
      var tries = 0;
      task.onPassword = function (update) {
        var pw = tries++ < 3 && opts.askPassword ? opts.askPassword(tries > 1) : null;
        if (pw == null || pw === '') task.destroy(); else update(pw);
      };
      if (signal) signal.addEventListener('abort', function () { task.destroy(); });
      return task.promise.then(function (pdf) {
        var total = pdf.numPages, max = Math.min(total, LIMIT.pdfPages);
        if (total > LIMIT.pdfPages) { doc.warnings.push('PDF가 ' + total + '쪽입니다. 처음 ' + LIMIT.pdfPages + '쪽만 분석했습니다. 파일을 나누어 등록해 주세요.'); doc.complete = false; }
        var p = Promise.resolve();
        for (var n = 1; n <= max; n++) (function (n) {
          p = p.then(function () {
            aborted(signal); onProgress(n - 1, max, 'PDF ' + n + ' / ' + max + '쪽');
            return pdf.getPage(n).then(function (page) {
              return page.getTextContent().then(function (tc) {
                var lines = pageLines(tc), chars = lines.reduce(function (a, l) { return a + l.text.replace(/\s/g, '').length; }, 0);
                if (chars < 20) { doc.ocrPages.push(n); doc.complete = false; mk('image', '', 'p.' + n, { needsOcr: true }); }
                var para = null, prev = null;
                lines.forEach(function (l) {
                  var t = l.text.trim(), head = HEAD_RE.test(t) && t.length < 60;
                  var gap = prev ? prev.y - l.y : 0;
                  if (!para || head || para.kind === 'heading' || gap > Math.max(prev.h, l.h) * 1.9) para = mk(head ? 'heading' : 'paragraph', t, 'p.' + n);
                  else para.text += '\n' + t;
                  prev = l;
                });
                page.cleanup();
              });
            });
          });
        })(n);
        return p.then(function () {
          if (doc.ocrPages.length) doc.warnings.push('글자를 추출하지 못한 페이지(스캔/이미지 추정): ' + doc.ocrPages.join(', ') + '쪽. 미리보기 화면에서 OCR을 실행할 수 있습니다.');
          doc.warnings.push('PDF는 좌표로 읽기 순서를 복원합니다. 다단 편집과 표는 순서가 어긋날 수 있으니 원본과 대조해 주세요.');
          onProgress(max, max, 'PDF 분석 완료'); doc._pdf = pdf; return doc;
        });
      }, function (e) {
        if (signal && signal.aborted) aborted(signal);
        if (e && (e.name === 'PasswordException' || /password/i.test(e.message || '') || /destroy/i.test(e.message || ''))) throw new Error('암호로 보호된 PDF입니다. 올바른 암호가 입력되지 않아 열 수 없습니다.');
        throw new Error('PDF를 읽을 수 없습니다(손상되었거나 지원하지 않는 형식): ' + (e && e.message || e));
      });
    });
  }
  /* 스캔 페이지 OCR: 한 페이지씩 canvas로 렌더링 → kor+eng 인식 → 메모리 해제 */
  function ocrPdfPages(doc, pages, signal, onProgress) {
    if (!doc._pdf) return Promise.reject(new Error('원본 PDF가 메모리에 없습니다. 파일을 다시 등록해 주세요.'));
    return loadScript(LIB.tesseract).then(function () { onProgress(0, pages.length, 'OCR 언어 모델(kor+eng) 준비 중… 처음에는 내려받기가 필요합니다'); return window.Tesseract.createWorker(['kor', 'eng']); }).then(function (worker) {
      var p = Promise.resolve(), failed = [];
      pages.forEach(function (n, idx) {
        p = p.then(function () {
          aborted(signal); onProgress(idx, pages.length, 'OCR ' + n + '쪽 (' + (idx + 1) + ' / ' + pages.length + ')');
          return doc._pdf.getPage(n).then(function (page) {
            var vp = page.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
            return page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () { return worker.recognize(c); }).then(function (r) {
              c.width = c.height = 0; page.cleanup();
              var text = (r.data.text || '').trim(), conf = Math.round(r.data.confidence || 0);
              var i = doc.blocks.findIndex(function (b) { return b.location === 'p.' + n && b.needsOcr; });
              if (!text) { failed.push(n); return; }
              var blk = { id: 'ocr' + n, kind: 'paragraph', text: text, location: 'p.' + n + ' (OCR)', confidence: conf };
              if (i >= 0) doc.blocks.splice(i, 1, blk); else doc.blocks.push(blk);
              if (conf < 70) doc.warnings.push(n + '쪽 OCR 신뢰도 ' + conf + '% — 원본과 반드시 대조하세요.');
            });
          }).catch(function (e) { if (e.name === 'AbortError') throw e; failed.push(n); });
        });
      });
      return p.then(function () {
        doc.warnings = doc.warnings.filter(function (w) { return w.indexOf('글자를 추출하지 못한 페이지') !== 0 && w.indexOf('OCR 결과는') !== 0; });
        doc.ocrPages = failed; if (failed.length) doc.warnings.push('OCR 실패 페이지: ' + failed.join(', ') + '쪽'); else doc.complete = true;
        doc.warnings.push('OCR 결과는 확정된 성경 본문이 아닙니다. 장절과 인용문을 원본과 대조하세요.');
        onProgress(pages.length, pages.length, 'OCR 완료'); return worker.terminate();
      }, function (e) { worker.terminate(); throw e; });
    });
  }

  /* ---------- DOCX ---------- */
  function parseDocx(file, buf, signal, onProgress) {
    var doc = { name: file.name, format: 'docx', blocks: [], warnings: [], complete: true }, mk = maker(doc);
    onProgress(0, 3, 'DOCX 구조 검사');
    return openZip(buf).then(function (zip) {
      if (!zip.file('word/document.xml')) throw new Error('DOCX 문서 본문(word/document.xml)이 없습니다. 올바른 Word 문서가 아닙니다.');
      return zip.file('word/document.xml').async('string').then(function (xml) {
        parseXml(xml, 'word/document.xml');
        if (/<w:txbxContent/.test(xml)) doc.warnings.push('텍스트 상자가 있습니다. 텍스트 상자 안 글자는 위치가 달라지거나 누락될 수 있습니다.');
        if (zip.file('word/footnotes.xml') && /<w:footnoteReference/.test(xml)) doc.warnings.push('각주가 있습니다. 각주는 문서 끝에 모이거나 누락될 수 있습니다.');
        var imgs = Object.keys(zip.files).filter(function (n) { return /^word\/media\//.test(n); }).length;
        if (imgs) doc.warnings.push('그림 ' + imgs + '개가 있습니다. 그림 속 글자는 추출하지 않았습니다(이미지 OCR 미적용).');
      });
    }).then(function () { aborted(signal); onProgress(1, 3, 'DOCX 본문 변환'); return Promise.all([loadScript(LIB.mammoth), loadScript(LIB.purify)]); })
      .then(function () { return window.mammoth.convertToHtml({ arrayBuffer: buf }); })
      .then(function (res) {
        aborted(signal); onProgress(2, 3, 'DOCX 구조화');
        (res.messages || []).slice(0, 8).forEach(function (m) { doc.warnings.push('변환 알림: ' + m.message); });
        var clean = window.DOMPurify.sanitize(res.value, { ALLOWED_TAGS: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'table', 'tr', 'td', 'th', 'thead', 'tbody', 'br', 'strong', 'em', 'sup', 'sub'], ALLOWED_ATTR: [] });
        var root = new DOMParser().parseFromString('<div id="r">' + clean + '</div>', 'text/html').getElementById('r');
        var np = 0, nt = 0;
        function txt(el) { var c = el.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('br'), function (b) { b.replaceWith('\n'); }); return c.textContent.replace(/[ \t]+\n/g, '\n').trim(); }
        function walk(el, prefix) {
          Array.prototype.forEach.call(el.children, function (c) {
            var tag = c.tagName.toLowerCase();
            if (/^h[1-6]$/.test(tag)) { np++; if (txt(c)) mk('heading', txt(c), '문단 ' + np); }
            else if (tag === 'p') { np++; var t = txt(c); if (t) mk(HEAD_RE.test(t) && t.length < 60 ? 'heading' : 'paragraph', t, '문단 ' + np); }
            else if (tag === 'ul' || tag === 'ol') Array.prototype.forEach.call(c.children, function (li, i) {
              np++; var own = li.cloneNode(true); Array.prototype.forEach.call(own.querySelectorAll('ul,ol'), function (x) { x.remove(); });
              var t = txt(own); if (t) mk('paragraph', (prefix || '') + (tag === 'ol' ? (i + 1) + '. ' : '• ') + t, '문단 ' + np + ' (목록)');
              walk(li, (prefix || '') + '  ');
            });
            else if (tag === 'table') {
              nt++; var rows = Array.prototype.map.call(c.querySelectorAll('tr'), function (tr) { return Array.prototype.map.call(tr.children, txt); });
              mk('table', rows.map(function (r) { return r.join(' | '); }).join('\n'), '표 ' + nt, { rows: rows });
            }
          });
        }
        walk(root, '');
        if (!doc.blocks.length) { doc.warnings.push('추출된 글자가 없습니다. 그림으로만 이루어진 문서일 수 있습니다.'); doc.complete = false; }
        doc.warnings.push('DOCX는 쪽 번호를 정확히 복원할 수 없어 문단/표 번호로 위치를 표시합니다.');
        onProgress(3, 3, 'DOCX 분석 완료'); return doc;
      });
  }

  /* ---------- HWPX ---------- */
  function hwpxText(p) { // 표 안 문단을 중복 추출하지 않도록, 이 문단에 직접 속한 hp:t 만 모은다
    var out = '';
    (function walk(el) {
      Array.prototype.forEach.call(el.childNodes, function (c) {
        if (c.nodeType !== 1) return;
        var n = c.localName;
        if (n === 'tbl' || n === 'pic' || n === 'container' || n === 'drawText' || n === 'rect') return;
        if (n === 't') { Array.prototype.forEach.call(c.childNodes, function (x) { if (x.nodeType === 3) out += x.nodeValue; else if (x.nodeType === 1) out += x.localName === 'lineBreak' ? '\n' : x.localName === 'tab' ? '\t' : x.textContent; }); return; }
        if (n === 'lineBreak') { out += '\n'; return; }
        walk(c);
      });
    })(p);
    return out.replace(/[ \t]+$/gm, '').trim();
  }
  function hwpxTables(p) { // 이 문단에 속한 최상위 표만
    var out = [];
    (function walk(el) { Array.prototype.forEach.call(el.children, function (c) { if (c.localName === 'tbl') out.push(c); else walk(c); }); })(p);
    return out;
  }
  function hwpxCell(tc) { return desc(tc, 'p').map(hwpxText).filter(Boolean).join('\n'); }
  function parseHwpx(file, buf, signal, onProgress) {
    var doc = { name: file.name, format: 'hwpx', blocks: [], warnings: [], complete: true }, mk = maker(doc), zip;
    return openZip(buf).then(function (z) {
      zip = z;
      var man = zip.file('META-INF/manifest.xml');
      return man ? man.async('string') : '';
    }).then(function (man) {
      if (/encryption-data/i.test(man)) throw new Error('암호화(또는 DRM) 된 HWPX 문서는 지원하지 않습니다. 한글에서 암호를 해제한 뒤 다시 저장해 주세요.');
      var hpf = zip.file('Contents/content.hpf');
      return hpf ? hpf.async('string') : null;
    }).then(function (hpf) {
      var order = [];
      if (hpf) {
        var d = parseXml(hpf, 'content.hpf'), items = {};
        desc(d, 'item').forEach(function (it) { items[it.getAttribute('id')] = it.getAttribute('href'); });
        desc(d, 'itemref').forEach(function (r) {
          var href = items[r.getAttribute('idref')]; if (!href) return;
          var path = /^Contents\//.test(href) ? href : 'Contents/' + href.replace(/^\.?\//, '');
          if (/section\d+\.xml$/i.test(path) && zip.file(path)) order.push(path);
        });
      }
      if (!order.length) {
        order = Object.keys(zip.files).filter(function (n) { return /^Contents\/section\d+\.xml$/i.test(n); }).sort(function (a, b) { return parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10); });
        if (order.length) doc.warnings.push('문서 순서 정보(spine)를 찾지 못해 섹션 번호 순서로 읽었습니다.');
      }
      if (!order.length) throw new Error('HWPX 본문 섹션(Contents/sectionN.xml)을 찾지 못했습니다. 올바른 HWPX 문서가 아닙니다.');
      var hdr = zip.file('Contents/header.xml');
      return (hdr ? hdr.async('string') : Promise.resolve('')).then(function (hx) {
        var heads = {};
        if (hx) try { desc(parseXml(hx, 'header.xml'), 'style').forEach(function (s) { if (/개요|제목|heading|outline|title/i.test((s.getAttribute('name') || '') + ' ' + (s.getAttribute('engName') || ''))) heads[s.getAttribute('id')] = 1; }); } catch (e) { doc.warnings.push('스타일 정보(header.xml)를 읽지 못해 제목을 추정했습니다.'); }
        var p = Promise.resolve();
        order.forEach(function (path, si) {
          p = p.then(function () {
            aborted(signal); onProgress(si, order.length, 'HWPX 섹션 ' + (si + 1) + ' / ' + order.length);
            return zip.file(path).async('string').then(function (xml) {
              var root = parseXml(xml, path).documentElement, np = 0, nt = 0;
              kids(root, 'p').forEach(function (para) {
                np++;
                var t = hwpxText(para), loc = '섹션 ' + (si + 1) + ' · 문단 ' + np;
                if (t) mk(heads[para.getAttribute('styleIDRef')] || (HEAD_RE.test(t) && t.length < 60) ? 'heading' : 'paragraph', t, loc);
                hwpxTables(para).forEach(function (tbl) {
                  nt++; var rows = desc(tbl, 'tr').filter(function (tr) { var a = tr.parentNode; while (a && a.localName !== 'tbl') a = a.parentNode; return a === tbl; })
                    .map(function (tr) { return kids(tr, 'tc').map(hwpxCell); });
                  mk('table', rows.map(function (r) { return r.join(' | '); }).join('\n'), '섹션 ' + (si + 1) + ' · 표 ' + nt, { rows: rows });
                });
                if (desc(para, 'drawText').length) doc.warnings.push(loc + ': 글상자가 있어 그 안의 글자는 추출하지 않았습니다.');
              });
            });
          });
        });
        return p;
      }).then(function () {
        var bins = Object.keys(zip.files).filter(function (n) { return /^BinData\/.+\.(png|jpe?g|bmp|gif|tiff?)$/i.test(n); }).length;
        if (bins) doc.warnings.push('그림 ' + bins + '개가 있습니다. 그림 속 글자는 추출하지 않았습니다(이미지 OCR 미적용).');
        if (!doc.blocks.length) { doc.warnings.push('추출된 글자가 없습니다.'); doc.complete = false; }
        onProgress(order.length, order.length, 'HWPX 분석 완료'); return doc;
      });
    });
  }

  /* ---------- MD / TXT ---------- */
  function parseText(file, buf, onProgress, opts) {
    var md = ext(file.name) === 'md', doc = { name: file.name, format: md ? 'md' : 'txt', blocks: [], warnings: [], complete: true }, mk = maker(doc), text;
    var enc = opts.encoding && opts.encoding !== 'auto' ? opts.encoding : null;
    if (enc) text = new TextDecoder(enc).decode(buf);
    else try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) {
      text = new TextDecoder('euc-kr').decode(buf);
      doc.warnings.push('UTF-8로 읽을 수 없어 EUC-KR(CP949)로 읽었습니다. 글자가 깨져 보이면 인코딩을 직접 선택한 뒤 다시 분석하세요.');
    }
    text = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    var lines = text.split('\n'), para = null, start = 0;
    function flush() { if (para && para.length) mk('paragraph', para.join('\n'), '줄 ' + start + '~' + (start + para.length - 1)); para = null; }
    lines.forEach(function (l, i) {
      var m = md && /^(#{1,6})\s+(.*)$/.exec(l);
      if (m) { flush(); mk('heading', m[2].replace(/\s+#+\s*$/, ''), '줄 ' + (i + 1)); }
      else if (!l.trim()) flush();
      else if (HEAD_RE.test(l) && l.trim().length < 60) { flush(); mk('heading', l.trim(), '줄 ' + (i + 1)); }
      else { if (!para) { para = []; start = i + 1; } para.push(l.replace(/\s+$/, '')); }
    });
    flush(); onProgress(1, 1, '텍스트 분석 완료');
    if (!doc.blocks.length) { doc.warnings.push('내용이 비어 있습니다.'); doc.complete = false; }
    return doc;
  }

  /* ---------- JPG / PNG (사진·스캔 이미지 → OCR) ---------- */
  function isImage(file) { return /^(jpe?g|png)$/.test(ext(file.name)); }
  function imageKind(u8) {
    if (u8.length > 3 && u8[0] === 0xff && u8[1] === 0xd8 && u8[2] === 0xff) return 'jpg';
    if (u8.length > 7 && u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) return 'png';
    return '';
  }
  function parseImages(files, signal, onProgress) {
    var doc = { name: files[0].name + (files.length > 1 ? ' 외 ' + (files.length - 1) + '장' : ''), format: ext(files[0].name) === 'png' ? 'png' : 'jpg', blocks: [], warnings: [], complete: true }, mk = maker(doc), failed = [];
    var bad = files.filter(function (f) { return !isImage(f); })[0];
    if (bad) return Promise.reject(new Error('여러 파일은 이미지(JPG·PNG)끼리만 함께 등록할 수 있습니다: ' + bad.name));
    if (files.reduce(function (a, f) { return a + f.size; }, 0) > LIMIT.file) return Promise.reject(new Error('이미지 전체 크기가 제한(30MB)을 넘습니다. 나누어 등록해 주세요.'));
    onProgress(0, files.length, '글자 인식(OCR) 준비 중… 처음에는 인식 모델을 내려받습니다');
    return Promise.all(files.map(function (f) { return f.slice(0, 16).arrayBuffer(); })).then(function (heads) {
      heads.forEach(function (b, i) { if (!imageKind(new Uint8Array(b))) throw new Error('"' + files[i].name + '"은(는) 확장자와 달리 JPG/PNG 이미지가 아닙니다(손상 가능).'); });
      return loadScript(LIB.tesseract);
    }).then(function () { aborted(signal); return window.Tesseract.createWorker(['kor', 'eng']); }).then(function (worker) {
      var p = Promise.resolve();
      files.forEach(function (f, i) {
        p = p.then(function () {
          aborted(signal); onProgress(i, files.length, '글자 인식 ' + (i + 1) + ' / ' + files.length + '장 — ' + f.name);
          return worker.recognize(f).then(function (r) {
            var text = (r.data.text || '').trim(), conf = Math.round(r.data.confidence || 0), loc = '이미지 ' + (i + 1);
            if (!text) { failed.push(f.name); return; }
            text.split(/\n\s*\n/).forEach(function (t) { t = t.trim(); if (t) mk(HEAD_RE.test(t) && t.length < 60 ? 'heading' : 'paragraph', t, loc + ' (OCR)', { confidence: conf }); });
            if (conf < 70) doc.warnings.push(loc + ' 인식 신뢰도 ' + conf + '% — 원본과 반드시 대조하세요.');
          }, function () { failed.push(f.name); });
        });
      });
      return p.then(function () {
        if (failed.length) { doc.warnings.push('글자를 읽지 못한 이미지: ' + failed.join(', ')); doc.complete = false; }
        if (!doc.blocks.length) throw new Error('이미지에서 글자를 읽지 못했습니다. 더 선명한 사진으로 다시 시도해 주세요.');
        doc.warnings.push('이미지 글자 인식(OCR) 결과입니다. 틀린 글자가 있을 수 있으니 장절과 인용문을 원본과 대조하세요.');
        onProgress(files.length, files.length, '글자 인식 완료'); return worker.terminate();
      }).then(function () { return doc; }, function (e) { worker.terminate(); throw e; });
    });
  }

  /* ---------- 진입점: DocumentParser.parse ---------- */
  function parse(file, signal, onProgress, opts) {
    opts = opts || {}; onProgress = onProgress || function () { };
    var files = Array.isArray(file) ? file : [file]; file = files[0];
    if (files.length > 1 || isImage(file)) return parseImages(files, signal, onProgress);
    var e = ext(file.name);
    if (['pdf', 'docx', 'hwpx', 'md', 'txt', 'hwp', 'doc'].indexOf(e) < 0) return Promise.reject(new Error('지원하지 않는 형식입니다(.' + (e || '?') + '). PDF, DOCX, HWPX, MD, TXT, JPG, PNG만 등록할 수 있습니다.'));
    if (file.size > LIMIT.file) return Promise.reject(new Error('파일이 ' + Math.round(file.size / 1048576) + 'MB로 제한(30MB)을 넘습니다. 문서를 나누어 등록해 주세요.'));
    if (!file.size) return Promise.reject(new Error('빈 파일입니다.'));
    return file.arrayBuffer().then(function (buf) {
      aborted(signal);
      var kind = sniff(new Uint8Array(buf, 0, Math.min(buf.byteLength, 2048)));
      if (e === 'hwp' || (kind === 'ole' && e !== 'doc')) throw new Error('구형 HWP(바이너리) 문서는 지원하지 않습니다. 한글에서 "다른 이름으로 저장 → HWPX"로 저장한 뒤 등록해 주세요.');
      if (e === 'doc' || kind === 'ole') throw new Error('구형 DOC 문서는 지원하지 않습니다. DOCX로 저장한 뒤 등록해 주세요.');
      if (e === 'pdf') { if (kind !== 'pdf') throw new Error('확장자는 PDF이지만 실제 PDF 구조가 아닙니다(손상 가능).'); return parsePdf(file, buf, signal, onProgress, opts); }
      if (e === 'docx' || e === 'hwpx') {
        if (kind !== 'zip') throw new Error('확장자는 ' + e.toUpperCase() + '이지만 실제 구조(ZIP)가 아닙니다. 손상되었거나 암호화된 문서일 수 있습니다.');
        return e === 'docx' ? parseDocx(file, buf, signal, onProgress) : parseHwpx(file, buf, signal, onProgress);
      }
      if (kind === 'pdf' || kind === 'zip') throw new Error('확장자는 텍스트이지만 실제 내용은 ' + kind.toUpperCase() + ' 형식입니다. 올바른 확장자로 바꿔 등록해 주세요.');
      return parseText(file, buf, onProgress, opts);
    });
  }
  window.QBSParsers = { parse: parse, ocrPdfPages: ocrPdfPages, loadScript: loadScript, LIB: LIB, LIMIT: LIMIT, HEAD_RE: HEAD_RE, isImage: isImage };
})();
