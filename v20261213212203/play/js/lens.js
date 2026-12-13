// FR-5 색 구분 보조(PRD P6): ① 두 손가락으로 판을 키운다(1~3배, 두 손가락을 움직이면 함께 옮겨짐)
// ② 그림 블럭을 한 손가락으로 누르면 그 색 칸만 밝아지고(1.8초), 그 색 공격블럭도 반짝인다.
// 「원래 크기」 단추가 키운 동안만 보인다. 판이 바뀌면 원래 크기로. 색마다 무늬는 보류(2026-12-03 "정신 사납다").
const MAX = 3;

export function mountLens({ canvas, stage, cols, onLight = () => {} }) {
  const wrap = canvas.parentElement;
  const reset = document.createElement('button');
  reset.type = 'button'; reset.className = 'lens-reset'; reset.hidden = true; reset.textContent = '원래 크기';
  reset.setAttribute('aria-label', '그림을 원래 크기로');
  wrap.append(reset);
  let z = 1, tx = 0, ty = 0, pinch = null, down = null;
  const pts = new Map();

  function apply() {
    const W = wrap.clientWidth, H = canvas.clientHeight;
    z = Math.min(MAX, Math.max(1, z));
    tx = Math.min(0, Math.max(W - W * z, tx)); ty = Math.min(0, Math.max(H - H * z, ty)); // 판 밖 빈 곳이 보이지 않게
    canvas.style.transform = z > 1 ? `translate(${tx}px, ${ty}px) scale(${z})` : '';
    reset.hidden = z <= 1.02;
    wrap.classList.toggle('zoomed', z > 1.02);
  }
  const mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
  const local = e => { const r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  canvas.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, local(e));
    if (pts.size === 2) { const m = mid(); pinch = { ...m, z, tx, ty }; down = null; }
    else if (pts.size === 1) down = { ...local(e), t: performance.now() };
  });
  canvas.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, local(e));
    if (!pinch || pts.size < 2) return;
    const m = mid(), k = Math.min(MAX, Math.max(1, pinch.z * m.d / Math.max(10, pinch.d))) / pinch.z;
    // 두 손가락 가운데가 가리키던 그림 자리가 손가락을 따라오게
    z = pinch.z * k; tx = m.x - (pinch.x - pinch.tx) * k; ty = m.y - (pinch.y - pinch.ty) * k;
    apply();
  });
  const up = e => {
    const was = down; pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (e.type !== 'pointerup' || !was || pts.size) { down = null; return; }
    down = null;
    const p = local(e);
    if (Math.hypot(p.x - was.x, p.y - was.y) > 10 || performance.now() - was.t > 600) return; // 끌기·길게 누르기는 누르기가 아니다
    tapAt(e);
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  // 화면 좌표 → 캔버스 좌표(키운 만큼 되돌림): getBoundingClientRect가 변형을 반영한다
  function tapAt(e) {
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * canvas.clientWidth / r.width, y = (e.clientY - r.top) * canvas.clientHeight / r.height;
    const i = stage.cellAt(x, y);
    if (i < 0) return;
    light(stage.colorOf(i));
  }
  function light(color) {
    stage.highlight(color);
    cols.querySelectorAll('.box').forEach(b => b.classList.toggle('lit', b.dataset.color === color));
    clearTimeout(light.t); light.t = setTimeout(() => cols.querySelectorAll('.lit').forEach(b => b.classList.remove('lit')), 1800);
    onLight(color);
  }
  reset.addEventListener('click', () => { z = 1; tx = ty = 0; apply(); });
  addEventListener('resize', apply);
  return { reset: () => { z = 1; tx = ty = 0; pts.clear(); pinch = null; apply(); }, zoom: () => z, light };
}
