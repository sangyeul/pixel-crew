// 소리: 이벤트 효과음(음원 없이 합성) + 배경음(audio/bgm-1~4.m4a — 사용자 자작곡 4곡을 전곡 그대로 차례로 되풀이, scripts/make_bgm.sh).
// 합성 방식은 말랑 스도쿠(animal-puzzle js/sound.js「젤리 뽀용」)에서 가져왔다. 음높이가 미끄러지는 짧은 음.
// 2026-12-09 사용자: "사운드 중요해. 이벤트 사운드(아이템이 발동되거나, 그림블럭을 먹는 등)과 배경 사운드도 넣고 싶은데"
// 지금 소리는 자리 잡기용 1차 합성음이다. 고를 소리는 청취판(가/나/다)으로 따로 띄운다.
import { KITS } from './sfx-kits.js';
import { haptic } from './native.js';
const KEY = 'pixelcrew.sound';
// 설정 화면(S1): 켬/끔 + 크기(0~100, 100 = 처음 정한 크기) + 진동
const DEF = { sfx: true, bgm: true, sfxVol: 100, bgmVol: 100, vib: true, kit: 'bee' };
const prefs = (() => { try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEF }; } })();
const urlKit = new URLSearchParams(globalThis.location?.search || '').get('sfx');
prefs.kit = urlKit in KITS ? urlKit : 'bee'; // 저장된 벌은 쓰지 않는다(청취판에서 눌러 본 벌이 게임에 남지 않게)
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* 저장 못 해도 소리는 난다 */ } };

let ac = null, out = null, music = null;
function context() {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctor) return null;
  if (!ac) {
    ac = new Ctor();
    const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 5200;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14;
    out = ac.createGain(); out.gain.value = prefs.sfxVol / 100; out.connect(soft); soft.connect(comp).connect(ac.destination);
    music = ac.createGain(); music.gain.value = bgmGain(); music.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
const audio = () => (prefs.sfx ? context() : null);
const bgmGain = () => (prefs.bgm ? BGM_VOL * prefs.bgmVol / 100 : 0);

// 미끄러지는 음 하나: f0 → f1. vib = [빠르기 Hz, 깊이(비율)]
function glide({ f0, f1 = f0, at = 0, dur = 0.12, type = 'sine', peak = 0.14, vib = null, cut = 0 }) {
  const t = ac.currentTime + at, osc = ac.createOscillator(), gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + Math.min(dur * 0.6, 0.09) + 0.001);
  if (vib) {
    const lfo = ac.createOscillator(), depth = ac.createGain();
    lfo.frequency.value = vib[0]; depth.gain.value = f1 * vib[1];
    lfo.connect(depth).connect(osc.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
  }
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let head = gain;
  if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; gain.connect(f); head = f; } // 톱니·네모파를 둥글게
  osc.connect(gain); head.connect(out); osc.start(t); osc.stop(t + dur + 0.05);
}

// 효과음 세 벌은 sfx-kits.js. 기본 = 다 꿀벌·방울(2026-12-09 사용자 "다 좋다"). 저장값은 쓰지 않고, 주소 ?sfx=jelly|wood|bee 로만 바꿔 볼 수 있다
// 같은 소리가 한 바퀴에 수십 번 겹치지 않게 최소 간격(ms)을 둔다
const GAP = { pick: 45, bite: 70, done: 80 };
const lastAt = {};
// 진동(지원하는 기기만): 효과음과 따로 켜고 끈다
const BUZZ = { nope: 30, fail: [60, 40, 60], win: [30, 40, 30], item: 15, unlock: 20 };
export function sfx(name, s = 0) {
  if (prefs.vib && BUZZ[name]) { haptic(name); try { navigator.vibrate?.(BUZZ[name]); } catch { /* 진동 없는 기기 */ } }
  const now = performance.now();
  if (GAP[name] && now - (lastAt[name] || 0) < GAP[name]) return;
  lastAt[name] = now;
  try { if (audio()) (KITS[prefs.kit] || KITS.bee)[name](s).forEach(glide); } catch { /* 소리가 안 나도 게임은 계속 */ }
}

// 배경음: 처음 화면을 누른 뒤에만 켤 수 있다(브라우저 규칙). 4곡을 처음부터 끝까지 → 다음 곡 → … 되풀이한다.
// 곡을 통째로 풀어 메모리에 올리면 5분 곡 하나가 100MB를 넘는다 → <audio>로 흘려 들으며 WebAudio 음량 조절기에만 잇는다.
// 시작 곡은 접속할 때마다 돌려서(브라우저 저장) 늘 같은 곡부터 듣지 않게 한다.
const TRACKS = [1, 2, 3, 4].map(n => new URL(`../audio/bgm-${n}.m4a`, import.meta.url).href), BGM_VOL = 0.3;
let player = null, track = 0;
export function startBgm() {
  if (player || !context()) return;
  try { track = (+localStorage.getItem(KEY + '.track') || 0) % TRACKS.length; localStorage.setItem(KEY + '.track', (track + 1) % TRACKS.length); } catch { track = 0; }
  player = new Audio(); player.preload = 'auto';
  ac.createMediaElementSource(player).connect(music);
  player.addEventListener('ended', () => play(track + 1));
  player.addEventListener('error', () => setTimeout(() => play(track + 1), 1000)); // 못 받은 곡은 건너뛴다
  play(track);
}
function play(k) {
  track = k % TRACKS.length;
  player.src = TRACKS[track];
  player.play().catch(() => {});
}
// 앱이 내려가거나 탭이 숨으면 배경음을 멈추고, 돌아오면 켜 둔 경우에만 잇는다(js/app.js)
export function setActive(on) {
  if (!on) { player?.pause(); return; }
  if (player && prefs.bgm) player.play().catch(() => {});
}
if (!globalThis.__noBgm) ['pointerdown', 'keydown'].forEach(e => addEventListener(e, startBgm, { once: true, capture: true })); // 청취판은 배경음 없이

export { KITS };
export const soundPrefs = () => ({ ...prefs });
export const bgmState = () => (player ? { track: track + 1, of: TRACKS.length, sec: +player.currentTime.toFixed(1), len: +(player.duration || 0).toFixed(1), playing: !player.paused, state: ac.state, on: prefs.bgm } : null); // 화면 점검용
export const nextBgm = () => player && play(track + 1); // 화면 점검용: 다음 곡으로
export function setKit(k) { if (k in KITS) prefs.kit = k; } // 청취판용: 저장하지 않는다
export function setSound(kind, on) {
  prefs[kind] = on; save();
  if (kind === 'bgm' && music) music.gain.setTargetAtTime(bgmGain(), ac.currentTime, 0.2);
  if (kind === 'bgm' && player) { if (on) player.play().catch(() => {}); else setTimeout(() => !prefs.bgm && player.pause(), 400); } // 끄면 멈춰 배터리를 아낀다
}
// 크기(0~100). 효과음은 바꾸면 소리 하나를 들려준다(얼마나 큰지 바로 알게)
export function setVolume(kind, v) {
  prefs[kind + 'Vol'] = Math.max(0, Math.min(100, Math.round(v))); save();
  if (kind === 'sfx' && out) out.gain.setTargetAtTime(prefs.sfxVol / 100, ac.currentTime, 0.05);
  if (kind === 'bgm' && music) music.gain.setTargetAtTime(bgmGain(), ac.currentTime, 0.1);
}
export function setVibrate(on) { prefs.vib = on; save(); if (on) try { navigator.vibrate?.(20); } catch { /* 진동 없는 기기 */ } }
