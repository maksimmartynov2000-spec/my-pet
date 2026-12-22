// Свет: amb — рассеянный, win — солнечное (лунное) окно на полу, lamp — лампа; key/fill/rim — как освещены лапка, клубок и нитка
const LIGHTS = {
  morning: {
    amb: [.47, .38, .42], win: [.86, .56, .28], soft: 8, wx: [1, .10], wy: [.78, 1], wo: [-1.12, -1.02], pw: 138, ph: 168, cols: 2, rows: 5, gap: 15, lamp: null, vig: .24,
    dir: [-.78, -.30, .55], key: [1.12, .84, .60], fill: [.40, .33, .40], rim: [1.25, .80, .45], rimDir: [-.95, .3], sh: [17, 9], shA: .46, shB: 7, shC: [40, 14, 24], leaf: .5,
  },
  day: {
    amb: [.66, .61, .57], win: [.66, .60, .46], soft: 4.5, wx: [1, -.05], wy: [.16, 1], wo: [-.50, -1.0], pw: 146, ph: 172, cols: 2, rows: 4, gap: 15, lamp: null, vig: .22,
    dir: [.10, -.62, .78], key: [1.02, .93, .80], fill: [.45, .41, .40], rim: [.9, .85, .7], rimDir: [0, -1], sh: [3, 9], shA: .5, shB: 4, shC: [34, 18, 10], leaf: .62,
  },
  night: {
    amb: [.19, .18, .25], win: [.15, .24, .44], soft: 8, wx: [1, -.18], wy: [.42, 1], wo: [-.80, -.10], pw: 120, ph: 170, cols: 2, rows: 3, gap: 14, lamp: [.12, -.02], lampC: [1.14, .86, .56], lampR: 325, vig: .30,
    dir: [.55, -.55, .62], key: [1.16, .90, .64], fill: [.32, .27, .33], rim: [.40, .56, .95], rimDir: [-.9, .25], sh: [-9, 13], shA: .6, shB: 8, shC: [8, 4, 8], leaf: .3,
  },
};
function pickLight() {
  const q = (location.search.match(/[?&]light=(morning|day|night)/) || [])[1];
  if (q) return q;
  const h = new Date().getHours();
  return h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 18 ? 'day' : 'night';
}
