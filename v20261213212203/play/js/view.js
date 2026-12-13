// 화면의 DOM 부분: 공격블럭 줄 · 기능 안내 · 결과 창. 상태를 읽어 그리기만 한다.
import { canTap, SOLDIER } from './core.js';
import { hexOf, nameOf, shade, isLight, PICS } from './pics.js';
import { LEVELS, ALL, FEATS, labelOf, markOf } from './levels.js';
import { ICONS, lockIcon } from './icons.js';
import { NAMES } from './world.js';
// 가 꽃밭 공격블럭 그림(생성기 원본을 색만 바꾼 것, scripts/props.py). 스타일 변수로 넘겨 CSS가 9칸 늘이기로 그린다
const blockImg = name => `url("${new URL(`../img/block-${name}.png`, import.meta.url).href}")`;

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const ROWS = 3; // 줄마다 보이는 공격블럭 수. 그 뒤에 몇 개가 더 있는지는 보여 주지 않는다(2026-12-08 사용자)
// 등급의 뜻(scripts/factory.mjs의 측정 기준을 풀어 쓴 것)
const GRADE_NOTE = {
  쉬움: '아무 공격블럭이나 눌러도 대부분 끝납니다.',
  보통: '지금 바로 나를 수 있는 색부터 누르면 끝납니다.',
  어려움: '바로 나를 수 있는 색부터 누르기만 하면 작업 칸이 꽉 찹니다. 어떤 공격블럭을 먼저 올려 둘지 생각해야 합니다.',
  '아주 어려움': '한 수 앞을 내다보며 눌러도 막히기 쉽습니다. 몇 수 앞까지 순서를 세워야 합니다.',
};

// 공격블럭 하나. front = 맨 앞줄(누를 수 있는 자리)
function boxEl(x, front, col, shown = false) {
  if (x.kind === 'lock') {
    const n = el('div', 'box lock' + (x.waiting ? ' waiting' : ''));
    n.innerHTML = `<span class="ico">${lockIcon(document.documentElement.dataset.crew)}</span>`;
    n.style.setProperty('--blk', blockImg('empty'));
    n.dataset.id = x.id; n.setAttribute('role', 'img'); n.setAttribute('aria-label', x.waiting ? '자물쇠, 열쇠가 오는 중' : '자물쇠, 열쇠 블럭을 나르면 풀림');
    return n;
  }
  const secret = x.hidden && !front && !shown, n = el(front ? 'button' : 'div', 'box' + (secret ? ' secret' : x.hidden && shown && !front ? ' flip' : ''));
  n.dataset.id = x.id;
  if (front) { n.type = 'button'; n.dataset.col = col; }
  n.style.setProperty('--blk', blockImg(secret ? 'hidden' : NAMES[x.color]));
  if (!secret) {
    const hex = hexOf(x.color);
    n.style.setProperty('--c', hex); n.style.setProperty('--cd', shade(hex, -0.38));
    n.dataset.color = x.color; // 색 강조(js/lens.js) — 숨은 색은 알려 주지 않는다
    n.style.setProperty('--ink', isLight(hex) ? '#2a1f14' : '#fff');
  }
  if (x.color === SOLDIER && !secret) { n.classList.add('soldier'); const i = el('span', 'ico'); i.innerHTML = ICONS.sword; n.append(i); }
  n.append(el('span', 'num', secret ? '?' : x.n));
  if (x.grp) n.append(el('span', 'tag', x.mark ? '◎ 모음' : '먼저'));
  if (x.pair) n.dataset.pair = x.pair;
  const what = secret ? '숨은 색 공격블럭' : x.color === SOLDIER ? `병사 ${x.n}` : `${nameOf(x.color)} ${x.n}`;
  n.setAttribute('aria-label', what + (x.mark ? ', 모으는 공격블럭' : x.grp ? ', 모으는 공격블럭보다 먼저 올릴 공격블럭' : '') + (x.pair ? ', 옆 줄 공격블럭과 짝' : ''));
  return n;
}

