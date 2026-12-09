// 판 생성기와 풀이 검증기(v2). 풀이가 확인된 판만 내보낸다.
// 풀이 기준: 상자 하나를 누르고 일꾼이 다 나를 때까지 기다린 뒤 다음을 누르는 플레이(도구 없이).
import { makeBoard, newState, cloneState, tap, canTap, settle, status, takeDirect, KEY, GEM, SOLDIER } from './core.js';
import { rng } from '../../rules/js/gen.js';
import { PICS } from './pics.js';

// 작업 칸 hold+1개로 실제로 한 판을 해 보며 상자 순서를 만든다(이 순서대로, 다 나를 때까지 기다렸다 누르면 반드시 끝난다).
// hold = 이 설계 풀이에서 "아직 다 못 나르고 기다리는 통"을 몇 개까지 두는가. 0이면 모든 상자가 넣자마자 다 나른다(쉬움).
// hold가 크면 숫자가 큰 상자가 작업 칸에 오래 남아, 순서를 틀리면 칸이 모자란다(어려움).
// 마지막 남은 한 칸에 넣는 상자는 지금 바로 다 나를 수 있는 만큼만 담아, 설계 풀이가 막히지 않게 한다.
// block = 아직 막힌 색의 상자를 섞어 넣는 비율. 그 상자는 작업 칸에 들어가 길이 열릴 때까지 칸만 차지한다(푸드헌트의 테두리 상자처럼).
// web = 거미가 덮는 칸들. 병사 상자는 거미줄 칸 수를 2~3상자로 나눠, 길이 거미줄에 닿은 뒤 드러난 색이 없을 때나 가끔 끼워 넣는다.
function buildSequence(board, rand, hold = 0, sizeK = 1, block = 0, web = null) {
  const lv = { board, cols: [[]], nSlots: hold + 1, special: new Uint8Array(board.cells.length), web }, s = newState(lv);
  const scale = Math.max(1, Math.sqrt(board.total / 300)) * sizeK, boxes = [], unboxed = { [SOLDIER]: web ? web.cells.length : 0 };
  for (const c of board.cells) if (c) unboxed[c] = (unboxed[c] || 0) + 1;
  let last = null;
  while (s.nGone < board.total) {
    const open = board.colors.filter(c => s.avail[c].length && unboxed[c] > 0);
    const shut = board.colors.filter(c => !s.avail[c].length && unboxed[c] > 0);
    const army = unboxed[SOLDIER] > 0 && s.avail[SOLDIER].length > 0 && (!open.length || rand() < 0.12); // 병사는 길이 닿은 뒤에만
    const park = !army && block > 0 && shut.length > 0 && s.slots.filter(t => !t).length >= 2 && rand() < block;
    const pool = army ? [SOLDIER] : park ? shut : open.length > 1 ? open.filter(c => c !== last) : open;
    const color = pool[Math.floor(rand() * pool.length)];
    const rest = unboxed[color], whole = web ? web.cells.length : 0;
    let n = Math.min(rest, color === SOLDIER ? Math.max(3, Math.round(whole * (0.3 + rand() * 0.25))) : Math.round((6 + rand() * 14) * scale));
    if (color === SOLDIER && rest - n < 3) n = rest; // 병사 1~2마리짜리 자투리 상자는 만들지 않는다
    if (!park && color !== SOLDIER && s.slots.filter(t => !t).length === 1) n = takeDirect(lv, cloneState(s), color, n);
    const box = { id: boxes.length + 1, kind: 'box', color, n, cells: [] };
    boxes.push(box); unboxed[color] -= n; last = color;
    s.cols[0].push(box); tap(lv, s, 0);
    for (const ev of settle(lv, s)) if (ev.type === 'take') boxes[ev.tub - 1].cells.push(ev.cell);
    if (boxes.length > 4 * board.total) throw new Error('상자 순서를 만들지 못했다');
  }
  return boxes;
}

// 같은 색 상자 둘을 하나로 합친다 → 앞 상자가 작업 칸에서 기다려야 하는 상황이 생긴다
function joinSome(boxes, rand, p) {
  const out = boxes.map(x => ({ ...x }));
  for (let i = 0; i < out.length; i++) {
    if (rand() >= p) continue;
    for (let j = i + 2; j < Math.min(out.length, i + 6); j++) {
      if (out[j].color !== out[i].color || out[i].color === SOLDIER) continue;
      out[i].n += out[j].n; out[i].cells = out[i].cells.concat(out[j].cells); out.splice(j, 1);
      break;
    }
  }
  return out;
}

