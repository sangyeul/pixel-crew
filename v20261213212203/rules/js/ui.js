// 규칙 시제품 화면. 판 계산은 누르는 순간 끝나고, 화면은 그 결과를 일꾼 움직임으로 따라 보여 준다.
import { PICTURES, PALETTE } from './pictures.js';
import { newState, cloneState, tap, canTap, status, frontier, scoreOf } from './engine.js';
import { generate, solve, bestScore } from './gen.js';
import { pickHard, randomWinRate, greedyWins } from './pick.js';

const RULES = {
  stack: { tab: '가 · 쌓기', text: '아래에서 위로 쌓아요. 맨 아랫줄이거나, 바로 아래 칸이 채워진 칸에만 놓을 수 있어요.' },
  spread: { tab: '나 · 번지기', text: '★ 씨앗 칸은 처음부터 채워져 있어요. 이미 놓인 조각과 맞닿은(위·아래·왼쪽·오른쪽) 칸에만 놓을 수 있어요.' },
  edge: { tab: '다 · 테두리부터', text: '가장자리에서 안쪽으로 채워요. 가장자리 칸이거나, 놓인 조각과 맞닿은 칸에만 놓을 수 있어요.' },
};
const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const view = { rule: q.get('rule') || 'stack', pic: q.has('pic') ? +q.get('pic') : PICTURES.findIndex(p => p.id === 'windmill'), seed: +(q.get('seed') || 1), speed: 2 };
let startToken = 0;
let game, shown, timers = [], hintCol = -1;

function start() {
  const nSlots = +$('slotsN').value, merge = +$('merge').value;
  const hard = $('pick').value === 'hard';
  const g = hard ? pickHard(PICTURES[view.pic], view.rule, nSlots, view.seed, merge, { candidates: PICTURES[view.pic].rows.length > 60 ? 4 : 20 })
    : generate(PICTURES[view.pic], view.rule, nSlots, view.seed, 4, merge);
  game = { board: g.board, cols: g.cols, nSlots, state: newState(g.board, g.cols, nSlots), history: [], taps: 0, undos: 0,
    score: 0, maxMult: 1, goal: null, merge: g.mergeRate };
  $('levelStat').textContent = '';
  flush();
  buildBoard();
  render();
  // 별 기준(최고점 근사)은 큰 판에서 시간이 걸리니 화면을 먼저 그리고 나서 계산한다
  const token = ++startToken, big = g.board.cells.length > 2000;
  setTimeout(() => {
    if (token !== startToken) return;
    const top = bestScore(g.board, g.cols, nSlots, big ? 20 : 300, g.solution);
    game.goal = [0.4, 0.7, 0.9].map(r => Math.round(top.score * r / 10) * 10);
    renderScore();
    showLevelStat(g, nSlots, hard);
  }, 30);
}

// 이 판이 얼마나 어려운지: 아무렇게나 누를 때 완성 비율, 많이 놓이는 상자부터 누를 때 성공 여부
function showLevelStat(g, nSlots, hard) {
  const rate = g.rate ?? randomWinRate(g.board, g.cols, nSlots, 40, 1);
  const greedy = g.greedy ?? greedyWins(g.board, g.cols, nSlots);
  $('levelStat').textContent = `이 판${hard ? `(후보 ${g.tried}개 중 가장 어려운 판)` : ''}: 아무렇게나 누르면 완성 ${Math.round(rate * 100)}% · `
    + `당장 많이 놓이는 상자부터 누르면 ${greedy ? '성공' : '실패'}`;
}

function buildBoard() {
  const b = game.board, el = $('board');
  el.style.gridTemplateColumns = `repeat(${b.w}, 1fr)`;
  el.classList.toggle('big', b.w > 40);
  el.classList.toggle('mid', b.w > 20 && b.w <= 40);
  el.style.width = `${100 * +$('zoom').value}%`;
  el.innerHTML = b.cells.map((ch, i) => `<div class="cell${i === b.seed ? ' seed' : ''}" style="--c:${PALETTE[ch].hex}"><i></i></div>`).join('');
  sizeBlocks();
}

