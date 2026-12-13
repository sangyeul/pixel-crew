// 화면 모드: 기기 따라(system) · 밝게(light) · 어둡게(dark). 고른 값은 브라우저에 저장한다(설정 화면 S1, 2026-12-09 사용자 "가로가자").
// 색은 style.css의 :root[data-theme="dark"] 규칙이 바꾸고, 캔버스 그림은 isDark()를 물어 그린다.
const KEY = 'pixelcrew.theme';
const mq = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
const listeners = new Set();
export function themePref() { try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch { return 'system'; } }
export const isDark = () => document.documentElement.dataset.theme === 'dark';
function apply() {
  const p = themePref(), dark = p === 'dark' || (p === 'system' && !!mq?.matches);
  const was = document.documentElement.dataset.theme;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  if (was && was !== document.documentElement.dataset.theme) listeners.forEach(f => f());
}
export function setTheme(p) { try { localStorage.setItem(KEY, p); } catch { /* 저장 못 해도 이번엔 바뀐다 */ } apply(); }
export const onTheme = f => listeners.add(f);
mq?.addEventListener?.('change', apply);
apply();
