// 이모지 대신 쓰는 SVG 아이콘(기기마다 모양이 다른 이모지를 없앤다). 굵은 어두운 테두리 + 밝은 면 = 블럭·그릇과 같은 재질.
const INK = '#3a2a1a';
const svg = (body, vb = '0 0 32 32') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;

export const ICONS = {
  undo: svg(`<path d="M11 9 4 15l7 6" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5 15h13a8 8 0 0 1 0 16h-4" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <path d="M11 9 4 15l7 6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5 15h13a8 8 0 0 1 0 16h-4" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`, '0 0 32 34'),
  extra: svg(`<rect x="3" y="9" width="18" height="19" rx="5" fill="#fff" stroke="${INK}" stroke-width="2.4"/>
    <rect x="3" y="22" width="18" height="6" rx="3" fill="#d8cbb3"/>
    <circle cx="24" cy="9" r="7.5" fill="#5fcf6a" stroke="${INK}" stroke-width="2.4"/>
    <path d="M24 5.5v7M20.5 9h7" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`),
  speed: svg(`<path d="M5 8l9 8-9 8zM16 8l9 8-9 8z" fill="#fff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`),
  restart: svg(`<path d="M25 16a9 9 0 1 1-3-6.7" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <path d="M25 16a9 9 0 1 1-3-6.7" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M23 3v8h-8" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M23 3v8h-8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  sword: svg(`<path d="M22 4h6v6L14 24l-6-6z" fill="#e8eef5" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M6 16l10 10M9 25l-4 4M5 21l-2 2" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M6 16l10 10" stroke="#ffcf3a" stroke-width="1.6" stroke-linecap="round"/>`),
  key: svg(`<g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"><circle cx="10" cy="11" r="7" fill="#ffd23f"/>
    <path d="M15 15l13 13-3 3-2-2-2 2-2-2 2-2-7-7z" fill="#ffd23f"/></g><circle cx="10" cy="11" r="2.6" fill="${INK}"/>
    <path d="M6 8a5 5 0 0 1 4-2.5" stroke="#fff6c8" stroke-width="2" fill="none" stroke-linecap="round"/>`),
  // 자물쇠: 무대마다 다른 물건이 줄을 막는다
  lock_bee: svg(`<g stroke="${INK}" stroke-width="2.2" stroke-linejoin="round">
    ${[4, 12, 20, 28].map(x => `<path d="M${x - 3} 30V8l3-4 3 4v22z" fill="#e4b46a"/>`).join('')}
    <rect x="1" y="12" width="30" height="4.5" rx="1.5" fill="#c98c3c"/><rect x="1" y="22" width="30" height="4.5" rx="1.5" fill="#c98c3c"/>
    <rect x="11" y="15" width="10" height="9" rx="2" fill="#ffd23f"/></g><circle cx="16" cy="19.5" r="1.6" fill="${INK}"/>`),
  lock_chick: svg(`<g stroke="${INK}" stroke-width="2.2" stroke-linejoin="round">
    <path d="M4 15h24l-2 13a3 3 0 0 1-3 2.5H9A3 3 0 0 1 6 28z" fill="#f2f2ee"/>
    <path d="M2 15c2-7 26-7 28 0z" fill="#e8765c"/><rect x="13" y="4" width="6" height="5" rx="2.5" fill="#e8765c"/>
    <rect x="12" y="17" width="8" height="8" rx="2" fill="#ffd23f"/></g><circle cx="16" cy="21" r="1.5" fill="${INK}"/>`),
  lock_penguin: svg(`<g stroke="#2d5a7a" stroke-width="2.2" stroke-linejoin="round">
    <path d="M3 9l6-5h17l3 6-2 18-6 3H7l-4-6z" fill="#d6effc"/>
    <path d="M9 4l3 8-4 6M26 10l-7 4 2 9" fill="none" stroke-width="1.4"/></g>
    <path d="M7 8h7" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="12" y="15" width="8" height="8" rx="2" fill="#ffd23f" stroke="${INK}" stroke-width="2"/><circle cx="16" cy="19" r="1.5" fill="${INK}"/>`),
};

// 캔버스에 그릴 때 쓰는 그림(한 번만 만든다)
const imgs = {};
export function iconImage(name) {
  if (!imgs[name]) { imgs[name] = new Image(); imgs[name].src = 'data:image/svg+xml,' + encodeURIComponent(ICONS[name]); }
  return imgs[name];
}

export const lockIcon = crew => ICONS['lock_' + crew] || ICONS.lock_bee;
