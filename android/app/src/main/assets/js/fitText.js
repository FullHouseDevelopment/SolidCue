export const FIT_TEXT_MIN_PX = 12;
export const FIT_TEXT_MAX_LINES = 2;
const ELLIPSIS = "…";

function isField(el) {
  return el.matches("textarea, input");
}

/** Canonical string (saved to API); unchanged when display is ellipsized. */
export function editableText(el) {
  if (!el) return "";
  const stored = el.dataset.fitSource;
  if (stored != null) return String(stored);
  return String(isField(el) ? el.value : el.textContent);
}

function setVisible(el, text) {
  if (isField(el)) el.value = text;
  else el.textContent = text;
}

function readCssMaxFontPx(el) {
  const prev = el.style.fontSize;
  el.style.fontSize = "";
  const px = parseFloat(getComputedStyle(el).fontSize);
  if (prev) el.style.fontSize = prev;
  else el.style.removeProperty("font-size");
  return Number.isFinite(px) ? px : 16.8;
}

function fitsInBox(el, maxLines) {
  el.style.whiteSpace = maxLines === 1 ? "nowrap" : "normal";
  if (maxLines === 1) return el.scrollWidth <= el.clientWidth + 1;
  return (
    el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1
  );
}

function resetFitStyles(el) {
  el.style.removeProperty("font-size");
  el.style.whiteSpace = "normal";
}

function restoreFullVisible(el) {
  if (el.dataset.fitSource == null) return;
  setVisible(el, el.dataset.fitSource);
  delete el.dataset.fitSource;
}

function applyDisplayFit(el, raw, { maxLines, maxPx, minPx, allowEllipsis, mutateValue = true }) {
  const body = mutateValue ? String(raw).trim() : String(raw);
  if (!body && mutateValue) {
    delete el.dataset.fitSource;
    resetFitStyles(el);
    return;
  }

  if (mutateValue) {
    setVisible(el, body);
    delete el.dataset.fitSource;
  }

  for (let px = maxPx; px >= minPx; px -= 0.5) {
    el.style.fontSize = `${px}px`;
    el.style.whiteSpace = "normal";
    if (fitsInBox(el, maxLines)) return;
  }

  el.style.fontSize = `${minPx}px`;
  el.style.whiteSpace = "normal";
  if (fitsInBox(el, maxLines)) return;
  if (!allowEllipsis) return;

  const full = body.trimEnd();
  let lo = 0;
  let hi = full.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const trial = `${full.slice(0, mid).replace(/\s+$/u, "")}${ELLIPSIS}`;
    setVisible(el, trial);
    if (fitsInBox(el, maxLines)) lo = mid;
    else hi = mid - 1;
  }
  el.dataset.fitSource = full;
  setVisible(el, `${full.slice(0, lo).replace(/\s+$/u, "")}${ELLIPSIS}`);
}

/**
 * Fit copy into a fixed box: largest font down to 12px, up to maxLines, optional ellipsis.
 * While focused: full text, live font shrink only (no ellipsis).
 */
export function fitText(el, { maxLines = FIT_TEXT_MAX_LINES, allowEllipsis = true } = {}) {
  if (!el?.isConnected || el.offsetParent === null) return;

  const editing = document.activeElement === el;
  if (editing) {
    restoreFullVisible(el);
    allowEllipsis = false;
  }

  const raw = editableText(el);
  const text = editing ? raw : raw.trim();
  if (!text && !editing) {
    delete el.dataset.fitSource;
    resetFitStyles(el);
    return;
  }
  const maxPx = readCssMaxFontPx(el);
  applyDisplayFit(el, editing ? raw : text, {
    maxLines,
    maxPx,
    minPx: FIT_TEXT_MIN_PX,
    allowEllipsis,
    mutateValue: !editing,
  });
}

export function fitTrackFields(root = document) {
  const host = root instanceof Element ? root : document;
  if (host.matches?.(".title, .cue-field .cue")) {
    fitText(host);
    return;
  }
  host.querySelectorAll(".title, .cue-field .cue").forEach((el) => fitText(el));
}

export function fitStatusLabel(el) {
  fitText(el, { maxLines: FIT_TEXT_MAX_LINES });
}

let fitFrame = 0;

export function scheduleFitText(root, statusEl) {
  cancelAnimationFrame(fitFrame);
  fitFrame = requestAnimationFrame(() => {
    if (root) fitTrackFields(root);
    else fitTrackFields(document);
    if (statusEl) fitStatusLabel(statusEl);
  });
}

export function bindFitTextField(el) {
  if (!el || el.dataset.fitBound === "1") return;
  el.dataset.fitBound = "1";

  el.addEventListener("focus", () => {
    restoreFullVisible(el);
    resetFitStyles(el);
    fitText(el, { allowEllipsis: false });
  });

  el.addEventListener("input", () => {
    delete el.dataset.fitSource;
    fitText(el, { allowEllipsis: false });
  });

  el.addEventListener("blur", () => {
    const raw = isField(el) ? el.value : el.textContent;
    delete el.dataset.fitSource;
    setVisible(el, raw);
    fitText(el, { allowEllipsis: true });
  });
}