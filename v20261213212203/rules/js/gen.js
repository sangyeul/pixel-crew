// 상자 배치 생성기와 풀이 검증기. 풀 수 있는 배치만 내보낸다.
import { makeBoard, newState, cloneState, tap, canTap, status, frontier, scoreOf, placeDirect } from './engine.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 실제로 한 상자씩 지어 보며 상자 순서를 만든다(이 순서대로 누르면 반드시 완성된다)
// 판이 클수록 상자 숫자도 커진다(10×10이면 3~10, 120×120이면 약 30~100).
function buildSequence(b, rand) {
  const scale = Math.max(1, Math.sqrt(b.cells.length / 150));
  const boxes = [];
  const s = newState(b, [[]], 1);
  let last = null;
  while (s.nFilled < b.cells.length) {
    const colors = Object.keys(frontier(b, s).counts);
    const pool = colors.length > 1 ? colors.filter(c => c !== last) : colors;
    const color = pool[Math.floor(rand() * pool.length)];
    const want = Math.round((3 + rand() * 8) * scale);
    boxes.push({ color, n: placeDirect(b, s, color, want) });
    last = color;
  }
  return boxes;
}

// 같은 색 상자 둘을 하나로 합친다 → 앞 상자가 작업 칸에서 기다려야 하는 상황이 생긴다
function mergeSome(boxes, rand, p) {
  const out = boxes.map(x => ({ ...x }));
  for (let i = 0; i < out.length; i++) {
    if (rand() >= p) continue;
    for (let j = i + 2; j < Math.min(out.length, i + 6); j++) {
      if (out[j].color !== out[i].color) continue;
      out[i].n += out[j].n; out.splice(j, 1);
      break;
    }
  }
  return out;
}

// 순서를 지키며 네 줄로 나눈다
function deal(boxes, rand, nCols) {
  const cols = Array.from({ length: nCols }, () => []);
  for (const box of boxes) {
    const min = Math.min(...cols.map(c => c.length));
    const ok = cols.filter(c => c.length <= min + 1);
    ok[Math.floor(rand() * ok.length)].push(box);
  }
  return cols;
}

// 같은 상자를 같은 만큼 썼으면 같은 상태로 본다(근사: 놓인 칸 위치가 다를 수 있다).
// 잘못 같다고 보면 풀이를 놓칠 수 있는데, 그러면 생성기가 합치기를 줄여 다시 만든다.
function stateKey(s) {
  const slots = s.slots.filter(Boolean).map(x => x.color + x.left).sort().join(',');
  return s.ptr.join('.') + '|' + slots + '|' + s.nFilled;
}

// 지금 상태에서 완성까지 가는 누르기 순서를 찾는다. 없으면 null.
export function solve(b, start, cap = 40000) {
  const seen = new Set();
  let nodes = 0;
  function dfs(s) {
    const st = status(b, s);
    if (st === 'win') return [];
    if (st === 'fail' || ++nodes > cap) return null;
    const key = stateKey(s);
    if (seen.has(key)) return null;
    seen.add(key);
    const open = frontier(b, s).counts;
    const moves = s.cols.map((_, c) => c).filter(c => canTap(s, c));
    moves.sort((x, y) => (open[s.cols[y][s.ptr[y]].color] || 0) - (open[s.cols[x][s.ptr[x]].color] || 0));
    for (const c of moves) {
      const t = cloneState(s);
      tap(b, t, c);
      const rest = dfs(t);
      if (rest) return [c, ...rest];
    }
    return null;
  }
  return dfs(cloneState(start));
}

// 풀 수 있는 배치를 만든다. merge = 같은 색 상자를 합치는 비율(높을수록 작업 칸에서 기다릴 일이 많아 어렵다).
// 풀이를 못 찾으면 합치기를 줄여 다시 만들고, 마지막은 합치기 없이(항상 풀린다).
export function generate(pic, rule, nSlots, seed, nCols = 4, merge = 0.5) {
  const b = makeBoard(pic, rule);
  for (const p of [...new Set([merge, merge * 0.6, merge * 0.3, 0].map(x => Math.round(x * 100) / 100))]) {
    const rand = rng(seed * 7919 + Math.round(p * 100));
    const cols = deal(mergeSome(buildSequence(b, rand), rand, p), rand, nCols);
    const solution = solve(b, newState(b, cols, nSlots));
    if (solution) return { board: b, cols, solution, mergeRate: p };
  }
  throw new Error('풀 수 있는 배치를 만들지 못했다');
}

// 연쇄 점수를 크게 내는 누르기 순서를 빔 탐색으로 찾는다(최고점의 근사). 별 기준에 쓴다.
// 좁은 폭에서 전부 막히면 폭을 넓혀 다시 찾는다. 그래도 없으면 known(알려진 풀이)의 점수를 쓴다.
export function bestScore(b, cols, nSlots, width = 300, known = null) {
  for (let wd = width; wd <= width * 8; wd *= 2) {
    const r = beamSearch(b, cols, nSlots, wd);
    if (r) return r;
  }
  if (!known) return null;
  const s = newState(b, cols, nSlots);
  let score = 0, maxMult = 1;
  for (const c of known) { const r = scoreOf(tap(b, s, c)); score += r.points; maxMult = Math.max(maxMult, r.mult); }
  return { score, maxMult };
}

function beamSearch(b, cols, nSlots, width) {
  let layer = [{ s: newState(b, cols, nSlots), score: 0, maxMult: 1 }];
  let best = null;
  while (layer.length) {
    const next = new Map();
    for (const node of layer) for (let c = 0; c < cols.length; c++) {
      if (!canTap(node.s, c)) continue;
      const s = cloneState(node.s);
      const r = scoreOf(tap(b, s, c));
      const n = { s, score: node.score + r.points, maxMult: Math.max(node.maxMult, r.mult) };
      const st = status(b, s);
      if (st === 'win') { if (!best || n.score > best.score) best = n; continue; }
      if (st === 'fail') continue;
      const key = s.ptr.join('.') + '|' + s.slots.filter(Boolean).map(x => x.color + x.left).sort().join(',');
      if (!next.has(key) || next.get(key).score < n.score) next.set(key, n);
    }
    layer = [...next.values()].sort((x, y) => y.score - x.score).slice(0, width);
  }
  return best ? { score: best.score, maxMult: best.maxMult } : null;
}
