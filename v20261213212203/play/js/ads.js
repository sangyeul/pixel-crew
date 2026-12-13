// 보상형 광고 연결점(설계 docs/plan/2026-12-09-economy-ads.md 4절). 게임은 "이 보상을 원한다"만 알리고, 광고를 띄우는 일은 여기서 한다.
// 웹판은 지인용이라 상용화하지 않는다(2026-12-11 사용자: "웹에서는 광고보기 누르면 그냥 코인 채워주는식으로 분기 처리하면 되지")
// → 광고 없이 바로 보상한다. 앱판은 앱 셸(js/native.js → AdHooks.kt requestReward)에 묻는다(끝까지 봤으면 true, 닫았으면 false).
// kind: 'double'(결과 창 코인 2배) · 'revive'(막혔을 때 칸 하나 더) · 'coins'(상점 코인) · 아이템 이름(상점 아이템 1개)
import { inApp, requestReward } from './native.js';

export const WEB_NO_AD = !inApp();
export const rewardAd = kind => (WEB_NO_AD ? Promise.resolve(!!kind) : requestReward(kind));
