// 경제 1차(설계 docs/plan/2026-12-09-economy-ads.md, DoD docs/dod/economy-2026-12-09.md). 화면과 무관 — 테스트·봇 모의(scripts/econ-sim.mjs)가 그대로 쓴다.
// 코인 = 사는 돈(판 보상·보석). 점수 = 꿀 → 꿀단지가 차면 정해진 차례의 아이템 상자. 아이템은 판마다 채우지 않고 보유 개수로 쓴다.
// 2026-12-09 사용자 "간당간당 필요할 정도 수준으로 코인을 줘야해" → 값은 econ-sim 실측으로 정한다(DoD 3: 보통 실력 봇이 막혔을 때 살 코인이 없는 비율 — 처음 10~25%, 2026-12-11부터 약 60%: 모자랄 때 광고 보고 코인·이어 하기).
export const ECON = {
  startCoins: 0,
  // 판을 끝낸 보상 — 등급별(2026-12-09 사용자 "체험판만 다해도 코인이 200이상 쌓이네" → 쉬운 판은 적게, 어려운 판은 많이). 등급 없는 판 = 체험 판
  // 사용자 "더 짠 안 > 제안대로 해줘"(같은 날) → econ-sim 보통 봇: 체험 8판 뒤 76(처음 272) · 30판 모자람 32% · 60판 34%
  // 2026-12-11 사용자 "판 보상 줄이기로 가보자" → "C로 가자. 광고보고 코인얻기로 수익 올리면 되니까" — econ-sim 40판: 잘하는 봇(smart) 남은 코인 843 → 272, 보통 봇 모자람 38% → 60%
  reward: { 체험: 3, 쉬움: 5, 보통: 10, 어려움: 20, '아주 어려움': 30 },
  gem: 2, // 보석 블럭 하나(판 규칙 core.js는 보석마다 s.coins += 5 로 센다 → 5로 나눠 개수로 바꾼다)
  price: { undo: 30, extra: 60, x2: 40, x4: 70 }, // 배속은 30분 값
  start: { undo: 3, extra: 3, x2: 30 }, // 처음 선물(배속은 분)
  // 보상형 광고(상점 S5, 2026-12-11 시안 라): 코인 받기 한 번에 coins개 · 종류마다 하루 perDay번(코인 받기, 아이템마다 1개·배속 30분). 웹판은 광고 없이 바로(js/ads.js)
  ad: { coins: 30, perDay: 10 }, // 2026-12-11 사용자 "제한을 걸거면 10번으로 하자"(5번은 가설이었다)
  // 꿀단지 하나 = 점수 25000. 2026-12-11 점수 1/10 + 실측 정정: 사람처럼 빨리 누르면 판당 약 9,000점(econ-sim fastScore) → 3판쯤에 하나.
  // 옛 75000(=지금 7500)은 기다리는 봇 점수로 잡아 실제로는 판마다 하나씩 찼다(40판 48개, 모자람 33%)
  jar: 25000,
  // 점수의 코인 혜택(2026-12-11 사용자 "베네핏을 줘야해 … 보수적으로"): 꿀단지가 찰 때마다 상자에 코인 10을 얹는다.
  // econ-sim 40판: 보통 봇 모자람 60% → 55%, 잘하는 봇 남은 코인 272 → 412
  jarCoins: 10,
  boxes: [{ undo: 2 }, { extra: 1 }, { x2: 30 }, { coins: 40 }, { x4: 30 }], // 꿀단지 상자 차례(운 없음 — 차례대로 돌아간다)
};
export const rewardOf = grade => (typeof ECON.reward === 'number' ? ECON.reward : ECON.reward[grade] ?? ECON.reward.체험);
export const levelIncome = (gemCoins, grade) => rewardOf(grade) + Math.round(gemCoins / 5) * ECON.gem;

const KEY = 'pixelcrew.econ';
const fresh = () => ({ coins: ECON.startCoins, items: { undo: ECON.start.undo, extra: ECON.start.extra }, pass: { x2: ECON.start.x2 * 60000, x4: 0 }, honey: 0, jars: 0, cleared: [], stars: {}, best: {}, ads: { day: '', n: {} } });

