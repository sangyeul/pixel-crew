// 온보딩 S2-2 — 처음 필요해질 때 한 번씩 반장 꿀벌 한마디(2026-12-09 사용자 "11개 오케이").
// 첫 판에 몰아서 가르치지 않고, 그 장치가 처음 쓸모 있어지는 순간에 그곳을 노란 테두리로 밝히고 한 문장. 판은 멈추지 않고 누르기도 막지 않는다.
// 값(코인 60 등)은 economy.js의 ECON에서 읽는다. 저장값 pixelcrew.tips = 이미 본 한마디 목록.
import { ECON } from './economy.js';
import { SOLDIER, canWork } from './core.js';

const KEY = 'pixelcrew.tips', SHOW = 3800, GAP = 500;
const BEE = new URL('../img/bee-front.png', import.meta.url).href;
const q = sel => document.querySelector(sel);
const box = sel => () => q(sel)?.getBoundingClientRect() ?? null;

// c = { g, stage, canvas, ev } · when(c) → 지금이 그 순간인가 · at(c) → 밝힐 곳(화면 좌표) 또는 null(가운데에 말만)
// 2026-12-09 사용자 "각 아이템이 발동이 필요한 시점에 노출되는게 아니라 그냥 노출되는거 같던데" → 보이기만 하면 뜨던 조건을 전부
// "필요해진 순간"으로 바꿨다: 막혀서 눌러 봤을 때(ev = ui.js가 알리는 일) · 맨 앞에 와서 판을 막을 때 · 실제로 일어났을 때.
const colBtn = id => c => q(`#cols button.box[data-col="${c.ev[id]?.col}"]`)?.getBoundingClientRect() ?? null;
const TIPS = [
  // 아이템: 작업 칸이 꽉 차서 못 넣었을 때 / 지금 나를 블럭이 없는 공격블럭을 넣었을 때 / 할 일 없이 기다릴 때
  { id: 'extra', when: c => fresh(c, 'extra') || (!c.g.over && fullStuck(c.g.s)), at: box('#extra'),
    say: () => `작업 칸이 꽉 찼어요. 「칸 하나 더」를 누르면 한 칸 늘어나요. 가진 것을 다 쓰면 코인 ${ECON.price.extra}개로 살 수 있어요` },
  { id: 'undo', when: c => fresh(c, 'undo'), at: box('#undo'),
    say: () => `방금 넣은 공격블럭은 지금 나를 블럭이 없어요. 「되돌리기」로 취소할 수 있어요. 가진 것을 다 쓰면 코인 ${ECON.price.undo}개예요` },
  { id: 'speed', when: ({ g }) => !g.over && g.speed === 1 && !g.freeSpeed && g.lastTap > 0 && performance.now() - g.lastTap > 6000 && g.s.slots.some(t => t && t.left > 0), at: box('#speed'),
    say: () => `기다리기 지루하면 배속을 눌러요. 2배속 ${ECON.start.x2}분은 선물로 드려요` },
  // 판 장치: 막혀서 눌러 봤을 때(모음·짝) · 맨 앞에 와서 판을 막을 때(자물쇠·병사·숨은 색)
  // 막힌 작업 칸(2026-12-10 시안 1-나: 글자 대신 일시정지 딱지) — 딱지가 처음 붙었을 때 그 칸을 밝힌다
  { id: 'stuck', when: c => stuckSlot(c) >= 0 && !fullStuck(c.g.s), at: c => { const k = stuckSlot(c); if (k < 0) return null; const r = c.canvas.getBoundingClientRect(), b = c.stage.tubBox(k); return { left: r.left + b.x, top: r.top + b.y, width: b.w, height: b.h }; },
    say: () => '빨간 일시정지 딱지는 나를 블럭이 아직 다른 색에 둘러싸여 기다린다는 뜻이에요. 둘레 색을 치우면 다시 날라요' },
  { id: 'gather', when: c => fresh(c, 'gather'), at: colBtn('gather'),
    say: () => '「먼저」 표시가 붙은 공격블럭을 모두 넣어야 ◎ 공격블럭을 누를 수 있어요' },
  { id: 'pair', when: c => fresh(c, 'pair'), at: colBtn('pair'),
    say: () => '선으로 이어진 두 공격블럭은 둘 다 맨 앞에 와야 누를 수 있어요' },
  // 자물쇠·거미줄: 실제로 일어나는 순간(열쇠가 날아갈 때 · 병사가 처음 거미줄을 걷을 때). 맨 앞에 두고 시작하는 판이 있어 "보이면"은 판을 열자마자 뜬다
  { id: 'lock', when: c => fresh(c, 'lock'), at: c => (q('#cols .box.lock') ?? q(`#cols .lane:nth-child(${(c.ev.lock?.col ?? 0) + 1})`))?.getBoundingClientRect() ?? null,
    say: () => '열쇠 블럭을 날라서 자물쇠가 열려요. 자물쇠가 막은 줄은 그림 속 열쇠 블럭을 날라야 열려요' },
  { id: 'web', when: c => fresh(c, 'web'), at: picRect,
    say: () => '병사가 거미줄을 걷고 있어요. 거미줄을 다 걷어야 그 아래 그림 블럭을 나를 수 있어요' },
  { id: 'secret', when: c => hiddenFront(c) !== null, at: c => q(`#cols button.box[data-col="${hiddenFront(c)}"]`)?.getBoundingClientRect() ?? null,
    say: () => '? 공격블럭이 맨 앞에 와서 색이 보였어요. 숨은 색은 맨 앞에 와야 알 수 있어요' },
  // 보석: 처음 날랐을 때(코인 칸을 밝힌다)
  { id: 'gem', when: ({ g }) => !g.over && g.s.coins > 0, at: () => q('#coins')?.closest('.stat')?.getBoundingClientRect() ?? null,
    say: () => `보석 블럭을 날랐어요. 판을 깨면 보석 하나에 코인 ${ECON.gem}개를 더 받아요` },
  { id: 'fail', when: ({ g }) => g.over === 'fail' && !q('#result').hidden, at: box('#result button'), near: box('#result'), // 말은 창 아래에(단추를 가리지 않게)
    say: () => `「칸 하나 더」를 쓰면 작업 칸이 하나 열려 이어 할 수 있어요. 가진 것이 없으면 코인 ${ECON.price.extra}개예요` },
  { id: 'win', when: ({ g }) => g.over === 'win' && !q('#result').hidden && !q('#result').classList.contains('playing'), at: box('#result .wr-card'), // 연출이 끝난 뒤, 카드를 밝힌다
    say: () => '판을 깨면 코인을 받아요. 어려운 판일수록 많이 받고, 이미 깬 판은 받지 않아요. 점수만큼 꿀단지에 꿀이 차고, 가득 차면 아이템 상자를 받아요' },
];
// 여럿이 함께 해당되면: 결과 창 → 판 장치 → 아이템 → 배속 순서(지금 판을 푸는 데 필요한 것부터)
const ORDER = ['fail', 'win', 'stuck', 'gather', 'pair', 'lock', 'web', 'secret', 'gem', 'extra', 'undo', 'speed'];
TIPS.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
export const TIP_IDS = TIPS.map(t => t.id);

