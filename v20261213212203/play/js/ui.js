// 시제품 v2 진행: 박자(바퀴)를 돌리고, 누르기·도구·결과를 다룬다.
import { newState, cloneState, tap, canTap, canWork, blockedByGroup, step, status, addSlot, SOLDIER } from './core.js';
import { generate } from './gen.js';
import { LEVELS, ALL, labelOf } from './levels.js';
import { PICS } from './pics.js';
import { CREWS } from './crew.js';
import { createStage } from './stage.js';
import { renderCols as paintCols, markTappable, linkPairs, renderGuide, showResult } from './view.js';
import { flyKey } from './keyfx.js';
import { ICONS } from './icons.js';
import { sfx, soundPrefs, bgmState, nextBgm } from './sound.js';
import { onTheme } from './theme.js';
import { mountSettings } from './settings.js';
import { startTutorial } from './tutorial.js';
import { createTips } from './tips.js';
import { ECON, createEconomy, rewardOf } from './economy.js';
import { spendFx, shortFx } from './coinfx.js';
import { createHome } from './home.js';
import { createShop } from './shop.js';
import { createMe } from './me.js';
import { playWin } from './result.js';
import { starsOf } from './stars.js';
import { rewardAd, WEB_NO_AD } from './ads.js';
import { wireApp } from './app.js';
import { mountLeave } from './leave.js';
import { createResume } from './resume.js';
import { mountLens } from './lens.js';

const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const STEP = 220; // 1배속에서 한 바퀴(공격블럭마다 블럭 하나)에 걸리는 ms
const stage = createStage($('stage'));
const lens = mountLens({ canvas: $('stage'), stage, cols: $('cols'), onLight: () => sfx('tap') }); // FR-5 두 손가락 확대·색 강조
let tut = null, tips = null, home = null, shop = null, me = null, leave = null; // 온보딩(S2) · 처음 볼 때 한마디(S2-2) · 처음 화면(S3)
const ONB = 'pixelcrew.onboarded';
const onboarded = () => { try { return localStorage.getItem(ONB) === '1'; } catch { return true; } }; // 저장이 막힌 브라우저에서는 매번 띄우지 않는다
function howTo(style) {
  tut?.end();
  tut = startTutorial({ stage, canvas: $('stage'), cols: $('cols'), style, onDone: () => { tut = null; try { localStorage.setItem(ONB, '1'); } catch { /* 저장 못 함 */ } } });
}
const cache = {};
const g = { keys: [], k: 0, lv: null, s: null, snap: null, arm: null, burn: 0, speed: +q.get('speed') || 1, freeSpeed: !!q.get('speed'), feverUntil: 0, rush: false, over: null, acc: 0 };
const FAST = q.get('fast') ? 40 : 1; // 화면 점검용
// 경제 1차(economy.js): 아이템은 보유 개수 → 다 쓰면 코인으로 산다(한 번 더 눌러 확인, FR-6). 막혔을 때의 「칸 하나 더」가 옛 "이어 하기"를 대신한다
const eco = createEconomy();
const saved = createResume(); // FR-3 이어 하기(js/resume.js)
// 하던 판 저장: 누를 때·아이템·1초마다·화면이 숨을 때. 안 누른 판·깬 판·온보딩 중은 저장하지 않는다
function keep() { if (g.lv && g.moved && g.over !== 'win' && !tut && !home?.isOpen()) saved.save(g.k, g.lv, g.s, { adRevive: g.adRevive }); }
const coinStat = () => $('coins').closest('.stat');
const NAMES = { undo: '되돌리기', extra: '칸 하나 더', x2: '2배속 30분', x4: '4배속 30분' };
// 보유분이 있으면 쓰고, 없으면 코인. sure = 이미 값을 보고 고른 경우(실패 창 단추) → 확인 없이
function pay(id, sure = false) {
  if (eco.count(id) > 0) { eco.use(id); return true; }
  const price = ECON.price[id];
  if (eco.coins() < price) { shortFx(coinStat()); toast(`코인이 모자라요. ${NAMES[id]}에는 코인 ${price}개가 필요해요`); return false; }
  if (!sure && g.arm !== id) {
    g.arm = id; clearTimeout(g.armT); g.armT = setTimeout(() => { g.arm = null; hud(); }, 2600);
    toast(`한 번 더 누르면 코인 ${price}개로 ${NAMES[id]}${id[0] === 'x' ? '을 사요' : '를 써요'}`); hud(); return false;
  }
  g.arm = null; const before = eco.coins();
  if (id[0] === 'x') eco.speedPass(+id[1]); else eco.use(id);
  spendFx({ stat: coinStat(), num: $('coins'), target: $(id[0] === 'x' ? 'speed' : id), before, after: eco.coins() });
  return true;
}
// 아이템 단추 오른쪽 위: 가진 개수, 없으면 코인 값(누르면 한 번 더 확인)
const badge = id => (g.arm === id ? ['확인', 'arm'] : eco.count(id) > 0 ? [eco.count(id), ''] : [`🪙${ECON.price[id]}`, 'price']);

