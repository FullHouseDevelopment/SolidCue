# SolidCue — license / payment integration (external service)

The **SolidCue app** (this repo) enforces free-tier limits locally and shows a **buy screen**. **Authentication, checkout, and Google Play (or web) billing** are implemented in your **separate payment/auth service** — not in this codebase.

## Product (canonical)

| Field | Value |
|--------|--------|
| Product ID | `unlimited_lifetime` |
| Price | **€12,99** one-time (Play: local equivalent) |
| Entitlement | `pro: true` → unlimited saved playlists & cues |

## Free tier (enforced in app)

- **2** saved playlists (IndexedDB `playlists`)
- **6** cues per active playlist (and cannot **load** a saved list with &gt;6 cues without Pro)

All playback features (show mode, in/out, loop, etc.) work on the free tier within those limits.

---

## What the app does today

| Piece | Location |
|--------|-----------|
| Limits & `isPro()` | `js/licensing.js` |
| Enforcement | `js/api.js` — `addItems`, `savePlaylist`, `loadPlaylist` |
| Buy UI | `#license-dialog`, `#license-upgrade` in `index.html` / `js/app.js` |
| Opens checkout | `openPurchaseFlow()` → `PURCHASE_URL` (default `https://buy.solidcue.app/checkout`) |

After purchase, the app must receive **Pro** status via one of the bridges below.

---

## What your service must deliver

Minimum license object the app accepts via `window.SolidCueLicense.applyLicense(payload)`:

```json
{
  "pro": true,
  "productId": "unlimited_lifetime",
  "source": "play_billing",
  "updatedAt": "2026-12-16T12:00:00.000Z",
  "externalId": "opaque-user-or-order-id"
}
```

Persistence: app stores JSON in `localStorage` key `solidcue-license`.

Optional server verify (app): set `LICENSE_VERIFY_URL` / build-time `VITE_SOLIDCUE_LICENSE_URL` — `GET ?token=` returns the same shape; `refreshLicenseFromServer(token)` updates local state.

---

## Recommended integration paths

### Android (Capacitor WebView)

1. User taps **Unlock Pro** → app opens `PURCHASE_URL` in Custom Tabs / browser **or** your native checkout Activity.
2. On success, payment module calls into WebView:

```java
webView.evaluateJavascript(
  "window.SolidCueLicense && SolidCueLicense.applyLicense(" + json + ")",
  null
);
```

Or register a `JavascriptInterface` that forwards to the same `applyLicense` call.

3. **Restore purchases**: on app start, billing SDK checks ownership → `applyLicense({ pro: true, … })` if owned.

### Deep link (optional)

Return to app after web checkout, e.g.  
`solidcue://license?pro=1&product=unlimited_lifetime&token=…`  
Native code parses URL → `applyLicense` + optional `refresh(token)`.

Register intent filter in Android manifest (payment team); app shell can load `index.html` and run handler in `app.js` if you add URL parsing on `deviceready`.

### PWA / desktop browser

- Checkout on your site; on success redirect to  
  `https://app.solidcue.app/?license=…` or postMessage from popup to opener calling `SolidCueLicense.applyLicense`.

---

## Query params (checkout URL)

App appends to `PURCHASE_URL`:

- `product=unlimited_lifetime`
- `app=solidcue`
- `platform=android|web|…` (if Capacitor)

Your checkout should accept these and return the user to the app with entitlement applied.

---

## Security notes (for your side)

- App **trusts** `applyLicense` today for shipping speed; production should use **signed tokens** or **Play Billing Library** verification before calling `applyLicense`.
- Do not embed payment secrets in this repo.
- The canonical Android / Play application ID is `dev.fullhouse.solidcue`. Coordinate Play Console setup and backend purchase verification before release. Existing `com.stageplay.app` installs cannot receive an in-place update under the new ID; arrange data export/import if needed.

---

## Testing without payment

- `?pro=1` in URL (dev only semantics in `isPro()`), or  
- DevTools: `SolidCueLicense.applyLicense({ pro: true, productId: "unlimited_lifetime", source: "test" })`

---

## Contact / handoff checklist

- [ ] Final `PURCHASE_URL` and staging URL
- [ ] Android: Play product `unlimited_lifetime` created in Play Console (€12.99)
- [ ] Restore-purchase on cold start
- [ ] Document exact JSON / JWT your backend issues
- [ ] Optional: `LICENSE_VERIFY_URL` for token refresh
- [ ] Deep link scheme agreed (`solidcue://…`)