// 50×50 그림 「풍차 언덕」 — 도형을 코드로 찍어 만든다(직접 그린 그림, 외부 그림 없음).
const N = 50;

export function drawWindmill() {
  const g = Array.from({ length: N }, (_, r) => new Array(N).fill(r < 15 ? 'S' : 's'));
  const set = (r, c, ch) => { if (r >= 0 && r < N && c >= 0 && c < N) g[r][c] = ch; };
  const disc = (cr, cc, rad, ch) => {
    for (let r = cr - rad; r <= cr + rad; r++) for (let c = cc - rad; c <= cc + rad; c++) {
      if ((r - cr) ** 2 + (c - cc) ** 2 <= rad * rad) set(r, c, ch);
    }
  };
  // 해·구름
  disc(7, 41, 4, 'y');
  for (const [r, c, rad] of [[8, 6, 2], [7, 9, 3], [8, 12, 2], [16, 30, 2], [15, 33, 2]]) disc(r, c, rad, 'w');
  // 먼 언덕(연두)과 가까운 언덕(초록)
  for (let c = 0; c < N; c++) {
    const far = 30 - Math.round(5 * Math.sin((c + 4) / 8));
    const near = 37 - Math.round(4 * Math.sin((c + 20) / 10));
    for (let r = far; r < N; r++) set(r, c, 'L');
    for (let r = near; r < N; r++) set(r, c, 'g');
  }
  // 꽃밭 줄
  for (let r = 42; r < N; r += 3) for (let c = (r % 2) * 2; c < N; c += 4) set(r, c, r % 6 ? 'p' : 'y');
  // 풍차 몸통: 크림 탑, 아래로 넓어진다
  const cx = 18;
  for (let r = 18; r < 40; r++) {
    const half = 3 + Math.floor((r - 18) / 6);
    for (let c = cx - half; c <= cx + half; c++) set(r, c, 'c');
  }
  for (let r = 34; r < 40; r++) for (let c = cx - 1; c <= cx + 1; c++) set(r, c, 'b'); // 문
  disc(26, cx, 1, 'n'); // 창
  for (let k = 0; k < 5; k++) for (let c = cx - 1 - k; c <= cx + 1 + k; c++) set(14 + k, c, 'r'); // 지붕
  // 날개 네 개(대각선 X), 가운데 축
  for (let k = 2; k < 13; k++) for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    for (let w = 0; w < 3; w++) set(16 + dr * k, cx + dc * k + (dc > 0 ? w : -w) * (k > 4 ? 1 : 0), k > 4 ? 'w' : 'b');
  }
  disc(16, cx, 1, 'n');
  // 오른쪽 작은 집
  for (let r = 34; r < 40; r++) for (let c = 34; c <= 42; c++) set(r, c, 'w');
  for (let k = 0; k < 5; k++) for (let c = 34 + k - 1; c <= 42 - k + 1; c++) set(33 - k, c, 'o');
  for (let r = 36; r < 40; r++) { set(r, 37, 'b'); set(r, 38, 'b'); }
  set(35, 40, 'n'); set(35, 41, 'n');
  return g.map(row => row.join(''));
}
