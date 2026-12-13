// 별 0~3: 그 판 최고점 근사(best.js, scripts/stars.mjs)의 40·70·90% (PRD FR-12, 처음 값 — 실제 점수를 보고 조정)
import { BEST } from './best.js';
export const CUTS = [0.4, 0.7, 0.9];
export const starsOf = (k, score) => (BEST[k] ? CUTS.filter(c => score >= BEST[k] * c).length : 0);
