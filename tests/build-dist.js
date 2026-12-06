// 배포용 예시 HTML 3종과 V7 시험용 교재를 만든다.  실행: node tests/build-dist.js
// 브라우저 없이 player.js·convert.js의 공용 도우미만 불러 쓴다(#qbs-data가 없으므로 플레이어는 부팅하지 않는다).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
global.window = global; global.document = { getElementById: () => null };
require(path.join(root, 'player/player.js'));
require(path.join(root, 'js/convert.js'));
const P = global.QBSPlayer, C = global.QBSConvert;
const css = fs.readFileSync(path.join(root, 'player/player.css'), 'utf8'), js = fs.readFileSync(path.join(root, 'player/player.js'), 'utf8');
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });

const book = C.sampleBook();
book.createdAt = '2026-12-06T00:00:00.000Z';
const out = {
  '예시_돌아온아들_질문중심_성경학습.html': Object.assign(JSON.parse(JSON.stringify(book)), { variant: 'integrated' }),
  '예시_돌아온아들_질문중심_학습자용.html': P.stripLeader(book),
  '예시_돌아온아들_질문중심_인도자용.html': Object.assign(JSON.parse(JSON.stringify(book)), { variant: 'leader' }),
};
Object.keys(out).forEach((name) => { fs.writeFileSync(path.join(dist, name), P.buildHtml(out[name], css, js)); console.log('dist/' + name); });

// 시험용: 암송·근거 ID 시험을 위해 공유 저작물(KJV) 본문 한 절을 넣은 교재. 배포 ZIP에는 넣지 않는다.
const t = JSON.parse(JSON.stringify(book));
t.id = 'v7-test'; t.title = 'V7 시험용 교재'; t.variant = 'integrated';
t.lessons[0].passages = [{ ref: '누가복음 15:24', text: 'For this my son was dead, and is alive again; he was lost, and is found. And they began to be merry.', version: 'KJV (공유 저작물) · 시험용' }];
t.lessons[0].memory = [t.lessons[0].passages[0]];
t.lessons.push(Object.assign(JSON.parse(JSON.stringify(t.lessons[0])), { id: 'L2', title: '시험용 둘째 과', passages: [], memory: [] }));
fs.writeFileSync(path.join(root, 'tests', 'v7-test.html'), P.buildHtml(t, css, js));
console.log('tests/v7-test.html');

// validateFollow 단위 시험
const ctx = { questionId: 'L1S2', validRefs: ['L1.p0', 'L1.r0'], asked: ['처음 질문은 무엇인가요?'], turn: 0, max: 2 };
const ok = { questionId: 'L1S2', answerSummary: '요약', answerType: '추상적', followUp: '어느 절에서 보았나요?', referenceIds: ['L1.p0'], stageComplete: false, warnings: [] };
const cases = [
  ['정상 응답', ok, 0],
  ['완료 응답(질문 없음)', Object.assign({}, ok, { stageComplete: true, followUp: '' }), 0],
  ['유효하지 않은 근거 ID', Object.assign({}, ok, { referenceIds: ['L9.p9'] }), 1],
  ['질문 2개', Object.assign({}, ok, { followUp: '왜 그런가요? 근거는 무엇인가요?' }), 1],
  ['같은 질문 반복', Object.assign({}, ok, { followUp: '처음 질문은  무엇인가요 ?' }), 1],
  ['다른 단계 ID', Object.assign({}, ok, { questionId: 'L1S9' }), 1],
  ['유형 범위 밖', Object.assign({}, ok, { answerType: '믿음 부족' }), 1],
  ['질문 누락', Object.assign({}, ok, { followUp: '' }), 1],
  ['배열 응답', [ok], 1],
];
let fail = 0;
cases.forEach(([name, d, bad]) => { const e = P.validateFollow(d, ctx); const pass = bad ? e.length > 0 : e.length === 0; if (!pass) fail++; console.log((pass ? 'PASS ' : 'FAIL ') + name + (e.length ? ' → ' + e.join(', ') : '')); });
// 데이터 계약: 난이도·암송 블록 키, 학습자용에 인도자 데이터 없음, 파일에 키·프록시 주소 없음
const blocks = P.collectBlocks(t, { leader: true });
const checks = [
  ['난이도 블록 키(L1S1.q.beginner/advanced)', !!blocks['L1S1.q.beginner'] && !!blocks['L1S4.q.advanced']],
  ['암송 블록 키(L1.m0)', !!blocks['L1.m0']],
  ['학습자용 HTML에 인도자 데이터 없음', !/"leader":\{/.test(fs.readFileSync(path.join(dist, '예시_돌아온아들_질문중심_학습자용.html'), 'utf8').split('<script id="qbs-data"')[1].split('<\/script>')[0])],
  ['HTML에 API 키 문자열 없음', !/sk-ant-|ANTHROPIC_API_KEY|x-api-key/i.test(js + JSON.stringify(book))],
];
checks.forEach(([name, pass]) => { if (!pass) fail++; console.log((pass ? 'PASS ' : 'FAIL ') + name); });
process.exit(fail ? 1 : 0);
