// 안드로이드 앱 셸과 주고받는 다리. 앱은 window.PixelNative(WebMessageListener)를 넣어 준다 — 짝은 android/.../NativeBridge.kt.
// 웹판(GitHub Pages)에는 다리가 없으므로 여기 있는 것은 모두 아무 일도 하지 않거나 바로 허용한다. 본보기 animal-puzzle js/native.js.
// 앱 → 게임: { type: 'reward', id, ok } · { type: 'banner', height } · { type: 'back', id } · { type: 'life', active }
// 게임 → 앱: { type: 'ready' } · { type: 'theme', light, bg } · { type: 'start'|'complete'|'failed', ...값 } · { type: 'screen', name }
//            · { type: 'reward', id, kind } · { type: 'back', id, handled } · { type: 'haptic', kind }
//            · { type: 'savePic', id, name, data(PNG base64) } → 앱 → 게임 { type: 'savePic', id, ok }

const bridge = () => globalThis.PixelNative;
export const inApp = () => !!bridge() && typeof bridge().postMessage === 'function';

function post(message) {
  if (!inApp()) return;
  try { bridge().postMessage(JSON.stringify(message)); } catch { /* 다리가 없어도 게임은 계속된다 */ }
}

// 광고 연결점: 게임은 알리기만 한다. 광고를 띄울지는 앱(AdHooks.kt)이 정한다.
export const stageEvent = (type, info) => post({ type, ...info });
export const screenChanged = name => post({ type: 'screen', name });
export const themeChanged = (light, bg) => post({ type: 'theme', light, bg });
// 진동: 안드로이드는 웹 진동(navigator.vibrate)으로 떨고, iOS(웹 진동 미지원)는 셸이 이 알림으로 네이티브 햅틱을 낸다
export const haptic = kind => post({ type: 'haptic', kind });

// 보상형 광고: 앱의 답을 기다린다. 광고 하나에 보상 하나 — 기다리는 동안 또 누르면 false.
let rewardId = 0, waiting = null;
export function requestReward(kind) {
  if (!inApp()) return Promise.resolve(true);
  if (waiting) return Promise.resolve(false);
  return new Promise(resolve => { waiting = { id: ++rewardId, resolve }; post({ type: 'reward', id: rewardId, kind }); });
}

// 사진 저장(마이페이지 S6): 앱이 기기 사진첩(Pictures/PixelCrew)에 넣고 답한다. 웹판은 부르지 않는다(me.js가 내려받기로).
let picId = 0; const picWait = new Map();
export function savePicture(name, base64) {
  if (!inApp()) return Promise.resolve(false);
  return new Promise(resolve => { const id = ++picId; picWait.set(id, resolve); post({ type: 'savePic', id, name, data: base64 });
    setTimeout(() => { if (picWait.delete(id)) resolve(false); }, 15000); }); // 앱이 답하지 못하면 15초 뒤 실패로
}

let onLife = () => {};
// 앱이 내려가거나(active=false) 다시 앞으로 올 때(true). 웹은 visibilitychange로 같은 일을 한다(sound.js).
export const setLifeHandler = fn => { onLife = fn; };
let onBack = () => false;
// 기기 뒤로 버튼: 처리했으면 true(창 닫기·처음 화면으로), 아니면 false → 앱이 닫힌다.
export const setBackHandler = fn => { onBack = fn; };

function receive(raw) {
  let m;
  try { m = JSON.parse(typeof raw === 'string' ? raw : raw.data); } catch { return; }
  if (m.type === 'reward' && waiting && m.id === waiting.id) { waiting.resolve(!!m.ok); waiting = null; }
  else if (m.type === 'savePic' && picWait.has(m.id)) { picWait.get(m.id)(!!m.ok); picWait.delete(m.id); }
  else if (m.type === 'banner') document.documentElement.style.setProperty('--banner-h', `${Math.max(0, Number(m.height) || 0)}px`);
  else if (m.type === 'life') onLife(!!m.active);
  else if (m.type === 'back') post({ type: 'back', id: m.id, handled: !!onBack() });
}

if (inApp()) {
  bridge().onmessage = receive;
  post({ type: 'ready' }); // 앱이 답장 통로를 얻고 배너 높이를 알려 준다
}
