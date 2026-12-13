// 코인 연출(2026-12-09 사용자 "소진될 때 이벤트 효과가 필요해 애니메이션과 효과음").
// 쓸 때: 코인 칸에서 코인 몇 닢이 아이템 단추로 날아가고, 숫자가 굴러 내려가고, "−60"이 떠오른다 + 짤랑 소리.
// 모자랄 때: 코인 칸이 흔들리고 빨갛게 깜빡인다 + 못 누름 소리. 받을 때: 숫자가 굴러 올라간다.
import { sfx } from './sound.js';

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const center = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const below = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.bottom + 4]; }; // 숫자를 가리지 않게 칸 바로 아래

// 숫자를 from → to 로 굴린다(ms 동안). 같은 칸에서 겹치면 앞의 것을 멈춘다
export function rollNumber(el, from, to, ms = 520) {
  cancelAnimationFrame(el._roll);
  if (reduce() || from === to) { el.textContent = to; delete el.dataset.rolling; return; }
  const t0 = performance.now();
  el.dataset.rolling = '1'; // 도는 동안 화면 갱신(hud)이 숫자를 덮지 않게
  const stepFn = now => {
    const k = Math.min(1, (now - t0) / ms), e = 1 - (1 - k) ** 3;
    el.textContent = Math.round(from + (to - from) * e);
    if (k < 1) el._roll = requestAnimationFrame(stepFn); else delete el.dataset.rolling;
  };
  el._roll = requestAnimationFrame(stepFn);
}

function floatText(text, [x, y], cls) {
  const f = document.createElement('div');
  f.className = `coinfx-float ${cls}`; f.textContent = text;
  f.style.left = `${x}px`; f.style.top = `${y}px`;
  document.body.appendChild(f);
  f.animate([{ transform: 'translate(-50%, 0)', opacity: 1 }, { transform: 'translate(-50%, -34px)', opacity: 0 }], { duration: reduce() ? 1 : 900, easing: 'ease-out' }).onfinish = () => f.remove();
}

// stat: 코인 칸(.stat), num: 숫자 요소, target: 아이템 단추, before/after: 코인 수
export function spendFx({ stat, num, target, before, after }) {
  sfx('spend');
  rollNumber(num, before, after);
  floatText(`−${before - after}`, below(stat), 'minus');
  if (reduce() || !target) return;
  const [x0, y0] = center(stat), [x1, y1] = center(target);
  for (let i = 0; i < 5; i++) {
    const c = document.createElement('div');
    c.className = 'coinfx-coin';
    c.style.left = `${x0}px`; c.style.top = `${y0}px`;
    document.body.appendChild(c);
    const dx = x1 - x0, dy = y1 - y0, lift = -60 - i * 8;
    c.animate([
      { transform: 'translate(-50%, -50%) scale(.6)', opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.4}px), calc(-50% + ${dy * 0.4 + lift}px)) scale(1)`, opacity: 1, offset: 0.4 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.5)`, opacity: 0.2 },
    ], { duration: 560, delay: i * 55, easing: 'ease-in', fill: 'backwards' }).onfinish = () => c.remove();
  }
  target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 300, delay: 560 });
}

export function shortFx(stat) {
  sfx('nope');
  if (reduce()) return;
  stat.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 360 });
  stat.classList.add('short'); setTimeout(() => stat.classList.remove('short'), 700);
}

export function gainFx({ stat, num, before, after }) {
  rollNumber(num, before, after, 800);
  if (after > before) floatText(`+${after - before}`, below(stat), 'plus');
}
