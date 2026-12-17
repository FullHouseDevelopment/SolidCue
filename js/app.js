import { createPlayer } from "./player.js";
import { createLocalApi } from "./api.js";
import { createShowMode } from "./showMode.js";
import {
  analyzeBlob,
  analysisKeyForBlob,
  drawWaveform,
  clearAnalysisCache,
  getAnalysis,
  invalidateAnalysis,
} from "./waveform.js";
import { applyDom, getLocale, LOCALES, setLocale, t } from "./i18n.js";
import { getSettings, loadSettings, saveSettings } from "./settings.js";
import { installNumberDrag } from "./numberDrag.js";
import { bindFitTextField, editableText, scheduleFitText } from "./fitText.js";
import { bindModCurve } from "./modView.js";
import {
  LIMITS,
  PRODUCT,
  installLicenseBridge,
  isPro,
  openPurchaseFlow,
} from "./licensing.js";

const player = createPlayer();
const api = createLocalApi(player);
const showMode = createShowMode();

const els = {
  list: document.getElementById("playlist"),
  file: document.getElementById("file-input"),
  add: document.getElementById("add-btn"),
  now: document.getElementById("now-label"),
  appHeader: document.getElementById("app-header"),
  headerActions: document.querySelector(".header-actions"),
  status: document.getElementById("status"),
  statusFold: document.getElementById("status-fold"),
  error: document.getElementById("error"),
  installHint: document.getElementById("install-hint"),
  installDismiss: document.getElementById("install-dismiss"),
  playlistName: document.getElementById("playlist-name"),
  savePlaylist: document.getElementById("save-playlist"),
  playlistSelect: document.getElementById("playlist-select"),
  loadPlaylist: document.getElementById("load-playlist"),
  deletePlaylist: document.getElementById("delete-playlist"),
  playlistToggle: document.getElementById("playlist-toggle"),
  playlistBar: document.getElementById("playlist-bar"),
  showMode: document.getElementById("show-mode"),
  optionsToggle: document.getElementById("options-toggle"),
  optionsBar: document.getElementById("options-bar"),
  optTransient: document.getElementById("opt-transient"),
  optVolStep: document.getElementById("opt-vol-step"),
  lang: document.getElementById("opt-lang"),
  wideOverlay: document.getElementById("wide-view-overlay"),
  wideRotate: document.getElementById("wide-view-rotate"),
  playlistPlayHint: document.getElementById("playlist-play-hint"),
  licenseUpgrade: document.getElementById("license-upgrade"),
  licenseUpgradeOptions: document.getElementById("license-upgrade-options"),
  licenseStatus: document.getElementById("license-status"),
  licenseDialog: document.getElementById("license-dialog"),
  licenseBuyCta: document.getElementById("license-buy-cta"),
  licenseBuyClose: document.getElementById("license-buy-close"),
  licenseBuyLimits: document.getElementById("license-buy-limits"),
  licenseBuyPitch: document.getElementById("license-buy-pitch"),
  licensePriceAmount: document.getElementById("license-price-amount"),
  licensePriceSuffix: document.getElementById("license-price-suffix"),
  licenseBuyNote: document.getElementById("license-buy-note"),
};

let tracks = [];
const openOptions = new Set();
let wideViewTrackId = null;
let wideViewHome = null;
let wideViewMode = "trim";
let pendingReplaceId = null;

function wideViewRotated() {
  if (!wideViewTrackId || !els.wideRotate) return false;
  if (!window.matchMedia("(orientation: portrait)").matches) return false;
  const transform = getComputedStyle(els.wideRotate).transform;
  return Boolean(transform && transform !== "none");
}

function projectOnAxis(axis, clientX, clientY) {
  const dx = axis.x1 - axis.x0;
  const dy = axis.y1 - axis.y0;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1) return 0;
  return ((clientX - axis.x0) * dx + (clientY - axis.y0) * dy) / len2;
}

/** How well axis direction matches on-screen In/Out handles (0 = perfect). */
function axisAlignmentScore(bar, track, axis) {
  const view = viewOf(track);
  const span = view.end - view.start;
  if (span <= 0) return Infinity;
  const duration = track.duration || 0;
  const endT = track.end == null ? duration : Math.min(duration, track.end);
  const samples = [
    { sel: ".timeline-handle.start", time: track.start || 0 },
    { sel: ".timeline-handle.end", time: endT },
  ];
  let score = 0;
  let n = 0;
  for (const { sel, time } of samples) {
    const el = bar.querySelector(sel);
    if (!el) continue;
    const r = (time - view.start) / span;
    const hr = el.getBoundingClientRect();
    const hx = (hr.left + hr.right) / 2;
    const hy = (hr.top + hr.bottom) / 2;
    score += Math.abs(projectOnAxis(axis, hx, hy) - r);
    n++;
  }
  return n ? score / n : Infinity;
}

/** Screen axis 0…1 for the visible window (matches mouse → time, not inverted). */
function refreshBarAxis(bar, track) {
  const rect = bar.getBoundingClientRect();
  const w = bar.offsetWidth;
  const h = bar.offsetHeight;
  if (!w || rect.width <= 0) {
    bar._timelineAxis = null;
    return;
  }
  const verticalOnScreen = w >= h && rect.height > rect.width + 1;
  let candidates;
  if (verticalOnScreen) {
    const mx = rect.left + rect.width / 2;
    candidates = [
      { x0: mx, y0: rect.top, x1: mx, y1: rect.bottom },
      { x0: mx, y0: rect.bottom, x1: mx, y1: rect.top },
    ];
  } else {
    const cy = rect.top + rect.height / 2;
    candidates = [
      { x0: rect.left, y0: cy, x1: rect.right, y1: cy },
      { x0: rect.right, y0: cy, x1: rect.left, y1: cy },
    ];
  }
  let best = candidates[0];
  let bestScore = axisAlignmentScore(bar, track, best);
  for (let i = 1; i < candidates.length; i++) {
    const s = axisAlignmentScore(bar, track, candidates[i]);
    if (s < bestScore) {
      bestScore = s;
      best = candidates[i];
    }
  }
  bar._timelineAxis = best;
}

function projectOnBarAxis(bar, clientX, clientY) {
  const axis = bar._timelineAxis;
  if (!axis) return 0;
  return projectOnAxis(axis, clientX, clientY);
}

/** Map pointer to 0…1 along the waveform bar (handles portrait wide-view rotation). */
function pointerRatioOnBar(bar, clientX, clientY, track) {
  if (!bar._timelineAxis && track) refreshBarAxis(bar, track);
  const t = projectOnBarAxis(bar, clientX, clientY);
  return Math.min(1, Math.max(0, t));
}

function pointerTravelOnBar(bar, x0, y0, x1, y1) {
  const axis = bar._timelineAxis;
  if (!axis) return Math.hypot(x1 - x0, y1 - y0);
  const len = Math.hypot(axis.x1 - axis.x0, axis.y1 - axis.y0) || 1;
  return Math.abs(projectOnBarAxis(bar, x1, y1) - projectOnBarAxis(bar, x0, y0)) * len;
}

function icon(kind) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("icon");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("fill", "currentColor");
  const d = {
    play: "M8 4.5v15l12-7.5z",
    pause: "M6 5h4.5v14H6zm7.5 0H18v14h-4.5z",
    zoomIn: "M15.5 14h-.79l-.28-.27A6.5 6.5 0 1 0 9.5 16a6.5 6.5 0 0 0 5.23-2.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zM9.5 14C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zM10 7H9v2H7v1h2v2h1v-2h2V9h-2z",
    zoomOut: "M15.5 14h-.79l-.28-.27A6.5 6.5 0 1 0 9.5 16a6.5 6.5 0 0 0 5.23-2.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zM9.5 14C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zM7 9h5v1H7z",
    gear: "M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94L14.4 2.81a.5.5 0 0 0-.49-.41h-3.82a.5.5 0 0 0-.49.41l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.72 8.87c.11.2-.06.47.12.61l2.03 1.58c-.05.3-.07.62-.07.94 0 .32.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.2.37.27.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.25.41.49.41h3.82c.24 0 .44-.17.49-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.05.47-.02.59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z",
    widescreen:
      "M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 2v10h16V7H4zm2 2h5v6H6V9zm7 0h5v6h-5V9z",
  };
  path.setAttribute("d", d[kind]);
  svg.append(path);
  return svg;
}

function setPlayLabel(play, track) {
  const { playingId, pausedId } = api.status();
  const playing = playingId === track.id;
  play.classList.toggle("is-active", playing);
  play.replaceChildren(icon(playing ? "pause" : "play"));
  if (playing) play.setAttribute("aria-label", t("playPause"));
  else if (pausedId === track.id) play.setAttribute("aria-label", t("playResume"));
  else play.setAttribute("aria-label", t("playPlay"));
}

let errorKey = "";