const renderCols = (root, s) => paintCols(root, s, g.keys); // 열쇠가 날아오는 중인 자물쇠도 함께 그린다

// 아이템 버튼: 아이콘 + 이름 + 남은 횟수 표시
// 가 꽃밭: 생성기로 그린 아이템 아이콘(img/item-<이름>.png)이 있는 것은 그림으로
const ITEM_IMG = { extra: 'item-extra', speed: 'item-speed', undo: 'item-undo', restart: 'item-restart' };
const ITEM_HAVE = new Set(['extra', 'speed', 'undo', 'restart']);
const itemIcon = id => (document.documentElement.dataset.crew === 'bee' && ITEM_HAVE.has(id)
  ? `<img alt="" src="${new URL(`../img/${ITEM_IMG[id]}.png`, import.meta.url).href}">` : ICONS[id]);
function item(id, label, n, cls = '') {
  const html = `<span class="ic">${itemIcon(id)}</span><span class="lb">${label}</span>` + (n === undefined ? '' : `<span class="cnt ${cls}">${n}</span>`);
  if ($(id).dataset.html !== html) { $(id).innerHTML = html; $(id).dataset.html = html; } // 그림을 다시 받지 않게
}
function toast(text) { $('toast').textContent = text; clearTimeout(toast.t); toast.t = setTimeout(() => { $('toast').textContent = ''; }, 2200); }
function banner(text) { const b = $('banner'); b.textContent = text; b.hidden = !text; }

// 값이 바뀔 때만 쓴다(hud는 게임 한 걸음마다 불려 4배속이면 한 프레임에 여러 번 — 같은 값을 다시 쓰면 점수판을 또 그린다)
const put = (id, v) => { const e = $(id); if (e.textContent === v) return false; e.textContent = v; return true; };
function hud() {
  const { lv, s } = g, working = s.slots.filter(t => canWork(s, t)).length;
  const pct = Math.round(s.nGone / lv.board.total * 100);
  if (put('progress', pct + '%')) { const bar = $('progress').closest('.prog'); bar.style.setProperty('--p', pct + '%'); bar.setAttribute('aria-valuenow', pct); }
  put('score', s.score.toLocaleString('ko-KR'));
  if (!$('coins').dataset.rolling) put('coins', String(eco.coins()));
  put('mult', '×' + working);
  if (working > g.peak) g.peak = working; // 마이페이지 「최고 함께」
  $('undo').disabled = !g.snap || g.over === 'win';
  $('extra').disabled = g.over === 'win';
  item('undo', '되돌리기', ...badge('undo'));
  item('extra', '칸 하나 더', ...badge('extra'));
}
// 배속: 1배는 늘, 2·4배는 배속권(남은 시간)으로. 누를 때마다 1 → 2 → 4 → 1. 권이 없으면 30분을 코인으로(한 번 더 눌러 확인)
function showSpeed() {
  const left = eco.passLeft(g.speed);
  if (g.speed === 1 || g.freeSpeed) item('speed', `${g.speed}배속`);
  else item('speed', `${g.speed}배속`, `${Math.max(1, Math.ceil(left / 60000))}분`, 'time');
}
function speed() {
  const nxt = g.speed === 1 ? 2 : g.speed === 2 ? 4 : 1;
  const set = x => { g.speed = x; g.burn = 0; };
  if (nxt === 1 || g.freeSpeed || eco.passLeft(nxt) > 0) set(nxt);
  else if (nxt === 2 && eco.passLeft(4) > 0) set(4); // 2배속권은 없고 4배속권이 있으면 건너뛴다
  else if (pay('x' + nxt)) set(nxt);
  else if (g.arm !== 'x' + nxt) set(1); // 코인이 모자라면 1배속으로 돌아간다(확인 기다리는 중이면 그대로)
  showSpeed();
}
function burnSpeed(dt) { // 배속권 시간 쓰기(1초마다 저장)
  if (g.speed === 1 || g.freeSpeed || g.over) return;
  g.burn += dt; if (g.burn < 1000) return;
  eco.burnPass(g.speed, g.burn); g.burn = 0;
  if (eco.passLeft(g.speed) <= 0) { g.speed = 1; toast('배속권 시간이 끝나 1배속으로 돌아왔어요'); }
  showSpeed();
}

