// 판 규칙 v2 — 꽉 찬 그림을 바깥부터 치운다. 화면과 무관하다(노드에서 테스트한다).
// 시간은 "바퀴"로 흐른다: 한 바퀴에 작업 칸의 통마다 블럭 하나씩. 화면은 바퀴를 일정한 박자로 돌린다.
// 무작위는 없다. 바퀴가 다 돌 때까지 기다렸다 누르면 언제나 같은 결과가 나온다(풀이 검증의 기준).
export const EMPTY = '.';
export const KEY = 1, GEM = 2;
// 병사 상자의 색 글자. 병사는 블럭을 나르지 않고 거미줄을 한 바퀴에 한 칸씩 걷는다.
export const SOLDIER = '!';

// rows: 글자 하나가 한 칸의 색, '.'은 처음부터 빈 칸. 통은 아래 가운데에서 가까운 블럭부터 가져간다.
export function makeBoard(rows) {
  const h = rows.length, w = rows[0].length;
  const cells = [...rows.join('')].map(ch => (ch === EMPTY ? null : ch));
  const dist = i => (h + 2 - Math.floor(i / w)) ** 2 + (i % w - (w - 1) / 2) ** 2;
  const order = [...cells.keys()].sort((a, b) => dist(a) - dist(b) || a - b);
  const prio = new Int32Array(cells.length);
  order.forEach((i, k) => { prio[i] = k; });
  return { w, h, cells, prio, colors: [...new Set(cells.filter(Boolean))], total: cells.filter(Boolean).length };
}

function near(b, i) {
  const r = Math.floor(i / b.w), c = i % b.w, out = [];
  if (r > 0) out.push(i - b.w);
  if (r < b.h - 1) out.push(i + b.w);
  if (c > 0) out.push(i - 1);
  if (c < b.w - 1) out.push(i + 1);
  return out;
}

// 빈 곳(그림 밖·치운 자리)에 닿은 칸인가
function isOpen(b, gone, i) {
  const r = Math.floor(i / b.w), c = i % b.w;
  if (r === 0 || c === 0 || r === b.h - 1 || c === b.w - 1) return true;
  return near(b, i).some(j => gone[j]);
}

// lv = { board, cols: [[상자…]…], nSlots, special: 칸별 KEY·GEM, web: { cells: [칸…] } | 없음 }
// 상자 = { id, kind: 'box'|'lock', color(병사 상자는 SOLDIER), n, hidden, grp(모음 묶음 번호), mark(묶음의 ◎ 상자), pair }
// 열쇠(KEY): 그림 속 블럭 하나에 든다. 일꾼이 그 블럭을 나르면 가장 앞 자물쇠가 열린다.
// 거미: web.cells를 덮는다. 덮인 칸은 일꾼이 못 나른다. 병사가 칸 수만큼 걷어 내면(s.web = 남은 수 0) 드러난다.
// 병사는 길이 닿은 거미줄 칸만 걷는다(2026-12-09 사용자 "조각 블럭이 없어지고 길이 생겨야만 공격이 가능해"):
//   바깥·치운 자리·이미 걷은 거미줄 칸에 닿은 칸 = avail[SOLDIER]. 걷은 칸의 블럭은 남아 있고 색은 다 걷힐 때까지 가린다.
const covered = (lv, s, i) => s.web > 0 && lv.webSet[i];

export function newState(lv) {
  const b = lv.board, n = b.cells.length;
  if (lv.web && !lv.webSet) { lv.webSet = new Uint8Array(n); for (const i of lv.web.cells) lv.webSet[i] = 1; }
  const s = {
    gone: new Uint8Array(n), inAvail: new Uint8Array(n), exposedBy: new Int32Array(n).fill(-1), avail: { [SOLDIER]: [] },
    nGone: 0, slots: new Array(lv.nSlots).fill(null), cols: lv.cols.map(col => col.slice()),
    seq: 0, score: 0, coins: 0, maxMult: 1, taps: 0, web: lv.web ? lv.web.cells.length : 0,
    bit: new Uint8Array(n), // bit = 1: 병사가 닿을 수 있게 된(avail[SOLDIER]에 들어간 적 있는) 거미줄 칸
  };
  for (const c of b.colors) s.avail[c] = [];
  for (let i = 0; i < n; i++) if (!b.cells[i]) s.gone[i] = 1;
  for (let i = 0; i < n; i++) {
    if (s.gone[i] || !isOpen(b, s.gone, i)) continue;
    if (covered(lv, s, i)) { s.bit[i] = 1; s.avail[SOLDIER].push(i); } else { s.inAvail[i] = 1; s.avail[b.cells[i]].push(i); }
  }
  return s;
}

