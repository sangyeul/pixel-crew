// 일꾼의 집(마당 가운데, 블럭이 들어가는 곳)과 그림 받침. 원점 = 집 문 아래 가운데. 전부 코드로 그린다.
const grad = (c, y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
const shadow = (c, w) => { c.fillStyle = 'rgba(40,30,10,.22)'; c.beginPath(); c.ellipse(0, 3, w, 6, 0, 0, Math.PI * 2); c.fill(); };

const HOMES = {
  bee(c) { // 짚 벌통(둥근 띠를 쌓은 모양) + 작은 꽃
    shadow(c, 30);
    const rows = [[0, 28], [-10, 26], [-19, 22], [-27, 16], [-33, 9]];
    for (const [y, rx] of rows) {
      c.beginPath(); c.ellipse(0, y - 4, rx, 7, 0, 0, Math.PI * 2);
      c.fillStyle = grad(c, y - 11, y + 3, '#ffd977', '#d99a2a'); c.fill();
      c.strokeStyle = '#8a5a12'; c.lineWidth = 1.6; c.stroke();
      c.strokeStyle = 'rgba(255,246,200,.7)'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(0, y - 6, rx * 0.7, 3.5, 0, Math.PI * 1.1, Math.PI * 1.6); c.stroke();
    }
    c.beginPath(); c.moveTo(-8, 2); c.lineTo(-8, -6); c.arc(0, -6, 8, Math.PI, 0); c.lineTo(8, 2); c.closePath();
    c.fillStyle = '#4a2e0c'; c.fill(); c.strokeStyle = '#8a5a12'; c.lineWidth = 1.6; c.stroke();
    for (let i = 0; i < 5; i++) { // 꽃
      const a = i * Math.PI * 2 / 5; c.fillStyle = '#ffb3c7'; c.beginPath(); c.arc(38 + Math.cos(a) * 3.4, -4 + Math.sin(a) * 3.4, 2.6, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(38, -4, 2, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#6aa84f'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(38, 0); c.lineTo(38, 3); c.stroke();
  },
  chick(c) { // 짚 둥지 + 달걀 두 알
    shadow(c, 34);
    for (const [x, y] of [[-8, -14], [7, -15]]) {
      c.beginPath(); c.ellipse(x, y, 7, 9, 0, 0, Math.PI * 2); c.fillStyle = grad(c, y - 9, y + 9, '#fffdf6', '#efe3cc'); c.fill();
      c.strokeStyle = 'rgba(90,60,30,.55)'; c.lineWidth = 1.2; c.stroke();
    }
    c.beginPath(); c.moveTo(-32, -9); c.bezierCurveTo(-30, 8, 30, 8, 32, -9); c.quadraticCurveTo(0, -3, -32, -9); c.closePath();
    c.fillStyle = grad(c, -10, 6, '#d9a45e', '#946027'); c.fill(); c.strokeStyle = '#6b3f1d'; c.lineWidth = 1.6; c.stroke();
    c.strokeStyle = 'rgba(255,232,170,.75)'; c.lineWidth = 1.3;
    for (let i = 0; i < 9; i++) { const x = -26 + i * 6.5; c.beginPath(); c.moveTo(x - 4, -4 + (i % 2) * 3); c.quadraticCurveTo(x, 2, x + 5, -2 + (i % 3)); c.stroke(); }
    c.strokeStyle = '#6b3f1d'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-31, -8); c.lineTo(-37, -12); c.moveTo(31, -8); c.lineTo(37, -13); c.stroke();
  },
  penguin(c) { // 이글루(얼음 벽돌 + 굴 입구) + 눈 둔덕
    shadow(c, 36);
    c.fillStyle = '#eef7fd'; c.beginPath(); c.ellipse(0, 1, 38, 6, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(0, 0, 30, Math.PI, 0); c.closePath();
    const g = c.createRadialGradient(-10, -22, 4, 0, -8, 34); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9e2f3');
    c.fillStyle = g; c.fill(); c.strokeStyle = '#7fa6c4'; c.lineWidth = 1.6; c.stroke();
    c.save(); c.beginPath(); c.arc(0, 0, 30, Math.PI, 0); c.clip();
    c.strokeStyle = 'rgba(110,150,185,.6)'; c.lineWidth = 1.2;
    for (const y of [-10, -19, -26]) { c.beginPath(); c.moveTo(-30, y); c.lineTo(30, y); c.stroke(); }
    for (const [y0, y1, xs] of [[0, -10, [-20, 18]], [-10, -19, [-9, 9, 24]], [-19, -26, [-14, 4]]]) for (const x of xs) { c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); }
    c.restore();
    c.beginPath(); c.moveTo(-11, 1); c.lineTo(-11, -6); c.arc(0, -6, 11, Math.PI, 0); c.lineTo(11, 1); c.closePath();
    c.fillStyle = '#eaf5fc'; c.fill(); c.strokeStyle = '#7fa6c4'; c.stroke();
    c.beginPath(); c.moveTo(-7, 1); c.lineTo(-7, -5); c.arc(0, -5, 7, Math.PI, 0); c.lineTo(7, 1); c.closePath(); c.fillStyle = '#2c4a66'; c.fill();
  },
};

// k = 블럭이 들어올 때 살짝 커지는 배율
// 가 꽃밭 벌통: 생성기 원본에서 배경만 지운 그림(img/hive.png). 아직 못 받았으면 코드 그림
const hive = new Image(); hive.src = new URL('../img/hive.png', import.meta.url).href;
export function drawHome(c, kind, x, y, k = 1) {
  c.save(); c.translate(x, y); c.scale(k, k);
  if (kind === 'bee' && hive.complete && hive.naturalWidth) {
    shadow(c, 30); const W = 70, H = W * hive.naturalHeight / hive.naturalWidth; c.drawImage(hive, -W / 2, 5 - H, W, H);
  } else HOMES[kind](c);
  c.restore();
}

// 그림 받침: 가 = 밀랍 틀(벌집 무늬 테), 나 = 접시(두 줄 테), 다 = 얼음판(서리 가장자리)
export function drawTray(c, kind, x, y, w, h, dark) {
  const rr = (p, r) => { c.beginPath(); c.roundRect(x - p, y - p, w + p * 2, h + p * 2, r); };
  if (kind === 'bee') {
    rr(10, 16); c.fillStyle = dark ? '#5a4520' : '#f3c75c'; c.fill();
    c.strokeStyle = dark ? '#2d220e' : '#b8822a'; c.lineWidth = 2; c.stroke();
    c.save(); rr(10, 16); c.clip(); c.strokeStyle = dark ? 'rgba(255,220,140,.12)' : 'rgba(255,248,210,.55)'; c.lineWidth = 1.2;
    for (let yy = y - 10; yy < y + h + 10; yy += 9) for (let xx = x - 10 + ((yy - y) / 9 % 2 ? 5 : 0); xx < x + w + 10; xx += 10) {
      c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(xx + Math.cos(a) * 4.6, yy + Math.sin(a) * 4.6); } c.closePath(); c.stroke();
    }
    c.restore(); rr(2, 8); c.fillStyle = dark ? '#2c2416' : '#fff6dc'; c.fill();
  } else if (kind === 'chick') {
    rr(10, 22); c.fillStyle = dark ? '#d9d2c8' : '#ffffff'; c.fill(); c.strokeStyle = 'rgba(80,60,40,.25)'; c.lineWidth = 1.5; c.stroke();
    rr(6, 18); c.strokeStyle = '#7aa7d6'; c.lineWidth = 2; c.stroke();
    rr(3, 14); c.strokeStyle = '#7aa7d6'; c.lineWidth = 0.8; c.stroke();
  } else {
    rr(10, 14); c.fillStyle = dark ? '#3c5a75' : '#dff1fc'; c.fill(); c.strokeStyle = dark ? '#7fb2d8' : '#9cc6e4'; c.lineWidth = 2; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 2, y - 6); c.lineTo(x + w * 0.3, y - 6); c.moveTo(x - 6, y); c.lineTo(x - 6, y + h * 0.25); c.stroke();
  }
}
