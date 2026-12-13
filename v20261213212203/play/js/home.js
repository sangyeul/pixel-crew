// S3 처음 화면 + 판 지도(2026-12-10 사용자 "가> 가 더 게임성 있어 보이는데" · 앞 판은 "흑백으로 보여주면돼").
// 꽃밭 길 위에 판이 아래에서 위로 이어진다. 깬 판 = 그림, 지금 판 = 꿀벌, 앞 판 = 흑백 그림 + 🔒(눌러도 시작하지 않음).
// 2026-12-13 사용자 "순서대로 다, 가> 가 좋겠어"(시안 design_asset/mockups/home-v2/): 시작 버튼 = 다 나무 간판 + 둥근 시작, 지도 길 = 가 꽃길(흙길·깬 구간 꿀빛 발자국·꽃·나비·꿀벌 둥실)
// 시안 design_asset/mockups/home/ · 점검 scripts/check-home.mjs
import { ALL, LEVELS, markOf } from './levels.js';
import { PICS, hexOf } from './pics.js';
import { santaSeason } from './crew.js';

const IMG = name => new URL(`../img/${name}.png`, import.meta.url).href;
const GAP = 92, XS = [80, 165, 250, 165], SPAN = 12; // 판 사이 높이 · 지그재그 가로 자리 · 지금 판 앞뒤로 그릴 판 수
const numOf = k => (k < LEVELS.length ? `체험 ${k + 1}` : `${k - LEVELS.length + 1}판`);
const gradeOf = k => ALL[k].grade || '체험';
const markK = k => markOf(ALL[k].grade) || '체험'; // 화면에 보이는 난이도(고추 개수)
const nameOf = k => PICS[ALL[k].pic].name;

