/**
 * Layout is authored for ~360–420 CSS px width (--btn 58px thumb targets).
 * Promo capture must use the same logical width + DPR upscale, not a 1080px-wide CSS viewport.
 *
 * @typedef {{ viewport: { width: number, height: number }, deviceScaleFactor?: number, video?: { width: number, height: number }, isMobile?: boolean, hasTouch?: boolean, userAgent?: string, label?: string }} DeviceProfile
 */

/** @type {Record<string, DeviceProfile>} */
export const DEVICES = {
  /**
   * Default: phone thumb layout, sharp 1080×1920 (9:16) export.
   * CSS layout matches APK / narrow phone; video is upscaled to promo resolution.
   */
  "mobile-thumb-9x16": {
    label: "Thumb UI → 1080p 9:16 (360×640 @3×)",
    viewport: { width: 360, height: 640 },
    deviceScaleFactor: 3,
    video: { width: 1080, height: 1920 },
    isMobile: true,
    hasTouch: true,
  },
  "mobile-9x16-retina": {
    label: "Thumb UI (390×844 @3×)",
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    video: { width: 1170, height: 2532 },
    isMobile: true,
    hasTouch: true,
  },
  /** @deprecated Wide CSS viewport — buttons look tiny; use mobile-thumb-9x16 instead. */
  "mobile-9x16-1080": {
    label: "LEGACY wide CSS 1080×1920 (small UI)",
    viewport: { width: 1080, height: 1920 },
    deviceScaleFactor: 1,
    video: { width: 1080, height: 1920 },
    isMobile: true,
    hasTouch: true,
  },
  "mobile-play-store": {
    label: "Same as mobile-thumb-9x16 (Play / social)",
    viewport: { width: 360, height: 640 },
    deviceScaleFactor: 3,
    video: { width: 1080, height: 1920 },
    isMobile: true,
    hasTouch: true,
  },
  "desktop-16x9-1080": {
    label: "16:9 desktop (1920×1080)",
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    video: { width: 1920, height: 1080 },
    isMobile: false,
    hasTouch: false,
  },
};

/**
 * @param {DeviceProfile} device
 */
export function resolveVideoSize(device) {
  if (device.video?.width && device.video?.height) {
    return { width: device.video.width, height: device.video.height };
  }
  const scale = device.deviceScaleFactor ?? 1;
  return {
    width: Math.round(device.viewport.width * scale),
    height: Math.round(device.viewport.height * scale),
  };
}

/**
 * @param {string} id
 * @param {Partial<DeviceProfile>} [override]
 */
export function resolveDevice(id, override = {}) {
  const base = DEVICES[id];
  if (!base && !override.viewport) {
    throw new Error(
      `Unknown device "${id}". Use --list-devices or pass device.viewport in config.`,
    );
  }
  const merged = { ...(base || {}), ...override };
  if (!merged.viewport?.width || !merged.viewport?.height) {
    throw new Error("Device profile needs viewport.width and viewport.height.");
  }
  return merged;
}

export function listDevicesText() {
  return Object.entries(DEVICES)
    .map(([id, d]) => {
      const v = resolveVideoSize(d);
      return `  ${id.padEnd(22)} ${d.label || ""}  layout ${d.viewport.width}×${d.viewport.height} @${d.deviceScaleFactor ?? 1}x → video ${v.width}×${v.height}`;
    })
    .join("\n");
}

/** Reference for docs — matches css/app.css --btn */
export const THUMB_LAYOUT = {
  referenceCssWidth: 360,
  buttonPx: 58,
  note: "Keep recording viewport width ≤420 CSS px so controls stay thumb-sized.",
};