// waiting = 계산에서는 풀렸지만 열쇠가 아직 날아오는 자물쇠 [{ id, col, depth }] — 연출이 끝날 때까지 그 자리에 그린다
export function renderCols(root, s, waiting = []) {
  root.replaceChildren();
  root.style.setProperty('--n', s.cols.length);
  const cols = s.cols.map((real, c) => {
    const col = real.slice();
    for (const w of waiting.filter(w => w.col === c).sort((a, b) => a.depth - b.depth)) col.splice(Math.min(w.depth, col.length), 0, { kind: 'lock', id: w.id, waiting: true });
    return col;
  });
  // 눈에 보이는 색이 한 가지뿐이면 물음표가 뜻이 없다(2026-12-08 사용자) → 숨은 공격블럭을 뒤집어 보여 준다.
  // 한 번 뒤집으면 그 판에서는 계속 보인다(뒤집힌 공격블럭이 다른 색이어도 다시 가리지 않는다). 판을 시작할 때 dataset.shown을 비운다.
  const seen = new Set(cols.flatMap(col => col.slice(0, ROWS).filter((x, d) => x.kind === 'box' && !(x.hidden && d > 0)).map(x => x.color)));
  const hasSecret = cols.some(col => col.slice(1, ROWS).some(x => x.hidden));
  const was = root.dataset.shown === '1', shown = was || (hasSecret && seen.size <= 1), flipNow = shown && !was;
  root.dataset.shown = shown ? '1' : '';
  cols.forEach((col, c) => {
    const lane = el('div', 'lane');
    col.slice(0, ROWS).forEach((x, d) => { const b = boxEl(x, d === 0, c, shown); if (!flipNow) b.classList.remove('flip'); lane.append(b); });
    if (!col.length) { const d = el('div', 'lane-done', '✓'); d.setAttribute('role', 'img'); d.setAttribute('aria-label', '이 줄은 다 보냈어요'); lane.append(d); } // 2026-12-10 사용자 시안 2-다
    root.append(lane);
  });
  markTappable(root, s);
  linkPairs(root, s);
}

// 짝: 옆 줄의 두 공격블럭을 선으로 잇는다(글자 표시 없음). 짝 하나가 아직 안 보이면 그쪽 줄로 짧은 선만 낸다.
export function linkPairs(root, s) {
  root.querySelector('svg.links')?.remove();
  const pairs = [...new Set(s.cols.flat().map(x => x.pair).filter(Boolean))];
  if (!pairs.length || !root.getBoundingClientRect) return;
  const R0 = root.getBoundingClientRect(), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'links'); svg.setAttribute('aria-hidden', 'true');
  const line = (x1, y1, x2, y2) => { for (const cls of ['rope-o', 'rope']) {
    const l = document.createElementNS(NS, 'line');
    Object.entries({ x1, y1, x2, y2, class: cls }).forEach(([k, v]) => l.setAttribute(k, v)); svg.append(l);
  } };
  const ghost = (x, y, width, height) => {
    const r = document.createElementNS(NS, 'rect');
    Object.entries({ x, y, width, height, rx: 8, class: 'ghost' }).forEach(([k, v]) => r.setAttribute(k, v)); svg.append(r);
  };
  const knot = (cx, cy) => { for (const [r, cls] of [[5.5, 'knot-o'], [3, 'knot']]) {
    const c = document.createElementNS(NS, 'circle');
    Object.entries({ cx, cy, r, class: cls }).forEach(([k, v]) => c.setAttribute(k, v)); svg.append(c);
  } };
  for (const k of pairs) {
    const ends = s.cols.map((col, c) => [c, root.querySelector(`.lane:nth-child(${c + 1}) [data-pair="${k}"]`), col.some(x => x.pair === k)]).filter(e => e[2]);
    if (ends.length !== 2) continue;
    const box = n => { const r = n.getBoundingClientRect(); return { l: r.left - R0.left, r: r.right - R0.left, y: r.top - R0.top + r.height / 2 }; };
    const [[ca, na], [, nb]] = ends;
    if (na && nb) { const a = box(na), b = box(nb); line(a.r - 6, a.y, b.l + 6, b.y); knot(a.r - 6, a.y); knot(b.l + 6, b.y); }
    else for (const [c, n] of ends) {
      // 짝이 아직 안 보이는 행(4행 이후)에 있으면: 옆 줄의 보이는 공격블럭 아래쪽까지 선을 내리고 끝에 둥근 매듭을 단다
      if (!n) continue;
      const a = box(n), right = c === ca, other = root.querySelector(`.lane:nth-child(${(right ? ends[1][0] : ca) + 1})`);
      // 옆 줄 3행 아래에 점선 빈 자리(아직 안 보이는 짝)를 그리고 선을 거기에 잇는다
      const o = other.getBoundingClientRect(), gx = o.left - R0.left + o.width * 0.2, gy = o.bottom - R0.top + 4, gw = o.width * 0.6;
      ghost(gx, gy, gw, 16);
      const ox = right ? gx + 6 : gx + gw - 6, oy = gy + 8;
      line(right ? a.r - 6 : a.l + 6, a.y, ox, oy);
      knot(right ? a.r - 6 : a.l + 6, a.y); knot(ox, oy);
    }
  }
  root.append(svg);
}