// 판 그림을 실제 색으로('.'은 빈 칸). 흑백은 CSS 필터로
// 꽃길(시안 가): 점을 잇는 부드러운 곡선 · 판마다 길가 꽃·풀(판 번호로 정해져 다시 그려도 같은 자리). 살랑이는 것은 판마다 2개만(움직이는 그림 수를 줄인다)
const smooth = P => P.reduce((d, p, i) => (i === 0 ? `M${p[0]} ${p[1]}` : d + ` Q${P[i - 1][0]} ${P[i - 1][1]} ${(P[i - 1][0] + p[0]) / 2} ${(P[i - 1][1] + p[1]) / 2}`), '') + (P.length > 1 ? ` T${P.at(-1)[0]} ${P.at(-1)[1]}` : '');
const PETAL = ['#fff', '#ffb3c7', '#c9b6ff', '#fff', '#ffe27a'];
function deco(k, x, y) {
  let s = (k + 1) * 9301 % 233280, out = '';
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let j = 0; j < 7; j++) {
    const side = j % 2 ? 1 : -1, ox = x + side * (40 + r() * 110), oy = y - 10 - r() * 85, sway = j < 2 ? ` class="flw" style="animation-delay:${(-r() * 3).toFixed(2)}s"` : '';
    if (ox < 8 || ox > 322) continue;
    if (r() < .65) { const z = 1.3 + r() * .7, c = PETAL[j % 5];
      out += `<g${sway}><path d="M${x0(ox)} ${y0(oy + 9 * z)}v${y0(-9 * z)}" stroke="#5d9a3c" stroke-width="${(1.6 * z).toFixed(1)}"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="${x0(ox + Math.cos(a * Math.PI / 180) * 3.4 * z)}" cy="${y0(oy + Math.sin(a * Math.PI / 180) * 3.4 * z)}" r="${(2.6 * z).toFixed(1)}" fill="${c}"/>`).join('')}<circle cx="${x0(ox)}" cy="${y0(oy)}" r="${(1.9 * z).toFixed(1)}" fill="#ffc531"/></g>`;
    } else out += `<g${sway}><path d="M${x0(ox - 5)} ${y0(oy)}q2-9 3-11M${x0(ox)} ${y0(oy)}q0-10 1-13M${x0(ox + 5)} ${y0(oy)}q-1-8-3-10" class="tuft"/></g>`;
  }
  return out;
}
const x0 = v => v.toFixed(1), y0 = x0;
const BUTTERFLY = (a, b, w, top, delay, dur) => `<svg class="home-fly" style="top:${top}px;animation-delay:${delay}s;animation-duration:${dur}s" width="${w}" height="${Math.round(w * .85)}" viewBox="0 0 26 22" aria-hidden="true"><g class="w"><ellipse cx="7" cy="8" rx="6" ry="7" fill="${a}"/><ellipse cx="19" cy="8" rx="6" ry="7" fill="${a}"/><ellipse cx="8" cy="16" rx="4" ry="4.5" fill="${b}"/><ellipse cx="18" cy="16" rx="4" ry="4.5" fill="${b}"/></g><rect x="12" y="4" width="2" height="15" rx="1" fill="#5a3a14"/></svg>`;

export function picCanvas(k, px) {
  const rows = PICS[ALL[k].pic].rows, h = rows.length, w = Math.max(...rows.map(r => r.length)), S = px * 2;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), s = S / Math.max(w, h), ox = (S - w * s) / 2, oy = (S - h * s) / 2;
  rows.forEach((r, i) => [...r].forEach((ch, j) => { if (ch !== '.') { x.fillStyle = hexOf(ch); x.fillRect(ox + j * s, oy + i * s, Math.ceil(s), Math.ceil(s)); } }));
  return c;
}

export function createHome({ eco, onStart, onSettings, onShop = null, onMe = null, resumable = () => false }) {
  const root = document.createElement('section');
  root.className = 'home'; root.hidden = true; root.setAttribute('aria-label', '처음 화면');
  document.body.append(root);
  let arm = null, peekT = 0;
  // 지금 판 = 순서대로 처음 못 깬 판(다 깼으면 마지막 판)
  const now = () => { const k = ALL.findIndex((_, i) => !eco.cleared(i)); return k < 0 ? ALL.length - 1 : k; };

  function render() {
    const n = now(), pct = Math.round(eco.honeyRatio() * 100), x2 = Math.ceil(eco.passLeft(2) / 60000);
    root.innerHTML = `<div class="home-in">
      <div class="home-top"><span class="chip" id="home-coins"><span class="coin" aria-hidden="true"></span><b>${eco.coins()}</b></span>
        <span class="chip jar" title="꿀단지 ${pct}%"><img src="${IMG('jar-yellow')}" alt="꿀단지"><span class="meter"><i style="width:${pct}%"></i></span><b id="home-honey">${pct}%</b></span>
        <button type="button" class="home-gear" id="home-gear" aria-label="설정"><img src="${IMG('nav-gear')}" alt=""></button></div>
      <div class="home-map"><div class="home-track"></div><p class="home-peek" role="status" aria-live="polite"></p></div>
      <div class="home-foot">
        <div class="home-items"><span><img src="${IMG('item-undo')}" alt="">되돌리기 ${eco.count('undo')}</span><span><img src="${IMG('item-extra')}" alt="">칸 ${eco.count('extra')}</span><span><img src="${IMG('item-speed')}" alt="">배속 ${x2}분</span></div>
        <button type="button" class="home-start" id="home-start" data-k="${n}">
          <span class="no">${numOf(n)}</span><span class="t"><b>${nameOf(n)}</b><small>${markOf(ALL[n].grade) ? `<span class="pep" aria-hidden="true">${markK(n)}</span> ${gradeOf(n)}` : '체험 판'}</small></span><span class="go">${resumable(n) ? '이어 하기' : '시작'}<i aria-hidden="true">▶</i></span></button>
      </div>
      <nav class="home-nav">${[['shop', '상점'], ['map', '지도'], ['me', '마이페이지']].map(([f, t]) =>
        `<button type="button" data-go="${f}"${f === 'map' ? ' aria-current="page"' : ''}><img src="${IMG('nav-' + f)}" alt="">${t}</button>`).join('')}</nav>
      <div class="home-ad" aria-label="광고 자리">배너 광고 자리</div></div>`;
    return drawMap(n);
  }

  function drawMap(n) {
    const map = root.querySelector('.home-map'), tr = root.querySelector('.home-track');
    const from = Math.max(0, n - SPAN), to = Math.min(ALL.length - 1, n + SPAN), ks = [];
    for (let k = from; k <= to; k++) ks.push(k);
    const H = ks.length * GAP + 70, pts = ks.map((k, i) => [XS[k % 4], H - 56 - i * GAP]);
    tr.style.height = H + 'px';
    const d = smooth(pts), done = smooth(pts.slice(0, Math.max(1, ks.indexOf(n) + 1)));
    tr.innerHTML = `<svg viewBox="0 0 330 ${H}" width="330" height="${H}" aria-hidden="true">${ks.map((k, i) => deco(k, ...pts[i])).join('')}
      <path d="${d}" class="road-edge"/><path d="${d}" class="road"/><path d="${d}" class="road-grain"/>${ks.indexOf(n) > 0 ? `<path d="${done}" class="road-done"/>` : ''}</svg>
      ${BUTTERFLY('#ffb3c7', '#ff8fb0', 36, pts[Math.min(ks.length - 1, ks.indexOf(n) + 2)][1], 0, 14)}${BUTTERFLY('#fff3a0', '#ffd34d', 30, pts[Math.max(0, ks.indexOf(n) - 2)][1], -7, 17)}`;
    ks.forEach((k, i) => {
      const b = document.createElement('button'), [x, y] = pts[i], st = k < n ? 'done' : k === n ? 'now' : 'soon';
      b.type = 'button'; b.className = 'home-node ' + st; b.dataset.k = k;
      b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.animationDelay = `${-i * .7}s`;
      b.setAttribute('aria-label', `${numOf(k)} ${gradeOf(k)}${st === 'soon' ? ' 아직 안 열림' : st === 'done' ? ' 깬 판' : ' 지금 판'}`);
      b.append(picCanvas(k, st === 'now' ? 76 : 46));
      b.insertAdjacentHTML('beforeend', `<span class="n">${numOf(k)}</span>${st === 'soon' && /어려움/.test(gradeOf(k)) ? `<span class="hard" aria-hidden="true">${markK(k)}</span>` : ''}`);
      tr.append(b);
    });
    const bee = document.createElement('img');
    bee.className = 'home-bee'; bee.alt = ''; bee.src = IMG(santaSeason() ? 'bee-santa' : 'bee-front');
    tr.append(bee);
    const at = k => { const p = pts[ks.indexOf(k)]; return p && { left: p[0] + 34 + 'px', top: p[1] - 50 + 'px' }; };
    Object.assign(bee.style, at(n));
    map.scrollTop = H - 56 - ks.indexOf(n) * GAP - map.clientHeight * 0.55;
    return at;
  }

  function peek(text) {
    const p = root.querySelector('.home-peek'); p.textContent = text; p.classList.add('on');
    clearTimeout(peekT); peekT = setTimeout(() => { p.classList.remove('on'); arm = null; }, 2600);
  }

  root.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('#home-start')) { onStart(+t.closest('#home-start').dataset.k); return; }
    if (t.closest('#home-gear')) { onSettings(); return; }
    const go = t.closest('[data-go]');
    if (go && go.dataset.go === 'shop' && onShop) { onShop(); return; }
    if (go && go.dataset.go === 'me' && onMe) { onMe(); return; }
    if (go && go.dataset.go !== 'map') { peek(go.dataset.go === 'shop' ? '상점은 준비 중이에요' : '마이페이지는 준비 중이에요'); return; }
    const nd = t.closest('.home-node'); if (!nd) return;
    const k = +nd.dataset.k, n = now();
    if (k > n) { arm = null; peek(`${numOf(k)} · ${markK(k)} — ${numOf(k - 1)}을 깨면 열려요`); return; }
    if (k === n) { onStart(k); return; } // 지금 판은 지도에서 눌러도 바로 시작(2026-12-13 사용자 "맵에서 찍었을 때도 실행되게") — 시작 버튼과 같은 길
    // 깬 판: 보상이 없다는 것을 보여 주고, 한 번 더 누르면 다시 한다(FR-6처럼 두 번 눌러 확인)
    if (arm === k) { arm = null; onStart(k); return; }
    arm = k; peek(`${numOf(k)} ${nameOf(k)} — 이미 깬 판이라 코인·꿀은 없어요. 한 번 더 누르면 다시 해요`);
  });

  return {
    isOpen: () => !root.hidden,
    now,
    // from: 방금 깬 판 — 꿀벌이 그 판에서 지금 판으로 날아간다
    open(from) {
      root.hidden = false; arm = null;
      const at = render();
      if (from == null || from >= now()) return;
      const b = root.querySelector('.home-bee'), p0 = at(from), p1 = at(now()); if (!p0 || !p1) return;
      b.classList.add('fly'); Object.assign(b.style, p0);
      requestAnimationFrame(() => requestAnimationFrame(() => Object.assign(b.style, p1)));
    },
    close() { root.hidden = true; clearTimeout(peekT); },
  };
}
