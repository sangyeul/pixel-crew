// 시제품 v2 진행: 박자(바퀴)를 돌리고, 누르기·도구·결과를 다룬다.
import { newState, cloneState, tap, canTap, canWork, blockedByGroup, step, status, addSlot } from './core.js';
import { generate } from './gen.js';
import { LEVELS, ALL, labelOf } from './levels.js';
import { PICS } from './pics.js';
import { CREWS } from './crew.js';
import { createStage } from './stage.js';
import { renderCols as paintCols, markTappable, linkPairs, renderGuide, showResult } from './view.js';
import { flyKey } from './keyfx.js';
import { ICONS } from './icons.js';
import { sfx, soundPrefs, setSound, bgmState, nextBgm } from './sound.js';

const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const STEP = 220; // 1배속에서 한 바퀴(공격블럭마다 블럭 하나)에 걸리는 ms
const stage = createStage($('stage'));
const cache = {};
const g = { keys: [], k: 0, lv: null, s: null, snap: null, undo: 1, extra: 1, speed: +q.get('speed') || 1, feverUntil: 0, rush: false, over: null, acc: 0 };
const FAST = q.get('fast') ? 40 : 1; // 화면 점검용
// 이어 하기: 코인 100개에 작업 칸 1개(다시 막히면 또 낼 수 있다). 2026-12-08 +3 → +1: +3은 어려운 판 실패의 86%를 끝내 줘 승리를 사는 셈이었다
const REVIVE = 100, REVIVE_SLOTS = 1, REWARD = 40; // 이어 하기 값 · 판을 끝낸 보상(코인)
const wallet = {
  get: () => { try { return +(localStorage.getItem('pc-coins') ?? 100); } catch { return 100; } },
  add: n => { try { localStorage.setItem('pc-coins', wallet.get() + n); } catch { /* 저장이 막힌 브라우저에서는 그 판에서만 센다 */ } },
};

const renderCols = (root, s) => paintCols(root, s, g.keys); // 열쇠가 날아오는 중인 자물쇠도 함께 그린다

// 아이템 버튼: 아이콘 + 이름 + 남은 횟수 표시
// 가 꽃밭: 생성기로 그린 아이템 아이콘(img/item-<이름>.png)이 있는 것은 그림으로
const ITEM_IMG = { extra: 'item-extra', speed: 'item-speed', undo: 'item-undo', restart: 'item-restart' };
const ITEM_HAVE = new Set(['extra', 'speed', 'undo', 'restart']);
const itemIcon = id => (document.documentElement.dataset.crew === 'bee' && ITEM_HAVE.has(id)
  ? `<img alt="" src="${new URL(`../img/${ITEM_IMG[id]}.png`, import.meta.url).href}">` : ICONS[id]);
function item(id, label, n) {
  const html = `<span class="ic">${itemIcon(id)}</span><span class="lb">${label}</span>` + (n === undefined ? '' : `<span class="cnt">${n}</span>`);
  if ($(id).dataset.html !== html) { $(id).innerHTML = html; $(id).dataset.html = html; } // 그림을 다시 받지 않게
}
function toast(text) { $('toast').textContent = text; clearTimeout(toast.t); toast.t = setTimeout(() => { $('toast').textContent = ''; }, 2200); }
function banner(text) { const b = $('banner'); b.textContent = text; b.hidden = !text; }

function hud() {
  const { lv, s } = g, working = s.slots.filter(t => canWork(s, t)).length;
  $('progress').textContent = Math.round(s.nGone / lv.board.total * 100) + '%';
  $('score').textContent = s.score.toLocaleString('ko-KR');
  $('coins').textContent = wallet.get() + (g.paid ? 0 : s.coins);
  $('mult').textContent = '×' + working;
  $('undo').disabled = !g.snap || !g.undo || g.over === 'win';
  $('extra').disabled = !g.extra || g.over === 'win';
  item('undo', '되돌리기', g.undo);
  item('extra', '칸 하나 더', g.extra);
}