function refreshLicenseDialogCopy() {
  if (els.licenseBuyPitch) els.licenseBuyPitch.textContent = t("licenseBuyPitch");
  if (els.licensePriceAmount) els.licensePriceAmount.textContent = PRODUCT.priceEur;
  if (els.licensePriceSuffix) els.licensePriceSuffix.textContent = t("licenseBuyPriceSuffix");
  if (els.licenseBuyLimits) {
    els.licenseBuyLimits.textContent = t("licenseBuyLimits", {
      playlists: LIMITS.maxSavedPlaylists,
      cues: LIMITS.maxCuesPerPlaylist,
    });
  }
  if (els.licenseBuyNote) els.licenseBuyNote.textContent = t("licenseBuyNote");
  if (els.licenseBuyCta) {
    els.licenseBuyCta.textContent = t("licenseBuyCta", { price: PRODUCT.priceEur });
  }
  els.licenseDialog?.querySelectorAll(".license-perks [data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
}

function openLicenseDialog() {
  if (isPro() || !els.licenseDialog) return;
  refreshLicenseDialogCopy();
  els.licenseDialog.hidden = false;
}

function closeLicenseDialog() {
  if (els.licenseDialog) els.licenseDialog.hidden = true;
}

function updateLicenseUi() {
  const pro = isPro();
  if (els.licenseUpgrade) els.licenseUpgrade.hidden = pro;
  if (els.licenseUpgradeOptions) els.licenseUpgradeOptions.hidden = pro;
  if (els.licenseStatus) {
    els.licenseStatus.textContent = pro
      ? t("licenseProActive")
      : t("licenseFreeTier", { playlists: LIMITS.maxSavedPlaylists, cues: LIMITS.maxCuesPerPlaylist });
    els.licenseStatus.classList.toggle("is-pro", pro);
  }
}

function showError(message, key = "") {
  errorKey = message ? key : "";
  els.error.textContent = message;
  els.error.classList.toggle("is-visible", Boolean(message));
}

function showFail(err, fallbackKey) {
  const code = err?.code;
  const key = code ? code : fallbackKey;
  showError(t(key, err?.vars), key);
  if (err?.limit) openLicenseDialog();
}

let confirmWait = null;

function confirmRemove() {
  if (confirmWait) return confirmWait;
  const dialog = document.getElementById("confirm-remove");
  const yope = document.getElementById("confirm-yope");
  const nope = document.getElementById("confirm-nope");
  dialog.hidden = false;
  confirmWait = new Promise((resolve) => {
    const close = (ok) => {
      dialog.hidden = true;
      yope.removeEventListener("click", onYes);
      nope.removeEventListener("click", onNo);
      dialog.removeEventListener("click", onBack);
      confirmWait = null;
      resolve(ok);
    };
    const onYes = () => close(true);
    const onNo = () => close(false);
    const onBack = (event) => {
      if (event.target === dialog) close(false);
    };
    yope.addEventListener("click", onYes);
    nope.addEventListener("click", onNo);
    dialog.addEventListener("click", onBack);
  });
  return confirmWait;
}

let loopMaxWait = null;

function clampLoopMax(n) {
  const value = Math.round(Number(n));
  return Number.isFinite(value) ? Math.max(0, Math.min(99, value)) : 0;
}

function askLoopMax(current) {
  if (loopMaxWait) return loopMaxWait;
  const dialog = document.getElementById("loop-max-dialog");
  const input = document.getElementById("loop-max-input");
  const inc = document.getElementById("loop-max-inc");
  const dec = document.getElementById("loop-max-dec");
  const presets = dialog.querySelectorAll("[data-loop-preset]");
  const ok = document.getElementById("loop-max-ok");
  const cancel = document.getElementById("loop-max-cancel");
  const setInput = (n) => {
    input.value = String(clampLoopMax(n));
  };
  setInput(current);
  dialog.hidden = false;
  loopMaxWait = new Promise((resolve) => {
    const close = (value) => {
      dialog.hidden = true;
      ok.removeEventListener("click", onOk);
      cancel.removeEventListener("click", onCancel);
      dialog.removeEventListener("click", onBack);
      input.removeEventListener("keydown", onKey);
      inc.removeEventListener("click", onInc);
      dec.removeEventListener("click", onDec);
      presets.forEach((btn) => btn.removeEventListener("click", onPreset));
      loopMaxWait = null;
      resolve(value);
    };
    const onOk = () => close(clampLoopMax(input.value));
    const onCancel = () => close(null);
    const onBack = (event) => {
      if (event.target === dialog) close(null);
    };
    const onKey = (event) => {
      if (event.key === "Enter") onOk();
      if (event.key === "Escape") onCancel();
    };
    const onInc = () => setInput(clampLoopMax(input.value) + 1);
    const onDec = () => setInput(clampLoopMax(input.value) - 1);
    const onPreset = (event) => {
      const n = Number(event.currentTarget.dataset.loopPreset);
      if (Number.isFinite(n)) setInput(n);
    };
    ok.addEventListener("click", onOk);
    cancel.addEventListener("click", onCancel);
    dialog.addEventListener("click", onBack);
    input.addEventListener("keydown", onKey);
    inc.addEventListener("click", onInc);
    dec.addEventListener("click", onDec);
    presets.forEach((btn) => btn.addEventListener("click", onPreset));
    requestAnimationFrame(() => input.focus());
  });
  return loopMaxWait;
}

function loopCaption(track) {
  if (!track.loop) return t("loopOff");
  if (track.loopMax > 0) return t("loopTimes", { n: track.loopMax });
  return t("loopOn");
}

function inPointLabel(start) {
  return t("timelineIn", { time: formatTime(start) });
}

function outPointLabel(track) {
  return t("timelineOut", { time: rangeEndValue(track) || t("timelineEnd") });
}

function labelFor(track) {
  return track.title.trim() || track.filename;
}

function paintFit(root) {
  scheduleFitText(root ?? els.list, els.now);
}

/** Decorative quotes are CSS-only when italic; never store them in cue text. */
function stripOuterCueQuotes(text) {
  let value = String(text ?? "").trim();
  const leading = /^[\s"'«»\u201C\u201D\u201E\u201F]+/u;
  const trailing = /[\s"'«»\u201C\u201D\u201E\u201F]+$/u;
  for (let i = 0; i < 4; i += 1) {
    const next = value.replace(leading, "").replace(trailing, "").trim();
    if (next === value) break;
    value = next;
  }
  return value;
}

function normalizeCueLines(text) {
  return String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function cueTextForTrack(track) {
  const raw = String(track?.cue ?? "");
  const body = track?.cueItalic ? stripOuterCueQuotes(raw) : raw;
  return normalizeCueLines(body);
}

function paintCueStyle(cueInput, toggle, track) {
  if (!cueInput) return;
  const wrap = cueInput.closest(".cue-field");
  const italic = Boolean(track?.cueItalic);
  wrap?.classList.toggle("is-italic", italic);
  if (!toggle) return;
  toggle.classList.toggle("is-on", italic);
  toggle.setAttribute("aria-pressed", String(italic));
  toggle.style.fontStyle = italic ? "italic" : "normal";
}

function formatTime(sec) {
  const value = Number(sec);
  if (!Number.isFinite(value) || value < 0) return "0.00";
  return value.toFixed(2);
}

const DB_MIN = -60;
const VOL_METER_MIN_ALPHA = 0.16;

function volToDb(volume) {
  const value = Number(volume);
  if (!Number.isFinite(value) || value <= 0) return DB_MIN;
  return Math.max(DB_MIN, Math.min(0, 20 * Math.log10(value)));
}

function dbToVol(db) {
  const value = Number(db);
  if (!Number.isFinite(value) || value <= DB_MIN) return 0;
  return Math.min(1, 10 ** (value / 20));
}

function formatDb(db) {
  if (db <= DB_MIN) return "–∞ dB";
  return `${(Math.round(db * 10) / 10).toFixed(1)} dB`;
}

function volumeMeterAlpha(db) {
  const amp = dbToVol(db);
  return VOL_METER_MIN_ALPHA + (1 - VOL_METER_MIN_ALPHA) * amp;
}

function volumeSliderFill(slider, db) {
  const value = Number(db);
  const clamped = Math.min(0, Math.max(DB_MIN, value));
  const pct = ((clamped - DB_MIN) / -DB_MIN) * 100;
  const alpha = volumeMeterAlpha(clamped);
  slider.style.setProperty("--vol-fill", `${pct}%`);
  slider.style.setProperty("--vol-green-a", alpha.toFixed(3));
}

function nudgeButton(label, aria) {
  const btn = document.createElement("button");
  btn.className = "nudge";
  btn.type = "button";
  btn.textContent = label;
  btn.setAttribute("aria-label", aria);
  return btn;
}

function nudgeIcon(kind, aria) {
  const btn = nudgeButton("", aria);
  btn.replaceChildren(icon(kind));
  return btn;
}

const timelineViews = new Map();

function viewOf(track) {
  const duration = track.duration || 0;
  const saved = timelineViews.get(track.id);
  if (!duration) return { start: 0, end: 0 };
  if (!saved) return { start: 0, end: duration };
  const start = Math.max(0, Math.min(duration, saved.start));
  const end = Math.max(start + 0.2, Math.min(duration, saved.end));
  return { start, end };
}

function rangeEndValue(track) {
  if (track.end != null) return formatTime(track.end);
  if (track.duration) return formatTime(track.duration);
  return "";
}

function timelinePercents(track, startTime, endTime) {
  const duration = track.duration || 0;
  const view = viewOf(track);
  const span = view.end - view.start;
  if (!duration || span <= 0) return { start: 0, width: 100 };
  const start = startTime != null ? startTime : Math.max(0, track.start || 0);
  const end = endTime != null ? endTime : track.end == null ? duration : Math.min(duration, track.end);
  return {
    start: ((start - view.start) / span) * 100,
    width: Math.max(0.4, ((end - start) / span) * 100),
  };
}

function viewPercent(track, time) {
  const view = viewOf(track);
  const span = view.end - view.start;
  if (span <= 0) return 0;
  return ((time - view.start) / span) * 100;
}

function timeInView(track, time) {
  const view = viewOf(track);
  return time >= view.start && time <= view.end;
}

function paintTimelineSelection(track, windowEl, startHandle, endHandle, startTime, endTime) {
  const duration = track.duration || 0;
  const start = startTime != null ? startTime : Math.max(0, track.start || 0);
  const end = endTime != null ? endTime : track.end == null ? duration : Math.min(duration, track.end);
  const percents = timelinePercents(track, start, end);
  windowEl.style.left = `${percents.start}%`;
  windowEl.style.width = `${percents.width}%`;
  if (startHandle) {
    startHandle.style.left = `${viewPercent(track, start)}%`;
    startHandle.classList.toggle("is-offview", !duration || !timeInView(track, start));
  }
  if (endHandle) {
    endHandle.style.left = `${viewPercent(track, end)}%`;
    endHandle.classList.toggle("is-offview", !duration || !timeInView(track, end));
  }
}

const TAP_SLOP = 16;

function bindTimelineRange(track, elsRange) {
  const {
    bar,
    windowEl,
    startHandle,
    endHandle,
    startInput,
    endInput,
    startLabel,
    endLabel,
    wave,
    prevBtn,
    nextBtn,
    fitBtn,
    zoomInBtn,
    zoomOutBtn,
    details,
  } = elsRange;
  const minLen = 0.1;
  let lastEdge = "start";
  let analysis = null;
  let loading = false;
  let waveGen = 0;
  const hostCard = details.closest(".track");

  function durationOf() {
    return track.duration || 0;
  }

  function timeAt(clientX, clientY) {
    const duration = durationOf();
    const view = viewOf(track);
    const span = view.end - view.start;
    if (!duration || span <= 0) return 0;
    const ratio = pointerRatioOnBar(bar, clientX, clientY, track);
    return Math.round((view.start + ratio * span) * 100) / 100;
  }

  function currentEnd() {
    const duration = durationOf();
    return track.end == null ? duration : track.end;
  }

  function arm(edge) {
    lastEdge = edge;
    startHandle.classList.toggle("is-armed", edge === "start");
    endHandle.classList.toggle("is-armed", edge === "end");
  }

  function paint(start, end) {
    const duration = durationOf();
    if (!duration) return;
    paintTimelineSelection(track, windowEl, startHandle, endHandle, start, end);
    startInput.value = formatTime(start);
    endInput.value = formatTime(end);
    startLabel.textContent = t("timelineIn", { time: formatTime(start) });
    endLabel.textContent = t("timelineOut", { time: formatTime(end) });
  }

  function setView(start, end) {
    const duration = durationOf();
    if (!duration) return;
    const minSpan = Math.max(0.25, duration * 0.02);
    let from = Math.max(0, start);
    let to = Math.min(duration, end);
    if (to - from < minSpan) {
      const mid = (from + to) / 2;
      from = mid - minSpan / 2;
      to = mid + minSpan / 2;
      if (from < 0) {
        from = 0;
        to = Math.min(duration, minSpan);
      }
      if (to > duration) {
        to = duration;
        from = Math.max(0, duration - minSpan);
      }
    }
    timelineViews.set(track.id, { start: from, end: to });
    refreshBarAxis(bar, track);
    paint(track.start || 0, currentEnd());
    paintWave();
  }

  function zoomBy(factor) {
    const view = viewOf(track);
    const mid = (view.start + view.end) / 2;
    const span = (view.end - view.start) * factor;
    setView(mid - span / 2, mid + span / 2);
  }

  function bindHandle(el, mode) {
    let drag = null;
    el.addEventListener("pointerdown", (event) => {
      if (event.button && event.button !== 0) return;
      event.stopPropagation();
      if (mode === "start" || mode === "end") arm(mode);
      const duration = durationOf();
      if (!duration) {
        showError(t("errorNoDuration"), "errorNoDuration");
        return;
      }
      refreshBarAxis(bar, track);
      el.setPointerCapture(event.pointerId);
      drag = {
        pointerId: event.pointerId,
        mode,
        start0: track.start || 0,
        end0: currentEnd(),
        origin: timeAt(event.clientX, event.clientY),
        x: event.clientX,
        y: event.clientY,
        moved: false,
      };
    });
    el.addEventListener("pointermove", (event) => {
      if (!drag || drag.pointerId !== event.pointerId) return;
      const slop = pointerTravelOnBar(bar, drag.x, drag.y, event.clientX, event.clientY);
      if (slop > TAP_SLOP) {
        drag.moved = true;
      }
      if (!drag.moved) return;
      drag.x = event.clientX;
      drag.y = event.clientY;
      const duration = durationOf();
      const time = timeAt(event.clientX, event.clientY);
      let start = drag.start0;
      let end = drag.end0;
      if (mode === "start") {
        start = Math.min(Math.max(0, time), end - minLen);
      } else if (mode === "end") {
        end = Math.max(Math.min(duration, time), start + minLen);
      } else {
        const delta = time - drag.origin;
        start = drag.start0 + delta;
        end = drag.end0 + delta;
        const span = drag.end0 - drag.start0;
        if (start < 0) {
          start = 0;
          end = span;
        }
        if (end > duration) {
          end = duration;
          start = duration - span;
        }
      }
      drag.start = start;
      drag.end = end;
      paint(start, end);
    });
    const finish = async (event) => {
      if (!drag || drag.pointerId !== event.pointerId) return;
      const wasDrag = drag;
      drag = null;
      if (!wasDrag.moved) {
        if (mode === "move") await api.seek(track.id, timeAt(event.clientX, event.clientY));
        return;
      }
      const start = wasDrag.start ?? wasDrag.start0;
      const end = wasDrag.end ?? wasDrag.end0;
      track.start = start;
      track.end = end;
      await api.updateItem(track.id, { start, end });
    };
    el.addEventListener("pointerup", finish);
    el.addEventListener("pointercancel", finish);
  }

  async function snap(dir) {
    const points = analysis?.transients || [];
    if (!points.length) {
      showError(t("errorNoTransients"), "errorNoTransients");
      return;
    }
    const duration = durationOf();
    let start = track.start || 0;
    let end = currentEnd();
    const current = lastEdge === "end" ? end : start;
    const next =
      dir > 0
        ? points.find((time) => time > current + 0.012)
        : [...points].reverse().find((time) => time < current - 0.012);
    if (next == null) return;
    if (lastEdge === "end") end = Math.max(Math.min(duration, next), start + minLen);
    else start = Math.min(Math.max(0, next), end - minLen);
    track.start = start;
    track.end = end;
    paint(start, end);
    await api.updateItem(track.id, { start, end });
  }

  bindHandle(startHandle, "start");
  bindHandle(endHandle, "end");
  bindHandle(windowEl, "move");
  arm("start");
  startInput.addEventListener("focus", () => arm("start"));
  endInput.addEventListener("focus", () => arm("end"));
  prevBtn.addEventListener("click", () => snap(-1));
  nextBtn.addEventListener("click", () => snap(1));
  fitBtn.addEventListener("click", () => {
    const start = track.start || 0;
    const end = currentEnd();
    const pad = Math.max(0.08, (end - start) * 0.08);
    setView(start - pad, end + pad);
  });
  zoomInBtn.addEventListener("click", () => zoomBy(0.5));
  zoomOutBtn.addEventListener("click", () => zoomBy(2));

  bar.addEventListener("pointerup", (event) => {
    if (event.target !== bar && event.target !== wave) return;
    if (!durationOf()) return;
    api.seek(track.id, timeAt(event.clientX, event.clientY));
  });

  function paintWave() {
    if (!analysis?.peaks?.length) return;
    const view = viewOf(track);
    const duration = durationOf() || analysis.duration || 0;
    drawWaveform(wave, analysis.peaks, { start: view.start, end: view.end, duration });
  }

  async function ensureWave() {
    if (!timelineLive()) return;
    const blob = await api.getBlob(track.id);
    if (!blob) return;
    const key = analysisKeyForBlob(blob);
    const cached = getAnalysis(track.id);
    if (cached?.key === key) {
      analysis = cached;
      paint(track.start || 0, currentEnd());
      paintWave();
      return;
    }
    if (analysis?.key !== key) {
      analysis = null;
      waveGen += 1;
      loading = false;
    }
    if (loading) return;

    const gen = (waveGen += 1);
    loading = true;
    try {
      const result = await analyzeBlob(track.id, blob);
      if (gen !== waveGen) return;
      analysis = result;
      if (!track.duration && analysis.duration) {
        await api.updateItem(track.id, { duration: analysis.duration });
        track.duration = analysis.duration;
      }
      paint(track.start || 0, currentEnd());
      paintWave();
    } catch {
      /* decode kann bei manchen Formaten scheitern */
    } finally {
      if (gen === waveGen) loading = false;
    }
  }

  function timelineLive() {
    return !details.hidden || wideViewTrackId === track.id;
  }
  hostCard?.addEventListener("solidcue-refresh-wave", () => {
    void ensureWave();
  });
  if (timelineLive()) void ensureWave();
  new MutationObserver(() => {
    if (timelineLive()) void ensureWave();
  }).observe(details, { attributes: true, attributeFilter: ["hidden"] });
  new ResizeObserver(() => {
    if (!timelineLive()) return;
    refreshBarAxis(bar, track);
    paintWave();
  }).observe(bar);
}

function bindReorder(handle, card) {
  const shell = document.querySelector(".playlist-shell");
  const edge = 64;
  const maxStep = 6.4;
  let pointerY = 0;
  let scrolling = false;
  let raf = 0;

  function markDrop(clientY) {
    const cards = [...els.list.querySelectorAll(".track")];
    const over = cards.find((item) => {
      const box = item.getBoundingClientRect();
      return clientY >= box.top && clientY <= box.bottom;
    });
    cards.forEach((item) => {
      item.classList.toggle("drop-target", Boolean(over) && item === over && item !== card);
    });
  }

  function tick() {
    if (!scrolling || !shell) return;
    const box = shell.getBoundingClientRect();
    const topDist = pointerY - box.top;
    const bottomDist = box.bottom - pointerY;
    let step = 0;
    if (topDist < edge) {
      const t = Math.max(0, 1 - Math.max(0, topDist) / edge);
      step = -Math.max(1, t * maxStep);
    } else if (bottomDist < edge) {
      const t = Math.max(0, 1 - Math.max(0, bottomDist) / edge);
      step = Math.max(1, t * maxStep);
    }
    if (step) {
      shell.scrollTop += step;
      markDrop(pointerY);
    }
    raf = requestAnimationFrame(tick);
  }

  function stopScroll() {
    scrolling = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  handle.addEventListener("pointerdown", (event) => {
    if (event.button && event.button !== 0) return;
    handle.setPointerCapture(event.pointerId);
    card.classList.add("is-dragging");
    handle.dataset.pointer = String(event.pointerId);
    pointerY = event.clientY;
    scrolling = true;
    raf = requestAnimationFrame(tick);
  });
  handle.addEventListener("pointermove", (event) => {
    if (handle.dataset.pointer !== String(event.pointerId)) return;
    pointerY = event.clientY;
    markDrop(event.clientY);
  });
  const finish = async (event) => {
    if (handle.dataset.pointer !== String(event.pointerId)) return;
    stopScroll();
    const cards = [...els.list.querySelectorAll(".track")];
    const toIndex = cards.findIndex((item) => {
      const box = item.getBoundingClientRect();
      return event.clientY >= box.top && event.clientY <= box.bottom;
    });
    const fromIndex = tracks.findIndex((item) => item.id === card.dataset.id);
    handle.dataset.pointer = "";
    card.classList.remove("is-dragging");
    cards.forEach((item) => item.classList.remove("drop-target"));
    if (toIndex >= 0 && fromIndex >= 0 && toIndex !== fromIndex) {
      await api.moveItem(card.dataset.id, toIndex);
    }
  };
  handle.addEventListener("pointerup", finish);
  handle.addEventListener("pointercancel", finish);
  handle.addEventListener("keydown", async (event) => {
    const index = tracks.findIndex((item) => item.id === card.dataset.id);
    if (event.key === "ArrowUp" && index > 0) {
      event.preventDefault();
      await api.moveItem(card.dataset.id, index - 1);
    }
    if (event.key === "ArrowDown" && index < tracks.length - 1) {
      event.preventDefault();
      await api.moveItem(card.dataset.id, index + 1);
    }
  });
}

function meterPercent(db) {
  const value = Number(db);
  if (!Number.isFinite(value) || value <= DB_MIN) return 0;
  return Math.min(100, Math.max(0, ((value - DB_MIN) / -DB_MIN) * 100));
}

function timelineScope(card) {
  const id = card.dataset.id;
  if (wideViewTrackId === id && els.wideRotate?.firstElementChild) return els.wideRotate;
  return card;
}

function paintPlayheads() {
  const pos = player.position();
  const meter = player.level();
  const loopPass = player.loopProgress();
  els.list.querySelectorAll(".track").forEach((card) => {
    const scope = timelineScope(card);
    const head = scope.querySelector(".timeline-playhead");
    const now = scope.querySelector(".timeline-now");
    const bar = card.querySelector(".handle-meter");
    const track = tracks.find((item) => item.id === card.dataset.id);
    const duration = (pos.currentId === card.dataset.id && pos.duration) || track?.duration || 0;
    const time = pos.currentId === card.dataset.id ? pos.currentTime : track?.start || 0;
    if (head && duration && track) {
      const view = viewOf(track);
      const span = view.end - view.start;
      const isCurrent = pos.currentId === card.dataset.id;
      const inView = span > 0 && time >= view.start && time <= view.end;
      const showHead = isCurrent && inView;
      head.style.display = showHead ? "block" : "none";
      head.classList.toggle("is-active", showHead);
      if (showHead) head.style.left = `${((time - view.start) / span) * 100}%`;
    }
    if (now) now.textContent = pos.currentId === card.dataset.id ? formatTime(time) : "–";
    const live = meter.id === card.dataset.id;
    const peak = live ? meter.peakDb : DB_MIN;
    const hold = live ? meter.holdDb : DB_MIN;
    if (bar) {
      bar.style.setProperty("--level", `${meterPercent(peak)}%`);
      bar.style.setProperty("--hold", `${meterPercent(hold)}%`);
      bar.classList.toggle("is-live", live && hold > DB_MIN + 0.5);
    }
    const loopBtn = card.querySelector(".mode-row .mode[data-loop]");
    if (loopBtn && track) {
      const progress = live && track.loop && track.loopMax > 0;
      loopBtn.textContent = progress
        ? t("loopProgress", { current: Math.min(loopPass.current, track.loopMax), max: track.loopMax })
        : loopCaption(track);
    }
  });
}

function bindAction(el, fn, holdFn, tapOnDown) {
  const HOLD_MS = 480;
  let origin = null;
  let moved = false;
  let held = false;
  let timer = 0;

  function clearTimer() {
    if (timer) clearTimeout(timer);
    timer = 0;
  }

  el.addEventListener("pointerdown", (event) => {
    if (event.button && event.button !== 0) return;
    origin = { x: event.clientX, y: event.clientY };
    moved = false;
    held = false;
    clearTimer();
    if (tapOnDown?.()) {
      held = true;
      fn(event);
      return;
    }
    if (!holdFn) return;
    timer = setTimeout(() => {
      timer = 0;
      if (moved) return;
      held = true;
      holdFn(event);
    }, HOLD_MS);
  });
  el.addEventListener("pointermove", (event) => {
    if (!origin) return;
    if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > TAP_SLOP) {
      moved = true;
      clearTimer();
    }
  });
  el.addEventListener("pointerup", () => {
    origin = null;
    clearTimer();
  });
  el.addEventListener("pointercancel", () => {
    origin = null;
    moved = true;
    clearTimer();
  });
  el.addEventListener("contextmenu", (event) => {
    if (holdFn) event.preventDefault();
  });
  el.addEventListener("click", (event) => {
    if (moved || held) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    fn(event);
  });
}

function showPrefix(text) {
  return showMode.isEnabled() ? t("showPrefix", { text }) : text;
}

function paintShowButton(status) {
  if (!els.showMode) return;
  const on = Boolean(status?.enabled);
  els.showMode.classList.toggle("is-on", on);
  els.showMode.setAttribute("aria-pressed", String(on));
  document.body.classList.toggle("is-show-mode", on);
  if (status?.needDndAccess) showError(t("errorDnd"), "errorDnd");
  else if (errorKey === "errorDnd") showError("");
}

let headerExpanded = false;

function headerActionButtons(actions) {
  return [...actions.querySelectorAll(":scope > .btn")];
}

/** True when action buttons occupy more than one row (narrow header). */
function headerActionsUsesSecondRow(actions) {
  if (!actions) return false;
  const buttons = headerActionButtons(actions);
  if (buttons.length < 2) return false;
  const firstTop = buttons[0].offsetTop;
  return buttons.some((btn) => btn.offsetTop > firstTop + 2);
}

function measureHeaderLayout() {
  const header = els.appHeader;
  const actions = els.headerActions;
  if (!header) {
    return { headerActionsWrap: false };
  }

  header.classList.remove("is-compact", "is-header-expanded");

  const headerTop = header.querySelector(".header-top");
  void headerTop?.offsetHeight;

  const logoSize =
    parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--logo-size")) || 64;
  const actionsMultiline = headerActionsUsesSecondRow(actions);
  const headerTopTall = Boolean(headerTop && headerTop.offsetHeight > logoSize + 8);
  const topWidth = headerTop?.clientWidth ?? 0;
  const actionsWidth = actions?.offsetWidth ?? 0;
  const actionsCrowdHeader = topWidth > 0 && actionsWidth / topWidth > 0.52;
  const headerTopOverflow = Boolean(headerTop && headerTop.scrollWidth > headerTop.clientWidth + 1);
  const headerActionsWrap =
    actionsMultiline || headerTopTall || headerTopOverflow || actionsCrowdHeader;
  return { headerActionsWrap };
}

function paintHeaderFold() {
  if (!els.appHeader || !els.status || !els.now || !els.statusFold) return;

  const { headerActionsWrap } = measureHeaderLayout();
  const expanded = headerActionsWrap && headerExpanded;

  els.appHeader.classList.toggle("is-compact", headerActionsWrap);
  els.appHeader.classList.toggle("is-header-expanded", expanded);

  els.statusFold.hidden = !headerActionsWrap;
  els.statusFold.setAttribute("aria-expanded", String(expanded));
  els.statusFold.setAttribute(
    "aria-label",
    t(expanded ? "statusCollapse" : "statusExpand"),
  );

  if (headerActionsWrap && !expanded) {
    closeGlobalHeaderPanels();
  }
  paintFit();
}

function paintPlaylistPlayHint() {
  if (!els.playlistPlayHint) return;
  const show = tracks.length > 0;
  els.playlistPlayHint.hidden = !show;
  els.playlistPlayHint.setAttribute("aria-hidden", String(!show));
}

function setStatusText(text) {
  delete els.now.dataset.fitSource;
  els.now.textContent = text;
}

function renderStatus() {
  const { playingId, pausedId, lastPlayedId } = api.status();
  const playing = tracks.find((t) => t.id === playingId);
  const paused = tracks.find((t) => t.id === pausedId);
  const last = tracks.find((t) => t.id === lastPlayedId);
  headerExpanded = false;
  els.status.classList.toggle("is-playing", Boolean(playing));
  els.status.classList.toggle("is-paused", Boolean(paused));
  els.status.classList.toggle("is-idle", !playing && !paused && Boolean(last));
  if (playing) {
    setStatusText(showPrefix(t("statusPlaying", { label: labelFor(playing) })));
  } else if (paused) {
    setStatusText(showPrefix(t("statusPaused", { label: labelFor(paused) })));
  } else if (last) {
    setStatusText(showPrefix(t("statusLast", { label: labelFor(last) })));
  } else {
    setStatusText(showMode.isEnabled() ? t("showOn") : t("ready"));
  }
  requestAnimationFrame(() => {
    paintHeaderFold();
    paintFit();
  });
}

function trackClass(track) {
  const { playingId, pausedId, lastPlayedId } = api.status();
  if (track.id === playingId) return "track is-playing";
  if (track.id === pausedId) return "track is-paused";
  if (track.id === lastPlayedId) return "track is-last";
  return "track";
}

function layoutKey(items) {
  return items.map((item) => item.id).join("\n");
}

function syncCard(card, track) {
  const opened = card.classList.contains("is-open") || openOptions.has(track.id);
  card.className = trackClass(track);
  if (opened) {
    card.classList.add("is-open");
    openOptions.add(track.id);
  }
  const play = card.querySelector(".play");
  if (play) setPlayLabel(play, track);
  const options = card.querySelector(".btn-options");
  if (options) options.setAttribute("aria-expanded", String(opened));
  const filename = card.querySelector(".filename");
  if (filename) filename.textContent = track.filename;
  const audioKey = `${track.filename}\0${track.duration}`;
  const prevAudioKey = card.dataset.audioKey;
  if (prevAudioKey != null && prevAudioKey !== audioKey) {
    invalidateAnalysis(track.id);
    card.dispatchEvent(new CustomEvent("solidcue-refresh-wave", { bubbles: false }));
  }
  card.dataset.audioKey = audioKey;
  const active = document.activeElement;
  const num = card.querySelector(".track-num");
  if (num) {
    const index = tracks.findIndex((item) => item.id === track.id);
    num.textContent = String(index + 1);
  }
  const titleInput = card.querySelector(".title");
  if (titleInput && active !== titleInput) {
    delete titleInput.dataset.fitSource;
    titleInput.value = track.title;
  }
  const cue = card.querySelector(".cue");
  if (cue && active !== cue) {
    delete cue.dataset.fitSource;
    cue.value = cueTextForTrack(track);
  }
  paintCueStyle(cue, card.querySelector(".cue-italic-toggle"), track);
  paintFit(card);
  card.querySelector(".fx-bg")?.classList.toggle("is-on", Boolean(track.fxBackground));
  card.querySelector(".fx-norm")?.classList.toggle("is-on", Boolean(track.fxNormalize));
  const slider = card.querySelector(".volume input[type='range']");
  if (slider && active !== slider) {
    const db = volToDb(track.volume);
    slider.value = String(db);
    slider.setAttribute("aria-valuetext", formatDb(db));
    volumeSliderFill(slider, db);
    const readout = card.querySelector(".volume-now");
    if (readout) readout.textContent = formatDb(db);
  }
  const rangeInputs = card.querySelectorAll(".range-field input");
  if (rangeInputs[0] && active !== rangeInputs[0] && !rangeInputs[0].classList.contains("is-scrubbing")) {
    rangeInputs[0].value = formatTime(track.start);
  }
  if (rangeInputs[1] && active !== rangeInputs[1] && !rangeInputs[1].classList.contains("is-scrubbing")) {
    rangeInputs[1].value = rangeEndValue(track);
  }
  const windowEl = card.querySelector(".timeline-window");
  if (windowEl) {
    paintTimelineSelection(
      track,
      windowEl,
      card.querySelector(".timeline-handle.start"),
      card.querySelector(".timeline-handle.end"),
    );
  }
  const meta = card.querySelectorAll(".timeline-meta span");
  if (meta[0]) meta[0].textContent = inPointLabel(track.start);
  if (meta[2]) meta[2].textContent = outPointLabel(track);
  const mode = card.querySelector(".mode-row .mode[data-mode]");
  if (mode) {
    mode.dataset.mode = track.autoNext ? "next" : "stop";
    mode.textContent = track.autoNext ? t("modeNext") : t("modeStop");
  }
  const loop = card.querySelector(".mode-row .mode[data-loop]");
  if (loop) {
    loop.dataset.loop = track.loop ? "on" : "off";
    loop.textContent = loopCaption(track);
  }
  const fadeInputs = card.querySelectorAll(".fade-row .range-field input");
  if (fadeInputs[0] && active !== fadeInputs[0] && !fadeInputs[0].classList.contains("is-scrubbing")) {
    fadeInputs[0].value = formatTime(track.fadeIn);
  }
  if (fadeInputs[1] && active !== fadeInputs[1] && !fadeInputs[1].classList.contains("is-scrubbing")) {
    fadeInputs[1].value = formatTime(track.fadeOut);
  }
  const details = card.querySelector(".track-details");
  if (details) details.hidden = !opened;
  paintWideToggle(card);
}

function patchList() {
  renderStatus();
  const cards = [...els.list.querySelectorAll(".track")];
  if (!tracks.length || cards.length !== tracks.length) return false;
  for (let i = 0; i < tracks.length; i += 1) {
    if (cards[i].dataset.id !== tracks[i].id) return false;
    syncCard(cards[i], tracks[i]);
  }
  return true;
}

function renderList() {
  renderStatus();
  if (!tracks.length) {
    els.list.replaceChildren(Object.assign(document.createElement("p"), { className: "empty", textContent: t("empty") }));
    paintPlaylistPlayHint();
    return;
  }

  els.list.replaceChildren(
    ...tracks.map((track) => {
      const card = document.createElement("article");
      card.className = trackClass(track);
      card.dataset.id = track.id;

      const handle = document.createElement("div");
      handle.className = "handle";
      handle.tabIndex = 0;
      handle.setAttribute("role", "button");
      handle.setAttribute("aria-label", t("handleReorder"));
      const meter = document.createElement("div");
      meter.className = "handle-meter";
      meter.setAttribute("aria-hidden", "true");
      const scale = document.createElement("div");
      scale.className = "handle-meter-scale";
      const cover = document.createElement("div");
      cover.className = "handle-meter-cover";
      const hold = document.createElement("div");
      hold.className = "handle-meter-hold";
      meter.append(scale, cover, hold);
      const grip = document.createElement("span");
      grip.className = "handle-grip";
      grip.textContent = "⋮⋮";
      const index = tracks.findIndex((item) => item.id === track.id);
      const num = document.createElement("span");
      num.className = "track-num";
      num.textContent = String(index + 1);
      handle.append(meter, grip, num);
      bindReorder(handle, card);

      const body = document.createElement("div");
      body.className = "track-body";
      const details = document.createElement("div");
      details.className = "track-details";
      details.hidden = !openOptions.has(track.id);

      const top = document.createElement("div");
      top.className = "track-top";

      const title = document.createElement("textarea");
      title.className = "title";
      title.rows = 1;
      title.setAttribute("autocomplete", "off");
      title.setAttribute("spellcheck", "true");
      title.placeholder = t("titlePh");
      title.value = track.title;
      title.addEventListener("change", async () => {
        const next = editableText(title).trim();
        delete title.dataset.fitSource;
        await api.updateItem(track.id, { title: next });
      });
      bindFitTextField(title);

      const cueWrap = document.createElement("div");
      cueWrap.className = "cue-field";

      const cue = document.createElement("textarea");
      cue.className = "cue";
      cue.rows = 1;
      cue.setAttribute("autocomplete", "off");
      cue.setAttribute("spellcheck", "true");
      cue.placeholder = t("cuePh");
      cue.value = cueTextForTrack(track);
      cue.addEventListener("change", async () => {
        let next = normalizeCueLines(editableText(cue));
        if (track.cueItalic) next = stripOuterCueQuotes(next);
        next = normalizeCueLines(next);
        delete cue.dataset.fitSource;
        cue.value = next;
        await api.updateItem(track.id, { cue: next });
      });
      bindFitTextField(cue);

      const cueItalicToggle = document.createElement("button");
      cueItalicToggle.type = "button";
      cueItalicToggle.className = "cue-italic-toggle";
      cueItalicToggle.textContent = "I";
      cueItalicToggle.setAttribute("aria-label", t("cueItalicAria"));
      cueItalicToggle.addEventListener("click", async (event) => {
        event.preventDefault();
        event.stopPropagation();
        const next = cueItalicToggle.getAttribute("aria-pressed") !== "true";
        try {
          const patch = { cueItalic: next };
          if (next) {
            const cleaned = stripOuterCueQuotes(editableText(cue));
            delete cue.dataset.fitSource;
            cue.value = cleaned;
            patch.cue = cleaned;
          }
          const updated = await api.updateItem(track.id, patch);
          track.cueItalic = updated.cueItalic;
          track.cue = updated.cue;
          paintCueStyle(cue, cueItalicToggle, updated);
          paintFit(card);
        } catch (err) {
          showFail(err, "errorTrack");
        }
      });

      cueWrap.append(cue, cueItalicToggle);
      paintCueStyle(cue, cueItalicToggle, track);

      const options = document.createElement("button");
      options.className = "btn-options";
      options.type = "button";
      options.setAttribute("aria-expanded", String(openOptions.has(track.id)));
      options.setAttribute("aria-label", t("trackOptions"));
      options.append(icon("gear"));
      options.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const open = !openOptions.has(track.id);
        if (!open && wideViewTrackId === track.id) exitWideView();
        openTrackDetails(card, track.id, open);
      });

      const remove = document.createElement("button");
      remove.className = "remove";
      remove.type = "button";
      remove.setAttribute("aria-label", t("trackRemove"));
      remove.textContent = "×";
      remove.addEventListener("click", async () => {
        if (!(await confirmRemove())) return;
        await api.removeItem(track.id);
      });

      top.append(title, options, remove);

      const fileRow = document.createElement("div");
      fileRow.className = "file-row";
      const filename = document.createElement("p");
      filename.className = "filename";
      filename.textContent = track.filename;
      const replaceBtn = document.createElement("button");
      replaceBtn.className = "btn btn-replace";
      replaceBtn.type = "button";
      replaceBtn.textContent = t("trackReplace");
      replaceBtn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        pendingReplaceId = track.id;
        els.file.click();
      });
      fileRow.append(filename, replaceBtn);

      const controls = document.createElement("div");
      controls.className = "track-controls";

      const volumeWrap = document.createElement("div");
      volumeWrap.className = "volume";
      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = String(DB_MIN);
      slider.max = "0";
      slider.step = "0.1";
      slider.className = "volume-slider";
      slider.value = String(volToDb(track.volume));
      slider.setAttribute("aria-label", t("volumeAria"));
      slider.setAttribute("aria-valuetext", formatDb(volToDb(track.volume)));
      volumeSliderFill(slider, volToDb(track.volume));
      const applyDb = async (db, persist = true) => {
        const clamped = Math.min(0, Math.max(DB_MIN, db));
        track.volume = dbToVol(clamped);
        slider.value = String(clamped);
        slider.setAttribute("aria-valuetext", formatDb(clamped));
        volumeSliderFill(slider, clamped);
        volumeNow.textContent = formatDb(clamped);
        api.liveVolume(track.id, track.volume);
        if (persist) await api.updateItem(track.id, { volume: track.volume });
      };
      slider.addEventListener("input", () => {
        applyDb(Number(slider.value), false);
      });
      slider.addEventListener("change", async () => {
        await applyDb(Number(slider.value), true);
      });
      const step = getSettings().volumeStepDb;
      const volDown = nudgeButton("-dB", t("volumeDown", { step }));
      const volUp = nudgeButton("+dB", t("volumeUp", { step }));
      volDown.addEventListener("click", () => applyDb(volToDb(track.volume) - getSettings().volumeStepDb));
      volUp.addEventListener("click", () => applyDb(volToDb(track.volume) + getSettings().volumeStepDb));
      const volumeMeta = document.createElement("div");
      volumeMeta.className = "volume-meta";
      const volumeLabel = document.createElement("span");
      volumeLabel.textContent = t("volumeLevel");
      const volumeNow = document.createElement("span");
      volumeNow.className = "volume-now now";
      volumeNow.textContent = formatDb(volToDb(track.volume));
      const volumePad = document.createElement("span");
      volumeMeta.append(volumeLabel, volumeNow, volumePad);
      volumeWrap.append(volDown, slider, volUp, volumeMeta);

      const mode = document.createElement("button");
      mode.className = "mode";
      mode.type = "button";
      const setMode = (autoNext) => {
        mode.dataset.mode = autoNext ? "next" : "stop";
        mode.textContent = autoNext ? t("modeNext") : t("modeStop");
      };
      setMode(track.autoNext);
      mode.addEventListener("click", async () => {
        const next = !track.autoNext;
        track.autoNext = next;
        setMode(next);
        await api.updateItem(track.id, { autoNext: next });
      });

      const fxBlock = document.createElement("div");
      fxBlock.className = "track-fx";
      const fxHintRow = document.createElement("div");
      fxHintRow.className = "track-fx-hint-row";
      const fxHintLeft = document.createElement("p");
      fxHintLeft.className = "track-fx-hint track-fx-hint--left";
      fxHintLeft.textContent = t("fxHint");
      const fxHintRight = document.createElement("p");
      fxHintRight.className = "track-fx-hint track-fx-hint--right";
      fxHintRight.textContent = t("fxHintMore");
      fxHintRow.append(fxHintLeft, fxHintRight);
      const fxRow = document.createElement("div");
      fxRow.className = "track-fx-row";
      const normalizeBtn = nudgeButton(t("fxNormalize"), t("fxNormalizeAria"));
      normalizeBtn.classList.add("fx-norm");
      const bgBtn = nudgeButton(t("fxBackground"), t("fxBackgroundAria"));
      bgBtn.classList.add("fx-bg");
      const modBtn = nudgeButton(t("fxMod"), t("fxModAria"));
      modBtn.disabled = true;
      modBtn.classList.add("is-soon");
      modBtn.title = t("fxSoon");
      const fxSoonBtn = nudgeButton(t("fxFx"), t("fxFxAria"));
      fxSoonBtn.disabled = true;
      fxSoonBtn.classList.add("is-soon");
      fxSoonBtn.title = t("fxSoon");
      if (track.fxNormalize) normalizeBtn.classList.add("is-on");
      if (track.fxBackground) bgBtn.classList.add("is-on");
      normalizeBtn.addEventListener("click", async (event) => {
        event.preventDefault();
        event.stopPropagation();
        const next = !normalizeBtn.classList.contains("is-on");
        try {
          await api.liveNormalize(track.id, next);
          track.fxNormalize = next;
          normalizeBtn.classList.toggle("is-on", next);
        } catch (err) {
          showFail(err, "errorTrack");
        }
      });
      bgBtn.addEventListener("click", async (event) => {
        event.preventDefault();
        event.stopPropagation();
        const next = !bgBtn.classList.contains("is-on");
        try {
          await api.liveBackground(track.id, next);
          track.fxBackground = next;
          bgBtn.classList.toggle("is-on", next);
        } catch (err) {
          showFail(err, "errorTrack");
        }
      });
      fxRow.append(normalizeBtn, bgBtn, modBtn, fxSoonBtn);
      fxBlock.append(fxHintRow, fxRow);

      controls.append(volumeWrap, fxBlock);

      const rangeRow = document.createElement("div");
      rangeRow.className = "range-row";

      const startField = document.createElement("label");
      startField.className = "range-field";
      const startInput = document.createElement("input");
      startInput.type = "number";
      startInput.min = "0";
      startInput.step = "0.1";
      startInput.value = formatTime(track.start);
      if (track.duration) startInput.max = formatTime(track.duration);
      startInput.title = t("numberScrub");
      startInput.addEventListener("change", async () => {
        await api.updateItem(track.id, { start: Number(startInput.value) });
      });
      startField.append(Object.assign(document.createElement("span"), { textContent: t("fieldStart") }), startInput);

      const endField = document.createElement("label");
      endField.className = "range-field";
      const endInput = document.createElement("input");
      endInput.type = "number";
      endInput.min = "0";
      endInput.step = "0.1";
      endInput.value = rangeEndValue(track);
      if (track.duration) endInput.max = formatTime(track.duration);
      endInput.title = t("numberScrub");
      endInput.addEventListener("change", async () => {
        await api.updateItem(track.id, { end: endInput.value === "" ? null : Number(endInput.value) });
      });
      endField.append(Object.assign(document.createElement("span"), { textContent: t("fieldEnd") }), endInput);

      const loop = document.createElement("button");
      loop.className = "mode";
      loop.type = "button";
      const setLoop = (on) => {
        loop.dataset.loop = on ? "on" : "off";
        loop.textContent = loopCaption(track);
        loop.setAttribute("aria-label", t("loopAria", { caption: loopCaption(track) }));
      };
      setLoop(track.loop);
      bindAction(
        loop,
        async () => {
          const next = !track.loop;
          track.loop = next;
          setLoop(next);
          await api.updateItem(track.id, { loop: next });
        },
        async () => {
          const value = await askLoopMax(track.loopMax || 0);
          if (value == null) return;
          track.loopMax = value;
          if (value > 0) track.loop = true;
          setLoop(track.loop);
          await api.updateItem(track.id, { loop: track.loop, loopMax: value });
        }
      );

      rangeRow.append(startField, endField);

      const modeBlock = document.createElement("div");
      modeBlock.className = "mode-block";
      const modeHints = document.createElement("div");
      modeHints.className = "mode-hints";
      const modeHintTap = document.createElement("span");
      modeHintTap.className = "mode-hint";
      modeHintTap.textContent = t("modeHintTap");
      const modeHintHold = document.createElement("span");
      modeHintHold.className = "mode-hint";
      modeHintHold.textContent = t("modeHintHold");
      modeHints.append(modeHintTap, modeHintHold);
      const modeRow = document.createElement("div");
      modeRow.className = "mode-row";
      modeRow.append(mode, loop);
      modeBlock.append(modeHints, modeRow);

      const fadeRow = document.createElement("div");
      fadeRow.className = "range-row fade-row";
      const fadeInField = document.createElement("label");
      fadeInField.className = "range-field";
      const fadeInInput = document.createElement("input");
      fadeInInput.type = "number";
      fadeInInput.min = "0";
      fadeInInput.step = "0.1";
      fadeInInput.value = formatTime(track.fadeIn);
      fadeInInput.title = t("numberScrub");
      fadeInInput.addEventListener("change", async () => {
        await api.updateItem(track.id, { fadeIn: Number(fadeInInput.value) || 0 });
      });
      fadeInField.append(Object.assign(document.createElement("span"), { textContent: t("fadeIn") }), fadeInInput);
      const fadeOutField = document.createElement("label");
      fadeOutField.className = "range-field";
      const fadeOutInput = document.createElement("input");
      fadeOutInput.type = "number";
      fadeOutInput.min = "0";
      fadeOutInput.step = "0.1";
      fadeOutInput.value = formatTime(track.fadeOut);
      fadeOutInput.title = t("numberScrub");
      fadeOutInput.addEventListener("change", async () => {
        await api.updateItem(track.id, { fadeOut: Number(fadeOutInput.value) || 0 });
      });
      fadeOutField.append(Object.assign(document.createElement("span"), { textContent: t("fadeOut") }), fadeOutInput);
      fadeRow.append(fadeInField, fadeOutField);

      const timeline = document.createElement("div");
      timeline.className = "timeline";
      const timelineRow = document.createElement("div");
      timelineRow.className = "timeline-row";
      const snapPrev = nudgeButton("<", t("timelinePrev"));
      snapPrev.classList.add("timeline-snap-prev");
      const snapNext = nudgeButton(">", t("timelineNext"));
      snapNext.classList.add("timeline-snap-next");
      const fitBtn = nudgeButton("()", t("timelineFit"));
      fitBtn.classList.add("timeline-fit");
      const zoomInBtn = nudgeIcon("zoomIn", t("timelineZoomIn"));
      zoomInBtn.classList.add("timeline-zoom-in");
      const zoomOutBtn = nudgeIcon("zoomOut", t("timelineZoomOut"));
      zoomOutBtn.classList.add("timeline-zoom-out");
      const trackBar = document.createElement("div");
      trackBar.className = "timeline-track";
      const wave = document.createElement("canvas");
      wave.className = "timeline-wave";
      const windowEl = document.createElement("div");
      windowEl.className = "timeline-window";
      const playhead = document.createElement("div");
      playhead.className = "timeline-playhead";
      const startHandle = document.createElement("div");
      startHandle.className = "timeline-handle start";
      startHandle.setAttribute("role", "slider");
      startHandle.setAttribute("aria-label", t("dragStart"));
      const endHandle = document.createElement("div");
      endHandle.className = "timeline-handle end";
      endHandle.setAttribute("role", "slider");
      endHandle.setAttribute("aria-label", t("dragEnd"));
      trackBar.append(wave, windowEl, playhead, startHandle, endHandle);
      paintTimelineSelection(track, windowEl, startHandle, endHandle);
      const wideToggle = document.createElement("button");
      wideToggle.className = "btn-wide-toggle timeline-wide-toggle nudge";
      wideToggle.type = "button";
      wideToggle.setAttribute("aria-label", t("wideAria"));
      wideToggle.append(icon("widescreen"));
      wideToggle.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (wideViewTrackId === track.id) exitWideView();
        else {
          wideViewMode = "trim";
          setModView(false);
          enterWideView(track.id);
        }
      });
      timelineRow.append(fitBtn, snapPrev, trackBar, snapNext, zoomInBtn, zoomOutBtn, wideToggle);
      const meta = document.createElement("div");
      meta.className = "timeline-meta";
      const startLabel = document.createElement("span");
      startLabel.textContent = inPointLabel(track.start);
      const nowLabel = document.createElement("span");
      nowLabel.className = "timeline-now now";
      nowLabel.textContent = "–";
      const endLabel = document.createElement("span");
      endLabel.textContent = outPointLabel(track);
      meta.append(startLabel, nowLabel, endLabel);
      timeline.append(timelineRow, meta);
      bindTimelineRange(track, {
        bar: trackBar,
        wave,
        windowEl,
        startHandle,
        endHandle,
        startInput,
        endInput,
        startLabel,
        endLabel,
        prevBtn: snapPrev,
        nextBtn: snapNext,
        fitBtn,
        zoomInBtn,
        zoomOutBtn,
        details,
      });

      timeline._modCtrl = bindModCurve(timeline, track, {
        onChange: async (points) => {
          track.volumeMod = { points };
          await api.updateItem(track.id, { volumeMod: { points } });
        },
      });

      const transport = document.createElement("div");
      transport.className = "transport";

      const play = document.createElement("button");
      play.className = "play";
      play.type = "button";
      setPlayLabel(play, track);
      async function playFromStart() {
        showError("");
        try {
          await api.play(track.id, track.start || 0);
        } catch (err) {
          showFail(err, "errorPlay");
        }
      }
      bindAction(
        play,
        async () => {
          showError("");
          try {
            if (api.status().playingId === track.id) {
              api.pause(track.id);
              return;
            }
            await api.play(track.id);
          } catch (err) {
            showFail(err, "errorPlay");
          }
        },
        playFromStart,
        () => api.status().playingId === track.id,
      );

      transport.append(play, cueWrap);
      details.append(fileRow, timeline, rangeRow, controls, modeBlock, fadeRow);
      body.append(top, transport, details);
      card.append(handle, body);
      if (openOptions.has(track.id)) card.classList.add("is-open");
      paintWideToggle(card);
      return card;
    })
  );
  restoreWideViewDom();
  paintPlaylistPlayHint();
  paintFit();
}

