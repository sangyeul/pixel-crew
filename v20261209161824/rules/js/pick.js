// 어려운 판 골라 싣기: 같은 그림·규칙·작업 칸으로 판(상자 순서)을 여러 개 만들어,
// 생각 없이 누르면 못 깨는 판을 고른다. 모든 후보는 generate가 풀이를 확인한 판이다.
import { newState, tap, canTap, status, frontier } from './engine.js';
import { generate, rng } from './gen.js';

// 아무 상자나 누르는 사람이 완성하는 비율(0~1)
export function randomWinRate(b, cols, nSlots, trials = 40, seed = 1) {
  const rand = rng(seed * 7 + 3);
  let win = 0;
  for (let k = 0; k < trials; k++) {
    const s = newState(b, cols, nSlots);
    while (status(b, s) === 'play') {
      const moves = cols.map((_, c) => c).filter(c => canTap(s, c));
      tap(b, s, moves[Math.floor(rand() * moves.length)]);
    }
    if (status(b, s) === 'win') win++;
  }
  return win / trials;
}

// "지금 가장 많이 놓이는 상자부터" 누르는 사람이 완성하는가
export function greedyWins(b, cols, nSlots) {
  const s = newState(b, cols, nSlots);
  while (status(b, s) === 'play') {
    const open = frontier(b, s).counts;
    const moves = cols.map((_, c) => c).filter(c => canTap(s, c));
    const gain = c => { const box = s.cols[c][s.ptr[c]]; return Math.min(box.n, open[box.color] || 0); };
    moves.sort((x, y) => gain(y) - gain(x) || x - y);
    tap(b, s, moves[0]);
  }
  return status(b, s) === 'win';
}

// 후보 판들 중 가장 어려운 것: 욕심 플레이가 지는 판을 먼저, 그 안에서 무작위 완성 비율이 낮은 판
export function pickHard(pic, rule, nSlots, seed, merge, { candidates = 12, trials = 40 } = {}) {
  let best = null;
  for (let k = 0; k < candidates; k++) {
    const g = generate(pic, rule, nSlots, seed * 1000 + k, 4, merge);
    const rate = randomWinRate(g.board, g.cols, nSlots, trials, k);
    const greedy = greedyWins(g.board, g.cols, nSlots);
    const key = (greedy ? 1 : 0) + rate;
    if (!best || key < best.key) best = { ...g, key, rate, greedy, tried: k + 1 };
  }
  return best;
}
