// S4 이긴 창(라: 나 + 다, 2026-12-10 사용자 "라> 좋다")
// 완성 그림이 커지고 "○○ 완성!" → 그림이 위로 물러나며 카드 → 점수가 꿀방울로 꿀단지를 채움(꿀벌이 옆에서 붓는 몸짓) → 코인 → 버튼.
// 연출 중 화면을 누르면 끝 장면으로 건너뛴다. 별(js/stars.js)은 카드가 뜨면 하나씩 켜진다 — 기록으로만, 코인 없음(docs/plan/2026-12-09-screens.md §S4).
import { ALL, LEVELS } from './levels.js';
import { PICS } from './pics.js';
import { ECON } from './economy.js';
import { santaSeason } from './crew.js';
import { picCanvas } from './home.js';

const IMG = name => new URL(`../img/${name}.png`, import.meta.url).href;
const fmt = n => Math.round(n).toLocaleString('ko-KR');
const numOf = k => (k < LEVELS.length ? `체험 ${k + 1}` : `${k - LEVELS.length + 1}판`);
const ITEM = { undo: ['되돌리기', 'item-undo', '개'], extra: ['칸 하나 더', 'item-extra', '개'], x2: ['2배속', 'item-speed', '분'], x4: ['4배속', 'item-speed', '분'], coins: ['코인', null, '개'] };
const boxText = b => Object.entries(b).map(([k, v]) => `${ITEM[k][0]} ${v}${ITEM[k][2]}`).join(' · ');
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.1.8-5.3 4.9 1.5 7.1L12 17.6l-6.4 3.6 1.5-7.1L1.8 9.2l7.1-.8z"/></svg>';
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

// o: { k, score, stars(0~3), replay, gain: { coins, reward, gems }, honey: { a, b }, boxes, have0, have1, instant, onNext, onAgain, onAd }
export function playWin(root, o) {
  const { pic, card, btns, R } = build(root, o), setJar = jarSetter(R, o.boxes);
  const final = () => {
    root.classList.remove('playing', 'intro'); root.classList.add('shown');
    R.score.textContent = fmt(o.score); setJar(o.honey.b); R.stars.forEach((x, i) => x.classList.toggle('lit', i < o.stars));
    if (R.coins) { R.coins.textContent = `+${o.gain.coins}`; R.have.textContent = o.have1; }
    btns.classList.add('on');
  };
  if (!o.replay) setJar(o.honey.a);
  if (o.instant) { final(); return { skip() {} }; }

  // 연출 — 끊기면(건너뛰기) 남은 단계는 멈추고 끝 장면을 그린다
  let stop = false, timer = 0, raf = 0;
  const wait = ms => new Promise((ok, no) => { timer = setTimeout(() => (stop ? no() : ok()), ms); });
  const tween = (ms, fn) => new Promise((ok, no) => { const t0 = performance.now();
    const step = now => { if (stop) return no(); const p = Math.min(1, (now - t0) / ms); fn(p); if (p < 1) raf = requestAnimationFrame(step); else ok(); };
    raf = requestAnimationFrame(step); });
  const bee = el('img', 'wr-bee'); bee.src = IMG(santaSeason() ? 'bee-santa' : 'bee-front'); bee.alt = '';
  async function run() {
    root.classList.add('playing', 'intro');
    await wait(1100);
    flip(pic, () => { root.classList.remove('intro'); root.classList.add('shown'); }); await wait(400);
    for (let i = 0; i < o.stars; i++) { R.stars[i].classList.add('lit', 'pop'); await wait(200); R.stars[i].classList.remove('pop'); }
    if (!o.replay) {
      const P = root.getBoundingClientRect(), J = card.querySelector('.wr-row img').getBoundingClientRect();
      bee.style.top = J.top - P.top - 46 + 'px'; bee.style.left = P.width + 10 + 'px'; root.append(bee);
      await wait(20); bee.style.left = J.left - P.left - 6 + 'px'; bee.classList.add('pour'); await wait(350);
      drops(root, R.score, card.querySelector('.wr-row img'));
      await tween(1000, p => { R.score.textContent = fmt(o.score * (1 - p)); setJar(o.honey.a + (o.honey.b - o.honey.a) * p); });
      bee.classList.remove('pour'); bee.style.left = P.width + 10 + 'px'; await wait(150);
      await tween(400, p => { R.coins.textContent = `+${Math.round(o.gain.coins * p)}`; R.have.textContent = o.have0 + Math.round(o.gain.coins * p); });
    }
    final(); bee.remove();
  }
  const skip = () => {
    if (!root.classList.contains('playing')) return;
    stop = true; clearTimeout(timer); cancelAnimationFrame(raf);
    root.querySelectorAll('.wr-drop').forEach(d => d.remove()); bee.remove(); final();
  };
  root.onclick = e => { if (!e.target.closest('button')) skip(); };
  run().catch(() => {});
  return { skip };
}