let listKey = "";
let reloading = false;
let reloadAgain = false;

async function reload() {
  if (reloading) {
    reloadAgain = true;
    return;
  }
  reloading = true;
  const shell = document.querySelector(".playlist-shell");
  const scrollTop = shell ? shell.scrollTop : 0;
  try {
    tracks = await api.getPlaylist();
    if (wideViewTrackId && !tracks.some((item) => item.id === wideViewTrackId)) {
      unmountWideTimeline();
      wideViewTrackId = null;
      wideViewHome = null;
    }
    paintWideView();
    const key = layoutKey(tracks);
    const patched = key === listKey && patchList();
    if (!patched) {
      listKey = key;
      renderList();
      if (shell) {
        shell.scrollTop = scrollTop;
        requestAnimationFrame(() => {
          shell.scrollTop = scrollTop;
        });
      }
    }
  } finally {
    reloading = false;
    if (reloadAgain) {
      reloadAgain = false;
      reload();
    }
  }
}

els.add.addEventListener("click", () => {
  pendingReplaceId = null;
  els.file.click();
});
els.file.addEventListener("change", async () => {
  showError("");
  try {
    if (!els.file.files.length) return;
    if (pendingReplaceId) {
      const id = pendingReplaceId;
      pendingReplaceId = null;
      invalidateAnalysis(id);
      await api.replaceAudio(id, els.file.files[0]);
    } else {
      await api.addItems(els.file.files);
    }
  } catch (err) {
    pendingReplaceId = null;
    showFail(err, "errorGeneric");
  }
  els.file.value = "";
});

