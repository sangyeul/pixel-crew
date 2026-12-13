// 일꾼의 길 찾기: 일꾼은 블럭 위로 못 다닌다. 그림 바깥 한 칸 둘레와 치워진 자리로만 걷는다.
// 격자는 그림에 둘레 한 칸을 더한 (w+2)×(h+2). 출발선은 아래쪽 둘레(집과 작업 칸이 있는 쪽).
const DIRS = [[0, -1], [1, 0], [-1, 0], [0, 1]];

// 아래 둘레에서 퍼져 나가며 칸마다 "어느 칸에서 왔는지"를 적는다. -2 = 못 가는 칸, -1 = 출발선.
export function makeField(b, gone) {
  const W = b.w + 2, H = b.h + 2, par = new Int32Array(W * H).fill(-2), q = [];
  const free = (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1 || gone[(y - 1) * b.w + x - 1] === 1;
  for (let x = 0; x < W; x++) { par[(H - 1) * W + x] = -1; q.push((H - 1) * W + x); }
  for (let k = 0; k < q.length; k++) {
    const n = q[k], x = n % W, y = (n - x) / W;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, m = ny * W + nx;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || par[m] !== -2 || !free(nx, ny)) continue;
      par[m] = n; q.push(m);
    }
  }
  return par;
}

// 목표 칸에서 출발선까지의 길. [열, 줄] 목록(둘레는 -1 또는 w·h), 출발선 쪽이 먼저. 길이 없으면 null.
export function route(b, par, cell) {
  const W = b.w + 2, out = [];
  let n = (Math.floor(cell / b.w) + 1) * W + (cell % b.w) + 1;
  if (par[n] === -2) return null;
  for (; n !== -1; n = par[n]) out.push([n % W - 1, Math.floor(n / W) - 1]);
  return out.reverse();
}

// 꺾은선 위의 위치. line = { pts: [[x, y]…], cum: [누적 길이…], len }
export function polyline(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}
export function pointAt(line, k) {
  const d = Math.max(0, Math.min(1, k)) * line.len;
  let i = 1;
  while (i < line.cum.length - 1 && line.cum[i] < d) i++;
  const a = line.pts[i - 1], b = line.pts[i] || a, seg = line.cum[i] - line.cum[i - 1] || 1, t = (d - line.cum[i - 1]) / seg;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
