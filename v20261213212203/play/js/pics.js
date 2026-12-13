// 시제품 v2용 그림. 전부 도형을 코드로 찍어 만든다(직접 그린 그림, 외부 그림 없음).
// '.'은 처음부터 빈 칸 → 사각형이 아닌 모양 그림. 색 글자는 rules/js/pictures.js의 PALETTE를 쓴다.
import { PICTURES, PALETTE } from '../../rules/js/pictures.js';
import { LIBRARY } from './library.js';

// 병사 상자('!', core.js SOLDIER)는 그림 색이 아니다: 짙은 회색
export const hexOf = c => (c === '!' ? '#5d6270' : PALETTE[c].hex);
export const nameOf = c => (c === '!' ? '병사' : PALETTE[c].name);

// k > 0 밝게, k < 0 어둡게
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)));
  return `rgb(${ch.join(',')})`;
}
export function isLight(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 165;
}

function sheet(w, h) {
  const g = Array.from({ length: h }, () => new Array(w).fill('.'));
  const each = fn => { for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) fn(r, c); };
  const out = (r, c) => r < 0 || r >= h || c < 0 || c >= w || g[r][c] === '.';
  const p = {
    fill(test, ch) { each((r, c) => { if (test(r, c)) g[r][c] = ch; }); return p; },
    // 이미 칠해진 칸만 덧칠한다(모양 밖으로 나가지 않는 무늬)
    over(test, ch, only) { each((r, c) => { if (g[r][c] !== '.' && (!only || g[r][c] === only) && test(r, c)) g[r][c] = ch; }); return p; },
    oval(cr, cc, ry, rx, ch) { return p.fill((r, c) => ((r - cr) / ry) ** 2 + ((c - cc) / rx) ** 2 <= 1, ch); },
    rect(r0, c0, r1, c1, ch) { return p.fill((r, c) => r >= r0 && r <= r1 && c >= c0 && c <= c1, ch); },
    // 모양의 가장자리 칸을 테두리 색으로 바꾼다
    outline(ch) {
      const edge = [];
      each((r, c) => { if (g[r][c] !== '.' && (out(r - 1, c) || out(r + 1, c) || out(r, c - 1) || out(r, c + 1))) edge.push([r, c]); });
      for (const [r, c] of edge) g[r][c] = ch;
      return p;
    },
    rows: () => g.map(row => row.join('')),
  };
  return p;
}

function heart() {
  const inside = k => (r, c) => {
    const x = (c - 11.5) / 9.6 / k, y = ((11.8 - r) / 9.6 - 0.15) / k + 0.15;
    return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0;
  };
  return sheet(24, 22).fill(inside(1), 'r').outline('n').over(inside(0.66), 'p').over(inside(0.36), 'y')
    .rect(5, 5, 6, 6, 'w').rows();
}

function rainbow() {
  const band = (lo, hi) => (r, c) => { const d = Math.hypot(r - 15, c - 15.5); return r <= 15 && d > lo && d <= hi; };
  const p = sheet(32, 19);
  [['r', 12.5, 15.5], ['o', 10, 12.5], ['y', 7.5, 10], ['G', 5, 7.5], ['B', 2.5, 5]].forEach(([ch, lo, hi]) => p.fill(band(lo, hi), ch));
  for (const cc of [4, 27]) p.oval(15.5, cc, 3, 4.6, 'w').oval(14, cc - 2, 2.2, 2.4, 'w').oval(13.6, cc + 1.5, 2.6, 2.8, 'w');
  return p.rows();
}

function apple() {
  return sheet(24, 26).oval(15.5, 8, 9, 7.6, 'r').oval(15.5, 15, 9, 7.6, 'r').outline('n')
    .over((r, c) => ((r - 18) / 5) ** 2 + ((c - 15.5) / 4) ** 2 <= 1, 'p')
    .over((r, c) => ((r - 11.5) / 3) ** 2 + ((c - 6) / 1.6) ** 2 <= 1, 'w')
    .rect(2, 11, 7, 12, 'b').oval(4, 16.5, 2.4, 4, 'G').rect(4, 14, 4, 18, 'L').rows();
}

function fish() {
  const tail = (r, c) => c >= 22 && c <= 29 && Math.abs(r - 10.5) <= (c - 21) * 1.1;
  return sheet(30, 21).rect(1, 10, 3, 17, 'y').rect(17, 12, 19, 16, 'y')
    .oval(10.5, 13, 7.6, 11, 'o').fill(tail, 'o').outline('n')
    .over((r, c) => (c >= 8 && c <= 10) || (c >= 15 && c <= 17) || (c >= 25 && c <= 26), 'w', 'o')
    .over((r, c) => r <= 3 || r >= 17, 'y', 'o')
    .rect(8, 4, 9, 5, 'w').rect(9, 4, 9, 4, 'n')
    .rect(1, 2, 2, 3, 's').rect(4, 0, 5, 1, 's').rows();
}

function duck() {
  const p = sheet(28, 24).oval(15, 14, 6.6, 10.4, 'y').oval(7, 9, 5.4, 5.4, 'y').outline('b')
    .over((r, c) => ((r - 15) / 3.4) ** 2 + ((c - 16) / 5.6) ** 2 <= 1, 'o')
    .rect(7, 1, 8, 4, 'r').rect(5, 7, 6, 7, 'b');
  p.rect(20, 0, 23, 27, 'B').fill((r, c) => r === 20 && c % 4 < 2, 's').fill((r, c) => r === 22 && (c + 2) % 6 < 2, 's');
  return p.rows();
}

export const PICS = {
  heart: { name: '하트', rows: heart() },
  rainbow: { name: '무지개', rows: rainbow() },
  apple: { name: '사과', rows: apple() },
  fish: { name: '물고기', rows: fish() },
  duck: { name: '오리', rows: duck() },
  lighthouse: { name: '등대', rows: PICTURES[5].rows },
  windmill: { name: '풍차 언덕', rows: PICTURES[6].rows },
};
// 판 공장 그림(생성 그림을 8색 픽셀로 바꾼 것). 줄임 표기 "12s3n"을 풀어 싣는다.
const unrle = row => row.replace(/(\d*)(\D)/g, (_, n, ch) => ch.repeat(+n || 1));
for (const [key, p] of Object.entries(LIBRARY)) PICS[key] = { name: p.name, rows: p.rows.map(unrle) };