function setPanel(toggle, bar, open) {
  bar.hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
  toggle.classList.toggle("is-open", open);
}

function closeGlobalHeaderPanels() {
  if (els.playlistToggle && els.playlistBar) {
    setPanel(els.playlistToggle, els.playlistBar, false);
  }
  if (els.optionsToggle && els.optionsBar) {
    setPanel(els.optionsToggle, els.optionsBar, false);
  }
}

function cardForTrackId(trackId) {
  return els.list.querySelector(`.track[data-id="${trackId}"]`);
}

function openTrackDetails(card, trackId, open) {
  if (open) openOptions.add(trackId);
  else openOptions.delete(trackId);
  card.classList.toggle("is-open", open);
  const details = card.querySelector(".track-details");
  if (details) details.hidden = !open;
  const options = card.querySelector(".btn-options");
  if (options) options.setAttribute("aria-expanded", String(open));
}

function wideToggleForTrack(trackId) {
  if (!trackId) return null;
  if (wideViewTrackId === trackId && els.wideRotate) {
    return els.wideRotate.querySelector(".timeline-wide-toggle");
  }
  return cardForTrackId(trackId)?.querySelector(".timeline-wide-toggle") ?? null;
}

function paintWideToggle(card) {
  const active = wideViewTrackId === card.dataset.id;
  card.classList.toggle("is-wide-active", active);
  const toggle = wideToggleForTrack(card.dataset.id);
  if (!toggle) return;
  toggle.setAttribute("aria-pressed", String(active));
  toggle.classList.toggle("is-on", active);
  toggle.setAttribute("aria-label", active ? t("wideBack") : t("wideAria"));
}

