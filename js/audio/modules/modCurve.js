/** Off until Mod / envelope ships; storage and playback stay neutral. */
export const volumeModEnabled = false;

/** Persisted shape while disabled — no curve, no gain multiplier. */
export function neutralVolumeModStorage() {
  return null;
}

export function defaultVolumeModPoints() {
  return [
    { t: 0, v: 1 },
    { t: 1, v: 1 },
  ];
}

export function normalizeModPoints(points) {
  const list = (points || defaultVolumeModPoints())
    .map((p) => ({ t: Math.max(0, Math.min(1, Number(p.t))), v: Math.max(0, Math.min(1, Number(p.v))) }))
  .sort((a, b) => a.t - b.t);
  if (!list.length) return defaultVolumeModPoints();
  if (list[0].t > 0) list.unshift({ t: 0, v: list[0].v });
  if (list[list.length - 1].t < 1) list.push({ t: 1, v: list[list.length - 1].v });
  return list;
}

export function sampleVolumeMod(points, t01) {
  const pts = normalizeModPoints(points);
  const t = Math.max(0, Math.min(1, t01));
  if (t <= pts[0].t) return pts[0].v;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    if (t <= b.t) {
      const span = b.t - a.t || 1;
      const f = (t - a.t) / span;
      return a.v + (b.v - a.v) * f;
    }
  }
  return pts[pts.length - 1].v;
}