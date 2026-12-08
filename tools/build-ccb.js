// 중국어 당대역본(OCCB, CC BY-SA 4.0)을 ever-bible에서 가져와 책별 파일로 나눈다.
// 사용: node tools/build-ccb.js ../ever-bible
// 개역개정(nkrv.json)은 대한성서공회 저작권이므로 가져오지 않는다.
const fs = require('fs'), path = require('path');
const src = path.resolve(process.argv[2] || '../ever-bible', 'data'), out = path.join(__dirname, '..', 'data', 'ccb');
const read = (f) => JSON.parse(fs.readFileSync(path.join(src, f), 'utf8'));
const books = read('books.json'), ccb = read('ccb.json'), py = read('ccb_py.json');
if (!/CC BY-SA 4\.0/.test(ccb.license)) throw new Error('라이선스 표기가 달라졌습니다: ' + ccb.license);
fs.mkdirSync(out, { recursive: true });
const HAN = /\p{Script=Han}/gu;
let total = 0, mismatch = 0;
books.forEach((b, i) => {
  fs.writeFileSync(path.join(out, b.id + '.json'), JSON.stringify({ t: ccb.books[i], p: py.books[i] }));
  ccb.books[i].forEach((ch, c) => ch.forEach((v, n) => {
    total++;
    const han = (String(v || '').match(HAN) || []).length, syl = String((py.books[i][c] || [])[n] || '').split(/\s+/).filter(Boolean).length;
    if (han !== syl) mismatch++;
  }));
});
fs.writeFileSync(path.join(out, 'books.json'), JSON.stringify(books.map((b) => ({ id: b.id, ko: b.ko, abbr: b.abbr }))));
fs.writeFileSync(path.join(out, 'LICENSE.txt'), [
  'Chinese Contemporary Bible (Simplified) — Biblica® 圣经当代译本开放资源 (OCCB)',
  ccb.license,
  'Source: ' + ccb.source + ' — https://ebible.org/bible/details.php?id=cmncbs',
  'License: Creative Commons Attribution-ShareAlike 4.0 — https://creativecommons.org/licenses/by-sa/4.0/',
  'Changes: split into one file per book. Pinyin was added automatically (pinyin-pro) and is not part of the original text.',
  'The files in this folder are shared under the same CC BY-SA 4.0 license.', ''
].join('\n'));
console.log('books ' + books.length + ', verses ' + total + ', pinyin count mismatch ' + mismatch);