const EV_MS = 6000; // 알린 일은 6초 안에만 띄운다(늦게 뜨면 무슨 말인지 모른다)
const fresh = (c, id) => !c.g.over && !!c.ev[id] && performance.now() - c.ev[id].t < EV_MS;
const fullStuck = s => s.slots.every(t => t) && s.slots.some(t => t.left > 0 && t.color !== SOLDIER && !s.avail[t.color].length); // 꽉 찼고 기다리는 칸이 있다
const stuckSlot = ({ g }) => (g.over ? -1 : g.s.slots.findIndex(t => t && t.left > 0 && !t.grp && !t.pair && t.color !== SOLDIER && !canWork(g.s, t)));
const hiddenFront = ({ g }) => { const c = g.s.cols.findIndex(col => col[0]?.hidden && col[0].kind !== 'lock'); return c < 0 ? null : c; };
function picRect({ stage, canvas }) {
  const c = canvas.getBoundingClientRect(), r = stage.picBox();
  return { left: c.left + r.x, top: c.top + r.y, width: r.w, height: r.h };
}

const load = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return new Set(TIP_IDS); } }; // 저장이 막혔으면 띄우지 않는다
const save = seen => { try { localStorage.setItem(KEY, JSON.stringify([...seen])); } catch { /* 저장 못 함 */ } };

// blocked() → true면 지금은 띄우지 않는다(온보딩 진행 중·설정 열림)
export function createTips({ g, stage, canvas, blocked }) {
  const seen = load(), c = { g, stage, canvas, ev: {} };
  const el = document.createElement('div');
  el.className = 'tip'; el.hidden = true;
  el.innerHTML = `<div class="tip-ring"></div><div class="tip-say" role="status" aria-live="polite"><img src="${BEE}" alt=""><p></p></div>`;
  document.body.appendChild(el);
  const ring = el.querySelector('.tip-ring'), sayBox = el.querySelector('.tip-say'), text = sayBox.querySelector('p');
  let cur = null, until = 0, quietUntil = 0;

  function place() {
    const r = cur.at(c);
    ring.hidden = !r;
    if (!r) { sayBox.style.top = '40%'; sayBox.style.bottom = ''; return; }
    Object.assign(ring.style, { left: `${r.left - 5}px`, top: `${r.top - 5}px`, width: `${r.width + 10}px`, height: `${r.height + 10}px` });
    const a = cur.near?.(c) ?? r, below = a.top + a.height / 2 < innerHeight / 2; // 밝힌 곳(또는 near)이 위쪽이면 말은 아래에
    sayBox.style.top = below ? `${Math.min(innerHeight - 130, a.top + a.height + 16)}px` : '';
    sayBox.style.bottom = below ? '' : `${Math.min(innerHeight - 130, innerHeight - a.top + 16)}px`;
  }
  function show(t) {
    cur = t; seen.add(t.id); save(seen);
    el.dataset.tip = t.id; text.textContent = t.say(); el.hidden = false; until = performance.now() + SHOW;
  }
  function close() { cur = null; el.hidden = true; delete el.dataset.tip; quietUntil = performance.now() + GAP; }
  // 매 프레임 부른다: 띄운 말은 자리를 따라가고, 시간이 지나면 닫고, 다음 차례를 찾는다
  function tick(now) {
    if (cur) { if (now > until || blocked()) close(); else place(); return; }
    if (!g.s || now < quietUntil || blocked()) return;
    const t = TIPS.find(t => !seen.has(t.id) && t.when(c));
    if (t) { show(t); place(); }
  }
  // ui.js가 "지금 그 일이 일어났다"고 알린다(col = 눌러 본 줄)
  const hit = (id, col) => { if (!seen.has(id)) c.ev[id] = { t: performance.now(), col }; };
  return { tick, hit, now: () => cur?.id ?? null, seen: () => [...seen], close };
}