function start(k) {
  g.k = k;
  g.lv = cache[k] || (cache[k] = generate(ALL[k], +q.get('seed') || ALL[k].seed || k + 1));
  Object.assign(g, { keys: [], s: newState(g.lv), snap: null, undo: 1, extra: 1, paid: false, feverUntil: 0, rush: false, over: null, acc: 0 });
  stage.reset(g.lv, g.s);
  $('cols').dataset.shown = '';
  renderCols($('cols'), g.s);
  renderGuide($('guide'), k);
  $('level').value = k;
  $('result').hidden = true;
  banner('');
  hud();
  const grade = ALL[k].grade;
  if (grade === '어려움' || grade === '아주 어려움') toast(`${grade} 판입니다. 작업 칸이 모자라기 쉬우니 누르는 순서를 생각해 보세요.`);
}

// 글 대신 움직임: 요소가 흔들리거나(nope) 깜빡인다(point)
function cue(node, cls) { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }
const boxNode = x => $('cols').querySelector(`[data-id="${x.id}"]`) || $('cols').children[g.s.cols.findIndex(col => col.includes(x))]; // 안 보이는 깊이면 그 줄

// 못 누르는 공격블럭을 눌렀다: 그 공격블럭이 흔들리고, 먼저 해야 할 것이 깜빡인다
function refuse(c) {
  const x = g.s.cols[c][0], free = g.s.slots.filter(t => !t).length, rest = g.s.cols.flat();
  cue($('cols').querySelector(`button.box[data-col="${c}"]`), 'nope'); sfx('nope');
  if (blockedByGroup(g.s, c)) rest.filter(y => y !== x && y.grp === x.grp).forEach(y => cue(boxNode(y), 'point')); // 「먼저」 공격블럭부터
  else if (x.pair && free >= 2) rest.filter(y => y !== x && y.pair === x.pair).forEach(y => cue(boxNode(y), 'point')); // 짝 상대가 앞줄로 와야
  else stage.flashSlots(); // 작업 칸이 모자람
}

function tapCol(c, byUser = true) {
  if (g.over || !g.s.cols[c].length) return false;
  if (g.keys.some(w => w.col === c && w.depth === 0)) { if (byUser) { cue($('cols').children[c]?.querySelector('.lock'), 'nope'); sfx('nope'); stage.pointKeys(); } return false; } // 열쇠가 아직 오는 중
  if (!canTap(g.s, c)) { if (byUser) refuse(c); return false; }
  if (byUser) g.snap = cloneState(g.s);
  const before = g.s.cols.map(col => col.length);
  sfx('tap');
  for (const ev of tap(g.lv, g.s, c)) {
    if (ev.type === 'merge') { stage.merge(ev); sfx('merge'); stage.sayAtSlot(ev.from.length ? `모았다! ${ev.from.length}칸 비움` : '모았다!', ev.into, '#ffe066'); }
  }
  // 화면에 남아 있는 자물쇠보다 앞의 공격블럭이 나가면(짝은 두 줄) 자물쇠도 그만큼 앞으로
  g.keys = g.keys.filter(w => (w.depth -= before[w.col] - g.s.cols[w.col].length) >= 0);
  renderCols($('cols'), g.s);
  hud();
  return true;
}

// 열쇠 블럭: 계산에서는 자물쇠가 이미 풀렸다. 화면은 일꾼이 열쇠 블럭에 닿아 열쇠가 날아가 열 때까지 자물쇠를 남겨 둔다
// 그림 블럭을 먹을 때: 짧은 사이에 많이 먹을수록 음이 올라간다(0.4초 안의 수 / 3, 최대 8단)
const picks = [];
stage.onPick(kind => {
  if (kind !== 'pick') { sfx(kind); return; }
  const now = performance.now(); picks.push(now); while (picks[0] < now - 400) picks.shift();
  sfx('pick', Math.min(8, Math.floor(picks.length / 3)));
});
stage.onKey((cell, from) => { const key = g.keys.find(w => w.cell === cell && !w.flying); if (key) { key.flying = true; flyTo(key, from); } });

// 열쇠가 그림 속 블럭에서 그 자물쇠로 날아간다
function flyTo(key, from) {
  const find = () => $('cols').querySelector(`[data-id="${key.id}"]`) || $('cols').children[key.col];
  flyKey(from, find, 750 / Math.min(3, g.speed * FAST), () => {
    g.keys = g.keys.filter(w => w !== key);
    sfx('unlock');
    renderCols($('cols'), g.s);
  });
}

