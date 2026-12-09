// 판 규칙. 화면과 무관하다(노드에서 테스트한다).
// 규칙 세 가지: stack(아래에서 위로 쌓기) · spread(씨앗에서 번지기) · edge(가장자리에서 안쪽으로)
// 큰 판(120×120)을 위해 "지금 놓을 수 있는 칸"을 색별 목록으로 들고 다닌다(칸을 채울 때 이웃만 다시 본다).
export const RULE_IDS = ['stack', 'spread', 'edge'];

function priorityKey(rule, w, h, seed, i) {
  const r = Math.floor(i / w), c = i % w;
  if (rule === 'stack') return (h - 1 - r) * 100000 + c;
  if (rule === 'spread') {
    const sr = Math.floor(seed / w), sc = seed % w;
    return (Math.abs(r - sr) + Math.abs(c - sc)) * 100000 + i;
  }
  return Math.min(r, c, h - 1 - r, w - 1 - c) * 100000 + i;
}

export function makeBoard(pic, rule) {
  const h = pic.rows.length, w = pic.rows[0].length;
  const cells = [...pic.rows.join('')];
  const seed = rule !== 'spread' ? -1
    : pic.seed ? pic.seed[0] * w + pic.seed[1] : Math.floor(h / 2) * w + Math.floor(w / 2);
  const order = [...cells.keys()].sort(
    (a, b) => priorityKey(rule, w, h, seed, a) - priorityKey(rule, w, h, seed, b));
  const prio = new Int32Array(cells.length);
  order.forEach((i, k) => { prio[i] = k; });
  return { w, h, cells, rule, seed, prio, colors: [...new Set(cells)] };
}

// 지금 이 칸에 조각을 놓을 수 있는가
export function canPlace(b, filled, i) {
  if (filled[i]) return false;
  const r = Math.floor(i / b.w), c = i % b.w;
  if (b.rule === 'stack') return r === b.h - 1 || filled[i + b.w] === 1;
  const adj = (r > 0 && filled[i - b.w]) || (r < b.h - 1 && filled[i + b.w])
    || (c > 0 && filled[i - 1]) || (c < b.w - 1 && filled[i + 1]);
  if (b.rule === 'spread') return !!adj;
  return r === 0 || c === 0 || r === b.h - 1 || c === b.w - 1 || !!adj;
}

function addAvail(b, s, i) {
  s.inAvail[i] = 1;
  s.avail[b.cells[i]].push(i);
}

function fill(b, s, i) {
  s.filled[i] = 1; s.nFilled++; s.inAvail[i] = 0;
  const list = s.avail[b.cells[i]], k = list.indexOf(i);
  list[k] = list[list.length - 1]; list.pop();
  const r = Math.floor(i / b.w), c = i % b.w, near = [];
  if (r > 0) near.push(i - b.w);
  if (b.rule !== 'stack') {
    if (r < b.h - 1) near.push(i + b.w);
    if (c > 0) near.push(i - 1);
    if (c < b.w - 1) near.push(i + 1);
  }
  for (const j of near) if (!s.inAvail[j] && canPlace(b, s.filled, j)) addAvail(b, s, j);
}

function nextCell(b, s, color) {
  let best = -1;
  for (const i of s.avail[color]) if (best < 0 || b.prio[i] < b.prio[best]) best = i;
  return best;
}

// 번지기의 씨앗 칸은 처음부터 채워져 있다(상자에 들어 있지 않다)
export function newState(b, cols, nSlots) {
  const n = b.cells.length;
  const s = {
    filled: new Uint8Array(n), inAvail: new Uint8Array(n), avail: {}, nFilled: 0,
    slots: new Array(nSlots).fill(null), ptr: cols.map(() => 0), cols, nextId: 1,
  };
  for (const c of b.colors) s.avail[c] = [];
  if (b.seed >= 0) { s.filled[b.seed] = 1; s.nFilled = 1; }
  for (let i = 0; i < n; i++) if (canPlace(b, s.filled, i)) addAvail(b, s, i);
  return s;
}

export function cloneState(s) {
  const avail = {};
  for (const c in s.avail) avail[c] = s.avail[c].slice();
  return {
    filled: s.filled.slice(), inAvail: s.inAvail.slice(), avail, nFilled: s.nFilled,
    slots: s.slots.map(x => (x ? { ...x } : null)), ptr: s.ptr.slice(),
    cols: s.cols, nextId: s.nextId,
  };
}

// 작업 칸의 상자들이 한 조각씩 돌아가며 놓는다. 먼저 들어온 상자가 먼저.
function resolve(b, s) {
  const events = [];
  let progress = true;
  while (progress) {
    progress = false;
    const active = s.slots.filter(x => x && x.left > 0).sort((x, y) => x.id - y.id);
    for (const slot of active) {
      const i = nextCell(b, s, slot.color);
      if (i < 0) continue;
      fill(b, s, i); slot.left--;
      events.push({ slot: s.slots.indexOf(slot), color: slot.color, cell: i });
      progress = true;
    }
  }
  for (let k = 0; k < s.slots.length; k++) {
    if (s.slots[k] && s.slots[k].left === 0) s.slots[k] = null;
  }
  return events;
}

// 생성기용: 상자 없이 한 색을 n개까지 놓아 본다. 실제로 놓인 수를 돌려준다.
export function placeDirect(b, s, color, n) {
  let placed = 0;
  for (; placed < n; placed++) {
    const i = nextCell(b, s, color);
    if (i < 0) break;
    fill(b, s, i);
  }
  return placed;
}

export function canTap(s, col) {
  return s.ptr[col] < s.cols[col].length && s.slots.includes(null);
}

// 상자 하나를 작업 칸으로 보낸다. 놓인 조각 목록을 돌려준다.
export function tap(b, s, col) {
  if (!canTap(s, col)) return null;
  const box = s.cols[col][s.ptr[col]++];
  const k = s.slots.indexOf(null);
  s.slots[k] = { id: s.nextId++, color: box.color, left: box.n, total: box.n };
  const events = resolve(b, s);
  events.tapSlot = k;
  return events;
}

// 연쇄 점수: 이번에 누른 상자 덕에 작업 칸에서 기다리던 상자가 함께 놓이면 배수가 붙는다.
// 배수 = 1 + 함께 움직인 기다리던 상자 수. 점수 = 놓인 조각 수 × 10 × 배수.
export function scoreOf(events) {
  const waiting = new Set(events.filter(e => e.slot !== events.tapSlot).map(e => e.slot));
  const mult = 1 + waiting.size;
  return { pieces: events.length, mult, points: events.length * 10 * mult };
}

export function status(b, s) {
  if (s.nFilled === b.cells.length) return 'win';
  if (!s.slots.includes(null)) return 'fail';
  return 'play';
}

// 지금 놓을 수 있는 칸을 색별로 센다
export function frontier(b, s) {
  const counts = {}, cells = [];
  for (const c in s.avail) {
    if (!s.avail[c].length) continue;
    counts[c] = s.avail[c].length;
    cells.push(...s.avail[c]);
  }
  return { counts, cells };
}
