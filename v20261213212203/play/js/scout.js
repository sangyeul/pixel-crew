// 길 찾는 일꾼: 작업 칸에 들어갔지만 나를 블럭이 없는(그 색이 막혀 있는) 상자의 일꾼 몇이
// 밖으로 나와 그림 둘레를 돌며 길을 찾는다. "이 색은 아직 막혀 있다"를 화면으로 알려 준다.
// 블럭이 드러나거나 상자가 사라지면 가까운 쪽으로 서둘러 돌아간다. 보여 주기만 하고 계산에는 영향이 없다.
import { polyline, pointAt } from './path.js';

const PER_TUB = 1, GAP = 190; // 상자마다 1마리(여럿이면 무슨 일을 하는지 헷갈린다는 체험 의견)

// 상자 → 아래 둘레 → 둘레 한 바퀴 → 상자. flip이면 반대 방향으로 돈다.
function loop(t, ring, flip) {
  const ex = Math.max(ring.l, Math.min(ring.r, t.x));
  const corners = [[ring.l, ring.b], [ring.l, ring.t], [ring.r, ring.t], [ring.r, ring.b]];
  return polyline([[t.x, t.y], [ex, ring.b], ...(flip ? corners.reverse() : corners), [ex, ring.b], [t.x, t.y]]);
}

export function createScouts() {
  let list = [];
  return {
    clear() { list = []; },
    count: () => list.filter(sc => sc.d > 0).length,
    // tubs = [{ id, hex, blocked, x, y }], ring = { l, t, r, b }, walk = 1ms에 걷는 px
    update(dt, tubs, ring, walk) {
      const state = new Map(tubs.map(t => [t.id, t.blocked]));
      for (const t of tubs) {
        if (!t.blocked || list.some(sc => sc.id === t.id)) continue;
        for (let k = 0; k < PER_TUB; k++) list.push({ id: t.id, hex: t.hex, line: loop(t, ring, k % 2 === 1), d: -k * GAP, dir: 1, back: false, ph: t.id * 3 + k * 2.1 });
      }
      for (const sc of list) {
        if (!sc.back && state.get(sc.id) !== true) { sc.back = true; sc.dir = sc.d < sc.line.len / 2 ? -1 : 1; }
        sc.d += dt * walk * sc.dir * (sc.back ? 2 : 1);
        if (!sc.back && sc.d >= sc.line.len) sc.d = 1; // 한 바퀴 돌고도 막혀 있으면 다시 돈다
      }
      list = list.filter(sc => !(sc.back && (sc.d <= 0 || sc.d >= sc.line.len)));
    },
    each(fn) { for (const sc of list) if (sc.d > 0) fn(pointAt(sc.line, sc.d / sc.line.len), sc); },
  };
}
