/* 일대일나눔: 두 사람이 60분 동안 나누는 "예수님 중심 신앙 대화" 자료를 만든다.
   AI를 쓰지 않는 규칙 기반 초안이다. 입력 자료는 이 기기 안에서만 처리한다. */
(function () {
  'use strict';

  /* 주제와 연결하는 복음서 본문. summary·context·note 는 번역본 인용이 아닌 앱의 요약·설명이다. */
  var PASSAGES = [
    { ref: '마태복음 18:21~35', topic: '용서', keys: ['용서', '화해', '미움', '상처', '원망'], summary: '베드로가 몇 번까지 용서해야 하는지 묻자, 예수님은 큰 빚을 탕감받고도 작은 빚을 진 동료를 용서하지 않은 종의 비유를 말씀하십니다.', context: '공동체 안에서 형제가 잘못했을 때 어떻게 할지 가르치시던 흐름에서 나온 비유입니다.', note: '용서는 잘못을 모른 척하는 것이 아니라, 먼저 받은 은혜를 기억하며 상대를 대하는 마음에서 출발합니다. 위험한 관계로 돌아가라는 뜻은 아닙니다.', message: '예수님께 받은 용서를 기억하며 다른 사람을 대하는 마음을 돌아본다.' },
    { ref: '누가복음 10:25~37', topic: '이웃 사랑', keys: ['사랑', '이웃', '긍휼', '돌봄', '봉사', '전도'], summary: '한 율법교사의 질문에 예수님은 강도 만난 사람을 지나치지 않고 돌본 사마리아인의 이야기를 들려주십니다.', context: '"내 이웃이 누구인가"라고 묻는 사람에게 예수님은 질문의 방향을 바꾸어 "누가 이웃이 되어 주었는가"를 물으십니다.', note: '사랑은 대상을 고르는 일이 아니라 필요한 사람에게 다가가는 행동으로 드러납니다.', message: '예수님처럼, 이웃을 따지기보다 먼저 이웃이 되어 준다.' },
    { ref: '마태복음 6:25~34', topic: '염려', keys: ['염려', '걱정', '불안', '근심', '미래'], summary: '예수님은 먹고 입을 것을 염려하지 말고, 새와 들꽃을 돌보시는 하나님을 바라보며 먼저 그의 나라를 구하라고 말씀하십니다.', context: '산상수훈에서 재물과 마음이 어디에 있는지를 다루신 뒤에 이어지는 말씀입니다.', note: '염려를 억지로 없애라는 말이 아니라, 돌보시는 아버지를 신뢰하며 우선순위를 다시 세우라는 초대입니다.', message: '예수님은 염려보다 돌보시는 하나님을 바라보라고 부르신다.' },
    { ref: '누가복음 17:11~19', topic: '감사', keys: ['감사', '은혜', '찬양'], summary: '예수님께 고침받은 열 사람 가운데 한 사람이 돌아와 하나님께 영광을 돌리며 감사합니다.', context: '예루살렘으로 가시던 길에서 일어난 일이며, 돌아온 사람은 당시 멀리하던 사마리아인이었습니다.', note: '받은 것을 알아차리고 주신 분께 돌아가는 것이 감사의 모습입니다.', message: '받은 은혜를 알아차리고 예수님께 돌아가 감사한다.' },
    { ref: '누가복음 11:1~13', topic: '기도', keys: ['기도', '간구', '응답'], summary: '제자가 기도를 가르쳐 달라고 하자 예수님은 아버지를 부르는 기도를 알려 주시고, 구하고 찾고 두드리라고 말씀하십니다.', context: '예수님이 기도하시는 모습을 본 제자의 요청에서 시작됩니다.', note: '기도는 정해진 공식보다 좋은 것을 주시는 아버지를 향한 신뢰의 대화입니다.', message: '예수님은 좋으신 아버지께 담대히 구하라고 가르치신다.' },
    { ref: '마가복음 4:35~41', topic: '믿음', keys: ['믿음', '두려움', '풍랑', '위기', '신뢰'], summary: '큰 풍랑 속에서 제자들이 두려워하자 예수님은 바람과 바다를 잠잠하게 하시고 믿음을 물으십니다.', context: '비유로 가르치신 날 저녁, 호수를 건너가던 배에서 일어난 일입니다.', note: '풍랑이 없는 삶이 아니라, 풍랑 속에도 함께 계신 예수님이 누구신지를 보게 합니다.', message: '풍랑 속에서도 함께 계신 예수님을 신뢰한다.' },
    { ref: '요한복음 13:1~17', topic: '섬김', keys: ['섬김', '섬기', '겸손', '리더', '직분'], summary: '예수님은 유월절 식사 자리에서 제자들의 발을 씻기시고 서로 그렇게 하라고 본을 보이십니다.', context: '십자가를 앞둔 마지막 저녁에 있었던 일입니다.', note: '섬김은 낮은 위치에 있어서가 아니라 사랑받은 사람이 스스로 선택하는 자리입니다.', message: '예수님이 보이신 본을 따라 낮은 자리에서 서로를 섬긴다.' },
    { ref: '마태복음 7:24~27', topic: '말씀 실천', keys: ['순종', '말씀', '실천', '다스리', '주님', '반석'], summary: '예수님은 말씀을 듣고 행하는 사람을 반석 위에 집을 지은 지혜로운 사람에게 비유하십니다.', context: '산상수훈을 마무리하시며 하신 말씀입니다.', note: '아는 것에서 멈추지 않고 작은 것이라도 행할 때 삶의 기초가 됩니다.', message: '예수님의 말씀을 듣는 데서 멈추지 않고 삶으로 옮긴다.' },
    { ref: '요한복음 11:17~44', topic: '위로와 소망', keys: ['고난', '슬픔', '위로', '죽음', '소망', '질병', '병', '눈물', '장례'], summary: '나사로의 죽음 앞에서 예수님은 함께 눈물을 흘리시고, 자신이 부활이요 생명이라고 말씀하신 뒤 나사로를 살리십니다.', context: '마르다와 마리아가 오빠를 잃고 슬퍼하던 때입니다.', note: '예수님은 슬픔을 서둘러 덮지 않고 함께 우시며, 동시에 소망을 보여 주십니다. 지금 겪는 어려움의 이유를 단정하지 않습니다.', message: '예수님은 우리의 슬픔에 함께하시며 소망을 주신다.' },
    { ref: '마태복음 11:28~30', topic: '쉼', keys: ['쉼', '안식', '지친', '지침', '피곤', '평안', '평강', '무거운'], summary: '예수님은 수고하고 무거운 짐 진 사람들을 부르시며 쉼을 주겠다고, 온유하고 겸손한 자신에게 배우라고 말씀하십니다.', context: '사람들의 반응이 엇갈리던 때에 하신 초청입니다.', note: '쉼은 모든 일을 그만두는 것보다 예수님과 함께 짐을 지는 데에서 시작됩니다.', message: '무거운 짐을 가지고 예수님께 나아가 쉼을 얻는다.' },
    { ref: '누가복음 15:11~32', topic: '돌아옴', keys: ['회개', '가족', '자녀', '아버지', '부모', '돌아온', '탕자'], summary: '아버지는 재산을 탕진하고 돌아온 아들을 달려가 맞고, 화가 난 큰아들에게도 나와 함께하자고 권합니다.', context: '죄인들과 함께 드시는 것을 비난하는 사람들에게 하신 세 비유 가운데 하나입니다.', note: '두 아들 모두에게 다가가시는 아버지의 마음을 보게 합니다.', message: '돌아오는 사람을 기뻐하시는 아버지의 마음을 만난다.' },
    { ref: '누가복음 5:1~11', topic: '부르심', keys: ['부르심', '사명', '제자', '직장', '일터', '헌신', '비전'], summary: '밤새 아무것도 잡지 못한 베드로가 말씀에 의지해 그물을 내리고, 예수님은 그를 사람을 얻는 일로 부르십니다.', context: '게네사렛 호숫가에서 무리를 가르치신 뒤의 일입니다.', note: '예수님은 일상의 자리로 찾아오셔서 부족함을 아는 사람을 부르십니다.', message: '일상의 자리로 찾아오신 예수님의 부르심에 응답한다.' },
    { ref: '요한복음 3:1~17', topic: '새 생명', keys: ['구원', '복음', '거듭', '영생', '새생명', '새 생명', '세례'], summary: '밤에 찾아온 니고데모에게 예수님은 거듭남을 말씀하시고, 하나님이 세상을 사랑하셔서 아들을 주셨다고 알려 주십니다.', context: '유대 지도자였던 니고데모와 나눈 대화입니다.', note: '구원은 스스로 쌓은 자격이 아니라 하나님의 사랑에서 시작됩니다.', message: '하나님은 예수님을 통해 새 생명을 주신다.' },
    { ref: '누가복음 12:13~21', topic: '재물', keys: ['돈', '재물', '물질', '욕심', '헌금', '나눔의 삶'], summary: '유산 문제를 꺼낸 사람에게 예수님은 탐심을 주의하라 하시며 곳간을 늘리려던 부자의 비유를 말씀하십니다.', context: '무리 가운데 한 사람의 요청을 계기로 하신 말씀입니다.', note: '삶의 안전이 소유의 넉넉함에 있지 않다는 것을 돌아보게 합니다.', message: '소유보다 하나님께 부요한 삶을 구한다.' },
    { ref: '누가복음 19:1~10', topic: '만남', keys: ['외로움', '외로', '정체성', '자존', '관계', '소외', '환영'], summary: '예수님은 나무에 올라간 삭개오의 이름을 부르시고 그의 집에 머무시며, 삭개오는 삶을 돌이킵니다.', context: '여리고를 지나가시던 길에서 사람들이 꺼리던 세리장을 만나신 일입니다.', note: '먼저 알아봐 주시는 예수님의 환대가 변화를 낳습니다.', message: '예수님은 나를 알고 부르시며 찾아오신다.' },
    { ref: '요한복음 20:19~29', topic: '의심과 부활', keys: ['부활', '의심', '확신'], summary: '부활하신 예수님은 두려워하던 제자들에게 평강을 전하시고, 의심하던 도마에게 손을 내밀어 보이십니다.', context: '문을 닫고 있던 제자들에게 찾아오신 장면입니다.', note: '예수님은 의심하는 사람을 내치지 않고 다시 찾아오십니다.', message: '의심과 두려움 속에 찾아오시는 부활의 예수님을 만난다.' },
    { ref: '누가복음 23:32~43', topic: '십자가', keys: ['십자가', '대속', '죄', '고난주간'], summary: '십자가에 달리신 예수님은 곁의 한 행악자가 기억해 달라고 하자 오늘 함께 낙원에 있으리라고 말씀하십니다.', context: '골고다에서 두 행악자와 함께 못 박히신 때입니다. (34절의 용서 기도는 일부 사본에 없습니다.)', note: '아무것도 내세울 것 없는 사람에게도 열려 있는 은혜를 보게 합니다.', message: '십자가의 예수님 안에 누구에게나 열린 은혜가 있다.' }
  ];
  var LEVELS = [['타문화', '타문화권'], ['초신자', '초신자'], ['일반', '일반 신자'], ['성숙', '성숙한 신자']];
  var GOSPEL = /^(마태복음|마가복음|누가복음|요한복음)/;

  function newState() {
    return { mode: '', text: '', html: '', docs: [], images: [], busy: false, status: '', error: '', extracted: null, sources: [], unread: [], opt: null, result: '' };
  }

  function htmlToText(src) {
    var d = new DOMParser().parseFromString(String(src), 'text/html');   /* 실행·외부 요청이 없는 문서 */
    Array.prototype.forEach.call(d.querySelectorAll('script,style,iframe,noscript,object,embed,template,svg'), function (e) { e.remove(); });
    var out = [];
    if (d.title) out.push(d.title);
    (function walk(n) {
      if (n.nodeType === 3) { out.push(n.nodeValue); return; }
      if (n.nodeType !== 1) return;
      var block = /^(P|DIV|H[1-6]|LI|TR|BR|SECTION|ARTICLE|UL|OL|TABLE|HEADER|FOOTER|BLOCKQUOTE|DT|DD)$/.test(n.nodeName);
      if (block) out.push('\n');
      Array.prototype.forEach.call(n.childNodes, walk);
      if (/^(TD|TH)$/.test(n.nodeName)) out.push(' ');
      if (block) out.push('\n');
    })(d.body);
    return out.join('').replace(/[ \t]+/g, ' ').replace(/\n[ \n]*/g, '\n').trim();
  }

  function rotated(file, deg, i) {
    return createImageBitmap(file).then(function (bm) {
      var side = deg % 180 !== 0, c = document.createElement('canvas');
      c.width = side ? bm.height : bm.width; c.height = side ? bm.width : bm.height;
      var g = c.getContext('2d');
      g.translate(c.width / 2, c.height / 2); g.rotate(deg * Math.PI / 180); g.drawImage(bm, -bm.width / 2, -bm.height / 2);
      return new Promise(function (res) { c.toBlob(function (b) { res(new File([b], '이미지' + (i + 1) + '.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', 0.92); });
    });
  }

  /* 원문에서 옮길 글: 번호가 붙은 항목, 질문이 있는 문장, 주요 문장. 반영 위치를 보여 줄 수 있게 원문 글자 그대로 담는다. */
  var NUM = /^(?:[•·∙▪■◆●○▶*-]\s*)?(?:(?:내용|나눔|적용|질문|요점|포인트|묵상)\s*\d{1,2}|\d{1,2}\s*[.)](?!\s*\d)|\(\d{1,2}\)|[①-⑳]|[Ⅰ-Ⅹ]+\s*[.)]|[가나다라마바]\s*[.)]\s|첫째|둘째|셋째|넷째|다섯째)\s*[.):：|\-]?\s*/;
  var ASK = /[?？]|(?:까요|나요|는가|인가|을까|ㄹ까)[.]?$/;
  var KEY = /예수|하나님|주님|그리스도|성령|말씀|복음|은혜|믿음|사랑|용서|기도|감사|소망|순종|십자가|부활|구원|회개|섬김|결단/g;
  function keyPoints(text, topic) {
    var lines = String(text || '').split('\n').map(function (l) { return l.trim(); })
      .filter(function (l) { return l && !/^\[[^\]]*\]$/.test(l) && !/(010-\d|http|계좌)/.test(l); });
    var points = [], asks = [], rest = [];
    function sents(l) { return l.split(/(?<=[.?!。？！])\s+/).map(function (s) { return s.trim(); }).filter(Boolean); }
    function ask(s) { if (s.length >= 8 && asks.indexOf(s) < 0) asks.push(s); }
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i], m = NUM.exec(l);
      if (m) {
        var item = [l];
        /* "내용 1"처럼 제목만 있는 줄은 다음 줄까지 함께 옮긴다 */
        if (l.slice(m[0].length).length < 12 && lines[i + 1] && !NUM.test(lines[i + 1])) item.push(lines[++i]);
        var q = [];
        item.forEach(function (x) { sents(x).forEach(function (s) { if (ASK.test(s)) q.push(s); }); });
        if (q.length) item.forEach(function (x) { sents(x).forEach(function (s) { if (ASK.test(s)) ask(s); else if (s.replace(NUM, '').length >= 12) rest.push(s); }); });
        else points.push(item);
      } else sents(l).forEach(function (s) { if (ASK.test(s)) ask(s); else rest.push(s); });
    }
    var words = String(topic || '').split(/\s+/).filter(function (w) { return w.length > 1; });
    var main = rest.map(function (s, i) {
      var score = (s.match(KEY) || []).length;
      words.forEach(function (w) { if (s.indexOf(w.slice(0, 2)) >= 0) score += 2; });
      return { s: s, i: i, score: score };
    }).filter(function (x, i, all) { return x.s.length >= 18 && x.s.length <= 200 && !/\d{1,2}:\d{2}\s*(?:시|~?$)/.test(x.s) && all.map(function (y) { return y.s; }).indexOf(x.s) === i; })
      .sort(function (a, b) { return b.score - a.score || a.i - b.i; }).slice(0, 5)
      .sort(function (a, b) { return a.i - b.i; }).map(function (x) { return x.s; });
    var APPLY = /적용|실천|이번 ?주|한 주|결단|살아|하겠|할 수 있/;
    asks = asks.slice(0, 12);
    return { points: points.slice(0, 15), main: main, asks: asks.filter(function (s) { return !APPLY.test(s); }), apply: asks.filter(function (s) { return APPLY.test(s); }) };
  }

  function guessPassage(text) {
    var best = null, score = 0;
    PASSAGES.forEach(function (p) {
      var n = 0;
      p.keys.forEach(function (k) { n += Math.min(text.split(k).length - 1, 8) * (k.length > 1 ? 2 : 1); });
      if (n > score) { score = n; best = p; }
    });
    return best;
  }

  function defaults(text, refs) {
    var quoted = /[“"]([^”"\n]{2,40})[”"]\s*\(/.exec(text), first = text.split('\n').filter(function (l) { return l.trim() && !/^\[/.test(l.trim()); })[0] || '';
    var named = /^\s*(?:핵심\s*)?(?:주제|제목)\s*[:：]\s*(.{2,40})$/m.exec(text);
    var gospelRef = refs.filter(function (r) { return GOSPEL.test(r); })[0];
    var g = guessPassage(text), known = gospelRef && PASSAGES.filter(function (p) { return p.ref.split(':')[0] === gospelRef.split(':')[0]; })[0];
    var p = known || g || PASSAGES[9];
    var topic = named ? named[1].trim() : quoted ? quoted[1] : first.replace(/^[#\s•·\-\d.]+/, '').slice(0, 30) || p.topic;
    return {
      title: '예수님과 함께 나누는 "' + topic + '"', topic: topic, ref: gospelRef || p.ref, message: topic,
      level: '일반', interest: '', version: '', matched: !!(gospelRef || g)
    };
  }

  /* 원본 자료의 어느 부분이 교재 어디에 어떻게 쓰이는지 정리한다. part가 있는 항목은 원문에서 찾아 줄 번호를 붙인다. */
  function trace(o, st) {
    var text = String(st.text || ''), d = defaults(text, st.refs), items = [];
    function add(use, how, part) {
      var at = part ? text.indexOf(part) : -1;
      items.push({ use: use, how: how, part: part || '', at: at, line: at < 0 ? 0 : text.slice(0, at).split('\n').length });
    }
    var quoted = /[“"]([^”"\n]{2,40})[”"]\s*\(/.exec(text);
    if (o.topic !== d.topic) add('대화 제목 · 2·3단계 질문의 주제', '직접 고친 주제 "' + o.topic + '"를 씁니다.');
    else add('대화 제목 · 2·3단계 질문의 주제', /^\s*(?:핵심\s*)?(?:주제|제목)\s*[:：]/m.test(text) ? '자료의 "주제/제목" 줄을 주제로 삼았습니다.' : quoted ? '자료에서 따옴표로 묶인 말을 주제로 삼았습니다.' : text.indexOf(o.topic) >= 0 ? '자료 첫 줄의 앞부분(30자까지)을 주제로 삼았습니다.' : '자료에서 주제를 찾지 못해 앱의 주제를 씁니다.', text.indexOf(o.topic) >= 0 ? o.topic : '');
    var found = st.refs.indexOf(o.ref) >= 0, p = PASSAGES.filter(function (x) { return x.ref === o.ref; })[0];
    var keys = p ? p.keys.filter(function (k) { return text.indexOf(k) >= 0; }) : [];
    if (found) add('4단계 중심 말씀', '자료에 적힌 장절입니다.', o.ref);
    else if (o.ref === d.ref && keys.length) add('4단계 중심 말씀', '자료에 자주 나오는 낱말(' + keys.map(function (k) { return k + ' ' + (text.split(k).length - 1) + '회'; }).join(', ') + ')에 맞춰 앱의 본문 ' + o.ref + '을 골랐습니다.', keys[0]);
    else add('4단계 중심 말씀', o.ref + ' — 자료에 없는 장절입니다(' + (o.ref === d.ref ? '앱이 임시로 골랐습니다' : '직접 골랐습니다') + ').');
    add('핵심 메시지', o.message === o.topic ? '핵심 주제와 같게 넣습니다.' : '직접 고친 문장입니다.');
    var k = keyPoints(text, o.topic);
    k.points.forEach(function (item) { item.forEach(function (x) { add('2단계 번호 항목', '번호가 붙은 원문 항목을 그대로 보여 줍니다.', x); }); });
    k.main.forEach(function (x) { add('2단계 주요 문장', '원문의 주요 문장을 그대로 보여 줍니다.', x); });
    k.asks.forEach(function (x) { add('3단계 원문 질문', '원문의 질문을 경험 나누기에서 함께 묻습니다.', x); });
    k.apply.forEach(function (x) { add('5단계 원문 질문', '적용에 관한 원문 질문을 삶에 적용하기에서 함께 묻습니다.', x); });
    if (!k.points.length && !k.main.length && !k.asks.length && !k.apply.length) add('원문 문장', '옮길 만한 번호 항목·질문·문장을 찾지 못했습니다.');
    st.refs.filter(function (r) { return r !== o.ref; }).forEach(function (r) { add('4단계 관련 말씀', '자료에 적힌 장절 표기만 옮깁니다.', r); });
    if (o.interest) add('1단계 선택 질문', '직접 적은 관심사 "' + o.interest + '"를 넣습니다.');
    add('그 밖의 질문·해설·기도문', '앱이 준비한 틀입니다. 위에 없는 원문 내용은 교재에 넣지 않습니다.');
    return items;
  }
  function traceList(items) {
    return items.map(function (x) { return '<li><b>' + esc(x.use) + '</b><br>' + esc(x.how) + (x.part && x.at >= 0 ? '<br>원문 ' + x.line + '번째 줄: “' + esc(x.part) + '”' : '') + '</li>'; }).join('');
  }

  /* 결과물: 독립 실행형 HTML */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function steps(o, st) {
    var p = PASSAGES.filter(function (x) { return x.ref === o.ref; })[0];
    var topic = o.topic, newbie = o.level === '타문화' || o.level === '초신자', deep = o.level === '성숙';
    var refs = st.refs.filter(function (r) { return r !== o.ref; });
    var k = keyPoints(st.text, topic);
    return [
      { name: '마음 열기', min: 5, say: '오늘은 편안하게 이야기 나눠요. 대답하기 어려운 질문은 건너뛰어도 괜찮습니다.', core: ['지난 한 주 동안 감사했거나 기억에 남는 일은 무엇인가요?'], opt: ['요즘 마음의 날씨를 표현한다면 어떤가요?', o.interest ? '요즘 "' + o.interest + '"에 대해 어떤 생각을 하고 지내나요?' : '이번 주에 잠시 쉼이 되었던 순간이 있었나요?'], next: '그럼 오늘의 주제를 함께 살펴볼까요?' },
      { name: '주제 이야기', min: 10, say: '자료의 핵심을 1분 안에 소개하고, 서로의 첫인상을 나눕니다.', points: k.points.map(function (x) { return x.join(' '); }), summary: k.main, core: ['"' + topic + '"라는 주제를 들으면 가장 먼저 어떤 생각이나 장면이 떠오르나요?'], opt: ['이 주제에서 공감되는 점과 고개가 갸웃해지는 점은 무엇인가요?', newbie ? '이 주제와 관련해 평소 궁금했던 것이 있나요?' : '이 주제에 대해 예전과 생각이 달라진 부분이 있나요?'], next: '각자의 경험으로 조금 더 들어가 볼게요.' },
      { name: '경험 나누기', min: 10, asks: k.asks, say: 'A와 B가 약 5분씩 번갈아 이야기합니다. 듣는 사람은 조언보다 공감하며 듣습니다.', core: ['"' + topic + '"와 관련해 기억나는 나의 경험이 있나요? (나누고 싶은 만큼만)'], opt: ['그때 마음이 어땠는지 조금 더 이야기해 주실 수 있나요?', '그 경험에서 힘이 되었던 사람이나 말이 있었나요?'], next: '이런 우리의 이야기를 가지고 예수님을 만나 볼까요?' },
      { name: '예수님 만나기', min: 15, say: '본문을 함께 읽고(3분), 관찰하고 의미를 찾은 뒤(10분), 정리합니다(2분).', passage: { ref: o.ref, version: o.version, text: String(o.passageText || '').trim(), zh: String(o.passageZh || '').trim(), zhAnnot: o.zhAnnot || '', zhCredit: o.zhCredit || '', summary: p ? p.summary : '', context: p ? p.context : '', related: refs },
        core: ['관찰: 이 본문에서 예수님은 무엇을 말씀하시거나 행하셨나요?', '의미: 그 말씀과 행동에서 예수님의 어떤 마음을 발견하나요?'],
        opt: [newbie ? '본문에서 처음 알게 되었거나 낯설게 느껴진 부분은 무엇인가요?' : '등장하는 사람 가운데 지금의 나는 누구와 가장 비슷한가요?', deep ? '이 본문은 예수님의 십자가와 부활을 아는 우리에게 어떻게 다가오나요?' : '예수님께 직접 묻고 싶은 것이 있다면 무엇인가요?'],
        note: p ? p.note : '참고 해설이 준비되지 않은 본문입니다. 앞뒤 문맥을 함께 읽어 보세요.', next: '발견한 것을 이번 주 우리의 삶으로 가져가 볼게요.' },
      { name: '삶에 적용하기', min: 15, asks: k.apply, say: '각자 깨달은 것과 이번 주에 해 볼 작은 실천을 나눕니다.', core: ['오늘 말씀을 따라 이번 주에 해 볼 작은 실천 한 가지는 무엇인가요?'], opt: ['그 실천을 언제, 어디에서, 누구와 해 볼 수 있을까요?', '서로에게 어떤 격려를 해 주고 싶나요?'], inputs: [['적용(참여자)', '무엇을 / 언제 / 어떻게'], ['적용(인도자)', '무엇을 / 언제 / 어떻게'], ['서로에게 전할 격려', '']], next: '마지막으로 함께 기도하며 마칩니다.' },
      { name: '기도와 마무리', min: 5, say: '한 문장 소감을 나누고, 원하는 사람만 기도합니다.', core: ['오늘 발견한 예수님의 모습을 한 문장으로 말한다면?'], opt: ['함께 기도했으면 하는 제목이 있나요?'], inputs: [['기도제목(참여자)', ''], ['기도제목(인도자)', '']], prayer: '주님, 오늘 나눈 이야기를 들어 주셔서 감사합니다. 말씀에서 만난 예수님의 마음을 기억하며 이번 주를 살게 해 주세요. 서로의 기도 제목을 돌보아 주세요. 예수님의 이름으로 기도합니다. 아멘.', next: '다음 만남에서는 이번 주 실천이 어땠는지부터 나눠 보세요.' }
    ];
  }

  var PAGE_CSS = ':root{--fs:18px}*{box-sizing:border-box}body{margin:0;background:#f6f3ec;color:#1f241b;font-family:-apple-system,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;font-size:var(--fs);line-height:1.7;word-break:keep-all;overflow-wrap:anywhere}' +
    'header,main,footer{max-width:42rem;margin:0 auto;padding:.9rem}h1{font-size:1.35em;margin:.2em 0}h2{font-size:1.2em;margin:.2em 0 .5em;color:#2f5d46}table{width:100%;border-collapse:collapse;font-size:.9em}td{border-bottom:1px solid #d9d3c3;padding:.25em .3em}' +
    'button,select{font:inherit;font-size:.9em;min-height:44px;min-width:44px;border:1px solid #d9d3c3;background:#fffdf8;color:#1f241b;border-radius:.6em;padding:.3em .7em;cursor:pointer}button.p{background:#2f5d46;color:#fff;border-color:#2f5d46}' +
    '.bar{display:flex;flex-wrap:wrap;gap:.4em;align-items:center;margin:.5em 0}#sel{flex:1 1 100%}.top{position:sticky;top:0;z-index:5;background:#fffdf8;border-bottom:1px solid #d9d3c3;padding:.35rem .4rem}.tools{display:flex;gap:.25em;justify-content:center;max-width:42rem;margin:0 auto}.tools button,.tools select{font-size:.8em;padding:.2em .35em;white-space:nowrap}.tools select{width:6.2em}body.embed .solo{display:none}#end{display:none;max-width:42rem;margin:0 auto;padding:0 .9rem 1.6rem}#end button{width:100%}body.last #end{display:block}body.doc #end{display:none}.card{background:#fffdf8;border:1px solid #d9d3c3;border-radius:.9em;padding:.9em;margin:.6em 0}.q{font-size:1.2em;font-weight:700;margin:.5em 0}.say,.sub{color:#555d4e;font-size:.95em}' +
    'details{border:1px solid #d9d3c3;border-radius:.7em;padding:.2em .7em;margin:.5em 0;background:#fff}summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:700}label{display:block;font-weight:700;margin-top:.6em}textarea{width:100%;font:inherit;border:1px solid #c9c3b2;border-radius:.6em;padding:.5em;min-height:4.5em}' +
    '.timer{font-size:1.3em;font-weight:700;font-variant-numeric:tabular-nums;min-width:3.6em}.timer.end{color:#a33}section.step{display:none}section.step.on{display:block}' +
    '.bible{color:#1f241b;background:#fff;border-left:4px solid #2f5d46;border-radius:.4em;padding:.6em .8em;margin:.5em 0}.bible.zh{line-height:2.3}section.step p.credit{font-size:.65em;color:#6b7263;line-height:1.9;margin:.2em 0 .8em;word-break:normal}p.credit rt{font-size:.75em}.tr{display:block;width:100%;color:#2f5d46;font-weight:400;margin:.15em 0 0}.tr.ruby{line-height:2.2}rt{font-size:.6em;color:#555d4e}summary{flex-wrap:wrap}#msg{font-size:.8em;color:#555d4e;text-align:center}.val{white-space:pre-wrap;border-bottom:1px solid #d9d3c3;min-height:1.7em}#back{display:none}' +
    'body.doc section.step{display:block}body.doc .bar,body.doc #nav,body.doc textarea,body.doc .note-input{display:none}body.doc #back{display:flex;justify-content:center;margin-top:.3em}' +
    '@media print{.top,.bar,#end,button,select,#msg{display:none!important}section.step{display:block!important;break-inside:avoid}body{background:#fff}}';

  /* 결과 파일 안에서 실행되는 코드. 글로 바꿔 넣으므로 바깥 변수를 쓰지 않는다. */
  function pageScript() {
    var S = [].slice.call(document.querySelectorAll('section.step')), sel = document.getElementById('sel'), lang = document.getElementById('lang'), msg = document.getElementById('msg');
    var original = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
    if (window.parent !== window) document.body.classList.add('embed');
    var next = document.querySelector('[data-a=next]'), i = 0, fs = 18, left = [], run = null, end = 0;
    S.forEach(function (s) { left.push(+s.dataset.min * 60); });
    function each(q, fn) { [].forEach.call(document.querySelectorAll(q), fn); }
    function fmt(n) { return ('0' + Math.floor(n / 60)).slice(-2) + ':' + ('0' + n % 60).slice(-2); }
    function draw() { S.forEach(function (s, k) { var t = s.querySelector('.timer'); t.textContent = left[k] ? fmt(left[k]) : '시간 됨'; t.className = 'timer' + (left[k] ? '' : ' end'); }); }
    function stop() { if (run) { clearInterval(run.id); run = null; } }
    function go(n) { i = Math.max(0, Math.min(S.length - 1, n)); S.forEach(function (s, k) { s.classList.toggle('on', k === i); }); sel.value = i; next.hidden = i === S.length - 1; document.body.classList.toggle('last', next.hidden); window.scrollTo(0, 0); }
    /* 내용 미리보기: 전체 내용을 한 문서로 보여 준다. 적은 내용은 글로 옮겨 보인다. */
    function doc(on) {
      document.body.classList.toggle('doc', on);
      each('.val', function (v) { v.remove(); });
      if (on) {
        stop();
        each('details', function (d) { d.open = true; });
        each('textarea', function (t) { var v = document.createElement('div'); v.className = 'val'; v.textContent = t.value || ' '; t.parentNode.insertBefore(v, t.nextSibling); });
      } else each('details', function (d) { d.open = false; });
      window.scrollTo(0, 0);
    }
    /* 카톡보내기: 파일로 열었을 때 쓴다. 처음 상태의 파일을 보내고, 안 되면 질문 글을 보낸다. */
    function share() {
      var text = document.getElementById('share').textContent, f = null;
      try { f = new File([original], '예수님중심_일대일대화.html', { type: 'text/html' }); } catch (e) { }
      function done() { msg.textContent = '대화 질문을 복사했습니다. 카카오톡 대화방에 붙여 넣으세요.'; }
      function copy() {
        function old() { var a = document.createElement('textarea'); a.value = text; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); done(); } catch (e) { msg.textContent = '복사하지 못했습니다.'; } a.remove(); }
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, old); else old();
      }
      if (!navigator.share) { copy(); return; }
      navigator.share(f && navigator.canShare && navigator.canShare({ files: [f] }) ? { files: [f], title: document.title } : { title: document.title, text: text })
        .catch(function (e) { if (!e || e.name !== 'AbortError') copy(); });
    }
    /* 번역: 만들 때 넣어 둔 번역문을 원문 아래에 붙인다. 인터넷을 쓰지 않는다. */
    var DATA = JSON.parse(document.getElementById('tr-data').textContent);
    function fill(box, annot) {
      var re = /\[([^|\]]+)\|([^\]]*)\]/g, at = 0, m;
      while ((m = re.exec(annot))) {
        box.appendChild(document.createTextNode(annot.slice(at, m.index)));
        var r = document.createElement('ruby'), t = document.createElement('rt'); r.textContent = m[1]; t.textContent = m[2]; r.appendChild(t); box.appendChild(r);
        at = re.lastIndex;
      }
      box.appendChild(document.createTextNode(annot.slice(at))); box.classList.add('ruby');
    }
    function translate(l) {
      each('.tr', function (x) { x.remove(); }); msg.textContent = '';
      var d = DATA[l]; if (!d) return;
      each(document.body.dataset.targets, function (el) {
        var c = el.cloneNode(true);
        [].forEach.call(c.querySelectorAll('rt'), function (x) { x.remove(); });
        [].forEach.call(c.querySelectorAll('br'), function (b) { b.replaceWith('\n'); });
        var key = c.textContent.trim(), v = d.blocks[key]; if (!v) return;
        var box = document.createElement('span'), rd = (d.readings || {})[key]; box.className = 'tr'; box.lang = l; box.style.whiteSpace = 'pre-line';
        if (rd && rd.annot) fill(box, rd.annot); else box.textContent = v;
        el.appendChild(box);
      });
      msg.textContent = '자동 번역(참고용)';
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var a = b.dataset.a, k = S.indexOf(b.closest('section.step'));
      if (a === 'prev') go(i - 1);
      if (a === 'next') go(i + 1);
      if (a === 'full') doc(true);
      if (a === 'share') share();
      if (a === 'back') { doc(false); go(i); }
      if (a === 'small' || a === 'big') { fs = Math.max(18, Math.min(30, fs + (a === 'big' ? 2 : -2))); document.documentElement.style.setProperty('--fs', fs + 'px'); }
      if (a === 'print') window.print();
      if (a === 'start') { stop(); if (!left[k]) return; end = Date.now() + left[k] * 1000; run = { k: k, id: setInterval(function () { left[k] = Math.max(0, Math.round((end - Date.now()) / 1000)); draw(); if (!left[k]) stop(); }, 500) }; }
      if (a === 'pause') stop();
      if (a === 'reset') { if (run && run.k === k) stop(); left[k] = +S[k].dataset.min * 60; draw(); }
    });
    sel.addEventListener('change', function () { go(+sel.value); });
    lang.addEventListener('change', function () { translate(lang.value); });
    window.addEventListener('message', function (e) {
      if (e.source !== window.parent || !e.data) return;
      if (e.data.one === 'doc') { var on = !document.body.classList.contains('doc'); doc(on); if (!on) go(i); }
      if (e.data.one === 'print') window.print();
    });
    window.addEventListener('beforeprint', function () { each('details', function (d) { d.open = true; }); });
    draw(); go(0);
  }

  function shareText(o, st) {
    var out = ['🤝 ' + o.title, '말씀: ' + o.ref, '핵심: ' + o.message, ''];
    steps(o, st).forEach(function (s, k) { out.push((k + 1) + '. ' + s.name + ' (' + s.min + '분)'); s.core.forEach(function (q) { out.push(' - ' + q); }); });
    return out.join('\n');
  }

  var TARGETS = 'header h1,header > p,summary,td,h2,section.step p,section.step li,section.step label,footer p';
  /* 번역할 문장: 완성될 화면에서 글을 뽑는다. 결과 파일의 translate()와 같은 방식이어야 한다. */
  function pageTexts(html) {
    var out = {};
    Array.prototype.forEach.call(new DOMParser().parseFromString(html, 'text/html').querySelectorAll(TARGETS), function (el) {
      Array.prototype.forEach.call(el.querySelectorAll('rt'), function (x) { x.remove(); });
      Array.prototype.forEach.call(el.querySelectorAll('br'), function (b) { b.replaceWith('\n'); });
      var t = el.textContent.trim(); if (t) out[t] = t;
    });
    return out;
  }

  /* 파일은 인터넷 없이 열리므로 만들 때 중국어에 병음을 넣어 둔다. 라이브러리를 못 불러오면 그대로 둔다. */
  function withPinyin(html) {
    var P = window.QBSPlayer;
    if (!/\p{Script=Han}/u.test(html)) return Promise.resolve(html);
    return P.pinyinLoad().then(function () {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      P.pinyinIn(doc.body);
      return '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
    }, function () { return html; });
  }

  function buildPage(o, st, tr) {
    tr = tr || {};
    var S = steps(o, st), at = 0;
    var have = Object.keys(tr), LANGS = [['', have.length ? '🌐 번역' : '🌐 번역 없음']].concat(have.map(function (l) { return [l, window.QBSTranslate.name(l)]; }));
    function list(a) { return '<ul>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
    var rows = S.map(function (s) { var a = at; at += s.min; return '<tr><td>' + ('0' + a).slice(-2) + '~' + ('0' + at).slice(-2) + '분</td><td>' + esc(s.name) + '</td></tr>'; }).join('');
    var body = S.map(function (s, k) {
      var h = '<section class="step card" data-min="' + s.min + '"><h2>0' + (k + 1) + '. ' + esc(s.name) + ' (' + s.min + '분)</h2>' +
        '<div class="bar"><span class="timer"></span><button data-a="start">시작</button><button data-a="pause">일시정지</button><button data-a="reset">초기화</button></div>' +
        '<p class="say">' + esc(s.say) + '</p>';
      if (s.points && s.points.length) h += '<div class="sub"><b>원문의 번호 항목</b>' + list(s.points) + '</div>';
      if (s.summary && s.summary.length) h += '<div class="sub"><b>원문의 주요 문장</b>' + list(s.summary) + '</div>';
      if (s.points && !s.points.length && !s.summary.length) h += '<p class="sub">입력 자료에서 옮길 문장을 찾지 못했습니다. 주제를 말로 소개해 주세요.</p>';
      if (s.passage) {
        var p = s.passage;
        h += '<div class="sub"><p><b>중심 본문: ' + esc(p.ref) + '</b>' + (p.version ? ' (' + esc(p.version) + ')' : '') + (p.text || p.zh ? '' : '<br>성경을 펴서 본문을 직접 함께 읽어 주세요.') + '</p>' +
          (p.text ? '<div class="bible">' + esc(p.text).replace(/\r?\n/g, '<br>') + '</div><p class="credit">성경 본문: 개역한글 (대한성서공회, 1961)</p>' : '') +
          (p.zh ? '<div class="bible zh" lang="zh-Hans">' + esc(p.zhAnnot || p.zh).replace(/\[([^|\]]+)\|([^\]]*)\]/g, '<ruby>$1<rt>$2</rt></ruby>').replace(/\r?\n/g, '<br>') + '</div><p class="credit">중국어 본문: ' + esc(p.zhCredit) + '</p>' : '') +
          (p.summary ? '<p><b>본문 요약(앱의 설명, 번역본 인용 아님):</b> ' + esc(p.summary) + '</p>' : '') +
          (p.context ? '<p><b>배경과 문맥:</b> ' + esc(p.context) + '</p>' : '') +
          (p.related.length ? '<p><b>입력 자료의 관련 말씀:</b> ' + esc(p.related.join(', ')) + '</p>' : '') + '</div>';
      }
      h += s.core.map(function (q) { return '<p class="q">' + esc(q) + '</p>'; }).join('');
      if (s.asks && s.asks.length) h += '<div class="sub"><b>원문의 질문</b>' + list(s.asks) + '</div>';
      h += '<details><summary>선택 질문</summary>' + list(s.opt) + '</details>';
      if (s.note) h += '<details><summary>참고 해설 (대화 후 필요할 때만)</summary><p>' + esc(s.note) + '</p></details>';
      if (s.inputs) h += s.inputs.map(function (x, n) { var id = 'i' + k + '-' + n; return '<label for="' + id + '">' + esc(x[0]) + '</label><textarea id="' + id + '" placeholder="' + esc(x[1]) + '"></textarea>'; }).join('') + '<p class="sub note-input">적은 내용은 저장하거나 전송하지 않습니다. 화면을 닫으면 사라집니다.</p>';
      if (s.prayer) h += '<details><summary>짧은 기도문 예시</summary><p>' + esc(s.prayer) + '</p></details>';
      return h + '<p class="say">➡ ' + esc(s.next) + '</p></section>';
    }).join('');
    var unread = st.unread.length ? '<p><b>읽지 못한 자료:</b> ' + esc(st.unread.join(', ')) + '</p>' : '';
    return '<!DOCTYPE html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">' +
      '<title>' + esc(o.title) + '</title><style>' + PAGE_CSS + '</style></head><body data-targets="' + TARGETS + '">' +
      '<div class="top"><div class="tools"><button class="p solo" data-a="share">카톡보내기</button><select id="lang" aria-label="번역"' + (have.length ? '' : ' disabled') + '>' + LANGS.map(function (l) { return '<option value="' + l[0] + '">' + l[1] + '</option>'; }).join('') + '</select><button data-a="small" aria-label="글자 작게">A−</button><button data-a="big" aria-label="글자 크게">A+</button><button class="solo" data-a="print">인쇄/PDF</button></div><div id="msg" role="status"></div><div id="back"><button data-a="back">← 대화 화면으로</button></div></div>' +
      '<header><h1>' + esc(o.title) + '</h1><p><b>오늘의 말씀:</b> ' + esc(o.ref) + '<br><b>핵심 메시지:</b> ' + esc(o.message) + '<br><span class="sub">' + (o.message === o.topic ? '' : '핵심 주제: ' + esc(o.topic) + ' · ') + '2명 · 60분 · 준비물: 성경 또는 입력 자료</span></p>' +
      '<details><summary>60분 진행표</summary><table>' + rows + '</table></details>' +
      '<div class="bar"><select id="sel" aria-label="단계 선택">' + S.map(function (s, k) { return '<option value="' + k + '">' + (k + 1) + '. ' + esc(s.name) + '</option>'; }).join('') + '</select>' +
      '</div></header>' +
      '<main>' + body + '<div class="bar" id="nav"><button data-a="prev">← 이전</button><button class="p" data-a="next">다음 →</button></div></main>' +
      '<footer class="sub"><details><summary>진행 도움말</summary>' + list(['대화가 끊기면: "조금 더 이야기해 주실 수 있나요?"', '의견이 다르면: "그렇게 생각하게 된 이유가 궁금합니다."', '대답이 어렵다면: "이 질문은 건너뛰어도 좋습니다."', '시간이 부족하면 선택 질문을 생략하고 말씀·적용·마무리 시간을 지킵니다.', '상대의 이야기를 허락 없이 밖에 전하지 않습니다.', '용서나 화해를 이유로 위험한 관계로 돌아가라고 권하지 않습니다.']) + '</details>' +
      '<details><summary>원본 자료 반영 내역</summary><ul>' + traceList(trace(o, st)) + '</ul></details>' +
      '<p><b>입력 자료:</b> ' + esc(st.sources.join(', ') || '직접 입력') + '</p>' + unread +
      '<p>본문 요약·해설·질문은 앱이 준비한 것이니 성경 본문과 대조해 주세요.</p></footer>' +
      '<div id="end"><button class="p" data-a="full">전체 보기</button></div>' +
      '<div id="share" data-nopy hidden>' + esc(shareText(o, st)) + '</div>' +
      '<script id="tr-data" type="application/json">' + JSON.stringify(tr).replace(/</g, '\\u003c') + '<\/script>' +
      '<script>(' + pageScript.toString() + ')();<\/script></body></html>';
  }

  window.QBSOne = function (api) {
    var h = api.h, add = api.add, btn = api.btn, field = api.field, select = api.select, X = window.QBSParsers, C = window.QBSConvert;
    var st = newState(), FILE_NAME = '예수님중심_일대일대화.html';
    function redraw() { api.render(); }

    function pickInput(attrs, onFiles) {
      var i = h('input', Object.assign({ type: 'file', style: 'display:none', 'aria-hidden': 'true' }, attrs));
      i.addEventListener('change', function () { var fs = Array.prototype.slice.call(i.files); i.value = ''; if (fs.length) onFiles(fs); });
      return i;
    }
    function addImages(fs) { fs.forEach(function (f) { st.images.push({ file: f, deg: 0 }); }); st.extracted = null; st.result = ''; redraw(); }
    function addDocs(fs) {
      fs.forEach(function (f) {
        if (/\.(jpe?g|png)$/i.test(f.name)) st.images.push({ file: f, deg: 0 });
        else if (/\.(pdf|docx|hwpx|txt|md|html?)$/i.test(f.name)) st.docs.push(f);
        else api.toast('지원하지 않는 형식입니다: ' + f.name);
      });
      st.extracted = null; st.result = ''; redraw();
    }

    function analyze() {
      if (st.busy) return;
      var parts = [], sources = [], unread = [], ctrl = new AbortController();
      if (st.text.trim()) { parts.push(st.text.trim()); sources.push('직접 입력'); }
      if (st.html.trim()) { var t = htmlToText(st.html); if (t) { parts.push(t); sources.push('HTML 붙여넣기'); } }
      if (!parts.length && !st.docs.length && !st.images.length) { st.error = '먼저 글을 입력하거나 파일·사진을 골라 주세요.'; redraw(); return; }
      st.busy = true; st.error = ''; st.status = '자료를 읽는 중…'; redraw();
      function prog(p) { var el = document.querySelector('.one-status'); if (el && p && p.label) el.textContent = p.label; }
      function read(input, name) {
        return X.parse(input, ctrl.signal, prog, { encoding: 'auto', askPassword: function () { return window.prompt('암호로 보호된 PDF입니다. 암호를 입력하세요. (저장하지 않습니다)'); } }).then(function (doc) {
          doc = C.focusSharing(doc);
          var text = doc.blocks.map(function (b) { return b.text; }).join('\n').trim();
          if (!text) { unread.push(name); return; }
          parts.push('[' + name + ']\n' + text); sources.push(name);
          if (doc.complete === false) unread.push(name + '의 일부');
        }, function (e) { unread.push(name + ' (' + (e.message || e) + ')'); });
      }
      var chain = st.docs.reduce(function (p, f) {
        return p.then(function () {
          if (/\.html?$/i.test(f.name)) return f.text().then(function (s) { var t = htmlToText(s); if (t) { parts.push('[' + f.name + ']\n' + t); sources.push(f.name); } else unread.push(f.name); });
          return read(f, f.name);
        });
      }, Promise.resolve());
      if (st.images.length) chain = chain.then(function () { return Promise.all(st.images.map(function (x, i) { return rotated(x.file, x.deg, i); })); }).then(function (fs) { return read(fs.length > 1 ? fs : fs[0], '사진 ' + fs.length + '장'); }).catch(function (e) { unread.push('사진 (' + (e.message || e) + ')'); });
      chain.then(function () {
        st.busy = false; st.status = ''; st.sources = sources; st.unread = unread; st.result = '';
        if (!parts.length) { st.error = '자료에서 글을 읽지 못했습니다. ' + unread.join(', '); st.extracted = null; }
        else { st.extracted = parts.join('\n\n'); st.opt = null; }
        redraw();
      }, function (e) { st.busy = false; st.status = ''; st.error = e.message || String(e); redraw(); });
    }

    function data() { return { text: st.extracted, refs: C.findRefs(st.extracted).slice(0, 8), sources: st.sources, unread: st.unread }; }
    function generate() {
      if (st.making) return;
      if (!st.opt.title.trim() || !st.opt.topic.trim() || !st.opt.ref.trim() || !st.opt.message.trim()) { api.toast('제목·주제·말씀·핵심 메시지를 채워 주세요.'); return; }
      var T = window.QBSTranslate, mine = st, o = Object.assign({}, st.opt), d = data(), langs = T.chosen(), first = [];
      function say(t) { mine.making = t; var el = document.querySelector('.one-tr-status'); if (el) el.textContent = t; }
      function done(tr, more) {
        var notes = first.concat(more);
        withPinyin(buildPage(o, d, tr)).then(function (html) {
          mine.making = ''; if (mine !== st) return;
          st.result = html;
          redraw(); preview();
          if (notes.length) api.toast(notes.join(' · '));
        });
      }
      if (langs.length && !T.agree()) langs = [];
      st.result = ''; st.making = '성경 본문을 가져오는 중…'; redraw();
      window.QBSBible.passage(o.ref).then(function (r) {
        o.passageText = r && r.ko ? r.ko.text : ''; o.passageZh = r && r.zh ? r.zh.text : ''; o.zhAnnot = r && r.zh ? r.zh.annot : ''; o.zhCredit = r && r.zh ? r.zh.version : '';
        if (!r || (!r.ko && !r.zh)) first.push('이 장절의 본문을 찾지 못했습니다');
        else if (!r.ko) first.push('이 장절의 우리말 본문은 넣지 못했습니다');
      }, function () { first.push('성경 본문을 불러오지 못했습니다'); })
        .then(function () { if (!langs.length) return { done: {}, notes: [] }; say('번역 준비 중…'); return T.many(pageTexts(buildPage(o, d)), langs, say); })
        .then(function (r) { done(r.done, r.notes); }, function (e) { done({}, [e.message || String(e)]); });
    }
    function share(say) {
      var d = data(), text = shareText(st.opt, d), f = null;
      try { f = new File([st.result], FILE_NAME, { type: 'text/html' }); } catch (e) { }
      function copy() { api.copyText(text); say('대화 질문을 복사했습니다. 카카오톡 대화방에 붙여 넣으세요.'); }
      if (!navigator.share) { copy(); return; }
      var data2 = f && navigator.canShare && navigator.canShare({ files: [f] }) ? { files: [f], title: st.opt.title } : { title: st.opt.title, text: text };
      navigator.share(data2).then(function () { say('공유 메뉴로 보냈습니다. 카카오톡에서 받을 사람을 고르세요.'); }, function (e) { if (e && e.name === 'AbortError') say('공유를 취소했습니다.'); else copy(); });
    }
    function preview() {
      var url = URL.createObjectURL(new Blob([st.result], { type: 'text/html;charset=utf-8' })), say = h('span', { class: 'sp', role: 'status' });
      var fr = h('iframe', { src: url, title: st.opt.title, sandbox: 'allow-scripts allow-modals' });
      var o = h('div', { class: 'overlay' }, h('div', { class: 'obar' },
        btn('✕ 닫기', function () { o.remove(); URL.revokeObjectURL(url); }, 'primary'),
        btn('미리보기', function () { fr.contentWindow.postMessage({ one: 'doc' }, '*'); }),
        btn('카톡공유', function () { share(function (t) { say.textContent = t; api.toast(t); }); }),
        btn('인쇄/PDF', function () { fr.contentWindow.postMessage({ one: 'print' }, '*'); }), say),
        h('div', { class: 'fw' }, fr));
      document.body.appendChild(o);
    }

    /* 마이크 입력: 브라우저의 음성 인식으로 말한 내용을 글 상자 끝에 이어 붙인다.
       휴대폰에서 같은 말이 겹치지 않도록 한 마디씩 받고, 끄기 전까지 다시 시작한다. */
    var rec = null;
    function micBox(ta) {
      var b = h('button', { type: 'button', class: 'one-mic', text: '🎤' }), say = h('div', { class: 'meta', role: 'status' });
      function show(on) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? '마이크 입력 끝내기' : '마이크 입력 시작'); }
      function stop(msg) { var r = rec; rec = null; if (r) try { r.stop(); } catch (e) { } show(false); say.textContent = msg || ''; }
      function listen() {
        var R = window.SpeechRecognition || window.webkitSpeechRecognition, r = new R(), failed = '';
        r.lang = 'ko-KR'; r.interimResults = true; r.continuous = false;
        r.onresult = function (e) {
          var done = '', now = '';
          for (var i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) done += e.results[i][0].transcript; else now += e.results[i][0].transcript; }
          if (done.trim()) { ta.value = st.text = (ta.value && !/\s$/.test(ta.value) ? ta.value + '\n' : ta.value) + done.trim(); ta.scrollTop = ta.scrollHeight; }
          say.textContent = now ? '듣는 중: ' + now : '🔴 듣는 중… 다시 누르면 끝납니다.';
        };
        r.onerror = function (e) {
          if (e.error === 'no-speech' || e.error === 'aborted') return;
          failed = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? '마이크 사용이 허용되지 않았습니다. 브라우저 설정에서 마이크를 허용해 주세요.'
            : e.error === 'network' ? '음성 인식에 인터넷 연결이 필요합니다.' : '마이크 입력을 할 수 없습니다 (' + e.error + ').';
        };
        r.onend = function () {
          if (rec !== r) return;
          if (failed || !ta.isConnected) { stop(failed); return; }
          listen();
        };
        rec = r;
        try { r.start(); } catch (e) { stop('마이크를 시작하지 못했습니다.'); }
      }
      b.addEventListener('click', function () {
        if (rec) { stop(); return; }
        if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) { say.textContent = '이 브라우저는 마이크 입력을 지원하지 않습니다. 크롬이나 사파리로 열거나 키보드의 마이크를 사용해 주세요.'; return; }
        show(true); say.textContent = '🔴 듣는 중… 다시 누르면 끝납니다.'; listen();
      });
      show(false);
      return [h('div', { class: 'one-micbox' }, ta, b), say,
        h('div', { class: 'meta', text: '🎤 마이크 입력은 브라우저의 음성 인식을 씁니다. 말소리가 브라우저 회사의 서버로 보내져 글로 바뀔 수 있습니다.' })];
    }

    function inputSection(sec) {
      if (rec) { var old = rec; rec = null; try { old.abort(); } catch (e) { } }
      var docIn = pickInput({ multiple: true, accept: '.pdf,.docx,.hwpx,.txt,.md' }, addDocs);
      var photoIn = pickInput({ multiple: true, accept: 'image/jpeg,image/png' }, addImages);
      var camIn = pickInput({ accept: 'image/*', capture: 'environment' }, addImages);
      var htmlIn = pickInput({ multiple: true, accept: '.html,.htm,text/html' }, addDocs);
      function tabBtn(label, mode) { return btn(label, function () { st.mode = st.mode === mode ? '' : mode; redraw(); if (st.mode) { var el = document.querySelector('.one-ta'); if (el) el.focus(); } }, st.mode === mode ? 'on' : ''); }
      add(sec, [h('h3', { text: '1. 자료 입력' }), docIn, photoIn, camIn, htmlIn,
        h('div', { class: 'one-modes' },
          tabBtn('텍스트 입력', 'text'),
          btn('파일 선택', function () { docIn.click(); }),
          btn('사진 선택', function () { photoIn.click(); }),
          btn('카메라 촬영', function () { camIn.click(); }),
          tabBtn('HTML 입력', 'html'))]);
      if (st.mode === 'text') {
        var t = h('textarea', { class: 'one-ta', placeholder: '예: 용서 / 마태복음 18:21~35 / 설교문이나 나누고 싶은 글', value: st.text, 'aria-label': '텍스트 입력' });
        t.addEventListener('input', function () { st.text = t.value; });
        add(sec, micBox(t));
      } else if (st.mode === 'html') {
        var s = h('textarea', { class: 'one-ta', placeholder: 'HTML 소스를 붙여 넣으세요', value: st.html, 'aria-label': 'HTML 소스' });
        s.addEventListener('input', function () { st.html = s.value; });
        add(sec, [s, h('div', { class: 'row' }, btn('HTML 파일 선택', function () { htmlIn.click(); }))]);
      }
      if (st.mode !== 'text' && st.text) sec.appendChild(h('div', { class: 'one-item' }, h('span', { class: 'nm', text: '✏️ 입력한 글 ' + st.text.length + '자' }), btn('삭제', function () { st.text = ''; st.extracted = null; st.result = ''; redraw(); })));
      st.docs.forEach(function (f, i) {
        sec.appendChild(h('div', { class: 'one-item' }, h('span', { class: 'nm', text: '📄 ' + f.name }), btn('삭제', function () { st.docs.splice(i, 1); st.extracted = null; st.result = ''; redraw(); })));
      });
      st.images.forEach(function (x, i) {
        if (!x.url) x.url = URL.createObjectURL(x.file);
        function move(d) { var j = i + d; if (j < 0 || j >= st.images.length) return; st.images.splice(i, 1); st.images.splice(j, 0, x); st.extracted = null; redraw(); }
        sec.appendChild(h('div', { class: 'one-item img' },
          h('span', { class: 'th' }, h('img', { src: x.url, alt: '사진 ' + (i + 1), style: 'transform:rotate(' + x.deg + 'deg)' })),
          h('span', { class: 'nm', text: '사진 ' + (i + 1) }),
          h('span', { class: 'ops' }, btn('↑', function () { move(-1); }), btn('↓', function () { move(1); }),
            btn('⟳', function () { x.deg = (x.deg + 90) % 360; st.extracted = null; redraw(); }),
            btn('삭제', function () { URL.revokeObjectURL(x.url); st.images.splice(i, 1); st.extracted = null; st.result = ''; redraw(); }))));
      });
      add(sec, [h('div', { class: 'row one' }, h('button', { type: 'button', class: 'primary', disabled: st.busy, text: st.busy ? '분석 중…' : '자료 분석', onclick: analyze })),
        h('div', { class: 'meta one-status', role: 'status', text: st.status }),
        st.error ? h('div', { class: 'note', role: 'alert', text: st.error }) : null,
        h('div', { class: 'meta', text: '자료는 이 기기 안에서만 처리합니다. 사진은 글자 인식(OCR)으로 읽으므로 확인이 필요합니다.' })]);
    }

    function settingSection(sec) {
      var d = data();
      if (!st.opt) st.opt = defaults(st.extracted, d.refs);
      var o = st.opt;
      var traceBox = h('div', { class: 'one-trace' }), verse = h('div', { class: 'one-verse', 'aria-live': 'polite' });
      /* 원본 반영 내역: 항목 목록과, 원문에서 쓰인 곳에 번호를 붙인 보기 */
      function drawTrace() {
        var now = data(), items = trace(o, now), text = String(now.text || ''), used = items.filter(function (x) { return x.at >= 0 && x.part; });
        used.forEach(function (x, i) { x.n = i + 1; });
        var view = h('div', { class: 'one-src' }), pos = 0;
        used.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (x) {
          if (x.at < pos) { view.appendChild(h('sup', { text: '[' + x.n + ']' })); return; }
          add(view, [text.slice(pos, x.at), h('mark', { text: x.part }), h('sup', { text: '[' + x.n + ']' })]); pos = x.at + x.part.length;
        });
        view.appendChild(document.createTextNode(text.slice(pos)));
        traceBox.textContent = '';
        add(traceBox, [h('ul', null, items.map(function (x) { return h('li', null, h('b', { text: (x.n ? '[' + x.n + '] ' : '') + x.use }), h('div', { text: x.how }), x.n ? h('div', { class: 'meta', text: '원문 ' + x.line + '번째 줄: “' + x.part + '”' }) : null); })),
          used.length ? h('details', null, h('summary', { text: '원문에서 반영한 부분 보기 (색칠한 곳)' }), view) : null]);
      }
      /* 중심 말씀의 본문을 바로 보여 준다 */
      function drawVerse() {
        var want = o.ref; verse.textContent = '본문을 불러오는 중…';
        window.QBSBible.passage(want).then(function (r) {
          if (want !== o.ref) return;
          verse.textContent = '';
          if (!r || (!r.ko && !r.zh)) { verse.textContent = '이 장절의 본문을 찾지 못했습니다.'; return; }
          function ruby(annot) { return window.QBSPlayer.parseAnnot(annot).map(function (s) { return s[1] ? h('ruby', null, s[0], h('rt', { text: s[1] })) : s[0]; }); }
          /* 절마다 개역한글 아래에 当代译本을 붙여 함께 보여 준다 */
          var zh = {}, order = [], ko = {};
          function head(l) { return l.split(' ')[0]; }
          if (r.ko) r.ko.text.split('\n').forEach(function (l) { ko[head(l)] = l; order.push(head(l)); });
          if (r.zh) r.zh.annot.split('\n').forEach(function (l) { var n = head(l); zh[n] = l.slice(n.length + 1); if (order.indexOf(n) < 0) order.push(n); });
          add(verse, [r.ko ? null : h('p', { class: 'meta', text: '이 장절은 우리말 본문을 찾지 못해 当代译本만 보입니다.' }),
            h('b', { text: r.ko && r.zh ? '개역한글 · 当代译本' : r.ko ? '개역한글' : '当代译本' }),
            order.map(function (n) { return h('div', { class: 'v' }, ko[n] ? h('p', { text: ko[n] }) : null, zh[n] ? h('p', { class: 'zh', lang: 'zh-Hans' }, ko[n] ? null : n + ' ', ruby(zh[n])) : null); })]);
        }, function () { verse.textContent = '본문을 불러오지 못했습니다.'; });
      }
      function bind(el, k) { el.addEventListener('input', function () { o[k] = el.value; st.result = ''; drawTrace(); }); return el; }
      var msg = h('textarea', { class: 'sm', value: o.message }), top = h('input', { type: 'text', value: o.topic });
      /* 핵심 메시지는 직접 다르게 고치기 전까지 핵심 주제를 따라간다 */
      top.addEventListener('input', function () { if (o.message === o.topic) msg.value = o.message = top.value; o.topic = top.value; st.result = ''; drawTrace(); });
      var ex = h('textarea', { class: 'one-ta big', value: st.extracted, 'aria-label': '추출 내용' });
      ex.addEventListener('input', function () { st.extracted = ex.value; drawTrace(); });
      add(sec, [h('h3', { text: '2. 추출 내용 확인·수정' }), st.unread.length ? h('div', { class: 'note', text: '읽지 못한 자료: ' + st.unread.join(', ') + ' — 다시 입력해 주세요.' }) : null, ex]);
      var refs = [];
      d.refs.concat(PASSAGES.map(function (p) { return p.ref; })).forEach(function (r) { if (refs.indexOf(r) < 0) refs.push(r); });
      if (refs.indexOf(o.ref) < 0) refs.unshift(o.ref);
      var ref = select(refs.map(function (r) { var p = PASSAGES.filter(function (x) { return x.ref === r; })[0]; return [r, r + (p ? ' · ' + p.topic : ' · 입력 자료의 말씀')]; }), o.ref);
      ref.addEventListener('change', function () { o.ref = ref.value; st.result = ''; redraw(); });
      var level = select(LEVELS, o.level);
      level.addEventListener('change', function () { o.level = level.value; st.result = ''; redraw(); });
      add(sec, [h('h3', { text: '3. 대화 설정' }),
        o.matched ? null : h('div', { class: 'note', text: '주제에 맞는 본문을 찾지 못해 임시로 골랐습니다. 중심 말씀을 확인해 주세요.' }),
        field('대화 제목', bind(h('input', { type: 'text', value: o.title }), 'title')),
        field('핵심 주제', top),
        field('중심 말씀', ref),
        verse,
        field('핵심 메시지', bind(msg, 'message')),
        field('참여자의 신앙 경험', level),
        field('관심사 (선택)', bind(h('input', { type: 'text', value: o.interest }), 'interest')),
        window.QBSTranslate.picker(h),
        h('h3', { text: '4. 원본 반영 내역' }), traceBox,
        h('div', { class: 'row one' }, h('button', { type: 'button', class: 'primary', disabled: !!st.making, text: '60분 대화 생성', onclick: generate })),
        st.making ? h('div', { class: 'card one-tr-status', role: 'status', text: st.making }) : null]);
      drawTrace(); drawVerse();
    }

    return function view(root) {
      var sec = h('section', { class: 'step first one' }, h('h2', { text: '일대일나눔' }),
        h('div', { class: 'meta', text: '두 사람이 60분 동안 예수님을 알아가며 나누는 대화 자료를 만듭니다.' }));
      inputSection(sec);
      if (st.extracted != null && !st.busy) settingSection(sec);
      if (st.extracted != null || st.text || st.docs.length || st.images.length) sec.appendChild(h('div', { class: 'row' }, btn('처음부터 다시', function () { if (window.confirm('입력한 내용을 지울까요?')) { st = newState(); redraw(); } })));
      root.appendChild(sec);
    };
  };
  window.QBSOne.build = buildPage; window.QBSOne.htmlToText = htmlToText;
})();