// 이 통이 지금 일할 수 있는가(병사 = 길이 닿은 거미줄 칸이 있는가, 일꾼 = 드러난 같은 색 블럭이 있는가)
export const canWork = (s, t) => !!t && t.left > 0 && s.avail[t.color].length > 0;

export function cloneState(s) {
  const avail = {};
  for (const c in s.avail) avail[c] = s.avail[c].slice();
  return {
    ...s, gone: s.gone.slice(), bit: s.bit.slice(), inAvail: s.inAvail.slice(), exposedBy: s.exposedBy.slice(), avail,
    slots: s.slots.map(t => (t ? { ...t } : null)), cols: s.cols.map(col => col.slice()),
  };
}

function remove(lv, s, i, idx) {
  const b = lv.board;
  s.gone[i] = 1; s.nGone++; s.inAvail[i] = 0;
  const list = s.avail[b.cells[i]], k = list.indexOf(i);
  list[k] = list[list.length - 1]; list.pop();
  for (const j of near(b, i)) {
    if (s.gone[j] || s.inAvail[j]) continue;
    if (covered(lv, s, j)) { reachWeb(s, j); continue; }
    s.inAvail[j] = 1; s.exposedBy[j] = idx; s.avail[b.cells[j]].push(j);
  }
}

// 거미줄 칸에 길이 닿았다 → 병사가 걷을 수 있다
function reachWeb(s, j) { if (!s.bit[j]) { s.bit[j] = 1; s.avail[SOLDIER].push(j); } }

function nextCell(b, s, color) {
  let best = -1;
  for (const i of s.avail[color]) if (best < 0 || b.prio[i] < b.prio[best]) best = i;
  return best;
}

// 생성기용: 통 없이 한 색을 n개까지 치워 본다. 실제로 치운 수를 돌려준다.
export function takeDirect(lv, s, color, n, cells) {
  let took = 0;
  for (; took < n; took++) {
    const i = nextCell(lv.board, s, color);
    if (i < 0) break;
    remove(lv, s, i, s.seq++);
    if (cells) cells.push(i);
  }
  return took;
}

const freeSlots = s => s.slots.filter(t => !t).length;
const mateCol = (s, c, pair) => s.cols.findIndex((col, k) => k !== c && col[0] && col[0].pair === pair);

// 맨 앞 상자를 누를 수 있는가. 짝 상자는 둘 다 앞줄에 있고 작업 칸 2개가 비어 있어야 한다.
// 모으는 상자(◎)는 같은 묶음의 다른 상자가 줄에 남아 있으면 누를 수 없다(「먼저」 상자를 모두 올린 뒤에야).
const groupWaiting = (s, x) => s.cols.some(col => col.some(y => y !== x && y.grp === x.grp));
const groupSlots = (s, grp) => s.slots.map((t, k) => (t && t.grp === grp ? k : -1)).filter(k => k >= 0);

export function canTap(s, c) {
  const x = s.cols[c] && s.cols[c][0];
  if (!x || x.kind !== 'box') return false;
  if (x.mark) return !groupWaiting(s, x) && (groupSlots(s, x.grp).length > 0 || freeSlots(s) >= 1);
  if (!x.pair) return freeSlots(s) >= 1;
  return freeSlots(s) >= 2 && mateCol(s, c, x.pair) >= 0;
}

// 왜 못 누르는지: 'group' = 같은 묶음의 「먼저」 상자가 아직 줄에 있다
export const blockedByGroup = (s, c) => { const x = s.cols[c] && s.cols[c][0]; return !!(x && x.mark && groupWaiting(s, x)); };

// ◎ 상자가 작업 칸에 있는 같은 묶음 상자들과 한 칸으로 합쳐진다(새 칸을 쓰지 않는다).
function mergeInto(s, x, same) {
  const host = same[0], t = s.slots[host], from = same.slice(1);
  for (const k of from) { t.left += s.slots[k].left; s.slots[k] = null; }
  t.left += x.n; t.grp = 0;
  return { type: 'merge', color: x.color, into: host, from, left: t.left };
}

// 열쇠 블럭을 나르면 가장 앞에 있는 자물쇠 하나가 풀린다(같으면 왼쪽 줄부터).
function openLock(s) {
  let best = null;
  s.cols.forEach((col, c) => col.forEach((x, d) => {
    if (x.kind === 'lock' && (!best || d < best.d)) best = { c, d, id: x.id };
  }));
  if (!best) return null;
  s.cols[best.c].splice(best.d, 1);
  return { type: 'unlock', col: best.c, id: best.id, depth: best.d };
}