// 모으는 상자: 큰 상자 하나를 같은 색 셋으로 쪼갠다. 앞의 둘은 「먼저」 상자, 마지막이 ◎ 상자다.
// ◎ 상자는 「먼저」 둘을 올린 뒤에만 누를 수 있고, 작업 칸에 남아 있는 「먼저」 상자와 한 칸으로 합쳐진다.
// 가장 큰 상자들에서 고른다 — 오래 일할수록 합쳐서 비는 칸의 값어치가 크다.
function addMarks(boxes, rand, count) {
  for (let k = 0; k < count; k++) {
    const idx = boxes.map((x, i) => i).filter(i => boxes[i].n >= 9 && !boxes[i].grp && boxes[i].color !== SOLDIER).sort((a, b) => boxes[b].n - boxes[a].n).slice(0, 3);
    if (!idx.length) return;
    const i = idx[Math.floor(rand() * idx.length)], x = boxes[i], a = Math.floor(x.n / 3);
    const part = (from, n, mark) => ({ kind: 'box', color: x.color, n, cells: x.cells.slice(from, from + n), grp: k + 1, mark });
    boxes.splice(i, 1, part(0, a, false), part(a, a, false), part(2 * a, x.n - 2 * a, true));
  }
}

// 앞을 막는 모음: 처음에는 막혀 있는 색의 큰 상자를 셋으로 쪼개 세 줄의 맨 앞에 세운다(마지막이 ◎).
// 「먼저」 둘이 작업 칸에서 기다리는 동안 ◎를 올려 합치면 3칸 대신 1칸만 쓴다 → 모으기의 쓸모가 바로 보인다.
function takeFrontMark(boxes, board) {
  const open = newState({ board, cols: [[]], nSlots: 1, special: [] }).avail;
  const idx = boxes.map((x, i) => i).filter(i => boxes[i].color !== SOLDIER && !open[boxes[i].color].length && boxes[i].n >= 9 && !boxes[i].grp);
  if (!idx.length) return [];
  const i = idx.sort((a, b) => boxes[b].n - boxes[a].n)[0], x = boxes[i], a = Math.floor(x.n / 3);
  boxes.splice(i, 1);
  return [[a, false], [a, false], [x.n - 2 * a, true]].map(([n, mark]) => ({ kind: 'box', color: x.color, n, cells: [], grp: 9, mark }));
}

// 이어진 짝: 순서가 붙어 있고 색이 다른 두 상자
function addPairs(boxes, rand, count) {
  for (let k = 1; k <= count; k++) {
    const idx = [];
    for (let i = 2; i < boxes.length - 1; i++) {
      const a = boxes[i], b = boxes[i + 1];
      if (a.color !== b.color && !a.grp && !b.grp && !a.pair && !b.pair && a.color !== SOLDIER && b.color !== SOLDIER) idx.push(i);
    }
    if (!idx.length) return;
    const i = idx[Math.floor(rand() * idx.length)];
    boxes[i].pair = k; boxes[i + 1].pair = k;
  }
}

// 짝을 처음 보는 판: 첫 짝 둘을 서로 다른 두 줄의 맨 앞에 세운다 → 하나를 누르면 둘이 함께 들어가는 것을 바로 본다
function pairToFront(cols) {
  const at = cols.map((col, c) => [c, col.findIndex(x => x.pair === 1)]).filter(([, d]) => d >= 0);
  if (at.length !== 2) return;
  for (const [c, d] of at) cols[c].unshift(cols[c].splice(d, 1)[0]);
}

// 짝은 바로 옆 줄에만 둔다(1·2, 2·3, 3·4줄. 줄은 바뀌지 않으므로 늘 옆 줄이다).
// 2026-12-09 사용자: 같은 행일 수도 있지만 보통은 다른 행이다 — 난이도가 여기서 생긴다. 보이는 3행 밖(4행 이후)의 공격블럭과
// 이어지면 선만 보이고 색·숫자는 그 줄이 올라와야 안다. 둘 다 맨 앞에 와야 누를 수 있으므로, 깊이 차이만큼 한쪽 줄이 막힌다.
// 깊이 차이: 0(같은 행) 1/6 · 1~3행 5/6. 어느 쪽이 깊은지는 무작위.
const PAIR_GAP = [0, 1, 1, 2, 2, 3];
function adjoinPairs(cols, rand) {
  const pairs = [...new Set(cols.flat().map(x => x.pair).filter(Boolean))];
  for (const k of pairs) {
    const at = cols.map((col, c) => [c, col.findIndex(x => x.pair === k)]).filter(([, d]) => d >= 0);
    if (at.length !== 2) continue;
    const [[ca, da], [cb]] = at, nb = Math.abs(cb - ca) === 1 ? cb : ca + 1 < cols.length ? ca + 1 : ca - 1;
    const a = cols[ca].splice(da, 1)[0], b = cols[cb].splice(cols[cb].findIndex(x => x.pair === k), 1)[0];
    const base = Math.min(da, cols[ca].length, cols[nb].length), gap = PAIR_GAP[Math.floor(rand() * PAIR_GAP.length)];
    const deepA = rand() < 0.5;
    cols[ca].splice(Math.min(cols[ca].length, base + (deepA ? gap : 0)), 0, a);
    cols[nb].splice(Math.min(cols[nb].length, base + (deepA ? 0 : gap)), 0, b);
  }
}

