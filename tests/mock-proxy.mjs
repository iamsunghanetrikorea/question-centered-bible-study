// 시험용 모의 프록시 — 실제 AI가 아니다. 프록시 규격(ping/followup/summary/convert/translate)과
// 오류 상황을 흉내 내어 플레이어의 AI 연결 모드를 시험한다.  실행: node tests/mock-proxy.mjs  (포트 8766)
// 경로로 시나리오를 고른다: /ok 정상 · /bad 잘못된 근거 ID+질문 2개 · /repeat 같은 질문 반복 · /wrongstage 다른 단계 ID
//   /429 요청 한도 · /auth 접속 코드(test-code) 필요 · /limit 분당 2회 제한 · /log (GET) 받은 요청 기록 보기 · /reset (GET) 기록 초기화
import http from 'node:http';

const log = []; let hits = [];
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-QBS-Token' };
const send = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...cors }); res.end(JSON.stringify(body)); };

function followup(b, scenario) {
  const refs = (b.lesson && b.lesson.references) || [], n = (b.history || []).length;
  const last = n ? b.history[n - 1].answer : b.answer;
  const type = /모르/.test(last) ? '모름' : last.length < 15 ? '피상적' : /당연|원래|보통/.test(last) ? '통념 중심' : '추상적';
  const qs = ['방금 답하신 내용은 본문의 어느 말이나 행동에서 볼 수 있나요?', '그 부분 바로 앞에서는 어떤 일이 있었나요?', '본문 속 다른 사람의 눈에는 그 장면이 어떻게 보였을까요?'];
  const out = { questionId: b.questionId, answerSummary: '(모의 요약) ' + last.slice(0, 40), answerType: type, followUp: qs[n % 3], referenceIds: refs.length ? [refs[0].id] : [], stageComplete: b.remaining <= 0 || /충분/.test(last), warnings: [] };
  if (out.stageComplete) out.followUp = '';
  if (scenario === 'bad') { out.referenceIds = ['L9.p9']; out.followUp = '왜 그렇게 생각하나요? 그리고 근거는 무엇인가요?'; }
  if (scenario === 'repeat') out.followUp = b.question;
  if (scenario === 'wrongstage') out.questionId = 'L1S9';
  return out;
}

http.createServer((req, res) => {
  const scenario = req.url.split('?')[0].replace(/^\//, '') || 'ok';
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  if (req.method === 'GET') { if (scenario === 'reset') { log.length = 0; hits = []; } return send(res, 200, { log }); }
  let raw = '';
  req.on('data', (c) => { raw += c; if (raw.length > 200000) req.destroy(); });
  req.on('end', () => {
    let b; try { b = JSON.parse(raw); } catch (e) { return send(res, 400, { error: 'json' }); }
    log.push({ scenario, token: req.headers['x-qbs-token'] || '', body: b });
    if (scenario === 'auth' && req.headers['x-qbs-token'] !== 'test-code') return send(res, 401, { error: 'auth' });
    if (b.mode === 'ping') return send(res, 200, { ok: true, service: '모의 프록시(시험용 · 실제 AI 아님)' });
    if (scenario === '429') return send(res, 429, { error: 'rate-limit' });
    if (scenario === 'limit') { const now = Date.now(); hits = hits.filter((t) => now - t < 60000); if (hits.length >= 2) return send(res, 429, { error: 'rate-limit' }); hits.push(now); }
    if (b.mode === 'followup') return send(res, 200, followup(b, scenario));
    if (b.mode === 'summary') { const a = (b.items || []).map((x) => x.answer).filter(Boolean); return send(res, 200, { insight: '(모의 제안) ' + (a[a.length - 1] || '').slice(0, 60), action: { what: '(모의 제안) 한 사람에게 먼저 연락하기', when: '이번 주 중', how: '짧은 안부 인사로' }, prayer: '' }); }
    if (b.mode === 'translate') { const out = {}; Object.keys(b.blocks || {}).forEach((k) => { out[k] = '[' + b.target + '] ' + b.blocks[k]; }); return send(res, 200, { blocks: out }); }
    if (b.mode === 'convert') {
      const S = (n) => ({ stage: n, question: n + '단계 모의 질문은 무엇인가요?', levels: { beginner: n + '단계 쉬운 모의 질문은 무엇인가요?', advanced: n + '단계 심화 모의 질문은 무엇인가요?' }, hints: [{ level: 1, text: '관찰할 절', reference: '' }], followUps: [{ type: '추상적', question: '어느 말에서 그렇게 보았나요?' }] });
      return send(res, 200, { text: JSON.stringify({ lessons: [{ title: '모의 변환 과', references: [], sourceBlockIds: [], guide: '모의 안내', passages: [], memory: [], stages: [1, 2, 3, 4].map(S), closing: { summary: '', prayer: '' }, leaderGuide: { goal: '모의', message: '', context: '', cautions: '', schedule: '', stages: [1, 2, 3, 4].map((n) => ({ stage: n, intent: '모의 의도', basis: '', expected: '', silence: '' })), mapping: [] }, warnings: ['모의 프록시 응답'] }] }) });
    }
    send(res, 400, { error: 'mode' });
  });
}).listen(8766, '127.0.0.1', () => console.log('mock proxy on http://127.0.0.1:8766'));
