// 열쇠 연출: 일꾼이 그림 속 열쇠 블럭에 닿으면 열쇠가 자물쇠까지 날아가 꽂히고, 자물쇠가 돌아가 열린다.
// 계산(core.js)은 이미 끝나 있다. 화면은 연출이 끝날 때까지 자물쇠를 그 자리에 남겨 둔다(ui.js g.keys).
import { ICONS } from './icons.js';
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const at = (p, s = 1, r = 0) => `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${s}) rotate(${r}deg)`;

// from = 시작 좌표(페이지), find() = 지금 화면의 자물쇠 요소, ms = 날아가는 시간, done = 자물쇠가 사라진 뒤
export function flyKey(from, find, ms, done) {
  const target = find();
  if (!target || reduce() || ms < 60) { done(); return; }
  const r = target.getBoundingClientRect(), to = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  const mid = { x: (from.x + to.x) / 2 + 40, y: (from.y + to.y) / 2 };
  const k = document.createElement('div');
  k.className = 'flykey'; k.innerHTML = ICONS.key; k.setAttribute('aria-hidden', 'true');
  document.body.append(k);
  const fly = k.animate([
    { transform: at(from, 0.6, 0), opacity: 0.4 },
    { transform: at(from, 1.6, -20), opacity: 1, offset: 0.15 },
    { transform: at(mid, 1.5, 160), offset: 0.6 },
    { transform: at(to, 1.1, 315) },
  ], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
  fly.onfinish = () => { k.remove(); open(find(), ms * 0.75, done); };
}

// 자물쇠: 열쇠가 꽂혀 돌아가고(흔들림) → 열린 자물쇠로 바뀌어 튀어 오르며 사라진다
function open(lock, ms, done) {
  if (!lock) { done(); return; }
  lock.classList.add('opening');
  lock.style.setProperty('--open-ms', ms + 'ms');
  setTimeout(() => { lock.textContent = '🔓'; }, ms * 0.45);
  setTimeout(done, ms);
}
