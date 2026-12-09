// 무대(Canvas): 입체 블럭 그림 · 집 · 작업 칸 · 일꾼 떼. 판 규칙(core.js)의 결과를 따라 보여 주기만 한다.
// 블럭은 일꾼이 닿는 순간 화면에서 사라진다(계산은 그보다 먼저 끝나 있다).
// 일꾼은 블럭 위로 못 다닌다: 그림 둘레와 치워진 자리로 길을 찾아 걷는다(path.js).
import { KEY, GEM, SOLDIER, canWork } from './core.js';
import { hexOf, shade, isLight } from './pics.js';
import { drawWorker } from './crew.js';
import { drawHome, drawTray } from './homes.js';
import { drawYard, drawVessel, drawEmptyVessel } from './world.js';
import { iconImage } from './icons.js';
import { makeField, route, polyline, pointAt } from './path.js';
import { createScouts } from './scout.js';

const WALK = 0.24; // 일꾼 걸음: 1ms에 0.24px (배속은 시간 쪽에서 곱한다)
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function createStage(canvas) {
  const ctx = canvas.getContext('2d');
  const pic = document.createElement('canvas'), pctx = pic.getContext('2d'), scouts = createScouts();
  let lv, s, L, vgone, vbit, crew = 'bee', vt = 0, homeBump = -1e9;
  let onPick = () => {}; // 일꾼이 그림 블럭·거미줄에 닿을 때(소리) — onPick(종류)
  let flashAt = -1e9, pointAt0 = -1e9, onKey = () => {}, vweb = 0, webGoneAt = -1e9; // flashAt = 작업 칸 깜빡임 시작(실제 시각) · vweb = 화면의 남은 거미줄 칸 수(병사가 닿을 때 준다)
  let workers = [], floats = [], arrive = new Map(), born = new Map(), specials = [], field = null, fieldAt = -1, merges = [];

  const slotX = k => L.W / 2 + (k - (s.slots.length - 1) / 2) * (L.sw + 6);
  const cellXY = i => [L.ox + (i % lv.board.w + 0.5) * L.cell, L.oy + (Math.floor(i / lv.board.w) + 0.5) * L.cell];

  function paintBlock(i) {
    const c = L.cell, x = (i % lv.board.w) * c, y = Math.floor(i / lv.board.w) * c;
    const hex = hexOf(lv.board.cells[i]), side = Math.max(2, Math.round(c * 0.24)), hi = Math.max(1, Math.round(c * 0.12));
    pctx.fillStyle = shade(hex, -0.3); pctx.fillRect(x, y, c, c);
    pctx.fillStyle = hex; pctx.fillRect(x, y, c, c - side);
    pctx.fillStyle = shade(hex, 0.4); pctx.fillRect(x, y, c, hi); pctx.fillRect(x, y, hi, c - side);
    pctx.fillStyle = 'rgba(0,0,0,.16)'; pctx.fillRect(x + c - 1, y, 1, c); pctx.fillRect(x, y + c - 1, c, 1);
  }

  function layout() {
    const b = lv.board, W = canvas.clientWidth, dpr = Math.min(3, window.devicePixelRatio || 1);
    const picH = Math.min(W, 372), cell = Math.floor(Math.min((W - 20) / b.w, (picH - 20) / b.h));
    L = {
      W, H: picH + 62 + 74, dpr, cell, picH, sw: Math.min(60, (W - 8) / s.slots.length - 6),
      ox: Math.round((W - b.w * cell) / 2), oy: Math.round((picH - b.h * cell) / 2),
      home: { x: W / 2, y: picH + 46 }, slotY: picH + 68,
    };
    canvas.width = W * dpr; canvas.height = L.H * dpr; canvas.style.height = L.H + 'px';
    pic.width = b.w * cell * dpr; pic.height = b.h * cell * dpr;
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < b.cells.length; i++) if (!vgone[i]) paintBlock(i);
  }

  // 화면을 계산 상태에 맞춘다(새 판 · 되돌리기)
  function reset(level, state) {
    lv = level; s = state; vgone = s.gone.slice(); vbit = new Uint8Array(s.gone.length);
    workers = []; floats = []; arrive = new Map(); born = new Map(); fieldAt = -1; merges = []; scouts.clear();
    specials = [...lv.special.keys()].filter(i => lv.special[i]);
    vweb = s.web; webGoneAt = -1e9;
    layout();
  }

  // 격자 좌표(둘레는 -1 또는 w·h) → 화면 좌표. 둘레 길은 그림에서 6px 떨어져 있다.
  function nodeXY([c, r], sway) {
    const b = lv.board, at = (v, n, o) => (v < 0 ? o - 6 : v >= n ? o + n * L.cell + 6 : o + (v + 0.5) * L.cell);
    return [at(c, b.w, L.ox) + sway, at(r, b.h, L.oy) + sway * 0.6];
  }

  // 일꾼이 다닐 수 있는 칸: 치운 자리 + 병사가 걷은 거미줄 칸(병사는 걷은 칸을 지나 안쪽으로 나아간다)
  function walkable() {
    if (!s.web) return s.gone;
    const m = s.gone.slice(), open = new Set(s.avail['!']);
    for (const i of lv.web.cells) if (s.bit[i] && !open.has(i)) m[i] = 1;
    return m;
  }

  function take(ev) {
    if (fieldAt !== s.nGone + ':' + s.web) { field = makeField(lv.board, walkable()); fieldAt = s.nGone + ':' + s.web; }
    const sway = ((ev.idx * 7) % 5 - 2) * 1.2, sx = slotX(ev.slot), sy = L.slotY + 6;
    const grid = (route(lv.board, field, ev.cell) || [[ev.cell % lv.board.w, Math.floor(ev.cell / lv.board.w)]]).map(n => nodeXY(n, sway));
    const out = polyline([[sx, sy], ...grid]), back = polyline([...grid.slice().reverse(), [L.home.x, L.home.y]]);
    const tArr = Math.max(vt + out.len / WALK, (arrive.get(ev.dep) || 0) + 40), [cx, cy] = cellXY(ev.cell);
    arrive.set(ev.idx, tArr);
    workers.push({
      out, back, cx, cy, t0: vt, tArr, tHome: tArr + back.len / WALK,
      color: hexOf(ev.color), cell: ev.cell, special: ev.special, ph: ev.idx * 1.7, got: false, bite: ev.type === 'bite' ? ev.left : null,
    });
  }

  // 병사: 거미줄 한 칸으로 가서 걷어 온다(블럭을 지우지 않는다)
  function bite(ev) { take({ ...ev, color: SOLDIER, dep: -1, special: 0 }); }

  function pickUp(w) {
    w.got = true;
    if (w.bite !== null) { vbit[w.cell] = 1; vweb = Math.min(vweb, w.bite); if (!vweb) { webGoneAt = vt; onPick('spider'); } else onPick('bite'); return; }
    vgone[w.cell] = 1;
    const c = L.cell;
    pctx.clearRect((w.cell % lv.board.w) * c, Math.floor(w.cell / lv.board.w) * c, c, c);
    onPick(w.special === GEM ? 'coin' : w.special === KEY ? 'key' : 'pick');
    if (w.special === GEM) say('+5 코인', w.cx, w.cy, '#1f9bd6');
    if (w.special === KEY) { const r = canvas.getBoundingClientRect(), k = r.width / L.W; onKey(w.cell, { x: r.left + w.cx * k, y: r.top + w.cy * k }); }
  }

  function say(text, x, y, color = '#fff') { floats.push({ text, x, y, color, t0: vt }); }
  const sayAtSlot = (text, k, color) => say(text, slotX(k), L.slotY - 4, color);

  // 모으기 연출: 두 공격블럭이 표시 공격블럭으로 미끄러져 들어가고, 비워진 칸이 잠깐 빛난다
  function merge(ev) {
    merges.push({ ...ev, hex: hexOf(ev.color), t0: vt });
    const host = s.slots[ev.into];
    if (host) born.set(host.id, vt + 380);
  }

  function drawMerges() {
    merges = merges.filter(m => vt - m.t0 < 1500);
    for (const m of merges) {
      const age = vt - m.t0, k = Math.min(1, age / 380), e = k * k * (3 - 2 * k), w = L.sw, y = L.slotY;
      for (const from of m.from) {
        if (k < 1) {
          const x = slotX(from) + (slotX(m.into) - slotX(from)) * e;
          ctx.fillStyle = shade(m.hex, -0.38); ctx.beginPath(); ctx.roundRect(x - w / 2, y + 5, w, 55, 12); ctx.fill();
          ctx.fillStyle = m.hex; ctx.beginPath(); ctx.roundRect(x - w / 2, y + 5, w, 48, 12); ctx.fill();
        } else if (!s.slots[from]) {
          ctx.globalAlpha = Math.max(0, 1 - (age - 380) / 1120); ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.roundRect(slotX(from) - w / 2, y + 5, w, 50, 12); ctx.stroke();
          ctx.fillStyle = '#ff7a1a'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('빈 칸', slotX(from), y + 30); ctx.globalAlpha = 1;
        }
      }
    }
  }

  function update(dt) {
    vt += dt;
    for (const w of workers) {
      if (!w.got && vt >= w.tArr) pickUp(w);
      if (vt >= w.tHome) homeBump = vt;
    }
    workers = workers.filter(w => vt < w.tHome);
    floats = floats.filter(f => vt - f.t0 < 900);
    for (const t of s.slots) if (t && !born.has(t.id)) born.set(t.id, vt);
    // 나를 블럭이 없는 공격블럭은 일꾼 몇이 나와 둘레를 돌며 길을 찾는다
    const b = lv.board, tubs = [];
    s.slots.forEach((t, k) => { if (t) tubs.push({ id: t.id, hex: hexOf(t.color), blocked: t.left > 0 && !canWork(s, t), x: slotX(k), y: L.slotY + 6 }); });
    scouts.update(dt, tubs, { l: L.ox - 6, t: L.oy - 6, r: L.ox + b.w * L.cell + 6, b: L.oy + b.h * L.cell + 6 }, WALK);
  }

  function drawPicture() {
    const b = lv.board, w = b.w * L.cell, h = b.h * L.cell;
    drawTray(ctx, crew, L.ox, L.oy, w, h, matchMedia('(prefers-color-scheme: dark)').matches);
    ctx.drawImage(pic, L.ox, L.oy, w, h);
    drawWeb();
    for (const i of specials) {
      if (vgone[i] || (vweb > 0 && lv.webSet?.[i])) continue;
      if (lv.special[i] === KEY) { drawKey(i); continue; }
      const [x, y] = cellXY(i), r = Math.max(6, L.cell * 0.7) + Math.sin(vt / 260 + i) * 0.8;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#e9fbff'; ctx.fill();
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.5; ctx.stroke();
      drawGem(x, y, r);
    }
  }

  // 거미: 덮인 칸은 거미줄(회색)로 가려 색이 안 보인다. 병사가 걷은 칸은 어두운 칸(아직 색은 가림).
  // 길이 닿아 병사가 걷을 수 있는 칸은 붉은 테두리가 깜빡인다(어디부터 걷는지 보이게).
  // 다 걷히면 거미가 위로 떠나고 색이 드러난다.
  function drawWeb() {
    if (!lv.web) return;
    const cells = lv.web.cells, c = L.cell, gone = vt - webGoneAt;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const glow = 0.35 + 0.35 * Math.sin(vt / 250);
    cells.forEach(i => {
      const [x, y] = cellXY(i), on = !vbit[i];
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      if (!vweb) return;
      ctx.fillStyle = on ? '#d9dde6' : '#6b6577'; ctx.fillRect(x - c / 2, y - c / 2, c, c);
      if (on && s.bit[i]) { ctx.strokeStyle = `rgba(255,90,74,${glow + 0.3})`; ctx.lineWidth = Math.max(1.5, c * 0.16); ctx.strokeRect(x - c / 2 + 1, y - c / 2 + 1, c - 2, c - 2); }
      if (on) { ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - c / 2, y - c / 2); ctx.lineTo(x + c / 2, y + c / 2); ctx.moveTo(x + c / 2, y - c / 2); ctx.lineTo(x - c / 2, y + c / 2); ctx.stroke(); }
    });
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.max(9, (x1 - x0 + c) * 0.3);
    if (!vweb && gone > 700) return;
    const lift = vweb ? 0 : gone / 700;
    ctx.globalAlpha = 1 - lift; drawSpider(cx, cy - lift * 50 + Math.sin(vt / 300) * 1.2, r); ctx.globalAlpha = 1;
    if (!vweb) return;
    ctx.font = `800 ${Math.round(r * 0.9)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = '#1d1a24'; ctx.strokeText(vweb, cx, cy + r * 1.25); ctx.fillStyle = '#fff'; ctx.fillText(vweb, cx, cy + r * 1.25);
  }

  function drawSpider(x, y, r) {
    ctx.strokeStyle = '#1d1a24'; ctx.lineWidth = Math.max(2, r * 0.16); ctx.lineCap = 'round';
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const a = (-0.6 + k * 0.4), kx = x + side * r * 0.9, ky = y + a * r * 0.9;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(kx, ky - r * 0.5, x + side * r * 1.4, ky + r * 0.3); ctx.stroke();
    }
    ctx.fillStyle = '#2b2733'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.15, r * 0.62, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - r * 0.55, r * 0.38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(x + side * r * 0.15, y - r * 0.6, r * 0.12, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#e0465a'; ctx.beginPath(); ctx.arc(x, y + r * 0.2, r * 0.18, 0, Math.PI * 2); ctx.fill();
  }

  // 열쇠 블럭: 그 블럭을 그 색 그대로 크게 솟은 타일로 그리고, 위에 작은 열쇠 선을 얹는다.
  // 2026-12-09 사용자: 열쇠가 블럭을 가리면 어떤 색을 치울지 헷갈린다 → 칸이 7px로 작아도 색이 보이게 최소 16px 타일.
  // 자물쇠를 누르면(pointKeys) 1.2초 동안 크게 깜빡인다.
  function drawKey(i) {
    const [x, y] = cellXY(i), hex = hexOf(lv.board.cells[i]), c = L.cell;
    const p = (performance.now() - pointAt0) / 1200, big = p < 1 ? 1 + 0.5 * Math.abs(Math.sin(p * Math.PI * 3)) : 1;
    const S = Math.max(c * 1.1, 16) * big, h = S / 2, bob = Math.sin(vt / 320) * Math.min(1.5, c * 0.12);
    ctx.save(); ctx.translate(x, y - bob);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.roundRect(-h + 1, -h + 2, S, S, S * 0.2); ctx.fill();
    ctx.fillStyle = shade(hex, -0.3); ctx.beginPath(); ctx.roundRect(-h, -h, S, S, S * 0.2); ctx.fill();
    ctx.fillStyle = hex; ctx.beginPath(); ctx.roundRect(-h, -h, S, S * 0.86, S * 0.2); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = Math.max(1.5, S * 0.09); ctx.beginPath(); ctx.roundRect(-h, -h, S, S, S * 0.2); ctx.stroke();
    const k = S * 0.3; // 열쇠 반폭: 타일의 60%만 덮어 둘레에 칸 색이 보인다
    const key = () => {
      ctx.beginPath(); ctx.arc(-k * 0.5, -S * 0.04, k * 0.38, 0, Math.PI * 2);
      ctx.moveTo(-k * 0.12, -S * 0.04); ctx.lineTo(k * 0.85, -S * 0.04);
      ctx.moveTo(k * 0.55, -S * 0.04); ctx.lineTo(k * 0.55, k * 0.36); ctx.moveTo(k * 0.85, -S * 0.04); ctx.lineTo(k * 0.85, k * 0.4);
      ctx.stroke();
    };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2a1d10'; ctx.lineWidth = Math.max(2.4, k * 0.45); key(); // 밝은 칸에서 보이게 어두운 테
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = Math.max(1.2, k * 0.2); key(); // 어두운 칸에서 보이게 금색 선
    ctx.restore();
  }

  function drawGem(x, y, r) {
    const k = r * 0.62;
    ctx.beginPath(); ctx.moveTo(x, y - k); ctx.lineTo(x + k, y); ctx.lineTo(x, y + k); ctx.lineTo(x - k, y); ctx.closePath();
    ctx.fillStyle = '#35b6ee'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y - k); ctx.lineTo(x + k * 0.5, y); ctx.lineTo(x, y); ctx.closePath();
    ctx.fillStyle = '#b9ecff'; ctx.fill();
  }

  function drawTub(k) {
    const t = s.slots[k], x = slotX(k), y = L.slotY, w = L.sw, h = 50;
    const f = (performance.now() - flashAt) / 300; // 꽉 찬 칸을 눌렀을 때: 작업 칸 테두리가 세 번 깜빡인다
    if (f < 3 && f % 1 < 0.5) { ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(x - w / 2 - 2, y + 3, w + 4, h + 6, 13); ctx.stroke(); }
    if (!t) {
      drawEmptyVessel(ctx, crew, x, y, w, css('--slot'));
      return;
    }
    const age = Math.min(1, (vt - (born.get(t.id) ?? vt)) / 200), pop = 0.7 + 0.3 * (1 - (1 - age) ** 3);
    const hex = hexOf(t.color), done = t.left === 0;
    ctx.save(); ctx.translate(x, y + 30); ctx.scale(pop, pop); ctx.globalAlpha = done ? 0.55 : 1;
    drawVessel(ctx, crew, w, hex, t.color);
    ctx.fillStyle = isLight(hex) ? '#2a1f14' : '#fff';
    ctx.font = '800 19px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = isLight(hex) ? 'rgba(255,255,255,.7)' : 'rgba(40,25,10,.55)'; ctx.lineJoin = 'round';
    ctx.strokeText(done ? '✓' : t.left, 0, 12);
    ctx.fillText(done ? '✓' : t.left, 0, 12);
    ctx.font = '800 11px system-ui, sans-serif';
    if (t.grp) ctx.fillText('먼저', 0, -4);
    else if (t.color === SOLDIER) ctx.drawImage(iconImage('sword'), -9, -13, 18, 18);
    else if (!done && !t.pair && !canWork(s, t)) ctx.fillText('막힘', 0, -4);
    ctx.restore();
  }

  // 작업 칸의 짝 둘을 선으로 잇는다(공격블럭 줄의 짝 선과 같은 모양)
  function drawPairRopes() {
    const ks = s.slots.map((t, k) => (t && t.pair ? k : -1)).filter(k => k >= 0);
    for (const a of ks) for (const b of ks) {
      if (b <= a || s.slots[a].pair !== s.slots[b].pair) continue;
      const y = L.slotY + 30;
      for (const [w, col] of [[10, '#3a2a1a'], [5, '#ffd84a']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(slotX(a), y); ctx.lineTo(slotX(b), y); ctx.stroke(); }
    }
  }

  // 집 앞에서 기다리는 일꾼 셋(나간 일꾼이 많으면 줄어든다) — 무대에 늘 일꾼이 보이게
  function drawIdle() {
    const n = Math.max(0, 3 - Math.floor(workers.length / 4));
    for (let i = 0; i < n; i++) {
      const x = L.home.x + [-52, 54, -76][i], y = L.home.y - [4, 2, 0][i];
      drawWorker(ctx, crew, x, y, vt / 140 + i * 1.7, 'rgba(255,255,255,.55)', null, 22);
    }
  }

  function drawWorkers() {
    for (const w of workers) {
      const out = !w.got, k = out ? (vt - w.t0) / (w.tArr - w.t0) : (vt - w.tArr) / (w.tHome - w.tArr);
      const [x, y] = pointAt(out ? w.out : w.back, k);
      drawWorker(ctx, crew, x, y + 6, vt / 70 + w.ph, w.color, out ? null : w.color);
    }
  }

  function drawScouts() {
    ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    scouts.each(([x, y], sc) => {
      drawWorker(ctx, crew, x, y + 6, vt / 70 + sc.ph, sc.hex, null);
    });
  }

  function drawFloats() {
    ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of floats) {
      const k = (vt - f.t0) / 900, x = Math.max(44, Math.min(L.W - 44, f.x));
      ctx.globalAlpha = 1 - k * k; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,20,10,.85)';
      ctx.strokeText(f.text, x, f.y - 14 - k * 22); ctx.fillStyle = f.color; ctx.fillText(f.text, x, f.y - 14 - k * 22);
    }
    ctx.globalAlpha = 1;
  }

  function frame(dt) {
    if (!lv) return;
    update(dt);
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    ctx.clearRect(0, 0, L.W, L.H);
    drawYard(ctx, crew, 0, L.picH, L.W, L.H - L.picH);
    drawPicture();
    drawHome(ctx, crew, L.home.x, L.home.y, 1 + 0.12 * Math.max(0, 1 - (vt - homeBump) / 160));
    drawIdle();
    drawPairRopes();
    for (let k = 0; k < s.slots.length; k++) drawTub(k);
    drawMerges();
    drawScouts();
    drawWorkers();
    drawFloats();
  }

  return {
    reset, layout, take, bite, merge, frame, sayAtSlot,
    setCrew(kind) { crew = kind; },
    flashSlots() { flashAt = performance.now(); },
    pointKeys() { pointAt0 = performance.now(); },
    cellBox: i => { const [x, y] = cellXY(i); return { x, y, c: L.cell }; }, // 화면 점검용
    onKey(fn) { onKey = fn; },
    onPick(fn) { onPick = fn; }, // 일꾼이 열쇠 블럭에 닿으면 fn(칸, 화면 좌표)
    web: () => vweb,
    busy: () => workers.length > 0,
    count: () => workers.length,
    scouts: () => scouts.count(),
  };
}
