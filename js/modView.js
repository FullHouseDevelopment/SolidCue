import { defaultVolumeModPoints, normalizeModPoints } from "./audio/modules/modCurve.js";

const TAP_MS = 320;

/**
 * Volume modulation editor (landscape / wide timeline).
 * Double-tap add/remove points; drag to move.
 */
export function bindModCurve(timeline, track, { onChange }) {
  let layer = timeline.querySelector(".mod-curve-layer");
  if (!layer) {
    layer = document.createElement("div");
    layer.className = "mod-curve-layer";
    layer.hidden = true;
    const canvas = document.createElement("canvas");
    canvas.className = "mod-curve-canvas";
    canvas.setAttribute("aria-label", "Volume modulation");
    layer.append(canvas);
    const bar = timeline.querySelector(".timeline-track");
    if (bar) bar.append(layer);
  }
  const canvas = layer.querySelector("canvas");
  let points = normalizeModPoints(track.volumeMod?.points);
  let dragIndex = -1;
  let lastTap = 0;
  let lastTapIdx = -1;

  function emit() {
    points = normalizeModPoints(points);
    onChange(points);
    draw();
  }

  function resize() {
    const bar = timeline.querySelector(".timeline-track");
    if (!bar) return;
    const w = bar.clientWidth;
    const h = bar.clientHeight;
    canvas.width = Math.max(1, w * devicePixelRatio);
    canvas.height = Math.max(1, h * devicePixelRatio);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    draw();
  }

  function draw() {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const pad = 12 * devicePixelRatio;
    const gw = w - pad * 2;
    const gh = h - pad * 2;
    ctx.strokeStyle = "rgba(42, 209, 163, 0.85)";
    ctx.lineWidth = 2 * devicePixelRatio;
    ctx.beginPath();
    points.forEach((p, i) => {
      const x = pad + p.t * gw;
      const y = pad + (1 - p.v) * gh;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    points.forEach((p, i) => {
      const x = pad + p.t * gw;
      const y = pad + (1 - p.v) * gh;
      ctx.fillStyle = i === dragIndex ? "#fff" : "#2ad1a3";
      ctx.beginPath();
      ctx.arc(x, y, 6 * devicePixelRatio, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function ptrToPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const pad = 12;
    const gw = rect.width - pad * 2;
    const gh = rect.height - pad * 2;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    return {
      t: Math.max(0, Math.min(1, (x - pad) / Math.max(1, gw))),
      v: Math.max(0, Math.min(1, 1 - (y - pad) / Math.max(1, gh))),
    };
  }

  function hitIndex(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const pad = 12;
    const gw = rect.width - pad * 2;
    const gh = rect.height - pad * 2;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best = -1;
    let bestD = 24;
    points.forEach((p, i) => {
      const px = pad + p.t * gw;
      const py = pad + (1 - p.v) * gh;
      const d = Math.hypot(px - x, py - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  function onPointerDown(e) {
    if (layer.hidden) return;
    const idx = hitIndex(e.clientX, e.clientY);
    const now = performance.now();
    if (idx >= 0 && now - lastTap < TAP_MS && lastTapIdx === idx) {
      if (points.length > 2 && idx > 0 && idx < points.length - 1) {
        points.splice(idx, 1);
        emit();
      }
      lastTap = 0;
      return;
    }
    lastTap = now;
    lastTapIdx = idx;
  }

  function onPointerMove(e) {
    if (layer.hidden || dragIndex < 0) return;
    const p = ptrToPoint(e.clientX, e.clientY);
    if (dragIndex === 0) points[0] = { t: 0, v: p.v };
    else if (dragIndex === points.length - 1) points[points.length - 1] = { t: 1, v: p.v };
    else points[dragIndex] = { t: p.t, v: p.v };
    emit();
  }

  function onPointerUp(e) {
    if (layer.hidden) {
      dragIndex = -1;
      return;
    }
    if (dragIndex >= 0) {
      dragIndex = -1;
      emit();
      return;
    }
    const idx = hitIndex(e.clientX, e.clientY);
    if (idx >= 0) {
      dragIndex = idx;
      canvas.setPointerCapture?.(e.pointerId);
      return;
    }
    const p = ptrToPoint(e.clientX, e.clientY);
    points.push(p);
    emit();
  }

  canvas.onpointerdown = (e) => {
    e.preventDefault();
    const idx = hitIndex(e.clientX, e.clientY);
    if (idx >= 0) dragIndex = idx;
    else onPointerDown(e);
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = onPointerMove;
  canvas.onpointerup = (e) => {
    onPointerUp(e);
    onPointerDown(e);
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
    dragIndex = -1;
  };

  const ro = new ResizeObserver(() => resize());
  const bar = timeline.querySelector(".timeline-track");
  if (bar) ro.observe(bar);

  return {
    show(on) {
      layer.hidden = !on;
      timeline.classList.toggle("is-mod-view", on);
      if (on) {
        points = normalizeModPoints(track.volumeMod?.points || defaultVolumeModPoints());
        resize();
        draw();
      }
    },
    setPoints(next) {
      points = normalizeModPoints(next);
      draw();
    },
  };
}