// S5 상점 — 꿀벌 가판대(2026-12-11 시안 라: "다> 느낌이 더 좋게 보이긴하네 … 광고보고 코인을 더 어필할 수 있는 위치로 승격").
// 맨 위 초록 띠 = 광고 보고 코인 받기, 가판대 선반 = 아이템 4가지(누르면 아래 칸에 설명·사기·광고 보고 받기).
// 값은 economy.js의 ECON, 광고는 js/ads.js(웹판은 광고 없이 바로). 시안 design_asset/mockups/shop/ · 점검 scripts/check-shop.mjs
import { ECON } from './economy.js';
import { rewardAd, WEB_NO_AD } from './ads.js';

const IMG = name => new URL(`../img/${name}.png`, import.meta.url).href;
export const ITEMS = [
  { id: 'undo', name: '되돌리기', img: 'item-undo', say: '방금 누른 공격블럭을 취소해요' },
  { id: 'extra', name: '칸 하나 더', img: 'item-extra', say: '작업 칸을 1개 더 열어요(그 판에서만)' },
  { id: 'x2', name: '2배속', img: 'item-speed', k: '×2', say: '30분 동안 2배 빠르게 해요' },
  { id: 'x4', name: '4배속', img: 'item-speed', k: '×4', say: '30분 동안 4배 빠르게 해요' },
];
const today = () => new Date().toLocaleDateString('sv-SE'); // 기기 날짜 YYYY-MM-DD
const unit = id => (id[0] === 'x' ? '30분' : '1개');

// eco = createEconomy(), onChange = 코인·아이템이 바뀌었을 때(처음 화면 다시 그리기), sound(name)
export function createShop({ eco, onChange = () => {}, sound = () => {} }) {
  const root = document.createElement('section');
  root.className = 'shop'; root.hidden = true; document.body.append(root);
  let pick = 'extra', msgT = 0;
  const have = id => (id[0] === 'x' ? (eco.passLeft(+id[1]) ? `${Math.ceil(eco.passLeft(+id[1]) / 60000)}분 남음` : '없음') : `${eco.count(id)}개 있음`);
  const short = id => (id[0] === 'x' ? (eco.passLeft(+id[1]) ? `${Math.ceil(eco.passLeft(+id[1]) / 60000)}분` : '') : `${eco.count(id)}개`);
  const coinTag = n => `<span class="coin s" aria-hidden="true"></span>${n}`;

  function render() {
    const it = ITEMS.find(x => x.id === pick), left = eco.adLeft('coins', today()), iLeft = eco.adLeft(pick, today());
    root.innerHTML = `<div class="shop-in" role="dialog" aria-label="상점">
      <div class="shop-top"><h2>꿀벌 가판대</h2><span class="chip"><span class="coin" aria-hidden="true"></span><b id="shop-coins">${eco.coins()}</b></span>
        <button type="button" class="shop-x" aria-label="상점 닫기">✕</button></div>
      <div class="shop-promo"><span class="stack" aria-hidden="true"><span class="coin"></span><span class="coin"></span><span class="coin"></span></span>
        <div>광고 보고 코인 ${ECON.ad.coins}개<small>${left > 0 ? `오늘 ${left}번 남음` : '오늘은 다 받았어요. 내일 다시 받을 수 있어요'}</small></div>
        <button type="button" class="btn shop-adcoins" ${left > 0 ? '' : 'disabled'}><i>광고</i>받기</button></div>
      <div class="shop-stall"><img class="sign" src="${IMG('nav-shop')}" alt=""><div class="shelf">
        ${[ITEMS.slice(0, 2), ITEMS.slice(2)].map(row => `<div class="plank">${row.map(x => `<button type="button" class="good${x.id === pick ? ' on' : ''}" data-id="${x.id}" aria-pressed="${x.id === pick}">
          <span class="have">${short(x.id)}</span><span class="ico"><img src="${IMG(x.img)}" alt="">${x.k ? `<span class="k">${x.k}</span>` : ''}</span><b>${x.name}</b><span class="tagp">${coinTag(ECON.price[x.id])}</span></button>`).join('')}</div>`).join('')}
      </div></div>
      <div class="shop-detail"><h3><img src="${IMG(it.img)}" alt="">${it.name} <span class="have">· ${have(it.id)}</span></h3><p>${it.say}</p>
        <div class="two"><button type="button" class="btn buy shop-buy" ${eco.coins() < ECON.price[it.id] ? 'aria-disabled="true"' : ''}>${coinTag(ECON.price[it.id])}로 사기</button>
          <button type="button" class="btn adbtn shop-aditem" ${iLeft > 0 ? '' : 'disabled'}><i>광고</i>${unit(it.id)} 받기${iLeft > 0 ? '' : ' (오늘 끝)'}</button></div>
        <p class="shop-msg" role="status" aria-live="polite"></p></div></div>`;
  }
  const say = t => { const m = root.querySelector('.shop-msg'); m.textContent = t; clearTimeout(msgT); msgT = setTimeout(() => { m.textContent = ''; }, 2400); };
  const done = t => { onChange(); render(); say(t); };

  root.addEventListener('click', async e => {
    const t = e.target;
    if (t.closest('.shop-x')) { close(); return; }
    const g = t.closest('.good'); if (g) { pick = g.dataset.id; render(); sound('tap'); return; }
    const it = ITEMS.find(x => x.id === pick);
    if (t.closest('.shop-buy')) {
      if (!eco.buy(pick)) { say(`코인이 모자라요. ${it.name}는 코인 ${ECON.price[pick]}개예요`); sound('nope'); return; }
      sound('item'); done(`${it.name} ${unit(pick)}을 샀어요`); return;
    }
    const ad = t.closest('.shop-adcoins, .shop-aditem'); if (!ad || ad.disabled) return;
    const kind = ad.classList.contains('shop-adcoins') ? 'coins' : pick;
    ad.disabled = true;
    if (!(await rewardAd(kind)) || !eco.adReward(kind, today())) { render(); return; }
    sound('item'); done(`${kind === 'coins' ? `코인 ${ECON.ad.coins}개` : `${it.name} ${unit(kind)}`}을 받았어요${WEB_NO_AD ? ' · 웹판은 광고 없이 바로 드려요' : ''}`);
  });
  function open() { root.hidden = false; render(); root.querySelector('.shop-x').focus(); }
  function close() { root.hidden = true; onChange(); }
  addEventListener('keydown', e => { if (e.key === 'Escape' && !root.hidden) close(); });
  return { open, close, isOpen: () => !root.hidden, pick: () => pick };
}