// 거미를 처음 보는 판: 첫 병사 상자를 그 줄 맨 앞에 세운다 → 누르자마자 병사가 거미줄을 걷는 것을 본다
function soldierToFront(cols) {
  const c = cols.findIndex(col => col.some(x => x.color === SOLDIER));
  if (c < 0) return;
  const d = cols[c].findIndex(x => x.color === SOLDIER);
  cols[c].unshift(cols[c].splice(d, 1)[0]);
}

// 거미 자리: 그림 안쪽(빈 칸 없음)의 네모. 크기는 그림 크기에 맞춰 3~8칸(50칸 그림에서 한눈에 보이게).
// 안쪽 거미는 둘레 블럭을 치워 길을 내야 병사가 닿는다. edge = 거미를 처음 보는 판: 그림 아래 가장자리에 붙여 처음부터 닿게 한다.
function pickWeb(board, rand, edge = false) {
  const side = Math.max(3, Math.min(8, Math.round(Math.sqrt(board.total) / 5)));
  for (let t = 0; t < 300; t++) {
    const r0 = edge ? board.h - side : 1 + Math.floor(rand() * (board.h - side - 1)), c0 = 1 + Math.floor(rand() * (board.w - side - 1)), cells = [];
    for (let r = r0; r < r0 + side; r++) for (let c = c0; c < c0 + side; c++) cells.push(r * board.w + c);
    if (cells.every(i => board.cells[i])) return { cells };
  }
  return null;
}

// 순서를 지키며 줄로 나눈다. 짝의 둘째는 첫째와 다른 줄에 둔다.
function deal(boxes, rand, nCols) {
  const cols = Array.from({ length: nCols }, () => []);
  let prev = null;
  for (const box of boxes) {
    const min = Math.min(...cols.map(c => c.length));
    let ok = cols.filter(c => c.length <= min + 1);
    if (box.pair && prev && prev.pair === box.pair) {
      const other = ok.filter(c => !c.includes(prev));
      ok = other.length ? other : cols.filter(c => !c.includes(prev));
    }
    ok[Math.floor(rand() * ok.length)].push(box);
    prev = box;
  }
  return cols;
}

// 자물쇠는 뒤쪽 상자 앞에, 열쇠는 그림 속 블럭 하나에 둔다. 일꾼이 그 블럭을 나르면 가장 앞 자물쇠가 열린다.
// 2026-12-09 사용자 "위 제거대상 블럭 안에 있어야한다는거였어 … 옆에 어떤 색상을 제거해야하는지 헷갈린다"
//   → 열쇠는 그림 블럭에 두되, 블럭 색이 보이게 테두리만 그린다(stage.js drawKey). 하단 상자 🔑는 없앴다.
// 열쇠 블럭의 색은 앞쪽(10~40%) 상자 중 하나의 색: 그 색 상자를 누르면 언젠가 그 블럭에 닿는다.
// first = 자물쇠를 처음 보는 판: 다른 줄 맨 앞 자물쇠가 줄을 막고, 열쇠는 맨 앞 상자가 첫 바퀴에 나르는 블럭에 든다
//         → 글을 읽지 않아도 판 시작 몇 초 안에 "열쇠 블럭을 나르면 자물쇠가 열린다"를 본다
function addLocks(cols, boxes, rand, count, first, board, special, web) {
  const n = boxes.length, ok = x => x && x.kind === 'box' && x.color !== SOLDIER;
  const free = i => board.cells[i] && !special[i] && !(web && web.cells.includes(i));
  const open = newState({ board, cols: [[]], nSlots: 1, special: [], ...(web ? { web } : {}) }).avail;
  const firstOf = color => open[color].filter(free).sort((a, b) => board.prio[a] - board.prio[b])[0];
  if (first && count > 0) {
    const c0 = cols.findIndex(c => ok(c[0]) && firstOf(c[0].color) !== undefined), other = cols.findIndex((c, i) => i !== c0 && c.length);
    if (c0 >= 0 && other >= 0) { special[firstOf(cols[c0][0].color)] = KEY; cols[other].unshift({ kind: 'lock' }); count--; }
  }
  for (let k = 0; k < count; k++) {
    const cand = boxes.slice(Math.floor(n * 0.1), Math.floor(n * 0.4) + 1).filter(ok), keyBox = cand[Math.floor(rand() * cand.length)];
    const target = boxes[Math.floor(n * (0.55 + rand() * 0.35))];
    const col = cols.find(c => c.includes(target));
    const cells = keyBox ? [...board.cells.keys()].filter(i => board.cells[i] === keyBox.color && free(i)) : [];
    if (!cells.length || !col) continue;
    special[cells[Math.floor(rand() * cells.length)]] = KEY;
    col.splice(col.indexOf(target), 0, { kind: 'lock' });
  }
}