function paintWideView() {
  const on = Boolean(wideViewTrackId);
  document.body.classList.toggle("is-wide-view", on);
  if (els.wideOverlay) els.wideOverlay.hidden = !on;
  els.list.querySelectorAll(".track").forEach((card) => paintWideToggle(card));
}

function mountWideTimeline(card, timeline) {
  const details = card.querySelector(".track-details");
  if (!details || !els.wideRotate) return;
  wideViewHome = {
    trackId: card.dataset.id,
    parent: details,
    next: timeline.nextElementSibling,
  };
  els.wideRotate.appendChild(timeline);
  requestAnimationFrame(() => {
    const trackBar = timeline.querySelector(".timeline-track");
    const tr = tracks.find((item) => item.id === card.dataset.id);
    if (trackBar && tr) refreshBarAxis(trackBar, tr);
  });
}

function unmountWideTimeline() {
  const timeline = els.wideRotate?.querySelector(".timeline");
  if (!timeline || !wideViewHome) return;
  const { parent, next } = wideViewHome;
  if (next && next.parentElement === parent) parent.insertBefore(timeline, next);
  else parent.appendChild(timeline);
}

function restoreWideViewDom() {
  if (!wideViewTrackId) return;
  const card = cardForTrackId(wideViewTrackId);
  const timeline = card?.querySelector(".timeline");
  if (!card || !timeline || timeline.parentElement === els.wideRotate) return;
  mountWideTimeline(card, timeline);
  paintWideView();
}