function apply(evs) {
  let redraw = false;
  for (const ev of evs) {
    if (ev.type === 'take') {
      stage.take(ev);
      if (ev.mult >= 4 && performance.now() > g.feverUntil && !g.rush) { g.feverUntil = performance.now() + 3000; banner(`신바람! 공격블럭 ${ev.mult}개가 함께`); sfx('fever'); }
    } else if (ev.type === 'bite') stage.bite(ev);
    else if (ev.type === 'unlock') g.keys.push({ id: ev.id, col: ev.col, depth: ev.depth, cell: ev.cell });
    else if (ev.type === 'leave') { redraw = true; sfx('done'); }
  }
  if (redraw) markTappable($('cols'), g.s);
}

// 남은 공격블럭이 빈 작업 칸에 모두 들어가면 더 고를 것이 없다 → 총출동
function rushReady() {
  const items = g.s.cols.flat();
  return g.s.nGone > 0 && items.every(x => x.kind === 'box') && items.length <= g.s.slots.filter(t => !t).length;
}

function tick() {
  if (g.over) return;
  if (!g.rush && rushReady()) { g.rush = true; banner('마무리 총출동!'); sfx('fever'); }
  if (g.rush) { const c = g.s.cols.findIndex((_, k) => canTap(g.s, k)); if (c >= 0) tapCol(c, false); }
  apply(step(g.lv, g.s));
  hud();
  const st = status(g.lv, g.s);
  if (st !== 'play') { g.over = st; hud(); }
  if (st === 'fail') finish();
}

function finish() {
  const { s } = g, next = (g.k + 1) % ALL.length;
  sfx(g.over === 'win' ? 'win' : 'fail');
  if (g.over === 'win') {
    banner('');
    if (!g.paid) { wallet.add(REWARD + s.coins); g.paid = true; hud(); }
    showResult($('result'), 'win', [`점수 ${s.score.toLocaleString('ko-KR')} · 코인 +${REWARD + s.coins}(판 보상 ${REWARD} + 보석 ${s.coins}) · 한 번에 함께 나른 공격블럭 최대 ${s.maxMult}개`, `누른 횟수 ${s.taps}번`],
      [['다음 판', () => start(next)], ['다시 하기', () => start(g.k)]]);
  } else {
    showResult($('result'), 'fail', ['작업 칸이 꽉 찼고, 들어간 공격블럭은 모두 나를 블럭이 없습니다.', `코인 ${REVIVE}개를 내면 작업 칸이 ${REVIVE_SLOTS}개 더 열립니다. 가진 코인 ${wallet.get()}개`],
      [[`코인 ${REVIVE}개로 이어 하기`, revive, wallet.get() < REVIVE], [`되돌리기 ${g.undo}`, undo, !g.snap || !g.undo], [`칸 하나 더 ${g.extra}`, extra, !g.extra], ['다시 하기', () => start(g.k)]]);
  }
}

function undo() {
  if (!g.snap || !g.undo || g.over === 'win') return;
  // 되돌려도 이미 쓴 「칸 하나 더」는 남긴다
  while (g.snap.slots.length < g.s.slots.length) addSlot(g.snap);
  g.s = g.snap; g.snap = null; g.undo--; g.over = null; g.rush = false; g.keys = [];
  stage.reset(g.lv, g.s);
  renderCols($('cols'), g.s);
  $('result').hidden = true; banner(''); hud();
  sfx('undo'); toast('방금 누른 공격블럭을 취소했어요');
}

function extra() {
  if (!g.extra || g.over === 'win') return;
  addSlot(g.s); g.extra--; g.over = null;
  stage.layout();
  markTappable($('cols'), g.s);
  $('result').hidden = true; hud();
  sfx('item'); toast(`작업 칸이 ${g.s.slots.length}개가 됐어요`);
}