function addExtras(cols, board, rand, def, special) {
  for (const col of cols) col.forEach((x, d) => {
    if (d > 0 && x.kind === 'box' && !x.pair && !x.grp && x.color !== SOLDIER && rand() < (def.hidden || 0)) x.hidden = true;
  });
  const cells = [...board.cells.keys()].filter(i => board.cells[i] && !special[i]);
  for (let k = 0; k < (def.gems || 0); k++) special[cells[Math.floor(rand() * cells.length)]] = GEM;
}

const stateKey = s => s.web + '|' + s.cols.map(c => c.length).join('.') + '|'
  + s.slots.filter(Boolean).map(t => t.color + t.left).sort().join(',') + '|' + s.nGone;

// 지금 상태에서 끝까지 가는 누르기 순서(줄 번호 목록)를 찾는다. 없으면 null.
export function solve(lv, start, cap = 30000) {
  const seen = new Set();
  let nodes = 0;
  function dfs(s) {
    const st = status(lv, s);
    if (st === 'win') return [];
    if (st === 'fail' || ++nodes > cap) return null;
    const key = stateKey(s);
    if (seen.has(key)) return null;
    seen.add(key);
    const open = c => s.avail[s.cols[c][0].color].length;
    const moves = s.cols.map((_, c) => c).filter(c => canTap(s, c)).sort((x, y) => open(y) - open(x));
    for (const c of moves) {
      const t = cloneState(s);
      tap(lv, t, c); settle(lv, t);
      const rest = dfs(t);
      if (rest) return [c, ...rest];
    }
    return null;
  }
  return dfs(cloneState(start));
}

// def = { pic, nCols, nSlots, hold, size, block, join, marks, frontMark, pairs, locks, firstLock, firstPair, hidden, gems, spiders, firstSpider }
export function generate(def, seed = 1) {
  const board = makeBoard(PICS[def.pic].rows);
  for (let k = 0; k < 12; k++) {
    const rand = rng(seed * 7919 + k * 101), special = new Uint8Array(board.cells.length);
    const web = def.spiders ? pickWeb(board, rand, !!def.firstSpider) : null;
    let seq;
    try { seq = buildSequence(board, rand, def.hold || 0, def.size || 1, def.block || 0, web); } catch { continue; }
    const boxes = joinSome(seq, rand, (def.join || 0) * (1 - k / 12));
    const front = def.frontMark ? takeFrontMark(boxes, board) : [];
    addMarks(boxes, rand, def.marks || 0);
    addPairs(boxes, rand, def.pairs || 0);
    const cols = deal(boxes, rand, def.nCols);
    front.forEach((x, c) => cols[c].unshift(x));
    adjoinPairs(cols, rand);
    if (def.firstPair) pairToFront(cols);
    if (def.firstSpider) soldierToFront(cols);
    addLocks(cols, boxes, rand, def.locks || 0, def.firstLock, board, special, web);
    addExtras(cols, board, rand, def, special);
    let id = 1;
    for (const col of cols) for (const x of col) { x.id = id++; delete x.cells; }
    const lv = { board, cols, nSlots: def.nSlots, special, def, tried: k + 1, ...(web ? { web } : {}) };
    lv.solution = solve(lv, newState(lv));
    if (lv.solution) return lv;
  }
  throw new Error('풀 수 있는 판을 만들지 못했다: ' + def.pic);
}
