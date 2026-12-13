// 설정 화면 S1 — 아래에서 올라오는 시트(2026-12-09 사용자 "가로가자", 시안 design_asset/mockups/settings/).
// 게임 위에 반쯤 덮어 판이 보이고, 닫으면 하던 판으로 돌아간다. 바꾼 값은 바로 저장된다.
import { soundPrefs, setSound, setVolume, setVibrate, sfx } from './sound.js';
import { themePref, setTheme } from './theme.js';

const THEMES = [['system', '기기 따라'], ['light', '밝게'], ['dark', '어둡게']];
const sw = (id, on, label) => `<button type="button" class="sw" role="switch" id="${id}" aria-checked="${on}" aria-label="${label}"></button>`;
const vol = (kind, ic, t) => `<div class="vol"><div class="row"><span class="l"><span class="ic" aria-hidden="true">${ic}</span>${t}</span>${sw(`set-${kind}`, soundPrefs()[kind], t)}</div>
  <input type="range" id="set-${kind}-vol" min="0" max="100" step="5" value="${soundPrefs()[kind + 'Vol']}" aria-label="${t} 크기"></div>`;

function body() {
  const p = soundPrefs(), th = themePref();
  return `<div class="grab" aria-hidden="true"></div>
  <div class="hd"><h2 id="set-title">설정</h2><button type="button" class="x" id="set-close" aria-label="설정 닫기">✕</button></div>
  <div class="row"><span class="l">화면</span><div class="seg" role="radiogroup" aria-label="화면 모드">${THEMES.map(([k, t]) =>
    `<button type="button" role="radio" data-theme-pick="${k}" aria-checked="${k === th}">${t}</button>`).join('')}</div></div>
  ${vol('sfx', '🔔', '효과음')}${vol('bgm', '🎵', '배경음')}
  <div class="row"><span class="l"><span class="ic" aria-hidden="true">📳</span>진동</span>${sw('set-vib', p.vib, '진동')}</div>
  <button type="button" class="row link" id="set-howto"><span>게임 방법 다시 보기</span><span aria-hidden="true">›</span></button>
  <div class="row link off"><span>문의하기</span><span>출시 때 연결</span></div>
  <div class="row link off"><span>개인정보처리방침</span><span>출시 때 연결</span></div>
  <p class="ver">시제품</p>`;
}

// opts.onHowTo: 게임 방법 다시 보기(온보딩 S2가 생기기 전에는 체험 1판). opts.onToggle(open): 열고 닫을 때(게임 잠깐 멈춤)
export function mountSettings(btn, opts = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'settings'; wrap.hidden = true;
  wrap.innerHTML = `<div class="dim" data-close></div><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="set-title"></section>`;
  document.body.appendChild(wrap);
  const sheet = wrap.querySelector('.sheet');
  const open = () => { sheet.innerHTML = body(); wrap.hidden = false; opts.onToggle?.(true); sheet.querySelector('#set-close').focus(); };
  const close = () => { wrap.hidden = true; opts.onToggle?.(false); btn.focus(); };
  btn.addEventListener('click', open);
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  wrap.addEventListener('click', e => {
    if (e.target.closest('[data-close], #set-close')) return close();
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.themePick) { setTheme(b.dataset.themePick); sheet.querySelectorAll('[data-theme-pick]').forEach(x => x.setAttribute('aria-checked', x === b)); return; }
    if (b.id === 'set-howto') { close(); opts.onHowTo?.(); return; }
    if (b.classList.contains('sw')) {
      const on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', on);
      if (b.id === 'set-vib') setVibrate(on); else setSound(b.id.slice(4), on);
    }
  });
  wrap.addEventListener('input', e => { const m = e.target.id.match(/^set-(sfx|bgm)-vol$/); if (m) setVolume(m[1], +e.target.value); });
  wrap.addEventListener('change', e => { if (e.target.id === 'set-sfx-vol') sfx('tap'); });
  return { open, close, isOpen: () => !wrap.hidden };
}
