// 색 차이(CIE76, Lab 거리). 그림의 색이 서로 구분되는지 재는 데 쓴다.
function lab(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92));
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

export function deltaE(h1, h2) {
  const a = lab(h1), b = lab(h2);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

// 그림에 쓰인 색 중 가장 가까운 두 색 { de, pair: [키, 키] }
export function closestPair(keys, hexOf) {
  let best = { de: Infinity, pair: [] };
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
    const de = deltaE(hexOf(keys[i]), hexOf(keys[j]));
    if (de < best.de) best = { de, pair: [keys[i], keys[j]] };
  }
  return best;
}
