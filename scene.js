// A small, low-resolution landscape. Cache the terrain and redraw only moving details.
(() => {
  const canvas = document.querySelector("#landscape");
  const screen = canvas.getContext("2d");
  if (!screen) return;
  const hero = canvas.parentElement;
  const copy = hero.querySelector(".intro");
  const button = document.querySelector("#motion");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const round = Math.round;
  const { sin, cos, abs, max, min, pow } = Math;
  let ctx, width, height, sun, horizon, seed, narrow;
  let paused = reduce.matches,
    frame,
    last = 0,
    lastScroll = 0,
    clock = 0;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const between = (a, b) => a + (b - a) * random();
  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(round(x), round(y), round(w), round(h));
  }
  function gradient(y, end, stops) {
    const fill = ctx.createLinearGradient(0, y, 0, end);
    for (const [pos, color] of stops) fill.addColorStop(pos, color);
    box(0, y, width, end - y, fill);
  }
  function layer(draw) {
    const part = document.createElement("canvas");
    part.width = width;
    part.height = height;
    ctx = part.getContext("2d");
    draw();
    return part;
  }

  // Horizontal slices keep the stepped outlines crisp at every scale.
  function disk(x, y, r, color) {
    for (let dy = -r; dy <= r; dy++) {
      const dx = round(Math.sqrt(r * r - dy * dy));
      box(x - dx, y + dy, dx * 2 + 1, 1, color);
    }
  }
  function sky() {
    gradient(0, height, [
      [0, "#fff6e4"],
      [0.3, "#ffe7be"],
      [0.56, "#ffbf89"],
      [0.78, "#ff8262"],
      [1, "#eb6268"],
    ]);
    const y = round(height * (narrow ? 0.68 : 0.67));
    const radius = round(min(width * 0.1, height * 0.076));
    const halo = ctx.createRadialGradient(sun, y, radius, sun, y, radius * 4.6);
    halo.addColorStop(0, "#fff793b0");
    halo.addColorStop(1, "#ffde7800");
    box(0, 0, width, height, halo);
    disk(sun, y, radius, "#fffacf");
    for (let i = 0; i < 95; i++) {
      const x = random() * width,
        cy = between(0.51, 0.75) * height;
      box(x, cy, between(3, 36), 1, random() > 0.5 ? "#ffeeb334" : "#ffe9a948");
    }
  }
  function cloud(x, y, w, h) {
    const bumps = [];
    for (let j = 0; j < 14; j++) {
      const offset = between(-0.45, 0.45);
      bumps.push([
        offset,
        between(0.045, 0.165),
        between(0.4, 1.2) * (1 - abs(offset) * 1.8),
      ]);
    }
    for (let i = -w / 2; i < w / 2; i++) {
      let top = 0;
      for (const [offset, r, size] of bumps) {
        const t = (i / w - offset) / r;
        if (abs(t) < 1) top = max(top, Math.sqrt(1 - t * t) * size);
      }
      const high = round(top * h);
      box(x + i, y - high, 1, high + 1, "#ffefc1");
      if (high > 3) box(x + i, y - high + 3, 1, high - 2, "#ffd499");
      if (high > 7) box(x + i, y - high + 7, 1, high - 6, "#ffbf89");
    }
    for (let i = 0; i < 12; i++) {
      box(
        x + between(-0.55, 0.45) * w,
        y + between(0, 4),
        between(2, w * 0.22),
        1,
        "#ffedb5",
      );
    }
  }
  function clouds() {
    const bank = narrow
      ? [
          [0.01, 0.42, 0.29, 11],
          [0.96, 0.3, 0.26, 15],
          [0.86, 0.56, 0.41, 13],
          [0.1, 0.58, 0.34, 9],
        ]
      : [
          [0.04, 0.37, 0.24, 25],
          [0.18, 0.41, 0.12, 9],
          [0.93, 0.31, 0.25, 26],
          [0.81, 0.36, 0.12, 11],
          [0.08, 0.535, 0.32, 23],
          [0.29, 0.56, 0.15, 8],
          [0.92, 0.5, 0.37, 25],
          [0.69, 0.535, 0.14, 8],
        ];
    for (const [x, y, w, h] of bank)
      cloud(width * x, height * y, width * w, (h * height) / 310);
  }
  function pine(x, y, size, color, lit) {
    const h = round(size),
      base = round(y);
    box(x, base - h, max(1, h * 0.023), h, color);
    for (let j = 2; j < h * 0.91; j++) {
      const edge = j / h;
      const spread = (j * 0.18 + 1) * (1 - 0.46 * (((j * 10) / h) % 1));
      for (const sign of [-1, 1]) {
        const branch = round(spread * between(0.56, 1.18));
        box(x + (sign < 0 ? -branch : 0), base - h + j, branch, 1, color);
        if (h > 20) {
          box(x + sign * branch, base - h + j + 1, 1, between(1, 3), color);
          if (lit && sign === Math.sign(sun - x) && random() > 0.56)
            box(x + sign * branch, base - h + j, 1 + edge, 1, lit);
        }
      }
    }
  }
  // Midpoint displacement along an art-directed ridge.
  function contour(points, rough) {
    const values = [];
    function section(x, y, end, lastY) {
      if (end - x <= 1) {
        values[x] = round(y);
        return;
      }
      const half = round((x + end) / 2);
      const mid = (y + lastY) / 2 + between(-1, 1) * rough * pow(end - x, 0.66);
      section(x, y, half, mid);
      section(half, mid, end, lastY);
    }
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1],
        [x1, y1] = points[i];
      section(round(x * width), height * y, round(x1 * width), height * y1);
    }
    return values;
  }
  function ridge(points, color, light, rough, trees = 0) {
    const line = contour(points, rough);
    for (let x = 0; x < width; x++) {
      const y = narrow ? round(line[x] * 0.68 + horizon * 0.32) : line[x];
      const depth = horizon - y;
      if (depth < 0) continue;
      box(x, y, 1, depth + 1, color);
      if (trees) {
        if (random() < 0.55)
          pine(x, y + 1, between(0.25, 1) * min(trees, depth * 0.55), color);
      } else {
        const sign = x > sun ? 1 : -1;
        const slope = (line[x + sign * 4] ?? line[x]) - line[x];
        if (slope < 0) {
          const end = min(depth, 12, -slope * 1.5 + random() * 3);
          for (let j = 0; j < end; j++)
            box(x - sign * j * 0.7, y + j, between(1, 3), 1, light);
        }
      }
    }
  }
  function mountains() {
    ridge(
      [
        [0, 0.53],
        [0.09, 0.61],
        [0.22, 0.55],
        [0.29, 0.62],
        [0.345, 0.59],
        [0.41, 0.65],
        [0.475, 0.61],
        [0.57, 0.73],
        [0.64, 0.68],
        [0.71, 0.59],
        [0.75, 0.61],
        [0.84, 0.51],
        [0.95, 0.59],
        [1, 0.55],
      ],
      "#ef8a75",
      "#ffb575",
      0.5,
    );
    ridge(
      [
        [0, 0.56],
        [0.12, 0.65],
        [0.19, 0.6],
        [0.25, 0.66],
        [0.29, 0.64],
        [0.38, 0.71],
        [0.456, 0.675],
        [0.56, 0.765],
        [0.66, 0.715],
        [0.77, 0.635],
        [0.84, 0.663],
        [0.97, 0.516],
        [1, 0.53],
      ],
      "#c76977",
      "#eb8172",
      0.41,
    );
    ridge(
      [
        [0, 0.6],
        [0.13, 0.66],
        [0.28, 0.72],
        [0.39, 0.741],
        [0.5, 0.79],
        [0.58, 0.8],
        [0.67, 0.76],
        [0.82, 0.68],
        [0.92, 0.64],
        [1, 0.6],
      ],
      "#9f5776",
      null,
      0.26,
      6,
    );
    ridge(
      [
        [0, 0.635],
        [0.07, 0.676],
        [0.19, 0.73],
        [0.4, 0.796],
        [0.65, 0.804],
        [0.74, 0.77],
        [0.86, 0.73],
        [1, 0.66],
      ],
      "#684069",
      null,
      0.18,
      12,
    );
    gradient(horizon, height, [
      [0, "#ffaf79"],
      [0.15, "#ed8377"],
      [0.48, "#a95677"],
      [1, "#442959"],
    ]);
    for (let i = 0; i < width * 1.45; i++) {
      const x = between(0, width),
        y = between(horizon, height);
      box(x, y, between(1, 20), 1, random() > 0.5 ? "#ffbf842f" : "#582b5a33");
    }
    for (let y = 0; y < height - horizon; y++) {
      const w = between(0.4, 1.5) * (6 + y * 0.56);
      box(sun - w, horizon + y, w * 2, 1, y < 8 ? "#fff4a7" : "#ffbf67");
      box(sun + between(-1.2, 0.5) * w, horizon + y, w * 0.65, 1, "#ffec91");
    }
  }
  function shores() {
    for (const sign of [-1, 1]) {
      const length = width * (sign === -1 ? 0.36 : 0.26);
      const x0 = sign === -1 ? 0 : width;
      for (let j = 0; j < length; j++) {
        const x = x0 - j * sign,
          f = 1 - j / length;
        const y = horizon - round(pow(f, 1.7) * height * 0.068);
        const bottom =
          round(horizon + height * (0.002 + 0.048 * f)) +
          round(sin(j / 16) * 1.4);
        box(x, y, 1, bottom - y, "#482f58");
        box(x, bottom, 1, between(1, 6), "#69395ea0");
        if (random() < 0.52)
          pine(x, y + 2, between(0.1, 1) * f * 28 + 2, "#482f58");
      }
    }
  }
  const hiker = [
    "      kk  k   ",
    "    kkkkkkkk  ",
    "   kddkkkkkkk ",
    "  kddkkkkkkkkk",
    "   kkkkkkkkko ",
    "  kkkkkkkkkoo ",
    "   kkkkkkoksok",
    "  kkkkkkkosssk",
    "   kkkkkkksok ",
    "    kkkoosso  ",
    "   krrrroook  ",
    "  krooooorrrk ",
    "  krrrrrroook         uu",
    "   kmmrrrrrok       uubk",
    "  krrmmmrroork     ubbk ",
    "  krrrmrrmrookk   ububk ",
    " krrrrmrrmrrroskkubbbk  ",
    " kmrrrmrmkrrrrssubbbk   ",
    " kmmrrmmmkkuuuuuuuuk    ",
    " kmmmmmkkkbbbbbbbbk    ",
    " kkkkkkddkkkkkkkddk   ",
    "   kkdddddddkkkkdddk  ",
    "    kkkkkkkkk  kkddk  ",
    "                kddkk ",
    "                kkkskk",
    "                 kkkk ",
  ];
  function sprite(x, y, scale) {
    const palette = {
      k: "#211b35",
      d: "#3f3051",
      s: "#ffcb83",
      o: "#fa8d42",
      r: "#d74932",
      m: "#8f2f41",
      u: "#fff0bf",
      b: "#655780",
    };
    hiker.forEach((row, j) =>
      [...row].forEach((key, i) => {
        if (palette[key])
          box(x + i * scale, y + (j - 22) * scale, scale, scale, palette[key]);
      }),
    );
  }
  function foreground() {
    const edge = narrow ? 0.35 : 0.3,
      ground = round(height * 0.855);
    const pos = round(width * edge);
    const line = contour(
      [
        [0, 0.77],
        [edge * 0.46, 0.822],
        [edge * 0.8, 0.85],
        [edge, 0.855],
        [edge + 0.014, 0.91],
        [edge + 0.12, 0.98],
        [0.56, 1],
        [0.7, 0.966],
        [0.8, 0.925],
        [0.88, 0.878],
        [1, 0.76],
      ],
      0.22,
    );
    const size = height >= 270 && width > 350 ? 2 : 1;
    for (let x = 0; x < width; x++) {
      if (x <= pos && x > pos - 19 * size) line[x] = ground;
      const y = line[x];
      box(x, y, 1, height - y, "#201b34");
      box(x, y - 1, 1, between(2, 7), "#35203f");
      if (x < pos || x > width * 0.79) {
        box(x, y - between(1, 3), 1, between(3, 5), "#833853");
        if (random() < 0.6) box(x, y - between(1, 4), 1, 1, "#eb6c48");
      }
    }
    for (let i = 0; i < 50; i++) {
      const x = round(width * between(0.001, 0.99));
      if (x < pos - 23 * size || x > width * 0.8)
        pine(x, line[x] + 5, between(7, 35), "#2f203f");
    }
    for (const [f, h] of [
      [0.01, 0.38],
      [0.065, 0.235],
      [0.11, 0.156],
      [0.157, 0.11],
      [0.83, 0.115],
      [0.892, 0.205],
      [0.956, 0.346],
      [0.997, 0.245],
    ]) {
      const x = round(f * width);
      pine(
        x,
        line[x] + 6,
        height * h * (narrow ? 0.67 : 1),
        "#201b34",
        "#723449",
      );
    }
    for (let i = 0; i < width * 1.6; i++) {
      const x = round(random() * (width - 1)),
        y = round(between(line[x], height));
      if (x > pos - 23 * size && x < pos + 8 && y < ground + 7) continue;
      if (y < height * 0.94 && (x < pos || x > width * 0.79)) {
        box(x, y - 4, 1, 5, "#42213f");
        box(x + 1, y - 2, 2, 1, "#663051");
        if (random() < 0.32)
          box(x, y - 5, 2, 2, random() < 0.45 ? "#ffa243" : "#ca4250");
      }
    }
    sprite(pos - 15 * size, ground, size);
    gradient(round(height * 0.89), height, [
      [0, "#201b3400"],
      [0.83, "#201b34"],
      [1, "#201b34"],
    ]);
  }

  let background, vapor, land, bank, front;
  function build() {
    seed = 72;
    narrow = hero.clientWidth <= 680;
    height = canvas.height = round(hero.clientHeight / (narrow ? 2 : 2.6));
    width = canvas.width = round(
      (hero.clientWidth * height) / hero.clientHeight,
    );
    horizon = round(height * 0.78);
    sun = round(width * 0.58);
    background = layer(sky);
    vapor = layer(clouds);
    land = layer(mountains);
    bank = layer(shores);
    front = layer(foreground);
    paint();
  }
  function paint() {
    const t = clock / 1000;
    const scroll = paused ? 0 : min(1, max(0, scrollY / hero.clientHeight));
    copy.style.transform =
      "translateY(" + round(scroll * hero.clientHeight * 0.24) + "px)";
    copy.style.opacity = max(0, 1 - 2.6 * scroll);
    ctx = screen;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(background, 0, round(scroll * height * 0.2));
    ctx.drawImage(
      vapor,
      round(sin(t * 0.12) * 9),
      round(scroll * height * 0.17),
    );
    ctx.drawImage(land, 0, round(scroll * height * 0.11));
    ctx.drawImage(bank, 0, round(scroll * height * 0.08));
    for (let j = 0; j < 26; j++) {
      const x = sun + sin(j * 274.3 + t * 0.75) * (5 + j * 1.15);
      box(
        x,
        horizon + j + round(scroll * height * 0.11),
        2 + cos(t + j) * 2,
        1,
        "#fff7b5",
      );
    }
    for (let i = 0; i < 5; i++) {
      const x =
        width * (narrow ? 0.53 : 0.83) -
        i * 7 -
        8 * sin(t * 0.21) +
        sin(i * 32) * 3;
      const y =
        height * ((narrow ? 0.564 : 0.44) + 0.022 * sin(i * 5)) +
        sin(t + i) * 2 +
        scroll * height * 0.15;
      const flap = round(sin(t * 3 + i));

      box(x, y, 2, 1, "#643c4b");
      for (const s of [-1, 1])
        box(x + (s === 1 ? 2 : -2), y + flap, 2, 1, "#643c4b");
    }
    ctx.drawImage(front, 0, 0);
    for (let i = 0; i < 34; i++) {
      const x = (0.5 + 0.49 * cos(i * 63)) * width + sin(t * 0.65 + i) * 4;
      const y = (0.83 + 0.1 * sin(i * 19)) * height + cos(t * 0.61 + i) * 6;
      if (sin(t * 1.8 + i * 3) > 0.3) box(x, y, 1, 1, "#ffdf88");
    }
  }
  function tick(now) {
    if (now - last >= 50 || lastScroll !== scrollY) {
      lastScroll = scrollY;
      clock += min(now - last, 90);
      last = now;
      paint();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    button.classList.toggle("paused", paused);
    button.setAttribute(
      "aria-label",
      paused ? "Play animation" : "Pause animation",
    );
    paint();
    if (!paused && !document.hidden && hero.getBoundingClientRect().bottom > 0)
      frame = requestAnimationFrame(tick);
  }
  build();
  button.hidden = false;
  button.addEventListener("click", () => {
    paused = !paused;
    sync();
  });
  reduce.addEventListener("change", () => {
    paused = reduce.matches;
    sync();
  });
  document.addEventListener("visibilitychange", sync);
  new ResizeObserver(build).observe(hero);
  new IntersectionObserver(sync).observe(hero);
  sync();
})();