// 상자를 작업 칸으로 보낸다. 화면에 알릴 일(enter·merge)을 돌려준다. 못 누르면 null.
export function tap(lv, s, c) {
  if (!canTap(s, c)) return null;
  const first = s.cols[c].shift(), group = [[first, c]];
  s.taps++;
  if (first.mark) { const same = groupSlots(s, first.grp); if (same.length) return [mergeInto(s, first, same)]; }
  if (first.pair) { const k = mateCol(s, c, first.pair); group.push([s.cols[k].shift(), k]); }
  const out = [];
  for (const [x, col] of group) {
    const k = s.slots.indexOf(null);
    s.slots[k] = { id: x.id, color: x.color, left: x.n, grp: x.mark ? 0 : x.grp || 0, pair: x.pair || 0 };
    out.push({ type: 'enter', slot: k, col, id: x.id, color: x.color });
  }
  return out;
}

// 다 나른 통은 작업 칸을 비운다. 짝은 둘 다 끝나야 함께 비운다.
function leave(s) {
  const out = [];
  s.slots.forEach((t, k) => {
    if (!t || t.left > 0) return;
    const mate = t.pair && s.slots.find(x => x && x !== t && x.pair === t.pair);
    if (!mate || mate.left === 0) out.push(k);
  });
  for (const k of out) s.slots[k] = null;
  return out.length ? [{ type: 'leave', slots: out }] : [];
}

// 병사 한 마리가 길이 닿은 거미줄 칸 하나를 걷는다(아래 가운데에 가까운 칸부터). 걷은 칸 옆 거미줄 칸으로 길이 이어진다.
// 다 걷히면 덮였던 칸 중 바깥·치운 자리에 닿은 칸이 드러난다.
function bite(lv, s, t, k) {
  const b = lv.board, i = nextCell(b, s, SOLDIER), list = s.avail[SOLDIER];
  list.splice(list.indexOf(i), 1);
  s.web--; t.left--;
  for (const j of near(b, i)) if (lv.webSet[j] && !s.gone[j]) reachWeb(s, j);
  const ev = { type: 'bite', slot: k, tub: t.id, cell: i, left: s.web, idx: s.seq++ };
  if (s.web > 0) return [ev];
  list.length = 0;
  for (const c of lv.web.cells) {
    if (s.gone[c] || s.inAvail[c] || !isOpen(b, s.gone, c)) continue;
    s.inAvail[c] = 1; s.exposedBy[c] = ev.idx; s.avail[b.cells[c]].push(c);
  }
  for (const u of s.slots) if (u && u.color === SOLDIER) u.left = 0; // 남은 병사는 할 일이 없다
  return [ev, { type: 'unweb' }];
}

// 한 바퀴: 통마다 블럭 하나. 점수는 블럭당 「이번 바퀴에 함께 일한 통 수」(2026-12-11 사용자 "점수가 너비 영역을 넘어가겠어" → 10배였던 것을 1배로).
export function step(lv, s) {
  const b = lv.board, takes = [], out = [];
  s.slots.forEach((t, k) => {
    if (!t || t.left === 0) return;
    if (t.color === SOLDIER) { if (s.avail[SOLDIER].length) out.push(...bite(lv, s, t, k)); else if (!s.web) t.left = 0; return; } // 길이 안 닿았으면 기다린다
    const i = nextCell(b, s, t.color);
    if (i < 0) return;
    const ev = { type: 'take', slot: k, tub: t.id, color: t.color, cell: i, idx: s.seq, dep: s.exposedBy[i], special: lv.special[i] };
    remove(lv, s, i, s.seq++); t.left--;
    takes.push(ev);
  });
  for (const ev of takes) {
    ev.mult = takes.length; s.score += takes.length; out.push(ev);
    if (ev.special === GEM) s.coins += 5;
    if (ev.special === KEY) { const u = openLock(s); if (u) out.push({ ...u, cell: ev.cell }); } // cell = 열쇠 블럭(화면 연출용)
  }
  s.maxMult = Math.max(s.maxMult, takes.length);
  out.push(...leave(s));
  return out;
}

// 더 움직일 통이 없을 때까지 돌린다(기다렸다 누르는 플레이)
export function settle(lv, s) {
  const all = [];
  for (;;) {
    const evs = step(lv, s);
    all.push(...evs);
    if (!evs.some(e => e.type === 'take' || e.type === 'bite')) return all;
  }
}

export const canMove = s => s.slots.some(t => canWork(s, t));

export function status(lv, s) {
  if (s.nGone === lv.board.total) return 'win';
  if (canMove(s) || s.cols.some((_, c) => canTap(s, c))) return 'play';
  return 'fail';
}

// 도구: 그 판 동안 작업 칸 하나 더
export function addSlot(s) { s.slots.push(null); }
