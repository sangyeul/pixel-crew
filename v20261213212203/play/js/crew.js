// 일꾼 그리기(집은 homes.js) — 시안 가(꿀벌·벌집) / 나(병아리·둥지) / 다(펭귄·이글루).
// 꿀벌은 블렌더 렌더 그림(img/bee-*.png, 룩 pixel-crew/bee_worker)을 쓰고, 그림이 오기 전에는 코드 그림으로 그린다.
import { shade } from './pics.js';

export const CREWS = {
  bee: { label: '가', name: '꿀벌', home: '벌집' },
  chick: { label: '나', name: '병아리', home: '둥지' },
  penguin: { label: '다', name: '펭귄', home: '이글루' },
};

const INK = '#3a2a1a';
const oval = (c, x, y, rx, ry, fill, stroke) => {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.6; c.stroke(); }
};
const eyes = (c, y, dx = 5) => {
  for (const x of [18 - dx, 18 + dx]) { oval(c, x, y, 2.3, 2.6, '#22180f'); oval(c, x + 0.7, y - 0.9, 0.8, 0.8, '#fff'); }
};
const tri = (c, pts, fill) => {
  c.beginPath(); c.moveTo(pts[0], pts[1]); c.lineTo(pts[2], pts[3]); c.lineTo(pts[4], pts[5]); c.closePath();
  c.fillStyle = fill; c.fill();
};

// 36×36 칸에 정면 모습으로 그린다
const SPRITES = {
  bee(c) {
    oval(c, 8, 12, 6, 7, 'rgba(255,255,255,.92)', '#9ccbe8'); oval(c, 28, 12, 6, 7, 'rgba(255,255,255,.92)', '#9ccbe8');
    oval(c, 18, 21, 12, 11.5, '#ffd23c', INK);
    c.save(); c.beginPath(); c.ellipse(18, 21, 11.2, 10.7, 0, 0, Math.PI * 2); c.clip();
    c.fillStyle = INK; c.fillRect(4, 24.5, 28, 3); c.fillRect(4, 29.5, 28, 3); c.restore();
    c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath();
    c.moveTo(14, 10.5); c.lineTo(12, 5); c.moveTo(22, 10.5); c.lineTo(24, 5); c.stroke();
    eyes(c, 18.5);
  },
  chick(c) {
    tri(c, [18, 4, 15, 10, 21, 10], '#ffc928');
    for (const x of [13, 23]) { c.fillStyle = '#f08a24'; c.fillRect(x - 2.5, 31, 5, 3); }
    oval(c, 6.5, 22, 3.5, 5, '#ffd84a', INK); oval(c, 29.5, 22, 3.5, 5, '#ffd84a', INK);
    oval(c, 18, 20, 12, 12, '#ffe066', INK);
    eyes(c, 17.5, 5.5);
    tri(c, [14.5, 20.5, 21.5, 20.5, 18, 25], '#f08a24');
    oval(c, 10, 22.5, 2.2, 1.5, 'rgba(242,154,192,.8)'); oval(c, 26, 22.5, 2.2, 1.5, 'rgba(242,154,192,.8)');
  },
  penguin(c) {
    for (const x of [13, 23]) oval(c, x, 33, 4, 2.2, '#f08a24');
    oval(c, 6, 22, 3, 6, '#2b3a67'); oval(c, 30, 22, 3, 6, '#2b3a67');
    oval(c, 18, 19.5, 11.5, 13.5, '#2b3a67', '#17203f');
    oval(c, 18, 24, 7.6, 8.6, '#fff'); oval(c, 13.5, 15.5, 4.6, 4.4, '#fff'); oval(c, 22.5, 15.5, 4.6, 4.4, '#fff');
    eyes(c, 15.5, 4.5);
    tri(c, [15, 18.5, 21, 18.5, 18, 22.5], '#f08a24');
  },
};

// 산타 모자 꿀벌: 12월 1일 ~ 1월 15일(2026-12-09 사용자 "1월 중순까지만 유지하고 원본 캐릭터로"). 주소 ?hat=santa|none 으로 점검
export function santaSeason(d = new Date()) {
  const q = new URLSearchParams(globalThis.location?.search || '').get('hat');
  if (q) return q === 'santa';
  const m = d.getMonth() + 1, day = d.getDate();
  return m === 12 || (m === 1 && day <= 15);
}
const beeImg = {};
function beePic() {
  const name = santaSeason() ? 'santa' : 'front';
  if (!beeImg[name]) { beeImg[name] = new Image(); beeImg[name].src = new URL(`../img/bee-${name}.png`, import.meta.url).href; }
  const im = beeImg[name];
  return im.complete && im.naturalWidth ? im : null;
}

const cache = {};
function sprite(kind) {
  if (!cache[kind]) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 108;
    const c = cv.getContext('2d');
    c.scale(3, 3);
    SPRITES[kind](c);
    cache[kind] = cv;
  }
  return cache[kind];
}

// (x, y)는 발밑. ring = 나가는 일꾼의 발밑 색(어느 상자의 일꾼인지), carry = 들고 오는 블럭 색.
export function drawWorker(ctx, kind, x, y, t, ring, carry, size = 20) {
  const bob = Math.abs(Math.sin(t)) * 2.2;
  ctx.fillStyle = ring; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(x, y, size * 0.42, size * 0.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const pic = kind === 'bee' ? beePic() : null;
  if (pic) ctx.drawImage(pic, x - size * 0.6, y - size * 1.2 + 3 - bob, size * 1.2, size * 1.2);
  else ctx.drawImage(sprite(kind), x - size / 2, y - size + 2 - bob, size, size);
  if (!carry) return;
  const b = size * 0.5, bx = x - b / 2, by = y - size * (pic ? 1.2 : 1) - b + 5 - bob;
  ctx.fillStyle = shade(carry, -0.3); ctx.fillRect(bx, by, b, b);
  ctx.fillStyle = carry; ctx.fillRect(bx, by, b, b * 0.74);
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.strokeRect(bx - 0.5, by - 0.5, b + 1, b + 1);
}