// 블럭 크기에 맞춰 입체감 두께와 틈을 정한다(블럭이 5px보다 작으면 틈을 없앤다)
function sizeBlocks() {
  const el = $('board'), px = el.clientWidth / game.board.w;
  el.style.setProperty('--bv', `${Math.max(1, Math.round(px * 0.14))}px`);
  el.classList.toggle('nogap', px < 5);
}

function render() {
  const { board: b, state: s } = game, cells = $('board').children;
  const fr = frontier(b, s), can = new Set(fr.cells);
  for (let i = 0; i < cells.length; i++) {
    cells[i].classList.toggle('done', shown[i] === 1);
    cells[i].classList.toggle('can', can.has(i));
  }
  $('board').classList.toggle('nohelp', !$('help').checked);
  if (game.merge < +$('merge').value) fr.note = ` (이 배치는 풀이를 찾느라 난이도를 ${game.merge}로 낮춤)`;
  const parts = Object.entries(fr.counts).sort((x, y) => y[1] - x[1])
    .map(([ch, n]) => `<span class="chip" style="background:${PALETTE[ch].hex}"></span>${PALETTE[ch].name} ${n}`);
  $('open').innerHTML = ($('help').checked && parts.length ? '지금 놓을 수 있는 칸: ' + parts.join(' · ') : '') + (fr.note || '');
  renderSlots(); renderQueue(); renderMsg(); renderScore();
  $('undo').disabled = !game.history.length;
}

function renderSlots() {
  $('slots').innerHTML = game.state.slots.map(x => x
    ? `<div class="slot busy wait" style="background:${PALETTE[x.color].hex}">${PALETTE[x.color].name}<br>${x.left}개 기다림</div>`
    : '<div class="slot">빈 칸</div>').join('');
}

function renderQueue() {
  const s = game.state;
  $('queue').innerHTML = s.cols.map((col, c) => {
    const rest = col.slice(s.ptr[c]);
    const items = rest.slice(0, 4).map((box, k) => {
      const cls = k === 0 ? 'box' + (c === hintCol ? ' hinted' : '') : 'box back';
      const dis = k === 0 && canTap(s, c) && status(game.board, s) === 'play' ? '' : 'disabled';
      return `<button class="${cls}" data-col="${c}" ${dis} style="background:${PALETTE[box.color].hex}"
        aria-label="${PALETTE[box.color].name} ${box.n}개">${box.n}</button>`;
    });
    const more = rest.length > 4 ? `<div class="more">+${rest.length - 4}</div>` : '';
    return `<div class="col">${items.join('')}${more}</div>`;
  }).join('');
}

const stars = () => (game.goal || []).filter(x => game.score >= x).length;

function renderScore() {
  const g = game.goal;
  if (!g) { $('score').innerHTML = `점수 <b>${game.score.toLocaleString()}</b><span class="goal">별 기준 계산 중…</span>`; return; }
  const n = g.findIndex(x => game.score < x);
  const goal = n < 0 ? '★★★ 달성' : `다음 ${'★'.repeat(n + 1)} ${g[n].toLocaleString()}`;
  $('score').innerHTML = `점수 <b>${game.score.toLocaleString()}</b><span class="goal">${goal} · 최대 연쇄 ×${game.maxMult}</span>`;
}

function showCombo(r) {
  const el = $('combo');
  el.textContent = `연쇄 ×${r.mult}!  +${r.points}`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}

function renderMsg() {
  const st = status(game.board, game.state), el = $('msg');
  el.className = 'msg ' + st;
  el.textContent = st === 'win' ? `완성! ${'★'.repeat(stars()) || '별 없음'} · 상자 ${game.taps}번 · 되돌리기 ${game.undos}번`
    : st === 'fail' ? '작업 칸이 전부 기다리는 중이에요. 되돌리기를 눌러 보세요.' : '';
}

function flush() {
  timers.forEach(clearTimeout); timers = [];
  $('fly').innerHTML = '';
  shown = game.state.filled.slice();
}

function center(el) {
  const a = el.getBoundingClientRect();
  return { x: a.left + a.width / 2, y: a.top + a.height / 2 };
}

