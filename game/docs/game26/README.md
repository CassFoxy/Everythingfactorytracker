# GAME26 — Player Settings and optional audio

Settings provides browser-local sound, volume, Standard/Reduced/Off visual feedback, particle and celebration controls. Defaults are sound off, volume 25%, Standard with particles and celebrations. A system reduced-motion preference always limits Standard to Reduced. Off retains static mining awards, machine status/progress and GAME20 notifications. Restoring defaults changes cosmetic preferences only.

## Persistence boundary

`tefi.cosmeticPreferences` is a separate version-1 localStorage record:

```js
{version:1,soundEnabled:false,volume:0.25,animation:"standard",particles:true,celebrations:true}
```

All keys and types are validated. Volume is finite in [0,1]; animation is one of the three listed modes. Missing or malformed data uses defaults without rewriting storage. A write failure applies preferences for the current visit and displays a warning; it never enters gameplay recovery or blocks transactions. `ef_incremental`, schema 1 and `miner-1` are unchanged. Rebirth does not clear preferences. No public V2 migration is involved.

## Public presentation APIs

- `PreferencesModel.defaults/validate/effective/createStore`: pure validation, effective accessibility mode and injectable independent storage.
- `TEFISettings.get/effective/set/open/close`: cloned preference snapshots, validated patch updates and accessible modal navigation. `tefi-preferences` fires after an effective preference change, including system motion changes; consumers clear obsolete effects without replaying events.
- `AudioFeedbackModel.create({makeContext,preferences,hidden,now})`: injectable playback controller. `activate/play/stop/suspend/close/snapshot` manage original procedural sine cues and bounded voices.
- `TEFIAudio.activate/play/preview/stop/snapshot`: browser adapter; only intentional user interaction creates/resumes audio. Saved enabled preferences do not autoplay on load. Unsupported audio remains silent.

GAME24's committed mining hook selects ordinary or rare impact audio. GAME25's committed Furnace activation/output and machine completion facts select short cues. GAME20 remains the sole progression queue; GAME25's existing presentation token suppresses repeated achievement, milestone, level and Rebirth celebrations/audio. Claim-state changes are not unlocks. Concealed milestones and hidden-tab historical notices never generate sound. No sound calculates rewards or uses gameplay RNG.

## Bounds and cleanup

At most two voices exist concurrently; higher-priority progression can replace a weaker voice. Mining throttles at 120 ms, routine machine audio at 900 ms, progression at 800 ms (a higher priority may preempt), preview at 250 ms. There is no audio backlog. Each oscillator has a short envelope (70–380 ms), maximum per-voice gain 0.06 times master volume, and disconnects on ending. Muting/volume changes stop current voices immediately. Hidden tabs suspend playback; returning does not replay missed audio. Page exit closes the context. Recovery/dialogs suppress ordinary cues; Preview alone is permitted in Settings.

GAME24/25 effect caps remain unchanged. Runtime preference changes clear factory effects and rebuild the current mining burst without dropping its already-committed award text or changing its expiry. Reduced/Off disable CSS movement and transitions; Reduced retains static effect labels, Off suppresses factory decoration. Notification text, expiry logic and machine scheduling remain authoritative and independent.

## Verification and limitations

Local verification passed: **28 JavaScript syntax checks, 629 Node tests and 171 Chromium scenarios**. The focused GAME26 scenarios cover seven viewport layouts, keyboard containment/restoration, separate preference persistence, malformed/blocked storage, commit-only audio, exact Retry, hidden tabs, progression deduplication and recovery. The final PR Actions run is the CI acceptance gate. Tests use deterministic audio instrumentation, not subjective listening. The short stress checks establish bounded rendering/playback under the tested workload, not multi-day stability. Background music, world-resource movement, audio assets, gameplay settings and public migration remain deferred.


## Visual review

Genuine Chromium captures show system-reduced feedback, keyboard focus and the separate Settings panel. Desktop document height remains bounded; short displays and mobile use internal panel scrolling.

| Viewport | Screenshot |
| --- | --- |
| 2560x1440 | [Settings](settings-2560x1440.webp) |
| 1920x1080 | [Settings](settings-1920x1080.webp) |
| 1366x768 | [Settings](settings-1366x768.webp) |
| 1280x720 | [Settings](settings-1280x720.webp) |
| 1280x600 | [Settings](settings-1280x600.webp) |
| 768x1024 | [Settings](settings-768x1024.webp) |
| 390x844 | [Settings](settings-390x844.webp) |


## Changed files

- Added `preferences-model.js`, `player-settings.js`, `audio-feedback-model.js` and `audio-feedback.js`.
- Extended `mining-feedback.js` and `factory-feedback.js` presentation hooks; gameplay code is unchanged.
- Updated `index.html` and `compact-ui.css` for Settings and effective motion styles.
- Added `docs/tests/player-settings.test.cjs`; extended `docs/tests/browser-smoke.cjs` and package test scripts.
- Updated the roadmap, Game Bible and GAME24/GAME25 API notes; this directory contains seven reviewed Chromium screenshots.
