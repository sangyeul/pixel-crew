// 무대 시안: 일꾼마다 다른 마당(집 앞 바닥)과 작업 칸 그릇. 가 꿀벌 → 꿀단지 / 나 병아리 → 달걀 그릇 / 다 펭귄 → 얼음 양동이.
// 그릇 몸통은 블럭 색(정보 색) 그대로, 뚜껑·테·손잡이만 무대 물건 색이다.
import { shade } from './pics.js';

const dark = () => matchMedia('(prefers-color-scheme: dark)').matches;
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

// 무늬 점 위치는 고정(판마다 같은 마당)
const DOTS = Array.from({ length: 40 }, (_, i) => [((i * 97) % 101) / 101, ((i * 61) % 89) / 89, (i % 3) + 1]);

const YARDS = {
  bee(c, x, y, w, h, d) { // 흙 마당 + 가장자리 풀
    c.fillStyle = d ? '#3a3122' : '#ecdcb6'; rr(c, x, y, w, h, 16); c.fill();
    c.fillStyle = d ? 'rgba(255,255,255,.05)' : 'rgba(120,80,30,.08)';
    for (const [u, v, s] of DOTS) { c.beginPath(); c.ellipse(x + u * w, y + v * h, s + 1, s * 0.7, 0, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = d ? 'rgba(140,190,110,.35)' : 'rgba(110,170,80,.45)'; c.lineWidth = 1.6;
    for (let i = 0; i < 14; i++) {
      const gx = x + 8 + i * (w - 16) / 13, gy = y + 4;
      c.beginPath(); c.moveTo(gx - 3, gy + 6); c.lineTo(gx - 1, gy); c.moveTo(gx, gy + 6); c.lineTo(gx + 2, gy - 1); c.stroke();
    }
  },
  chick(c, x, y, w, h, d) { // 천 식탁 깔개(줄무늬 테두리)
    c.fillStyle = d ? '#3a302a' : '#f6ead8'; rr(c, x, y, w, h, 16); c.fill();
    c.strokeStyle = d ? 'rgba(230,120,100,.22)' : 'rgba(214,96,78,.22)'; c.lineWidth = 3;
    rr(c, x + 6, y + 6, w - 12, h - 12, 12); c.stroke();
    c.lineWidth = 1; rr(c, x + 11, y + 11, w - 22, h - 22, 9); c.stroke();
  },
  penguin(c, x, y, w, h, d) { // 눈 마당 + 옅은 눈 물결
    c.fillStyle = d ? '#26394a' : '#f2f8fc'; rr(c, x, y, w, h, 16); c.fill();
    c.strokeStyle = d ? 'rgba(160,200,235,.14)' : 'rgba(110,160,205,.18)'; c.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const wy = y + 18 + i * (h - 26) / 3;
      c.beginPath();
      for (let gx = 0; gx <= w; gx += 6) c.lineTo(x + gx, wy + Math.sin(gx / 22 + i * 2) * 3);
      c.stroke();
    }
  },
};

export function drawYard(c, kind, x, y, w, h) { YARDS[kind](c, x, y, w, h, dark()); }

// 그릇: 원점 = 작업 칸 가운데. 몸통은 위 -25 ~ 아래 +30.
const VESSELS = {
  bee(c, w, hex) { // 꿀단지: 둥근 몸통 + 목 + 천 뚜껑과 끈
    c.fillStyle = shade(hex, -0.38); rr(c, -w / 2, -16, w, 47, 16); c.fill();
    c.fillStyle = hex; rr(c, -w / 2, -16, w, 42, 16); c.fill();
    c.fillStyle = shade(hex, -0.2); rr(c, -w * 0.36, -22, w * 0.72, 8, 3); c.fill();
    c.fillStyle = '#fff4d8'; c.beginPath();
    c.moveTo(-w * 0.44, -24); c.quadraticCurveTo(0, -34, w * 0.44, -24);
    for (let i = 4; i >= 0; i--) c.quadraticCurveTo(-w * 0.44 + (i + 0.5) * w * 0.176, -14, -w * 0.44 + i * w * 0.176, -19);
    c.closePath(); c.fill(); c.strokeStyle = 'rgba(90,60,20,.45)'; c.lineWidth = 1.2; c.stroke();
    c.strokeStyle = '#b5802c'; c.lineWidth = 2; c.beginPath(); c.moveTo(-w * 0.38, -20.5); c.lineTo(w * 0.38, -20.5); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-w / 2 + 7, -4); c.lineTo(-w / 2 + 7, 12); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5; rr(c, -w / 2, -16, w, 47, 16); c.stroke();
  },
  chick(c, w, hex) { // 달걀 그릇: 둥근 사발 + 흰 테 + 위로 보이는 달걀
    for (const [ex, ey] of [[-w * 0.2, -16], [w * 0.2, -16], [0, -20]]) {
      c.fillStyle = shade(hex, 0.35); c.beginPath(); c.ellipse(ex, ey, w * 0.15, w * 0.19, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1; c.stroke();
    }
    const body = () => { c.beginPath(); c.moveTo(-w / 2, -12); c.lineTo(w / 2, -12); c.bezierCurveTo(w / 2, 22, w * 0.3, 27, w * 0.22, 27); c.lineTo(-w * 0.22, 27); c.bezierCurveTo(-w * 0.3, 27, -w / 2, 22, -w / 2, -12); c.closePath(); };
    c.fillStyle = shade(hex, -0.38); rr(c, -w * 0.24, 22, w * 0.48, 9, 4); c.fill();
    body(); c.fillStyle = hex; c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#fffaf0'; rr(c, -w / 2 - 2, -16, w + 4, 7, 4); c.fill(); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1; c.stroke();
  },
  penguin(c, w, hex) { // 얼음 양동이: 아래가 좁은 통 + 띠 두 줄 + 손잡이 + 얼음 조각
    c.strokeStyle = '#7f9cb3'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-w * 0.42, -16); c.quadraticCurveTo(0, -38, w * 0.42, -16); c.stroke();
    for (const [ix, iy] of [[-w * 0.18, -21], [w * 0.14, -22]]) {
      c.fillStyle = 'rgba(235,248,255,.95)'; rr(c, ix - 6, iy, 12, 10, 3); c.fill(); c.strokeStyle = 'rgba(90,140,180,.6)'; c.lineWidth = 1; c.stroke();
    }
    const body = () => { c.beginPath(); c.moveTo(-w / 2, -14); c.lineTo(w / 2, -14); c.lineTo(w * 0.38, 30); c.lineTo(-w * 0.38, 30); c.closePath(); };
    body(); c.fillStyle = shade(hex, -0.38); c.fill();
    c.save(); body(); c.clip(); c.fillStyle = hex; c.fillRect(-w / 2, -14, w, 39); c.restore();
    c.fillStyle = 'rgba(225,240,250,.85)';
    c.fillRect(-w / 2 + 1, -9, w - 2, 3.5); c.fillRect(-w * 0.41, 18, w * 0.82, 3.5);
    body(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#e6f2fa'; rr(c, -w / 2 - 2, -17, w + 4, 5, 2); c.fill();
  },
};

// 가 꽃밭: 생성기로 그린 꿀단지 원본을 색만 바꿔 쓴다(scripts/props.py → img/jar-<색>.png). 아직 못 받았으면 코드 그림으로 그린다
export const NAMES = { s: 'sky', w: 'white', y: 'yellow', o: 'orange', r: 'red', p: 'pink', L: 'lime', G: 'green', b: 'brown', n: 'navy', B: 'blue', m: 'lilac', '!': 'soldier' };
const imgs = {};
function sprite(name) {
  if (!imgs[name]) { imgs[name] = new Image(); imgs[name].src = new URL(`../img/${name}.png`, import.meta.url).href; }
  const im = imgs[name];
  return im.complete && im.naturalWidth ? im : null;
}
function drawJar(c, name, w, alpha = 1) {
  const im = sprite(name);
  if (!im) return false;
  const W = w * 1.08, H = W * im.naturalHeight / im.naturalWidth;
  c.globalAlpha *= alpha; c.drawImage(im, -W / 2, 31 - H, W, H); c.globalAlpha /= alpha;
  return true;
}

export function drawVessel(c, kind, w, hex, color) {
  if (kind === 'bee' && drawJar(c, 'jar-' + NAMES[color], w)) return;
  VESSELS[kind](c, w, hex);
}

// 빈 작업 칸: 그릇 자리만 옅게
export function drawEmptyVessel(c, kind, x, y, w, fill) {
  c.save(); c.translate(x, y + 30); c.globalAlpha = 1;
  if (kind === 'bee' && drawJar(c, 'jar-empty', w, 0.7)) { c.restore(); return; }
  c.fillStyle = fill;
  if (kind === 'chick') { c.beginPath(); c.moveTo(-w / 2, -12); c.lineTo(w / 2, -12); c.bezierCurveTo(w / 2, 22, w * 0.3, 27, -w * 0.22 + w * 0.44, 27); c.lineTo(-w * 0.22, 27); c.bezierCurveTo(-w * 0.3, 27, -w / 2, 22, -w / 2, -12); c.fill(); }
  else if (kind === 'penguin') { c.beginPath(); c.moveTo(-w / 2, -14); c.lineTo(w / 2, -14); c.lineTo(w * 0.38, 30); c.lineTo(-w * 0.38, 30); c.fill(); }
  else { rr(c, -w / 2, -16, w, 47, 16); c.fill(); }
  c.restore();
}
