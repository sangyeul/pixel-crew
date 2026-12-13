// 온보딩 S2 — 체험 1판에서 해 보며 배운다(글로 규칙을 길게 설명하지 않는다, 2026-12-08 사용자 결정).
// 시안 세 가지(?tut=a|b|c): 가 손가락만 / 나 손가락 + 한 줄 말 / 다 반장 꿀벌 말풍선. 고르기 전까지 주소로만 켠다.
// 흐름: ① 맨 앞 공격블럭을 누른다 → ② 꿀벌이 같은 색 그림 블럭을 나르는 걸 본다 → ③ 더 누른다 → ④ 작업 칸이 다 차면 못 넣는다는 것.
const STEPS = [
  { key: 'tap', target: 'block', say: '맨 앞 공격블럭을 눌러 보세요', wait: 'tap' },
  { key: 'watch', target: 'pic', say: '꿀벌이 같은 색 그림 블럭을 집으로 날라요', wait: 3200 },
  { key: 'more', target: 'block', say: '공격블럭을 더 눌러 그림을 치워요', wait: 'tap' },
  { key: 'full', target: 'slots', say: '작업 칸이 다 차면 더 못 넣어요. 누를 순서를 골라 보세요', wait: 4200 },
];
const BEE = new URL('../img/bee-front.png', import.meta.url).href;

// stage: slotsBox()·picBox() (캔버스 좌표), canvas, cols: 공격블럭 줄 요소, style: 'a'|'b'|'c', onDone
export function startTutorial({ stage, canvas, cols, style, onDone }) {
  const el = document.createElement('div');
  el.className = `tut tut-${style}`;
  el.innerHTML = `<div class="tut-hole"></div><div class="tut-hand" aria-hidden="true">👆</div>
    <div class="tut-say" role="status" aria-live="polite">${style === 'c' ? `<img src="${BEE}" alt="">` : ''}<p></p></div>
    <button type="button" class="tut-skip">건너뛰기</button>`;
  document.body.appendChild(el);
  const hole = el.querySelector('.tut-hole'), hand = el.querySelector('.tut-hand'), sayBox = el.querySelector('.tut-say'), text = sayBox.querySelector('p');
  let k = -1, timer = 0, raf = 0;

  const rectOf = target => {
    if (target === 'block') { const b = cols.querySelector('button.box:not(.off)'); return b ? b.getBoundingClientRect() : null; }
    const c = canvas.getBoundingClientRect(), r = target === 'pic' ? stage.picBox() : stage.slotsBox();
    return { left: c.left + r.x, top: c.top + r.y, width: r.w, height: r.h };
  };
  function place() { // 스크롤·화면 크기가 바뀌어도 구멍이 따라가게 매 프레임 맞춘다
    const st = STEPS[k], r = st && rectOf(st.target);
    if (r) {
      Object.assign(hole.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
      hand.style.left = `${r.left + r.width / 2 - 14}px`; hand.style.top = `${r.top + r.height / 2}px`;
      hand.hidden = st.wait !== 'tap';
      const below = r.top + r.height / 2 < innerHeight / 2; // 구멍이 위쪽이면 말은 아래에
      sayBox.style.top = below ? `${Math.min(innerHeight - 120, r.top + r.height + 18)}px` : '';
      sayBox.style.bottom = below ? '' : `${Math.min(innerHeight - 120, innerHeight - r.top + 18)}px`;
    }
    raf = requestAnimationFrame(place);
  }
  function next() {
    clearTimeout(timer); k++;
    if (k >= STEPS.length) return end();
    const st = STEPS[k];
    el.dataset.step = st.key; text.textContent = st.say;
    if (typeof st.wait === 'number') timer = setTimeout(next, st.wait);
  }
  const onTap = e => { if (STEPS[k]?.wait === 'tap' && e.target.closest('button.box')) setTimeout(next, 150); };
  function end() {
    k = STEPS.length; cancelAnimationFrame(raf); clearTimeout(timer); cols.removeEventListener('click', onTap, true); el.remove(); onDone?.();
  }
  cols.addEventListener('click', onTap, true);
  el.querySelector('.tut-skip').addEventListener('click', end);
  next(); place();
  return { step: () => STEPS[k]?.key ?? 'done', end };
}
