// 40×40 그림 「등대」 — 도형을 코드로 찍어 만든다(직접 그린 그림, 외부 그림 없음).
const N = 40;

export function drawLighthouse() {
  const g = Array.from({ length: N }, (_, r) => new Array(N).fill(r < 12 ? 'S' : r < 22 ? 's' : 'l'));
  const set = (r, c, ch) => { if (r >= 0 && r < N && c >= 0 && c < N) g[r][c] = ch; };
  const disc = (cr, cc, rad, ch) => {
    for (let r = cr - rad; r <= cr + rad; r++) for (let c = cc - rad; c <= cc + rad; c++) {
      if ((r - cr) ** 2 + (c - cc) ** 2 <= rad * rad) set(r, c, ch);
    }
  };
  // 해와 구름, 갈매기
  disc(6, 8, 4, 'o'); disc(6, 8, 2, 'y');
  for (const [r, c, rad] of [[9, 30, 2], [8, 33, 3], [9, 36, 2]]) disc(r, c, rad, 'w');
  for (const [r, c] of [[15, 18], [17, 24]]) { set(r, c, 'n'); set(r - 1, c - 1, 'n'); set(r - 1, c + 1, 'n'); }
  // 바다(두 가지 파랑)와 물결
  for (let r = 27; r < N; r++) g[r].fill(r < 31 ? 'B' : 'n');
  for (const [r, c, len] of [[29, 3, 5], [33, 8, 6], [35, 1, 4], [37, 13, 5]]) for (let k = 0; k < len; k++) set(r, c + k, 'l');
  // 바위
  for (let r = 30; r < N; r++) for (let c = 18; c < N; c++) {
    if (((r - 40) / 10) ** 2 + ((c - 30) / 13) ** 2 <= 1) set(r, c, 'm');
  }
  // 등대 몸통: 빨강·하양 줄무늬, 아래로 갈수록 넓다
  for (let r = 12; r < 32; r++) {
    const half = 2 + Math.floor((r - 12) / 7);
    for (let c = 29 - half; c <= 29 + half; c++) set(r, c, Math.floor((r - 12) / 4) % 2 ? 'w' : 'r');
  }
  for (let r = 26; r < 31; r++) { set(r, 29, 'b'); set(r, 30, 'b'); }
  // 불빛 방·지붕·빛줄기
  for (let r = 7; r < 12; r++) for (let c = 26; c <= 32; c++) set(r, c, r === 11 ? 'n' : c === 26 || c === 32 ? 'n' : 'y');
  for (let k = 0; k < 4; k++) for (let c = 29 - k; c <= 29 + k; c++) set(3 + k, c, 'r');
  for (let k = 1; k < 9; k++) { set(9 - Math.floor(k / 3), 26 - k, 'y'); set(9 + Math.floor(k / 3), 26 - k, 'y'); }
  // 풀
  for (const [r, c] of [[31, 21], [31, 22], [32, 37], [32, 38], [31, 36]]) set(r, c, 'g');
  return g.map(row => row.join(''));
}
