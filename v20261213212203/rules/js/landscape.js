// 120×120 그림 「호숫가 마을」 — 도형을 코드로 찍어 만든다(직접 그린 그림, 외부 그림 없음).
const W = 120, H = 120;

function rand(seed) {
  let a = seed;
  return () => ((a = (a * 1103515245 + 12345) % 2147483648) / 2147483648);
}

export function drawLandscape() {
  const g = Array.from({ length: H }, () => new Array(W).fill('s'));
  const set = (r, c, ch) => { if (r >= 0 && r < H && c >= 0 && c < W) g[r][c] = ch; };
  const disc = (cr, cc, rad, ch) => {
    for (let r = cr - rad; r <= cr + rad; r++) for (let c = cc - rad; c <= cc + rad; c++) {
      if ((r - cr) ** 2 + (c - cc) ** 2 <= rad * rad) set(r, c, ch);
    }
  };
  // 하늘: 위는 짙게, 지평선 쪽은 옅게
  for (let r = 0; r < 62; r++) g[r].fill(r < 20 ? 'S' : r < 42 ? 's' : 'l');
  // 해와 노을빛 테두리
  disc(17, 96, 12, 'o'); disc(17, 96, 9, 'y');
  // 구름
  for (const [r, c] of [[14, 20], [11, 28], [15, 36], [30, 54], [27, 61], [31, 68]]) disc(r, c, 6, 'w');
  // 먼 산(눈 덮인 봉우리)과 가까운 산
  const ridge = (peaks, base, ch, snow) => {
    for (let c = 0; c < W; c++) {
      let top = base;
      for (const [pc, ph, slope] of peaks) top = Math.min(top, base - ph + Math.abs(c - pc) / slope);
      for (let r = Math.max(0, Math.floor(top)); r < base; r++) set(r, c, snow && r < top + 5 ? 'w' : ch);
    }
  };
  ridge([[22, 30, 1.1], [58, 36, 1.2], [104, 26, 1.0]], 64, 'm', true);
  ridge([[8, 14, 1.6], [44, 16, 1.8], [82, 18, 1.7], [116, 12, 1.5]], 68, 'n', false);
  // 풀밭
  for (let r = 64; r < H; r++) for (let c = 0; c < W; c++) if (g[r][c] === 's' || g[r][c] === 'l') g[r][c] = r < 76 ? 'g' : 'L';
  for (let r = 66; r < 76; r++) for (let c = 0; c < W; c++) if (g[r][c] === 'n' || g[r][c] === 'm') g[r][c] = g[r][c];
  // 호수와 물결
  for (let r = 74; r < 104; r++) for (let c = 4; c < 78; c++) {
    if (((r - 89) / 15) ** 2 + ((c - 41) / 37) ** 2 <= 1) g[r][c] = 'B';
  }
  for (const [r, c, len] of [[80, 22, 9], [85, 44, 12], [91, 16, 8], [96, 50, 10], [88, 62, 6]]) {
    for (let k = 0; k < len; k++) set(r, c + k, 'l');
  }
  // 나무(짙은 초록 세모 + 갈색 줄기)
  const tree = (r, c, size) => {
    for (let k = 0; k < size; k++) for (let d = -Math.floor(k / 1.6); d <= Math.floor(k / 1.6); d++) set(r + k, c + d, 'G');
    for (let k = 0; k < 4; k++) { set(r + size + k, c, 'b'); set(r + size + k, c + 1, 'b'); }
  };
  for (const [r, c, s] of [[60, 6, 12], [63, 14, 10], [58, 70, 13], [62, 79, 10], [66, 112, 9], [92, 82, 11], [96, 112, 10]]) tree(r, c, s);
  // 집: 크림 벽, 빨간 지붕, 갈색 문, 남색 창
  for (let r = 84; r < 104; r++) for (let c = 86; c < 110; c++) set(r, c, 'c');
  for (let k = 0; k < 14; k++) for (let c = 98 - k - 2; c <= 98 + k + 1; c++) set(70 + k, c, 'r');
  for (let r = 92; r < 104; r++) for (let c = 95; c < 101; c++) set(r, c, 'b');
  for (const cc of [88, 103]) for (let r = 88; r < 94; r++) for (let c = cc; c < cc + 5; c++) set(r, c, 'n');
  // 길과 꽃
  for (let r = 104; r < H; r++) for (let c = 94 - (r - 104); c < 102 - (r - 104) / 2; c++) set(r, c, 'c');
  const rnd = rand(7);
  for (let k = 0; k < 140; k++) {
    const r = 100 + Math.floor(rnd() * 20), c = Math.floor(rnd() * W);
    if (g[r][c] === 'L') set(r, c, rnd() < 0.5 ? 'p' : 'y');
  }
  return g.map(row => row.join(''));
}