// 창 뼈대: 완성 그림 · "○○ 완성!" · 카드(점수 · 꿀단지 · 코인 · 버튼)
function build(root, o) {
  root.className = 'result wr'; root.dataset.kind = 'win';
  const name = PICS[ALL[o.k].pic].name;
  const pic = el('div', 'wr-pic'); pic.append(picCanvas(o.k, 120));
  const card = el('div', 'wr-card');
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', '판 결과');
  const honeyRow = o.replay ? '' : `<div class="wr-row"><img src="${IMG('jar-yellow')}" alt="꿀단지"><span class="wr-meter"><i></i></span><span class="wr-pct">0%</span></div><p class="wr-box"></p>`;
  const coinRow = o.replay ? `<p class="wr-note">이미 깬 판이라 코인과 꿀은 받지 않아요 · 가진 코인 ${o.have1}개</p>`
    : `<div class="wr-row"><span class="wr-coin" aria-hidden="true"></span><span class="wr-coins"><b>+0</b>판 보상 ${o.gain.reward}${o.gain.gems ? ` + 보석 ${o.gain.gems}개 × ${ECON.gem}` : ''} · 가진 코인 <span class="wr-have">${o.have0}</span>개</span></div>`;
  card.innerHTML = `<h2>다 치웠어요!</h2><p class="wr-name">${numOf(o.k)} · ${name}</p>
    <div class="wr-stars" role="img" aria-label="별 ${o.stars}개">${STAR.repeat(3)}</div>
    <p class="wr-score">점수 <b>0</b></p>${honeyRow}${coinRow}<div class="wr-btns"></div>`;
  const btns = card.querySelector('.wr-btns');
  if (!o.replay) btns.append(button('wr-ad', `<span>광고</span>광고 보고 코인 2배 (+${o.gain.coins})`, async e => {
    const b = e.currentTarget; b.disabled = true;
    const have = await o.onAd?.(); // 돌려줌: 받은 뒤 가진 코인(못 받았으면 null)
    if (have == null) { b.disabled = false; return; }
    b.innerHTML = `코인 2배 받았어요 (+${o.gain.coins})`; const h = card.querySelector('.wr-have'); if (h) h.textContent = have;
  }));
  const two = el('div', 'wr-two'); two.append(button('wr-again', '다시 하기', o.onAgain), button('wr-next', '다음 판', o.onNext)); btns.append(two);
  root.replaceChildren(pic, el('p', 'wr-title', `${name} 완성!`), card, el('span', 'wr-skip', '누르면 건너뛰기'));
  root.hidden = false;
  const q = s => card.querySelector(s);
  return { pic, card, btns, R: { stars: [...card.querySelectorAll('.wr-stars svg')], meter: q('.wr-meter i'), pct: q('.wr-pct'), box: q('.wr-box'), score: q('.wr-score b'), coins: q('.wr-coins b'), have: q('.wr-have') } };
}

// 꿀단지 v(넘치면 1을 넘는다): 게이지는 남은 비율, 넘친 단지 수만큼 받은 상자를 적는다
const jarSetter = (R, boxes) => v => {
  if (!R.meter) return;
  const shown = v >= 1 ? v % 1 : v, got = boxes.slice(0, Math.floor(v));
  R.meter.style.width = shown * 100 + '%'; R.pct.textContent = Math.round(shown * 100) + '%';
  R.box.classList.toggle('on', got.length > 0);
  const icon = got.length && ITEM[Object.keys(got[0])[0]][1];
  if (got.length) R.box.innerHTML = `${icon ? `<img src="${IMG(icon)}" alt="">` : ''}꿀단지가 가득 차서 받은 것: ${got.map(boxText).join(', ')}`;
};

// 점수 숫자에서 꿀단지로 꿀방울
function drops(root, from, to) {
  const P = root.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  for (let i = 0; i < 6; i++) {
    const d = el('i', 'wr-drop'); root.append(d);
    d.animate([{ left: a.left - P.left + 20 + 'px', top: a.top - P.top + 'px', opacity: 1 }, { left: b.left - P.left + 12 + 'px', top: b.top - P.top + 10 + 'px', opacity: 0.2 }],
      { duration: 520, delay: i * 140, easing: 'ease-in', fill: 'forwards' }).finished.then(() => d.remove(), () => d.remove());
  }
}

// 그림이 큰 자리에서 카드 위 자리로 미끄러지게(자리 바뀌기 전후를 재서 그 차이만큼 움직인다)
function flip(node, change) {
  const a = node.getBoundingClientRect(); change(); const b = node.getBoundingClientRect();
  const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
  node.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2, .8, .2, 1)' });
}

function button(cls, html, fn) {
  const b = el('button', `btn ${cls}`, html); b.type = 'button';
  b.addEventListener('click', fn); return b;
}