// fresh = 「다시」(저장본을 지우고 처음부터) · blank = 앱을 켤 때 지도 뒤에 미리 여는 판(저장본을 읽지도 지우지도 않는다)
function start(k, fresh = false, blank = false) {
  if (tut) { tut.end(); tut = null; } // 판을 바꾸거나 다시 하면 온보딩을 닫는다(다시 보기는 howTo가 새로 띄움)
  g.k = k;
  g.lv = cache[k] || (cache[k] = generate(ALL[k], +q.get('seed') || ALL[k].seed || k + 1));
  if (fresh) saved.drop(k);
  const back = fresh || blank ? null : saved.load(k, g.lv), s0 = back?.s;
  Object.assign(g, { keys: [], s: s0 || newState(g.lv), snap: null, arm: null, paid: false, adDouble: false, adRevive: !!(s0 && back.p.adRevive), lastTap: 0, feverUntil: 0, rush: false, over: null, acc: 0, moved: !!s0, kept: 0, peak: 0 });
  stage.reset(g.lv, g.s); lens.reset();
  $('cols').dataset.shown = '';
  renderCols($('cols'), g.s);
  renderGuide($('guide'), k);
  $('level').value = k; lockPick();
  $('result').hidden = true;
  banner('');
  hud();
  const grade = ALL[k].grade;
  if (s0) toast('하던 곳부터 이어 해요');
  else if (grade === '어려움' || grade === '아주 어려움') toast(`${grade} 판입니다. 작업 칸이 모자라기 쉬우니 누르는 순서를 생각해 보세요.`);
}

// 글 대신 움직임: 요소가 흔들리거나(nope) 깜빡인다(point)
function cue(node, cls) { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }
const boxNode = x => $('cols').querySelector(`[data-id="${x.id}"]`) || $('cols').children[g.s.cols.findIndex(col => col.includes(x))]; // 안 보이는 깊이면 그 줄

// 못 누르는 공격블럭을 눌렀다: 그 공격블럭이 흔들리고, 먼저 해야 할 것이 깜빡인다
function refuse(c) {
  const x = g.s.cols[c][0], free = g.s.slots.filter(t => !t).length, rest = g.s.cols.flat();
  cue($('cols').querySelector(`button.box[data-col="${c}"]`), 'nope'); sfx('nope');
  if (blockedByGroup(g.s, c)) { rest.filter(y => y !== x && y.grp === x.grp).forEach(y => cue(boxNode(y), 'point')); tips?.hit('gather', c); } // 「먼저」 공격블럭부터
  else if (x.pair && free >= 2) { rest.filter(y => y !== x && y.pair === x.pair).forEach(y => cue(boxNode(y), 'point')); tips?.hit('pair', c); } // 짝 상대가 앞줄로 와야
  else { stage.flashSlots(); tips?.hit('extra'); } // 작업 칸이 모자람
}

function tapCol(c, byUser = true) {
  if (g.over || !g.s.cols[c].length) return false;
  if (g.keys.some(w => w.col === c && w.depth === 0)) { if (byUser) { cue($('cols').children[c]?.querySelector('.lock'), 'nope'); sfx('nope'); stage.pointKeys(); } return false; } // 열쇠가 아직 오는 중
  if (!canTap(g.s, c)) { if (byUser) refuse(c); return false; }
  if (byUser) { g.snap = cloneState(g.s); g.lastTap = performance.now(); g.moved = true; }
  const x = g.s.cols[c][0], before = g.s.cols.map(col => col.length);
  sfx('tap');
  for (const ev of tap(g.lv, g.s, c)) {
    if (ev.type === 'merge') { stage.merge(ev); sfx('merge'); stage.sayAtSlot(ev.from.length ? `모았다! ${ev.from.length}칸 비움` : '모았다!', ev.into, '#ffe066'); }
  }
  // 화면에 남아 있는 자물쇠보다 앞의 공격블럭이 나가면(짝은 두 줄) 자물쇠도 그만큼 앞으로
  g.keys = g.keys.filter(w => (w.depth -= before[w.col] - g.s.cols[w.col].length) >= 0);
  renderCols($('cols'), g.s);
  hud(); if (byUser) keep();
  if (byUser && x.color !== SOLDIER && !x.mark && !g.s.avail[x.color]?.length) tips?.hit('undo'); // 지금 나를 블럭이 없는 공격블럭을 넣었다
  return true;
}