// 놓인 조각을 하나씩 작업 칸에서 판으로 날려 보낸다
function animate(events) {
  const wrap = $('fly'), cells = $('board').children, slots = $('slots').children;
  // 조각이 많은 상자는 간격을 좁혀 한 상자가 2초 안에 끝나게 한다
  const travel = 520 / view.speed, gap = Math.min(90, 2000 / Math.max(1, events.length)) / view.speed;
  events.forEach((ev, k) => {
    timers.push(setTimeout(() => {
      const from = center(slots[ev.slot]), to = center(cells[ev.cell]);
      const dot = document.createElement('b');
      dot.style.cssText = `left:${from.x}px;top:${from.y}px;background:${PALETTE[ev.color].hex};transition-duration:${travel}ms`;
      wrap.append(dot);
      requestAnimationFrame(() => requestAnimationFrame(() => { dot.style.left = to.x + 'px'; dot.style.top = to.y + 'px'; }));
      timers.push(setTimeout(() => {
        dot.remove(); shown[ev.cell] = 1;
        cells[ev.cell].classList.add('done', 'pop');
      }, travel));
    }, k * gap));
  });
}

function onTap(col) {
  const before = cloneState(game.state);
  const events = tap(game.board, game.state, col);
  if (!events) return;
  game.history.push({ state: before, score: game.score, maxMult: game.maxMult }); game.taps++; hintCol = -1;
  const r = scoreOf(events);
  game.score += r.points; game.maxMult = Math.max(game.maxMult, r.mult);
  render();
  animate(events);
  if (r.mult > 1) showCombo(r);
}

function onUndo() {
  if (!game.history.length) return;
  const h = game.history.pop();
  game.state = h.state; game.score = h.score; game.maxMult = h.maxMult; game.undos++; hintCol = -1;
  flush(); render();
}

function onHint() {
  const path = solve(game.board, game.state);
  if (path && path.length) { hintCol = path[0]; render(); return; }
  $('msg').className = 'msg fail';
  $('msg').textContent = '여기서는 완성할 길이 없어요. 되돌리기를 눌러 보세요.';
}

function setup() {
  $('tabs').innerHTML = Object.entries(RULES).map(([id, r]) => `<button role="tab" data-rule="${id}">${r.tab}</button>`).join('');
  $('pic').innerHTML = PICTURES.map((p, i) => `<option value="${i}">${p.name}</option>`).join('');
  $('pic').value = view.pic;
  if (q.get('slots')) $('slotsN').value = q.get('slots');
  $('tabs').onclick = e => { const id = e.target.dataset.rule; if (id) { view.rule = id; syncTabs(); start(); } };
  $('pic').onchange = e => { view.pic = +e.target.value; start(); };
  $('slotsN').onchange = start;
  $('merge').onchange = start;
  $('pick').onchange = start;
  $('zoom').onchange = () => { $('board').style.width = `${100 * +$('zoom').value}%`; sizeBlocks(); };
  addEventListener('resize', sizeBlocks);
  if (q.get('merge')) $('merge').value = q.get('merge');
  if (q.get('zoom')) $('zoom').value = q.get('zoom');
  $('help').onchange = render;
  $('queue').onclick = e => { const b = e.target.closest('button[data-col]'); if (b && !b.disabled) onTap(+b.dataset.col); };
  $('undo').onclick = onUndo;
  $('reset').onclick = start;
  $('hint').onclick = onHint;
  $('shuffle').onclick = () => { view.seed++; start(); };
  $('skip').onclick = () => { flush(); render(); };
  document.querySelectorAll('.spd').forEach(b => b.onclick = () => {
    view.speed = +b.dataset.v;
    document.querySelectorAll('.spd').forEach(x => x.classList.toggle('on', x === b));
  });
  syncTabs(); start();
}

function syncTabs() {
  document.querySelectorAll('#tabs button').forEach(b => {
    const on = b.dataset.rule === view.rule;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
  });
  $('ruleText').textContent = RULES[view.rule].text;
}

setup();