function setModView(active) {
  document.body.classList.toggle("is-mod-view", active);
  wideViewMode = active ? "mod" : "trim";
  const wideTimeline = els.wideRotate?.querySelector(".timeline");
  wideTimeline?._modCtrl?.show(active);
  if (!active && wideViewTrackId) {
    cardForTrackId(wideViewTrackId)?.querySelector(".timeline")?._modCtrl?.show(false);
  }
}

function enterModView(trackId) {
  const card = cardForTrackId(trackId);
  if (!card) return;
  wideViewMode = "mod";
  openTrackDetails(card, trackId, true);
  if (wideViewTrackId !== trackId) enterWideView(trackId);
  document.body.classList.add("is-mod-view");
  const timeline =
    els.wideRotate?.querySelector(".timeline") || card.querySelector(".timeline");
  timeline?._modCtrl?.show(true);
}

function enterWideView(trackId) {
  const card = cardForTrackId(trackId);
  const timeline = card?.querySelector(".timeline");
  if (!card || !timeline) return;
  openTrackDetails(card, trackId, true);
  setPanel(els.playlistToggle, els.playlistBar, false);
  setPanel(els.optionsToggle, els.optionsBar, false);
  wideViewTrackId = trackId;
  mountWideTimeline(card, timeline);
  if (wideViewMode === "mod") timeline._modCtrl?.show(true);
  paintWideView();
}