// store: { get(key), set(key, value) } — 브라우저는 localStorage, 테스트는 메모리
export function createEconomy(store = globalThis.localStorage) {
  let st = (() => { try { const v = JSON.parse(store?.getItem(KEY) || 'null'); return v && typeof v.coins === 'number' ? { ...fresh(), ...v, items: { ...fresh().items, ...v.items }, pass: { ...fresh().pass, ...v.pass } } : fresh(); } catch { return fresh(); } })();
  // 저장값 버전 2(2026-12-11): 점수를 1/10로 바꿨다 → 옛 저장값의 꿀도 1/10. 버전이 없으면 옛 값
  if (st.v !== 2) { st.honey = Math.round((st.honey || 0) / 10); st.v = 2; }
  const save = () => { try { store?.setItem(KEY, JSON.stringify(st)); } catch { /* 저장 못 해도 이번 판은 센다 */ } };
  const grant = g => {
    for (const [k, v] of Object.entries(g)) {
      if (k === 'coins') st.coins += v;
      else if (k === 'x2' || k === 'x4') st.pass[k] += v * 60000;
      else st.items[k] = (st.items[k] || 0) + v;
    }
  };
  return {
    get: () => JSON.parse(JSON.stringify(st)),
    coins: () => st.coins,
    count: id => st.items[id] || 0,
    passLeft: x => st.pass['x' + x] || 0, // ms
    // 판을 끝냈을 때: 코인 + 꿀(점수). 꿀단지가 차면 상자를 연다. 돌려줌: { coins, boxes: [{상자 내용}], replay }
    // 이미 깬 판(key가 cleared에 있음)은 코인도 꿀도 없다(2026-12-09 사용자 "이미 깬판은 보상없이 가자" — 쉬운 판을 되풀이해 모으지 못하게)
    finishLevel(gemCoins, score, grade, key) {
      if (!Array.isArray(st.cleared)) st.cleared = []; // 옛 저장값
      if (key != null) { if (st.cleared.includes(key)) return { coins: 0, boxes: [], replay: true }; st.cleared.push(key); }
      const coins = levelIncome(gemCoins, grade); st.coins += coins;
      st.honey += Math.max(0, score | 0);
      const boxes = [];
      while (st.honey >= ECON.jar) { st.honey -= ECON.jar; const b0 = ECON.boxes[st.jars % ECON.boxes.length], b = ECON.jarCoins ? { ...b0, coins: (b0.coins || 0) + ECON.jarCoins } : b0; st.jars++; grant(b); boxes.push(b); }
      save(); return { coins, boxes };
    },
    honeyRatio: () => st.honey / ECON.jar,
    cleared: key => Array.isArray(st.cleared) && st.cleared.includes(key),
    // 판마다 가장 많이 받은 별(줄지 않는다 — 마이페이지 S6 재료). 돌려줌: 저장된 별
    keepStars(key, n) { if (!st.stars || typeof st.stars !== 'object') st.stars = {}; if (n > (st.stars[key] || 0)) { st.stars[key] = n; save(); } return st.stars[key] || 0; },
    starsOf: key => st.stars?.[key] || 0,
    // 판마다 최고 점수·가장 많이 함께 일한 작업 칸 수(마이페이지 S6, 2026-12-13). 줄지 않는다. 옛 저장값은 빈 값
    keepBest(key, score, mult) {
      if (!st.best || typeof st.best !== 'object') st.best = {};
      const b = st.best[key] || { s: 0, m: 0 }, nb = { s: Math.max(b.s, score | 0), m: Math.max(b.m, mult | 0) };
      if (nb.s !== b.s || nb.m !== b.m) { st.best[key] = nb; save(); }
      return nb;
    },
    bestOf: key => st.best?.[key] || { s: 0, m: 0 },
    bestMult: () => Math.max(0, ...Object.values(st.best || {}).map(b => b.m || 0)),
    starSum: () => Object.values(st.stars || {}).reduce((a, n) => a + (n | 0), 0),
    clearedList: () => (Array.isArray(st.cleared) ? [...st.cleared] : []),
    // 아이템 쓰기: 보유분이 있으면 그것, 없으면 코인으로 사서 바로 쓴다. 돌려줌: 'item' | 'coin' | null(코인 모자람)
    use(id) {
      if (st.items[id] > 0) { st.items[id]--; save(); return 'item'; }
      const p = ECON.price[id];
      if (p === undefined || st.coins < p) return null;
      st.coins -= p; save(); return 'coin';
    },
    // 배속권: 남은 시간이 있으면 쓰고, 없으면 30분을 코인으로 산다. 돌려줌: 'pass' | 'coin' | null
    speedPass(x) {
      if (st.pass['x' + x] > 0) return 'pass';
      const p = ECON.price['x' + x];
      if (st.coins < p) return null;
      st.coins -= p; st.pass['x' + x] += 30 * 60000; save(); return 'coin';
    },
    burnPass(x, ms) { const k = 'x' + x; if (st.pass[k] > 0) { st.pass[k] = Math.max(0, st.pass[k] - ms); save(); } },
    gift(n) { st.coins += Math.max(0, n | 0); save(); return st.coins; }, // 광고 보상 등으로 코인을 그냥 받음. 돌려줌: 가진 코인
    // 상점에서 코인으로 사기(쓰지 않고 가진 것에 더한다 — 배속은 30분). 돌려줌: true | false(코인 모자람)
    buy(id) {
      const p = ECON.price[id];
      if (p === undefined || st.coins < p) return false;
      st.coins -= p; grant({ [id]: id[0] === 'x' ? 30 : 1 }); save(); return true;
    },
    // 보상형 광고: 오늘 남은 횟수 · 받기(kind = 'coins' | 아이템 id). today = 'YYYY-MM-DD'(기기 날짜). 돌려줌: 받았으면 true
    adLeft(kind, today) { return ECON.ad.perDay - (st.ads?.day === today ? st.ads.n[kind] || 0 : 0); },
    adReward(kind, today) {
      if (this.adLeft(kind, today) <= 0 || (kind !== 'coins' && ECON.price[kind] === undefined)) return false;
      if (!st.ads || st.ads.day !== today) st.ads = { day: today, n: {} };
      st.ads.n[kind] = (st.ads.n[kind] || 0) + 1;
      grant(kind === 'coins' ? { coins: ECON.ad.coins } : { [kind]: kind[0] === 'x' ? 30 : 1 }); save(); return true;
    },
    refund(id) { st.items[id] = (st.items[id] || 0) + 1; save(); }, // 쓰지 못한 아이템 되돌림(예: 쓸 수 없는 때 누름)
    reset() { st = fresh(); save(); },
  };
}