// 열쇠 블럭: 계산에서는 자물쇠가 이미 풀렸다. 화면은 일꾼이 열쇠 블럭에 닿아 열쇠가 날아가 열 때까지 자물쇠를 남겨 둔다
// 그림 블럭을 먹을 때: 짧은 사이에 많이 먹을수록 음이 올라간다(0.4초 안의 수 / 3, 최대 8단)
const picks = [];
stage.onPick(kind => {
  if (kind !== 'pick') { sfx(kind); if (kind === 'bite') tips?.hit('web'); return; }
  const now = performance.now(); picks.push(now); while (picks[0] < now - 400) picks.shift();
  sfx('pick', Math.min(8, Math.floor(picks.length / 3)));
});
stage.onKey((cell, from) => { const key = g.keys.find(w => w.cell === cell && !w.flying); if (key) { key.flying = true; flyTo(key, from); tips?.hit('lock', key.col); } });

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
  const { s } = g, nx = (g.k + 1) % ALL.length, k0 = g.k;
  const next = () => (home ? toHome(k0) : start(nx)); // 처음 화면이 있으면 지도로 돌아가 꿀벌이 다음 판으로 옮겨 간다
  sfx(g.over === 'win' ? 'win' : 'fail');
  if (g.over === 'win') {
    banner('');
    saved.drop(g.k);
    if (!g.paid) {
      const have0 = eco.coins(), a = eco.honeyRatio();
      g.gain = eco.finishLevel(s.coins, s.score, ALL[g.k].grade, g.k); g.paid = true; lockPick();
      g.win = { have0, a, b: g.gain.replay ? a : a + s.score / ECON.jar }; // 꿀단지 비율(넘치면 1을 넘는다 — 넘친 만큼 상자)
      hud();
    }
    // S4 이긴 창(js/result.js) — 숫자는 결과 창이 차례로 채운다
    eco.keepStars(g.k, starsOf(g.k, s.score)); eco.keepBest(g.k, s.score, g.peak);
    playWin($('result'), { k: g.k, score: s.score, stars: starsOf(g.k, s.score), replay: !!g.gain.replay, boxes: g.gain.boxes,
      gain: { coins: g.gain.coins, reward: rewardOf(ALL[g.k].grade), gems: Math.round(s.coins / 5) },
      honey: { a: g.win.a, b: g.win.b }, have0: g.win.have0, have1: eco.coins(),
      instant: (FAST > 1 && q.get('fx') !== '1') || matchMedia('(prefers-reduced-motion: reduce)').matches, // 점검(fast)은 바로 끝 장면, fx=1이면 연출까지
      onNext: next, onAgain: () => start(g.k, true), onAd: double });
  } else {
    $('result').className = 'result'; $('result').onclick = null;
    const has = id => (eco.count(id) > 0 ? `${eco.count(id)}개 있음` : `코인 ${ECON.price[id]}개`); // 2026-12-10 사용자: 「가진 것 1개」가 코인으로 읽힘
    showResult($('result'), 'fail', ['들어간 공격블럭이 모두 나를 블럭이 없어요.', '「칸 하나 더」를 쓰면 작업 칸이 1개 열려 이어 할 수 있어요.', `가진 코인 ${eco.coins()}개`],
      [[`칸 하나 더 · ${has('extra')}`, () => extra(true), !eco.count('extra') && eco.coins() < ECON.price.extra], ...(g.adRevive ? [] : [['광고 보고 칸 하나 더', revive]]), [`되돌리기 · ${has('undo')}`, () => undo(true), !g.snap || (!eco.count('undo') && eco.coins() < ECON.price.undo)], ['다시 하기', () => start(g.k, true)]]);
  }
}


