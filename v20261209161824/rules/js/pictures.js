import { drawLandscape } from './landscape.js';
import { drawBalloon } from './balloon.js';
import { drawLighthouse } from './lighthouse.js';
import { drawWindmill } from './windmill.js';

// 시제품용 그림. 전부 직접 찍은 픽셀 그림이다(경쟁작 그림을 쓰지 않는다).
// rows는 위에서 아래로. 글자 하나가 한 칸의 색.
// 색 규칙(2026-12-03 색 구분 시안에서 나안 선택): 한 그림 8색 이하, 그 그림에 쓰인 어떤 두 색도
// 색 차이(Lab 거리) 35 이상 — tests/rules.test.mjs가 검사한다. 진하기 단계로 정교함을 내지 않는다.
export const PALETTE = {
  s: { name: '하늘', hex: '#7cc4f0' },
  w: { name: '하양', hex: '#ffffff' },
  y: { name: '노랑', hex: '#f5c518' },
  o: { name: '주황', hex: '#f08a24' },
  r: { name: '빨강', hex: '#e0402f' },
  p: { name: '분홍', hex: '#f29ac0' },
  L: { name: '연두', hex: '#b4e05a' },
  G: { name: '초록', hex: '#2f7d3c' },
  b: { name: '밤색', hex: '#6b3f1d' },
  n: { name: '남색', hex: '#2c3e8c' },
  B: { name: '파랑', hex: '#1f5fa8' },
  m: { name: '연보라', hex: '#b08ab0' },
};
export const MAX_COLORS = 8;
export const MIN_DELTA_E = 35;

// 그림 코드가 찍은 글자를 위 팔레트로 옮긴다(비슷한 색은 하나로 합친다).
const recolor = (rows, map) => rows.map(r => [...r].map(ch => map[ch] || ch).join(''));

export const PICTURES = [
  {
    id: 'flower', name: '꽃 화분 (10×10)', seed: [2, 4], // 꽃술
    rows: recolor([
      'ssssssssss',
      'sssrrrrsss',
      'ssrryyrrss',
      'ssrryyrrss',
      'sssrrrrsss',
      'ssssggssss',
      'ssgsggsgss',
      'sssggggsss',
      'ssbbbbbbss',
      'sssbbbbsss',
    ], { g: 'G' }),
  },
  {
    id: 'mushroom', name: '버섯 (12×12)', seed: [8, 5], // 기둥
    rows: recolor([
      'ssssssssssss',
      'ssssrrrrssss',
      'sssrrwwrrsss',
      'ssrrrwwrrrss',
      'srrwrrrrrwrs',
      'srwwrrrrwwrs',
      'srrrrrrrrrrs',
      'ssssccccssss',
      'ssssccccssss',
      'ssssccccssss',
      'ggggccccgggg',
      'gggggggggggg',
    ], { c: 'y', g: 'G' }),
  },
  {
    id: 'house', name: '집 (14×14)', seed: [9, 8], // 문
    rows: recolor([
      'ssssssssssyyss',
      'ssssssssssyyss',
      'ssssssrrssssss',
      'sssssrrrrsssss',
      'ssssrrrrrrssss',
      'sssrrrrrrrrsss',
      'ssrrrrrrrrrrss',
      'sssccccccccsss',
      'ssscnnccbbcsss',
      'ssscnnccbbcsss',
      'ssscccccbbcsss',
      'ssscccccbbcsss',
      'gggggggggggggg',
      'gggggggggggggg',
    ], { c: 'w', g: 'G' }),
  },
  {
    id: 'balloon', name: '열기구 (60×60)', seed: [44, 28], // 바구니
    rows: recolor(drawBalloon(), { S: 's', l: 's', c: 'y', g: 'G', p: 'y', n: 'b' }),
  },
  {
    id: 'lake', name: '호숫가 마을 (120×120)', seed: [96, 97], // 문
    rows: recolor(drawLandscape(), { S: 's', l: 's', o: 'r', b: 'r', p: 'y', c: 'y', n: 'B', g: 'G' }),
  },
  {
    id: 'lighthouse', name: '등대 (40×40)', seed: [30, 29], // 문
    rows: recolor(drawLighthouse(), { S: 's', l: 's', B: 'n', g: 'm' }),
  },
  {
    id: 'windmill', name: '풍차 언덕 (50×50)', seed: [38, 18], // 문
    rows: recolor(drawWindmill(), { S: 's', c: 'w', p: 'y', o: 'r', g: 'G' }),
  },
];
