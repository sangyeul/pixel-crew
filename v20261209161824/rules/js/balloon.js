// 60×60 그림 「열기구」 — 도형을 코드로 찍어 만든다(직접 그린 그림, 외부 그림 없음).
const N = 60;

export function drawBalloon() {
  const g = Array.from({ length: N }, (_, r) => new Array(N).fill(r < 18 ? 'S' : r < 36 ? 's' : 'l'));
  const set = (r, c, ch) => { if (r >= 0 && r < N && c >= 0 && c < N) g[r][c] = ch; };
  const disc = (cr, cc, rad, ch) => {
    for (let r = cr - rad; r <= cr + rad; r++) for (let c = cc - rad; c <= cc + rad; c++) {
      if ((r - cr) ** 2 + (c - cc) ** 2 <= rad * rad) set(r, c, ch);
    }
  };
  // 해와 구름
  disc(8, 50, 5, 'o'); disc(8, 50, 3, 'y');
  for (const [r, c, rad] of [[10, 8, 3], [8, 12, 4], [10, 16, 3], [30, 46, 3], [28, 50, 4], [30, 54, 3]]) disc(r, c, rad, 'w');
  // 풍선: 세로로 긴 타원, 빨강·노랑·하양 세로 줄무늬
  const cr = 20, cc = 28, ry = 15, rx = 12;
  for (let r = cr - ry; r <= cr + ry; r++) for (let c = cc - rx; c <= cc + rx; c++) {
    const dy = (r - cr) / ry, dx = (c - cc) / (rx * (r > cr ? 1 - 0.45 * dy : 1));
    if (dx * dx + dy * dy > 1) continue;
    const band = Math.floor(((c - cc) / rx + 1) * 2.5);
    set(r, c, ['r', 'y', 'w', 'y', 'r', 'r'][band]);
  }
  // 풍선 아래 띠와 줄, 바구니
  for (let c = cc - 4; c <= cc + 4; c++) set(cr + ry - 1, c, 'n');
  for (let r = cr + ry; r < cr + ry + 5; r++) { set(r, cc - 4, 'b'); set(r, cc + 4, 'b'); }
  for (let r = cr + ry + 5; r < cr + ry + 10; r++) for (let c = cc - 5; c <= cc + 5; c++) set(r, c, r === cr + ry + 5 ? 'c' : 'b');
  // 언덕 두 겹과 나무, 꽃
  for (let c = 0; c < N; c++) {
    const far = 47 - 4 * Math.sin(c / 9), near = 52 - 3 * Math.sin(c / 6 + 2);
    for (let r = Math.floor(far); r < N; r++) set(r, c, 'g');
    for (let r = Math.floor(near); r < N; r++) set(r, c, 'L');
  }
  for (const [r, c] of [[41, 6], [43, 52], [44, 14]]) {
    for (let k = 0; k < 6; k++) for (let d = -Math.floor(k / 1.5); d <= Math.floor(k / 1.5); d++) set(r + k, c + d, 'G');
    set(r + 6, c, 'b'); set(r + 7, c, 'b');
  }
  for (const [r, c, ch] of [[55, 5, 'p'], [57, 12, 'y'], [54, 20, 'p'], [58, 26, 'p'], [56, 33, 'y'], [55, 41, 'p'], [58, 47, 'y'], [56, 55, 'p']]) set(r, c, ch);
  return g.map(row => row.join(''));
}