// 실패 화면에서 코인을 내고 작업 칸을 하나 더 연다
function revive() {
  if (g.over !== 'fail' || wallet.get() < REVIVE) return;
  wallet.add(-REVIVE);
  for (let i = 0; i < REVIVE_SLOTS; i++) addSlot(g.s);
  g.over = null;
  stage.layout();
  markTappable($('cols'), g.s);
  $('result').hidden = true; hud();
  sfx('item'); toast(`코인 ${REVIVE}개를 내고 작업 칸을 ${REVIVE_SLOTS}개 더 열었어요`);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  const fever = now < g.feverUntil;
  if (!fever && !g.rush && !$('banner').hidden && !g.over) banner('');
  const k = g.speed * FAST * (g.rush ? 3 : fever ? 1.5 : 1);
  g.acc += dt * k;
  while (g.acc >= STEP) { g.acc -= STEP; tick(); }
  stage.frame(dt * k);
  $('stage').classList.toggle('fever', fever || g.rush);
  if (g.over === 'win' && $('result').hidden && !stage.busy()) finish();
  requestAnimationFrame(frame);
}

function setup() {
  ALL.forEach((d, k) => $('level').add(new Option(labelOf(k, PICS[d.pic].name), k)));
  for (const [key, c] of Object.entries(CREWS)) $('crew').add(new Option(`${c.label} ${c.name} → ${c.home}`, key));
  $('crew').value = q.get('crew') in CREWS ? q.get('crew') : 'bee';
  if (q.get('floor')) document.documentElement.dataset.floor = q.get('floor'); // 바닥 그림 비교용(7·2026)
  const setCrew = () => { stage.setCrew($('crew').value); document.documentElement.dataset.crew = $('crew').value; if (g.s) { renderCols($('cols'), g.s); hud(); } item('speed', `${g.speed}배속`); item('restart', '다시'); };
  $('crew').addEventListener('change', setCrew);
  for (const kind of ['sfx', 'bgm']) { // 효과음·배경음 켜고 끄기(브라우저에 저장)
    const b = $(kind), show = () => { const on = soundPrefs()[kind]; b.setAttribute('aria-pressed', on); b.textContent = `${kind === 'sfx' ? '효과음' : '배경음'} ${on ? '켜짐' : '꺼짐'}`; };
    b.addEventListener('click', () => { setSound(kind, !soundPrefs()[kind]); show(); }); show();
  }
  setCrew();
  $('level').addEventListener('change', e => start(+e.target.value));
  $('cols').addEventListener('click', e => {
    const b = e.target.closest('button.box');
    if (b) { tapCol(+b.dataset.col); return; }
    // 자물쇠를 누르면 글 대신: 자물쇠가 흔들리고 그림 속 열쇠 블럭이 깜빡인다
    const lock = e.target.closest('.box.lock');
    if (lock && !lock.classList.contains('opening')) {
      cue(lock, 'nope');
      stage.pointKeys(); // 그림 속 열쇠 블럭이 깜빡인다
    }
  });
  $('undo').addEventListener('click', undo);
  $('extra').addEventListener('click', extra);
  $('restart').addEventListener('click', () => start(g.k));
  $('speed').addEventListener('click', () => { g.speed = g.speed === 1 ? 2 : g.speed === 2 ? 4 : 1; item('speed', `${g.speed}배속`); });
  item('speed', `${g.speed}배속`); item('restart', '다시');
  window.addEventListener('resize', () => { stage.layout(); linkPairs($('cols'), g.s); });
  // ?lv=1~7 체험 판, ?st=n 판 공장의 n판
  const k0 = q.get('st') ? LEVELS.length + +q.get('st') - 1 : (+q.get('lv') || 1) - 1;
  start(Math.max(0, Math.min(ALL.length - 1, k0)));
  requestAnimationFrame(frame);
  if (q.get('demo')) demo();
}

// 시안 비교판용(?demo=1): 누를 수 있는 공격블럭을 저절로 눌러 일꾼이 움직이는 모습을 보여 준다. 끝나면 다시 시작한다.
function demo() {
  setInterval(() => {
    if (g.over) { if (!$('result').hidden) start(g.k); return; }
    const bs = [...document.querySelectorAll('#cols button.box:not(.off)')];
    if (bs.length && g.s.slots.filter(Boolean).length < g.s.slots.length - 1) bs[Math.floor(Math.random() * bs.length)].click();
  }, 1400);
}

setup();
// 화면 점검 스크립트가 쓰는 창구
window.__play = { g, tapCol, bgm: bgmState, nextBgm, soundKit: () => soundPrefs().kit, coins: wallet.get, workers: () => stage.count(), scouts: () => stage.scouts(), cellBox: i => stage.cellBox(i) };