function undo(sure = false) {
  if (!g.snap || g.over === 'win' || !pay('undo', sure)) return;
  // 되돌려도 이미 쓴 「칸 하나 더」는 남긴다
  while (g.snap.slots.length < g.s.slots.length) addSlot(g.snap);
  g.s = g.snap; g.snap = null; g.over = null; g.rush = false; g.keys = [];
  stage.reset(g.lv, g.s);
  renderCols($('cols'), g.s);
  $('result').hidden = true; banner(''); hud();
  sfx('undo'); toast('방금 누른 공격블럭을 취소했어요'); keep();
}

function extra(sure = false) {
  if (g.over === 'win' || !pay('extra', sure)) return;
  openSlot();
}
// 보상형 광고(js/ads.js — 웹판은 광고 없이 바로): 결과 창 코인 2배 · 막혔을 때 칸 하나 더(판마다 한 번)
const NO_AD = '웹판은 광고 없이 바로 드려요';
async function double() {
  if (g.adDouble || !g.gain || g.gain.replay || !(await rewardAd('double'))) return null;
  g.adDouble = true; eco.gift(g.gain.coins); hud();
  if (WEB_NO_AD) toast(NO_AD); sfx('item');
  return eco.coins();
}
async function revive() {
  if (g.over !== 'fail' || g.adRevive || !(await rewardAd('revive'))) return;
  g.adRevive = true; openSlot(); if (WEB_NO_AD) toast(`작업 칸이 ${g.s.slots.length}개가 됐어요 · ${NO_AD}`);
}
function openSlot() {
  addSlot(g.s); g.over = null;
  stage.layout();
  markTappable($('cols'), g.s);
  $('result').hidden = true; hud();
  sfx('item'); toast(`작업 칸이 ${g.s.slots.length}개가 됐어요`); keep();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  tips?.tick(now);
  if (g.paused || home?.isOpen()) { requestAnimationFrame(frame); return; } // 설정 시트·처음 화면이 열린 동안 멈춤
  burnSpeed(dt);
  const fever = now < g.feverUntil;
  if (!fever && !g.rush && !$('banner').hidden && !g.over) banner('');
  const k = g.speed * FAST * (g.rush ? 3 : fever ? 1.5 : 1);
  g.acc += dt * k;
  while (g.acc >= STEP) { g.acc -= STEP; tick(); }
  if ((g.kept += dt) >= 1000) { g.kept = 0; keep(); }
  stage.frame(dt * k);
  $('stage').classList.toggle('fever', fever || g.rush);
  if (g.over === 'win' && $('result').hidden && !stage.busy()) finish();
  requestAnimationFrame(frame);
}

// 판 고르기 = 지도와 같은 규칙(2026-12-12 사용자 "메인에서는 진행하지 않은 판은 disabled"): 아직 안 깬 첫 판까지만 고를 수 있다
function lockPick() {
  const now = ALL.findIndex((_, i) => !eco.cleared(i)), open = now < 0 ? ALL.length - 1 : now;
  [...$('level').options].forEach((o, k) => { o.disabled = k > open && k !== g.k; });
}

