// S6 마이페이지 — 그림 앨범(2026-12-13 사용자 "가> 그림 앨범이 좋겠어 현황판은 다> 나무 판으로만 바꿔줘", 시안 design_asset/mockups/mypage/).
// 위 = 나무 판(깬 판·모은 별·최고 함께), 아래 = 깬 그림 액자 3열(못 깬 판은 점선 「?」). 액자를 누르면 크게 보고 「사진으로 저장」.
// 사진: 웹판은 PNG 내려받기, 앱은 native.js savePicture → 기기 사진첩. 점검 scripts/check-me.mjs · DoD docs/dod/mypage-2026-12-13.md
import { ALL, LEVELS } from './levels.js';
import { PICS } from './pics.js';
import { picCanvas } from './home.js';
import { inApp, savePicture } from './native.js';

const numOf = k => (k < LEVELS.length ? `체험 ${k + 1}` : `${k - LEVELS.length + 1}판`);
const nameOf = k => PICS[ALL[k].pic].name;
const starTxt = n => `<span class="me-star" role="img" aria-label="별 ${n}개">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
const fmt = n => n.toLocaleString('ko-KR');
const APP = '꿀벌 먹방 퍼즐';

// 사진 한 장(1080×1350, 세로 4:5): 크림 바탕 + 나무 액자 속 그림 + 판 이름·별
export function photoCanvas(k, stars) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const x = c.getContext('2d');
  x.fillStyle = '#fff6dc'; x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = '#8f6330'; x.fillRect(90, 110, 900, 900);
  x.fillStyle = '#c99a55'; x.fillRect(110, 130, 860, 860);
  x.fillStyle = '#fffaf0'; x.fillRect(140, 160, 800, 800);
  x.imageSmoothingEnabled = false;
  x.drawImage(picCanvas(k, 380), 160, 180, 760, 760);
  x.textAlign = 'center'; x.fillStyle = '#33261a';
  x.font = '64px "PixelCrew Title", sans-serif'; x.fillText(`${numOf(k)} · ${nameOf(k)}`, 540, 1110);
  x.font = '72px sans-serif';
  [0, 1, 2].forEach(i => { x.fillStyle = i < stars ? '#ffb800' : '#d8d0b8'; x.fillText('★', 460 + i * 80, 1210); });
  x.fillStyle = '#8a7a62'; x.font = '36px sans-serif'; x.fillText(APP, 540, 1300);
  return c;
}

export function createMe({ eco, sound = () => {}, onReplay = null }) {
  const root = document.createElement('section');
  root.className = 'me'; root.hidden = true; document.body.append(root);
  let peekK = -1, msgT = 0;

  function render() {
    const done = eco.clearedList().filter(k => k < ALL.length), n = done.length;
    const next = ALL.findIndex((_, i) => !eco.cleared(i)), upto = Math.min(ALL.length, Math.ceil((Math.max(next, 0) + 3) / 3) * 3);
    const cards = [];
    for (let k = 0; k < upto; k++) {
      cards.push(eco.cleared(k)
        ? `<button type="button" class="me-card" data-k="${k}" aria-label="${numOf(k)} ${nameOf(k)}, 별 ${eco.starsOf(k)}개. 크게 보기"><canvas data-pic="${k}"></canvas><span class="n">${numOf(k)}</span>${starTxt(eco.starsOf(k))}</button>`
        : `<div class="me-card lock" role="img" aria-label="${numOf(k)} 아직 못 깸"><span class="q" aria-hidden="true">?</span><span class="n">${numOf(k)}</span></div>`);
    }
    root.innerHTML = `<div class="me-in" role="dialog" aria-label="그림 앨범">
      <div class="me-top"><h2>그림 앨범</h2><button type="button" class="me-x" aria-label="그림 앨범 닫기">✕</button></div>
      <div class="me-board"><div><b id="me-cleared">${n}</b><small>깬 판</small></div><div><b id="me-stars">${eco.starSum()}</b><small>모은 별</small></div><div><b id="me-mult">×${eco.bestMult()}</b><small>최고 함께</small></div></div>
      <p class="me-sum">전체 ${ALL.length}판 중 ${n}판을 깼어요${n ? ' · 그림을 누르면 크게 보고 사진으로 저장해요' : ' · 판을 깨면 그림이 여기 모여요'}</p>
      <div class="me-grid">${cards.join('')}</div></div>
      <div class="me-peek" hidden><div class="card" role="dialog" aria-modal="true" aria-labelledby="me-peek-t"><canvas></canvas><h3 id="me-peek-t"></h3><p class="info"></p>
        <button type="button" class="me-save">📷 사진으로 저장</button>${onReplay ? '<button type="button" class="me-replay">다시 하기<small>이미 깬 판이라 코인·꿀은 없어요</small></button>' : ''}
        <p class="me-msg" role="status" aria-live="polite"></p><button type="button" class="me-close">닫기</button></div></div>`;
    root.querySelectorAll('canvas[data-pic]').forEach(c => { const src = picCanvas(+c.dataset.pic, 60); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); });
  }

  function peek(k) {
    peekK = k;
    const pk = root.querySelector('.me-peek'), cv = pk.querySelector('canvas'), src = picCanvas(k, 120), b = eco.bestOf(k);
    cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0);
    pk.querySelector('h3').textContent = `${numOf(k)} · ${nameOf(k)}`;
    pk.querySelector('.info').innerHTML = `${starTxt(eco.starsOf(k))}${b.s ? ` · 최고 ${fmt(b.s)}점` : ''}${b.m ? ` · 함께 ×${b.m}` : ''}`;
    pk.querySelector('.me-msg').textContent = '';
    pk.hidden = false; pk.querySelector('.me-save').focus();
  }
  function unpeek() { const pk = root.querySelector('.me-peek'); if (!pk || pk.hidden) return false; pk.hidden = true; root.querySelector(`.me-card[data-k="${peekK}"]`)?.focus(); peekK = -1; return true; }
  const say = t => { const m = root.querySelector('.me-msg'); m.textContent = t; clearTimeout(msgT); msgT = setTimeout(() => { m.textContent = ''; }, 3000); };

  async function save(k) {
    await document.fonts?.load?.('64px "PixelCrew Title"').catch(() => {});
    const c = photoCanvas(k, eco.starsOf(k)), name = `pixelcrew-${numOf(k).replace(/\s/g, '')}.png`;
    if (inApp()) {
      const ok = await savePicture(name, c.toDataURL('image/png').split(',')[1]);
      say(ok ? '사진첩에 저장했어요' : '저장하지 못했어요. 잠시 뒤 다시 해 보세요');
      sound(ok ? 'item' : 'nope'); return;
    }
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    say('사진 파일로 내려받았어요'); sound('item');
  }

  root.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('.me-x')) { close(); return; }
    if (t.closest('.me-close') || t.classList.contains('me-peek')) { unpeek(); return; }
    if (t.closest('.me-save')) { save(peekK); return; }
    if (t.closest('.me-replay')) { const k = peekK; close(); onReplay(k); return; } // 2026-12-13 사용자 "여기에 다시하기도 넣어줘"
    const c = t.closest('.me-card[data-k]'); if (c) { sound('tap'); peek(+c.dataset.k); }
  });
  function open() { root.hidden = false; render(); root.querySelector('.me-x').focus(); }
  function close() { unpeek(); root.hidden = true; }
  addEventListener('keydown', e => { if (e.key === 'Escape' && !root.hidden && !unpeek()) close(); });
  // 뒤로 버튼: 크게 보기 → 앨범 닫기 순서. 돌려줌: 처리했으면 true
  return { open, close, back: () => unpeek() || (close(), true), isOpen: () => !root.hidden, peeking: () => peekK };
}
