// 풀이 중에 판을 떠나기 전 확인 창(2026-12-11 사용자: 지도 단추를 누르면 바로 나가 버린다). 2026-12-12 FR-3 이어 하기로 진행은 남는다 → 문구를 그에 맞춤.
// 지도 단추와 기기 뒤로 버튼이 같은 길을 쓴다. 공격블럭을 한 번도 안 눌렀거나 판이 끝났으면 묻지 않고 바로 간다.
export function mountLeave({ onToggle }) {
  const wrap = document.createElement('div');
  wrap.className = 'leave'; wrap.hidden = true;
  wrap.innerHTML = `<div class="dim" data-stay></div>
    <section class="card" role="alertdialog" aria-modal="true" aria-labelledby="leave-title" aria-describedby="leave-say">
      <h2 id="leave-title">지도로 갈까요?</h2>
      <p id="leave-say">하던 곳은 그대로 남아요. 지도에서 「이어 하기」를 누르면 이어서 해요.</p>
      <div class="two"><button type="button" class="btn sub" id="leave-go">지도로 가기</button><button type="button" class="btn" id="leave-stay" data-stay>계속하기</button></div>
    </section>`;
  document.body.append(wrap);
  let go = null;
  const close = () => { wrap.hidden = true; go = null; onToggle(false); };
  wrap.addEventListener('click', e => {
    if (e.target.closest('[data-stay]')) close();
    else if (e.target.closest('#leave-go')) { const f = go; close(); f?.(); }
  });
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  return {
    ask(then) { go = then; wrap.hidden = false; onToggle(true); wrap.querySelector('#leave-stay').focus(); },
    close, isOpen: () => !wrap.hidden,
  };
}