function setup() {
  ALL.forEach((d, k) => $('level').add(new Option(labelOf(k, PICS[d.pic].name), k)));
  lockPick();
  for (const [key, c] of Object.entries(CREWS)) $('crew').add(new Option(`${c.label} ${c.name} → ${c.home}`, key));
  $('crew').value = q.get('crew') in CREWS ? q.get('crew') : 'bee';
  if (q.get('floor')) document.documentElement.dataset.floor = q.get('floor'); // 바닥 그림 비교용(7·2026)
  const setCrew = () => { stage.setCrew($('crew').value); document.documentElement.dataset.crew = $('crew').value; if (g.s) { renderCols($('cols'), g.s); hud(); } showSpeed(); item('restart', '다시'); };
  $('crew').addEventListener('change', setCrew);
  // 설정(S1): 화면 모드·소리·진동은 settings.js가 저장한다. 게임 방법 다시 보기는 온보딩(S2) 전까지 체험 1판
  const settings = mountSettings($('settings'), { onToggle: on => { g.paused = on; }, onHowTo: () => { home?.close(); start(0, true); howTo('c'); } });
  leave = mountLeave({ onToggle: on => { g.paused = on; } });
  wireApp({ g, settings, leave, get home() { return home; }, get shop() { return shop; }, get me() { return me; }, toHome: () => leaveTo() }); // 앱 셸: 뒤로 버튼·화면 알림(js/app.js)
  onTheme(() => { stage.layout(); if (g.s) renderCols($('cols'), g.s); });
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
  $('undo').addEventListener('click', () => undo());
  $('extra').addEventListener('click', () => extra());
  $('restart').addEventListener('click', () => start(g.k, true));
  addEventListener('visibilitychange', () => { if (document.hidden) keep(); }); addEventListener('pagehide', keep); // 앱을 내리거나 끌 때
  $('speed').addEventListener('click', speed);
  showSpeed(); item('restart', '다시');
  window.addEventListener('resize', () => { stage.layout(); linkPairs($('cols'), g.s); });
  // ?lv=1~7 체험 판, ?st=n 판 공장의 n판
  const k0 = q.get('st') ? LEVELS.length + +q.get('st') - 1 : (+q.get('lv') || 1) - 1;
  const homeFirst = !['lv', 'st', 'demo', 'tut'].some(x => q.has(x)) && q.get('home') !== '0';
  start(Math.max(0, Math.min(ALL.length - 1, k0)), false, homeFirst);
  requestAnimationFrame(frame);
  if (q.get('demo')) demo();
  // 온보딩(S2, 2026-12-09 사용자 선택 "다) 반장 꿀벌 말풍선"): 처음 한 번, 체험 1판에서. ?tut=a|b|c 는 시안 비교용(저장값과 무관하게 띄움)
  // 처음 볼 때 한마디(S2-2): 온보딩 중·설정 열림 동안은 쉰다. ?tips=0 은 점검용으로 끈다
  if (q.get('tips') !== '0' && !q.get('demo')) tips = createTips({ g, stage, canvas: $('stage'), blocked: () => !!tut || g.paused || !!home?.isOpen() });
  const tq = q.get('tut');
  // 처음 화면(S3): 주소로 판을 고르지 않았으면 판 지도부터. ?home=0 은 끈다
  if (homeFirst) { mountHome(); return; }
  if (g.k === 0 && (['a', 'b', 'c'].includes(tq) || (!q.get('demo') && !onboarded()))) howTo(['a', 'b', 'c'].includes(tq) ? tq : 'c');
}

// 처음 화면: 시작 → 그 판(처음 실행이면 체험 1판 + 온보딩) · 게임 머리의 지도 단추 → 처음 화면
function mountHome() {
  home = createHome({ eco, resumable: k => saved.has(k), onStart: k => { home.close(); start(k); if (k === 0 && !onboarded()) howTo('c'); }, onSettings: () => $('settings').click(), onShop: () => shop.open(), onMe: () => me.open() });
  me = createMe({ eco, sound: sfx, onReplay: k => { home.close(); start(k, true); } }); // 앨범 「다시 하기」 = 깬 판 처음부터(보상 없음)
  shop = createShop({ eco, sound: sfx, onChange: () => { if (home.isOpen()) home.open(); if (g.s) hud(); } });
  $('to-home').hidden = false; $('level').closest('label').hidden = true; // 판 고르기는 지도가 맡는다
  $('to-home').addEventListener('click', () => leaveTo());
  home.open();
}
// 풀이 중이면 확인 창부터(js/leave.js). 지도 단추·기기 뒤로 버튼 공통
function leaveTo() { if (g.lv && !g.over && g.moved) leave.ask(() => toHome()); else toHome(); }
function toHome(from) { keep(); tut?.end(); tut = null; $('result').hidden = true; home.open(from); }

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
window.__play = { lens, stage, shop: () => shop, me: () => me, ads: { double, revive }, starsOf, home: () => (home ? { open: home.isOpen(), now: home.now() } : null), tut: () => tut?.step() ?? (onboarded() ? 'done' : null), tip: () => tips?.now() ?? null, tipsSeen: () => tips?.seen() ?? [], g, tapCol, bgm: bgmState, nextBgm, soundKit: () => soundPrefs().kit, coins: eco.coins, eco, workers: () => stage.count(), scouts: () => stage.scouts(), cellBox: i => stage.cellBox(i), tubBox: k => stage.tubBox(k) };
