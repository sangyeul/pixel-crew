// FR-3 이어 하기: 하던 판의 계산 상태를 저장해 앱을 껐다 켜도 그 자리부터 한다(2026-12-12).
// 판(lv)은 그림·씨앗으로 늘 같게 만들어지므로 저장하지 않는다. 상자는 id로 저장해 그 판의 상자로 되찾는다.
// 화면 연출용 값(exposedBy = 어느 일꾼이 드러냈나)은 버린다 — 이어 한 뒤 첫 블럭들은 기다리지 않고 바로 날아간다.
// 판마다 하나씩, 최근 3판까지 남긴다(깬 판을 다시 하다 지도로 가도 지금 판의 진행이 지워지지 않게).
const KEY = 'pixelcrew.resume', V = 1, KEEP = 3;

const bits = a => { let t = ''; for (const v of a) t += v ? '1' : '0'; return t; };
const unbits = (t, n) => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = t.charCodeAt(i) === 49 ? 1 : 0; return a; };
const sign = lv => `${lv.board.w}x${lv.board.h}:${lv.board.total}:${lv.cols.flat().length}`; // 판이 바뀌었으면(업데이트) 버린다

export function pack(lv, s, extra = {}) {
  return {
    v: V, sign: sign(lv), at: Date.now(), ...extra,
    gone: bits(s.gone), inAvail: bits(s.inAvail), bit: bits(s.bit), avail: s.avail,
    nGone: s.nGone, slots: s.slots, cols: s.cols.map(col => col.map(x => x.id)),
    seq: s.seq, score: s.score, coins: s.coins, maxMult: s.maxMult, taps: s.taps, web: s.web,
  };
}

// 저장본 → 계산 상태. 판과 맞지 않으면 null
export function unpack(lv, p) {
  if (!p || p.v !== V || p.sign !== sign(lv)) return null;
  const n = lv.board.cells.length, byId = new Map(lv.cols.flat().map(x => [x.id, x]));
  const cols = p.cols.map(col => col.map(id => byId.get(id)));
  if (cols.flat().some(x => !x) || p.gone.length !== n) return null;
  const avail = {};
  for (const c in p.avail) avail[c] = p.avail[c].slice();
  return {
    gone: unbits(p.gone, n), inAvail: unbits(p.inAvail, n), bit: unbits(p.bit, n), exposedBy: new Int32Array(n).fill(-1), avail,
    nGone: p.nGone, slots: p.slots.map(t => (t ? { ...t } : null)), cols,
    seq: p.seq, score: p.score, coins: p.coins, maxMult: p.maxMult, taps: p.taps, web: p.web,
  };
}

// store: localStorage 꼴(getItem·setItem). 저장이 막혀도 게임은 그대로 간다
export function createResume(store = globalThis.localStorage) {
  const all = () => { try { const v = JSON.parse(store?.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
  const write = m => { try { store?.setItem(KEY, JSON.stringify(m)); } catch { /* 저장 못 함 */ } };
  return {
    has: k => !!all()[k],
    load(k, lv) { const p = all()[k]; return p ? { s: unpack(lv, p), p } : null; },
    save(k, lv, s, extra) {
      const m = all(); m[k] = pack(lv, s, extra);
      const ks = Object.keys(m).sort((a, b) => m[b].at - m[a].at);
      for (const old of ks.slice(KEEP)) delete m[old];
      write(m);
    },
    drop(k) { const m = all(); if (k in m) { delete m[k]; write(m); } },
  };
}