function exitWideView() {
  if (!wideViewTrackId) return;
  setModView(false);
  unmountWideTimeline();
  wideViewTrackId = null;
  wideViewHome = null;
  wideViewMode = "trim";
  paintWideView();
}

els.playlistToggle.addEventListener("click", () => {
  const open = els.playlistBar.hidden;
  setPanel(els.playlistToggle, els.playlistBar, open);
  if (open) setPanel(els.optionsToggle, els.optionsBar, false);
});

els.optionsToggle.addEventListener("click", () => {
  const open = els.optionsBar.hidden;
  setPanel(els.optionsToggle, els.optionsBar, open);
  if (open) setPanel(els.playlistToggle, els.playlistBar, false);
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !wideViewTrackId) return;
  exitWideView();
});

function fillLanguages() {
  const selected = getLocale();
  els.lang.replaceChildren(
    ...LOCALES.map((item) => Object.assign(document.createElement("option"), { value: item.id, textContent: item.label })),
  );
  els.lang.value = selected;
}

function refreshLanguage() {
  const shell = document.querySelector(".playlist-shell");
  const scrollTop = shell ? shell.scrollTop : 0;
  setLocale(getSettings().lang);
  applyDom();
  fillLanguages();
  renderStatus();
  renderList();
  paintWideView();
  if (shell) shell.scrollTop = scrollTop;
  fillPlaylists(els.playlistSelect.value);
  refreshLicenseDialogCopy();
  if (errorKey) showError(t(errorKey), errorKey);
}

