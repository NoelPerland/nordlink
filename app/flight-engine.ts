// Perspective projection of individual strands around a curved fibre.
// Depth advances with scroll. Only the small running pulses move at rest.
const tau = 2 * Math.PI;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
function smooth(x: number) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
function random(i: number) {
  const x = Math.sin(343.71 * i + 9) * 43758.5453;
  return x - Math.floor(x);
}
const dust = Array.from({ length: 440 }, (_, i) => [
  random(3 * i) * tau,
  random(3 * i + 1),
  random(3 * i + 2),
]);
const mark: number[][] = [];
for (let y = 0; y < 40; y++)
  for (let x = 0; x < 48; x++) {
    const a = x - 0.32 * (39 - y);
    if (
      (a >= 0 && a < 8) ||
      (a >= 26 && a < 34) ||
      Math.abs(x - 12 - y * 0.46) < 4
    )
      mark.push([(x - 23) / 40, (y - 20) / 40, random(x + 48 * y)]);
  }
export function attachFlight(canvas: HTMLCanvasElement, still: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = ctx;
  const logo = new Path2D(
    "M1 30 10 2h7L8 30zm20 0L30 2h7l-9 28zM10 2h7l11 28h-7z",
  );
  const stage = canvas.parentElement!,
    track = stage.parentElement!;
  let w = 0,
    h = 0,
    frame = 0,
    last = 0,
    visible = false,
    progress = 0,
    goal = 0,
    speed = 0,
    elapsed = 0;
  let mouseX = 0,
    mouseY = 0,
    lookX = 0,
    lookY = 0;
  function measure() {
    const rect = track.getBoundingClientRect();
    const inset = parseFloat(getComputedStyle(stage).top) || 0;
    goal =
      still || rect.height <= h + 1
        ? 0
        : clamp((inset - rect.top) / Math.max(1, rect.height - h));
    if (!visible) progress = goal;
    request();
  }
  function resize() {
    w = stage.clientWidth;
    h = stage.clientHeight;
    const ratio = Math.min(1.75, devicePixelRatio, 1800 / Math.max(1, w));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    measure();
  }
  function mouse(e: PointerEvent) {
    const b = stage.getBoundingClientRect();
    mouseX = (e.clientX - b.left) / w - 0.5;
    mouseY = (e.clientY - b.top) / h - 0.5;
  }
  function reset() {
    mouseX = mouseY = 0;
  }
  function draw(now: number) {
    frame = 0;
    if (!visible || document.hidden || !w || !h) return;
    if (!still && now - last < 30 && Math.abs(goal - progress) < 0.002) {
      request();
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const before = progress;
    progress += (goal - progress) * (1 - Math.exp(-11 * dt));
    speed +=
      (Math.min(1, (Math.abs(progress - before) * 1.1) / Math.max(0.001, dt)) -
        speed) *
      0.2;
    if (!still) elapsed += dt;
    lookX += (mouseX - lookX) * 0.07;
    lookY += (mouseY - lookY) * 0.07;
    const p = progress,
      mobile = w < 720 && h > 450;
    const into = smooth(p / 0.44),
      out = smooth((p - 0.62) / 0.38),
      travel = into - out;
    const unit = Math.min(w, h);
    const cx =
      w * (mobile ? 0.5 : 0.738 - 0.238 * travel) + lookX * unit * 0.12;
    const cy = h * (mobile ? 0.64 - 0.14 * travel : 0.49) + lookY * unit * 0.13;
    const focal = unit * (mobile ? 0.39 : 0.49) * (1 + travel * 0.29);
    const t = elapsed * 0.18 + p * 12;
    c.fillStyle = "#081f37";
    c.fillRect(0, 0, w, h);
    c.lineWidth = 1;
    const layers = 64;
    // Cache projected rings so adjacent strands share the same vanishing point.
    const tube = Array.from({ length: layers }, (_, j) => {
      const depth = j / (layers - 1),
        r = focal * 0.072 * Math.pow(29, depth);
      const bend = Math.sin(depth * Math.PI);
      return {
        x: cx + r * 0.36 * bend * Math.cos(t + depth * 4),
        y: cy + r * 0.26 * bend * Math.sin(t * 0.6 + depth * 4),
        r,
        a: depth * 0.73 + t * 0.18,
      };
    });
    const point = (i: number, angle: number) => {
      const { x, y, r, a } = tube[i];
      return [x + Math.cos(angle + a) * r, y + Math.sin(angle + a) * r];
    };
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * tau;
      c.strokeStyle =
        i % 24 === 0 ? "#84ccf2" : i % 4 === 0 ? "#487fa9" : "#214568";
      c.globalAlpha = i % 4 === 0 ? 0.8 : 0.58;
      c.beginPath();
      for (const layer of tube) {
        const theta = a + layer.a;
        c.lineTo(
          layer.x + Math.cos(theta) * layer.r,
          layer.y + Math.sin(theta) * layer.r,
        );
      }
      c.stroke();
    }
    for (let k = 0; k < 19; k++) {
      const z = (k / 19 + t * 0.033) % 1;
      const layer = tube[Math.round(z * (layers - 1))];
      c.strokeStyle = "#78adcc";
      c.globalAlpha = 0.35 * Math.sin(z * Math.PI);
      c.beginPath();
      c.arc(layer.x, layer.y, layer.r, 0, tau);
      c.stroke();
    }
    for (const [a, seed, l] of dust) {
      const depth = (seed + t * (0.07 + l * 0.065)) % 1;
      const j = Math.floor(depth * (layers - 1));
      const tail = Math.max(
        0,
        j - Math.floor((1 + speed * 8 + travel * 4) * l),
      );
      const [x, y] = point(j, a),
        [x2, y2] = point(tail, a);
      c.globalAlpha = Math.min(1, depth * 4) * (0.37 + 0.62 * l);
      c.strokeStyle = l > 0.89 ? "#ffd172" : l > 0.55 ? "#bbf2f1" : "#729dea";
      c.lineWidth = 0.55 + depth * l * 2;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x2 + 0.8, y2 + 0.8);
      c.stroke();
    }
    // The lower edge of the letter folds first. Each particle travels into the core.
    const size = unit * (mobile ? 0.205 : 0.235);
    c.fillStyle = "#f9cd70";
    const breakUp = smooth((p - 0.04) / 0.085);
    if (breakUp < 1) {
      c.globalAlpha = 1 - breakUp;
      c.save();
      c.translate(cx, cy);
      c.scale(size / 28, size / 28);
      c.translate(-19, -16);
      c.fill(logo);
      c.restore();
    }
    if (breakUp > 0 && p < 0.58)
      for (const [x, y, seed] of mark) {
        const z = smooth((p - 0.035 - (0.52 - y) * 0.12 - seed * 0.08) / 0.31);
        if (z >= 1) continue;
        const curl = Math.sin(z * Math.PI);
        const theta = seed * tau + z * 4;
        const squeeze = (1 - z) * (1 - 0.88 * curl);
        const xx =
          cx +
          size *
            (x * squeeze +
              curl * (0.43 * Math.sin(z * 5) + seed * 0.65 * Math.cos(theta)));
        const yy =
          cy +
          size * (y * (1 - z) + curl * (0.32 + seed * 0.68 * Math.sin(theta)));
        c.globalAlpha = (1 - z) * breakUp;
        const side = size / 39 + 1;
        c.fillRect(xx, yy, side, side);
      }
    c.globalAlpha = 1;
    stage.style.setProperty("--distance", String(p));

    stage.style.setProperty("--intro", String(1 - smooth((p - 0.09) / 0.26)));
    stage.style.setProperty("--arrival", String(smooth((p - 0.68) / 0.25)));
    stage.style.setProperty("--push", String(into));
    stage.style.setProperty("--bank", String((goal - p) * 45));
    if (!still) request();
  }
  function request() {
    if (!frame && visible && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) {
      measure();
      request();
    }
  });
  const box = new ResizeObserver(resize);
  observer.observe(stage);
  box.observe(stage);
  window.addEventListener("scroll", measure, { passive: true });
  document.addEventListener("visibilitychange", request);
  if (!still) {
    stage.addEventListener("pointermove", mouse);
    stage.addEventListener("pointerleave", reset);
  }
  return () => {
    observer.disconnect();
    box.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("scroll", measure);
    document.removeEventListener("visibilitychange", request);
    stage.removeEventListener("pointermove", mouse);
    stage.removeEventListener("pointerleave", reset);
  };
}
