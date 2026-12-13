// 앱 셸 연결(js/native.js): 기기 뒤로 버튼 · 화면 알림(배너는 풀이 중에 숨김) · 판 시작·깸·막힘 알림 · 화면 모드 · 앱이 내려갈 때 소리 멈춤.
// 웹판에서는 다리가 없어 알림은 아무 일도 하지 않는다(뒤로 버튼은 앱에만 있다).
import { inApp, setBackHandler, setLifeHandler, screenChanged, stageEvent, themeChanged } from './native.js';
import { setActive } from './sound.js';
import { isDark, onTheme } from './theme.js';

// 뒤로 버튼 순서: 떠나기 확인 창(계속하기) → 설정 시트 → 상점 → 그림 앨범(크게 보기 먼저) → (게임·결과 창이면) 처음 화면(풀이 중이면 확인 창) → 처음 화면이면 앱 닫기
export function backAction({ leave, settings, shop, me, home, toHome }) {
  if (leave?.isOpen()) { leave.close(); return true; }
  if (settings?.isOpen()) { settings.close(); return true; }
  if (shop?.isOpen()) { shop.close(); return true; }
  if (me?.isOpen()) return me.back(); // 크게 보기 → 앨범 닫기
  if (!home || home.isOpen()) return false;
  toHome(); return true;
}

export function screenName({ g, home, shop, me }) {
  if (shop?.isOpen()) return 'shop';
  if (me?.isOpen()) return 'me';
  if (home?.isOpen()) return 'home';
  return g.over === 'win' && !document.getElementById('result').hidden ? 'result' : 'play';
}

export function wireApp(ctx) {
  setLifeHandler(setActive);
  addEventListener('visibilitychange', () => setActive(!document.hidden)); // 웹판도 탭을 숨기면 배경음을 멈춘다
  if (!inApp()) return;
  setBackHandler(() => backAction(ctx));
  const sendTheme = () => themeChanged(!isDark(), getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  onTheme(sendTheme); sendTheme();
  // 화면·판 상태는 0.3초마다 본다(여러 파일에 알림을 심지 않기 위해). 깸 알림은 결과 창과 거의 같은 때 간다
  let last = '', k = -1, over = null, played = 0;
  setInterval(() => {
    const { g } = ctx, name = screenName(ctx);
    if (name !== last) { last = name; screenChanged(name); }
    if (!g.lv) return;
    const info = { st: g.k, grade: g.lv.grade || '' };
    if (g.k !== k || (over && !g.over)) { k = g.k; stageEvent('start', { ...info, retry: over === 'fail' }); }
    if (g.over !== over) {
      if (g.over === 'win') stageEvent('complete', { ...info, played: ++played });
      if (g.over === 'fail') stageEvent('failed', info);
      over = g.over;
    }
  }, 300);
}
