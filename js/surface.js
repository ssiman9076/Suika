/**
 * 과일마다 다른 살결: 같은 플라스틱 공처럼 보이지 않게 겉면의 무늬(skin)와 빛이 맺히는 모양(light)을 과일마다 따로 그린다.
 * skin은 몸에 붙어 같이 구르고, light는 화면에 고정된다(빛은 늘 왼쪽 위에서 온다). 좌표는 반지름 100인 과일의 가운데가 원점이다.
 * 그림은 한 번만 만들어 두고 찍으므로(js/fruits.js의 paintBody, paintLight) 경기 중에는 부담이 없다
 */
const SURFACE = (() => {
  /** 늘 같은 자리에 찍히는 점. 놀이의 난수는 건드리지 않는다 */
  const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const soft = (b, x, y, rx, ry, rot, a, col = '#ffffff') => {
    b.g.save();
    b.g.translate(x, y);
    b.g.rotate(rot);
    b.g.scale(1, ry / rx);
    b.glow(0, 0, rx, col, a);
    b.g.restore();
  };
  /** 둥근 면을 따라 휘어진 빛줄기. 가운데가 굵고 끝이 가늘다 */
  const strip = (b, r, a0, a1, w, col) => {
    const g = b.g,
      n = 26,
      p = [];
    for (let i = 0; i <= n; i++) p.push([a0 + ((a1 - a0) * i) / n, (w / 2) * Math.sin((Math.PI * i) / n) ** 0.65]);
    g.beginPath();
    p.forEach(([a, h], i) => g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * (r + h), Math.sin(a) * (r + h)));
    for (const [a, h] of p.reverse()) g.lineTo(Math.cos(a) * (r - h), Math.sin(a) * (r - h));
    g.closePath();
    g.fillStyle = col;
    g.fill();
  };
  /** 휘어진 창문 한 칸 */
  const pane = (b, r, w, a0, a1, col) => {
    const g = b.g;
    g.beginPath();
    g.arc(0, 0, r + w / 2, a0, a1);
    g.arc(0, 0, r - w / 2, a1, a0, true);
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = g.fillStyle = col;
    g.fill();
  };
  /** 부채꼴로 흩어진 점(x, y, 가운데에서 먼 정도 0~1) */
  const scatter = (n, seed, f) => {
    const r = dice(seed);
    for (let i = 0; i < n; i++) {
      const q = Math.sqrt(r()),
        a = r() * TAU;
      f(Math.cos(a) * q, Math.sin(a) * q, q, r());
    }
  };
  return {
    // 블루베리: 하얀 분이 내려앉아 뽀얗고, 손이 스친 자리만 짙다
    0: {
      rim: '70',
      skin(b) {
        scatter(210, 11, (x, y, q, r) => b.ell(x * 96, y * 96, 1.2 + r * 2.4, 1.2 + r * 2, `rgba(232,238,255,${0.1 + 0.2 * r * (1 - q * 0.4)})`));
        b.curve(15, '#3d52cf3a', -72, -6, -18, -46, 40, -70);
        b.curve(9, '#3d52cf30', -58, 62, 0, 78, 60, 52);
      },
      light(b) {
        soft(b, -32, -46, 66, 42, -0.68, 'b8');
        soft(b, -46, -60, 20, 10, -0.68, 'd0');
        scatter(46, 29, (x, y, q, r) => b.ell(-32 + x * 50, -44 + y * 36, 0.9 + r * 1.3, 0.9 + r * 1.3, `rgba(255,255,255,${0.5 * (1 - q)})`));
      },
    },
    // 체리: 거울처럼 반들거리고 속이 비쳐 보인다. 창문 모양이 또렷하게 맺힌다
    1: {
      rim: 'f0',
      light(b) {
        b.glow(30, 46, 54, '#ff9a78', 'c0');
        // 창문 모양: 둥근 면을 따라 휘어진 네 칸
        for (const [r, w, a0, a1, col] of [[73, 15, -2.78, -2.36, '#ffffffe8'], [73, 15, -2.3, -1.9, '#fffffff4'], [55, 13, -2.74, -2.36, '#ffffffb4'], [55, 13, -2.3, -1.94, '#ffffffc8']]) pane(b, r, w, a0, a1, col);
        strip(b, 82, 2.75, 3.42, 8, '#ffffffc8');
        b.ell(48, 56, 9, 5, '#ffffff66', -0.8);
      },
    },
    // 딸기: 씨마다 옴폭 들어가서 빛이 여러 조각으로 나뉜다
    2: {
      rim: 'c0',
      light(b) {
        soft(b, -36, -44, 52, 34, -0.68, '80');
        for (const [x, y, w, h, a] of [[-50, -44, 11, 7.5, -0.7], [-27, -64, 11, 6, -0.3], [-68, -24, 6, 8.5, 0.3], [-4, -70, 7, 4, 0]]) b.ell(x, y, w, h, '#ffffffc0', a), b.ell(x - w * 0.2, y - h * 0.25, w * 0.5, h * 0.45, '#ffffff', a);
        // 씨 아래쪽 턱에 맺히는 가는 빛
        for (let y = -58, r = 0; y < 96; y += 31, r++)
          for (let x = -100 + (r % 2 ? 19 : 0); x < 100; x += 38) if (!(y > -20 && y < 62 && Math.abs(x) < 58)) b.curve(1.8, '#ffffff66', x - 5, y + 7, x, y + 12, x + 5, y + 7);
      },
    },
    // 자두: 공단처럼 길게 흐르는 빛과 옅은 분
    3: {
      rim: 'a0',
      skin(b) {
        scatter(90, 37, (x, y, q, r) => b.ell(x * 94, y * 94, 1 + r * 1.8, 1 + r * 1.6, `rgba(240,226,255,${0.08 + 0.14 * r})`));
      },
      light(b) {
        soft(b, -42, -32, 54, 19, -1.08, 'e0');
        soft(b, -46, -40, 27, 7, -1.08, 'f0');
        soft(b, 22, -66, 42, 14, 0.42, '78');
        soft(b, 46, 52, 30, 12, -0.8, '58');
      },
    },
    // 귤: 껍질의 작은 구멍마다 빛이 끊긴다
    4: {
      rim: 'b0',
      skin(b) {
        scatter(150, 53, (x, y, q, r) => {
          const s = 1.5 + r * 1.7;
          b.ell(x * 97 + 0.9, y * 97 + 1, s, s, '#cf640055');
          b.ell(x * 97 - 0.8, y * 97 - 0.9, s * 0.62, s * 0.62, '#fff0b870');
        });
      },
      light(b) {
        soft(b, -36, -48, 56, 36, -0.68, '9c');
        scatter(120, 71, (x, y, q, r) => b.ell(-39 + x * 41 * Math.cos(-0.68) - y * 21 * Math.sin(-0.68), -52 + x * 41 * Math.sin(-0.68) + y * 21 * Math.cos(-0.68), 1.5 + r * 1.7, 1.3 + r * 1.3, `rgba(255,255,255,${0.95 * (1 - q * 0.75)})`));
      },
    },
    // 감: 말랑하게 익어 넓고 네모나게 번지는 빛, 아래쪽은 속이 비친다
    5: {
      rim: '98',
      light(b) {
        const g = b.g;
        b.glow(6, 62, 66, '#ffc060', '80');
        g.save();
        g.translate(-44, -46);
        g.rotate(-0.5);
        g.fillStyle = b.lin(0, -18, 0, 20, '#ffffffbe', '#ffffff0c');
        g.beginPath();
        g.roundRect ? g.roundRect(-27, -16, 54, 34, 15) : g.rect(-27, -16, 54, 34);
        g.fill();
        g.restore();
        soft(b, -48, -52, 26, 12, -0.5, 'b0');
        soft(b, 48, -40, 26, 46, 0.1, '38');
      },
    },
    // 사과: 밀랍을 입힌 듯 어깨를 따라 길게 휘는 빛
    6: {
      rim: 'd8',
      skin(b) {
        scatter(70, 83, (x, y, q, r) => b.ell(x * 92, y * 92, 0.9 + r * 1.1, 0.9 + r * 1.1, `rgba(255,232,190,${0.25 + 0.35 * r})`));
      },
      light(b) {
        soft(b, -34, -44, 56, 36, -0.68, '70');
        strip(b, 71, -2.86, -1.82, 17, '#ffffffdc');
        strip(b, 74, -1.72, -1.6, 9, '#ffffffc0');
        strip(b, 84, 2.66, 3.1, 6, '#ffffff8c');
        b.ell(-50, -40, 4, 3, '#ffffff', -0.7);
      },
    },
    // 복숭아: 솜털이 가장자리에서 빛을 머금는다. 반들거리는 점이 없다
    7: {
      rim: '40',
      light(b) {
        const g = b.g,
          q = g.createRadialGradient(0, 0, 66, 0, 0, 97);
        soft(b, -32, -42, 66, 44, -0.68, 'c8', '#fffaf4');
        q.addColorStop(0, '#fff4ec00');
        q.addColorStop(0.7, '#fff4ec3c');
        q.addColorStop(1, '#fff4ecb4');
        g.fillStyle = q;
        g.fillRect(-100, -100, 200, 200);
        const r = dice(97);
        for (let i = 0; i < 190; i++) {
          const a = (i / 190) * TAU + r() * 0.03,
            d = 82 + r() * 8,
            e = d + 5 + r() * 6,
            t = a + (r() - 0.5) * 0.09;
          g.lineWidth = 1;
          g.strokeStyle = `rgba(255,250,244,${0.2 + r() * 0.35})`;
          g.beginPath();
          g.moveTo(Math.cos(a) * d, Math.sin(a) * d);
          g.lineTo(Math.cos(t) * e, Math.sin(t) * e);
          g.stroke();
        }
      },
    },
    // 배: 까슬한 껍질. 빛이 번지기만 하고, 꼭지 둘레는 갈색으로 거칠다
    8: {
      rim: '60',
      skin(b) {
        scatter(150, 101, (x, y, q, r) => {
          const py = -96 + Math.abs(y) * 58 * (0.4 + r);
          b.ell(x * 62, py, 1 + r * 2, 0.9 + r * 1.3, `rgba(158,98,24,${0.34 * (1 - (py + 96) / 90)})`);
        });
        scatter(90, 131, (x, y, q, r) => b.ell(x * 93, y * 93, 0.8 + r, 0.8 + r, '#a8701a55'));
      },
      light(b) {
        soft(b, -32, -44, 60, 38, -0.68, '9c');
        soft(b, -42, -54, 24, 12, -0.68, '86');
      },
    },
    // 멜론: 그물이 도드라져 줄마다 빛과 그늘이 생긴다
    9: {
      rim: '88',
      net: true,
      light(b) {
        soft(b, -34, -46, 60, 38, -0.68, '9e');
        soft(b, -44, -58, 22, 9, -0.68, 'b8');
        for (const [x, y, w] of [[-62, -44, 5], [-36, -70, 6], [-22, -50, 4], [-52, -20, 4], [-4, -74, 4]]) b.ell(x, y, w, w * 0.55, '#ffffffe6', -0.6);
      },
    },
    // 수박: 단단한 껍질. 둥근 면을 따라 두 줄로 맺힌다
    10: {
      rim: 'e0',
      skin(b) {
        scatter(80, 149, (x, y, q, r) => b.ell(x * 94, y * 94, 0.9 + r * 1.2, 0.9 + r, '#e6ffd03c'));
      },
      light(b) {
        soft(b, -32, -44, 58, 38, -0.68, '66');
        strip(b, 66, -2.78, -1.9, 19, '#ffffffd0');
        strip(b, 84, -2.74, -2.16, 6, '#ffffff96');
        strip(b, 83, 2.72, 3.06, 7, '#ffffff90');
        b.ell(-9, -69, 6, 4, '#ffffffcc', 0.1);
      },
    },
  };
})();