function fillOptions() {
  const settings = getSettings();
  els.optTransient.value = String(settings.transientRiseDb);
  els.optVolStep.value = String(settings.volumeStepDb);
}

function persistOptions() {
  saveSettings({
    transientRiseDb: els.optTransient.value,
    volumeStepDb: els.optVolStep.value,
  });
  fillOptions();
  clearAnalysisCache();
  document.querySelectorAll(".track").forEach((card) => {
    card.dispatchEvent(new CustomEvent("solidcue-refresh-wave", { bubbles: false }));
  });
  reload();
}

els.optTransient.addEventListener("change", persistOptions);
els.optVolStep.addEventListener("change", persistOptions);
els.lang.addEventListener("change", () => {
  saveSettings({ lang: els.lang.value });
  refreshLanguage();
});

els.statusFold?.addEventListener("click", () => {
  headerExpanded = !headerExpanded;
  paintHeaderFold();
});

if (els.appHeader) {
  const headerResize = new ResizeObserver(() => paintHeaderFold());
  headerResize.observe(els.appHeader);
  if (els.headerActions) headerResize.observe(els.headerActions);
}

window.addEventListener("resize", () => paintFit());

els.showMode?.addEventListener("click", async () => {
  const status = await showMode.setEnabled(!showMode.isEnabled());
  paintShowButton(status);
  renderStatus();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  paintShowButton(showMode.refresh());
  renderStatus();
});

let playlistFill = 0;

async function fillPlaylists(selectedId = els.playlistSelect.value) {
  const gen = ++playlistFill;
  const saved = await api.listPlaylists();
  if (gen !== playlistFill) return;
  const options = [
    Object.assign(document.createElement("option"), { value: "", textContent: t("playlistSaved") }),
    ...saved.map((item) => {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = `${item.name} (${item.trackCount})`;
      return option;
    }),
  ];
  els.playlistSelect.replaceChildren(...options);
  if (selectedId && saved.some((item) => item.id === selectedId)) {
    els.playlistSelect.value = selectedId;
  }
}

els.savePlaylist.addEventListener("click", async () => {
  showError("");
  try {
    const saved = await api.savePlaylist(els.playlistName.value);
    els.playlistName.value = saved.name;
    await fillPlaylists(saved.id);
  } catch (err) {
    showFail(err, "errorGeneric");
  }
});

els.loadPlaylist.addEventListener("click", async () => {
  showError("");
  const id = els.playlistSelect.value;
  if (!id) {
    showError(t("errorNoPlaylist"), "errorNoPlaylist");
    return;
  }
  try {
    const loaded = await api.loadPlaylist(id);
    els.playlistName.value = loaded.name;
  } catch (err) {
    showFail(err, "errorGeneric");
  }
});

els.deletePlaylist.addEventListener("click", async () => {
  showError("");
  const id = els.playlistSelect.value;
  if (!id) {
    showError(t("errorNoPlaylist"), "errorNoPlaylist");
    return;
  }
  try {
    await api.deletePlaylist(id);
    await fillPlaylists("");
  } catch (err) {
    showFail(err, "errorGeneric");
  }
});

api.subscribe(() => {
  reload();
});

for (const btn of [els.licenseUpgrade, els.licenseUpgradeOptions]) {
  btn?.addEventListener("click", () => openLicenseDialog());
}
els.licenseBuyCta?.addEventListener("click", () => {
  openPurchaseFlow();
  closeLicenseDialog();
});
els.licenseBuyClose?.addEventListener("click", () => closeLicenseDialog());

loadSettings();
setLocale(getSettings().lang);
installLicenseBridge();
applyDom();
updateLicenseUi();
window.addEventListener("solidcue-license-changed", () => {
  updateLicenseUi();
  showError("");
});
fillLanguages();
installNumberDrag();
fillOptions();
fillPlaylists();
reload();

if ("serviceWorker" in navigator && !window.Capacitor && !/StageplayWebView/.test(navigator.userAgent) && !["localhost", "127.0.0.1"].includes(location.hostname)) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

const standalone =
  window.matchMedia("(display-mode: standalone)").matches ||
  window.navigator.standalone ||
  Boolean(window.Capacitor) ||
  /StageplayWebView/.test(navigator.userAgent);
if (!standalone && localStorage.getItem("stageplay-hide-install") !== "1") {
  els.installHint.hidden = false;
  els.installHint.classList.add("is-visible");
}
els.installDismiss?.addEventListener("click", () => {
  localStorage.setItem("stageplay-hide-install", "1");
  els.installHint.hidden = true;
  els.installHint.classList.remove("is-visible");
});

function tickTimeline() {
  paintPlayheads();
  requestAnimationFrame(tickTimeline);
}
requestAnimationFrame(tickTimeline);
