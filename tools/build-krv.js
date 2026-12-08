// 개역한글(1961) 전체 본문을 책별 파일로 나눈다.
//   node tools/build-krv.js <korean.json>
// 원본: https://api.getbible.net/v2/korean.json (Wikisource 본문, Public Domain). 본문은 고치지 않고 줄 끝 공백만 없앤다.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const books = JSON.parse(fs.readFileSync(path.join(root, 'data/ccb/books.json'), 'utf8'));
if (src.abbreviation !== 'korean' || src.books.length !== 66) throw new Error('개역한글 원본이 아닙니다.');
const out = path.join(root, 'data/krv');
fs.mkdirSync(out, { recursive: true });
let total = 0;
src.books.forEach((book, bi) => {
  const t = book.chapters.map(c => {
    const verses = [];
    c.verses.forEach(v => { verses[v.verse - 1] = v.text.trim(); total++; });
    // 앞 절에 합쳐졌거나 '없음'인 절은 빈 칸으로 둔다
    return Array.from(verses, x => x || '');
  });
  fs.writeFileSync(path.join(out, books[bi].id + '.json'), JSON.stringify({ t }));
});
fs.writeFileSync(path.join(out, 'LICENSE.txt'),
  '성경전서 개역한글판 (대한성서공회, 1961)\n' +
  '저작재산권 보호기간 만료(2011-12-31). 본문을 변경하지 않고 출처를 밝혀 사용한다.\n' +
  '전자 본문: Wikisource, getbible.net v2 "korean" (Public Domain)\n');
console.log(src.books.length + '권 ' + total + '절');