// 맨 앞줄 공격블럭이 지금 눌리는지 표시한다(작업 칸이 비면 바뀐다)
export function markTappable(root, s) {
  const ready = new Set(s.slots.filter(t => t && t.grp).map(t => t.grp)); // 작업 칸에 「먼저」 공격블럭이 있는 묶음
  for (const b of root.querySelectorAll('button.box')) {
    const x = s.cols[+b.dataset.col][0];
    b.classList.toggle('off', !canTap(s, +b.dataset.col));
    b.classList.toggle('join', !!x.mark && ready.has(x.grp) && canTap(s, +b.dataset.col)); // 지금 누르면 합쳐지는 ◎ 공격블럭
  }
}

function featCard(key) {
  const f = FEATS[key], card = el('article', 'feat');
  const h = el('h3');
  h.append(el('span', 'chip', f.tag), document.createTextNode(' ' + f.title));
  card.append(h, el('p', '', f.how), el('p', 'try', '해 볼 것: ' + f.try));
  return card;
}

export function renderGuide(root, k) {
  const def = ALL[k];
  if (def.grade) {
    root.replaceChildren(el('h2', '', labelOf(k, PICS[def.pic].name)), el('p', 'note', `난이도 ${markOf(def.grade)} — ${GRADE_NOTE[def.grade]}`),
      ...(def.feats.length ? [el('p', '', '이 판부터 새 장치가 나옵니다.'), ...def.feats.map(featCard)] : []));
  } else root.replaceChildren(el('h2', '', `${labelOf(k, PICS[def.pic].name)}에서 볼 기능`), ...def.feats.map(featCard));
  const all = el('details', 'all');
  all.append(el('summary', '', '전체 기능 목록'));
  for (const key of Object.keys(FEATS)) {
    const where = LEVELS.map((d, i) => (d.feats.includes(key) ? i + 1 : 0)).filter(Boolean).join('·');
    all.append(el('p', '', `${FEATS[key].tag} ${FEATS[key].title} — ${where}판`));
  }
  all.append(el('p', 'note', '아직 없는 것: 아이템 「아무 공격블럭 집기」「한 색 쓸어 가기」, 별 3개, 창고, 2차 장치 5가지(얼음·자리 바꾸는 짝·공격블럭 내는 통·잠긴 작업 칸·숫자판).'));
  root.append(all);
}

// kind: 'win' | 'fail'. actions = [[글자, 함수, 끔?]…]
export function showResult(root, kind, lines, actions) {
  root.replaceChildren(el('h2', '', kind === 'win' ? '다 치웠어요!' : '작업 칸이 꽉 찼어요'), ...lines.map(t => el('p', '', t)));
  const row = el('div', 'row');
  for (const [text, fn, off] of actions) {
    const b = el('button', 'btn', text);
    b.type = 'button'; b.disabled = !!off; b.addEventListener('click', fn);
    row.append(b);
  }
  root.append(row);
  root.dataset.kind = kind;
  root.hidden = false;
}
