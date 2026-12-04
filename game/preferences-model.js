/* Cosmetic browser preferences; deliberately independent of the gameplay save. */
(function (root, factory) {
  const model = factory();
  if (typeof module === "object" && module.exports) module.exports = model;
  else root.PreferencesModel = model;
})(globalThis, () => {
  "use strict";
  const key = "tefi.cosmeticPreferences";
  const defaults = () => ({
    version: 1,
    soundEnabled: false,
    volume: 0.25,
    animation: "standard",
    particles: true,
    celebrations: true,
  });
  function validate(value) {
    const sample = defaults();
    return (
      !!value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      Object.keys(value).length === Object.keys(sample).length &&
      Object.keys(sample).every((k) => Object.hasOwn(value, k)) &&
      value.version === 1 &&
      typeof value.soundEnabled === "boolean" &&
      Number.isFinite(value.volume) &&
      value.volume >= 0 &&
      value.volume <= 1 &&
      ["standard", "reduced", "off"].includes(value.animation) &&
      typeof value.particles === "boolean" &&
      typeof value.celebrations === "boolean"
    );
  }
  function effective(value, reduced) {
    return value.animation === "standard" && reduced
      ? "reduced"
      : value.animation;
  }
  function createStore(storage) {
    let value = defaults(),
      status = "";
    try {
      const raw = storage.getItem(key);
      if (raw !== null) {
        const saved = JSON.parse(raw);
        if (!validate(saved)) throw new Error("Invalid preferences");
        value = saved;
      }
    } catch (_) {
      status =
        "Cosmetic settings could not be loaded; defaults are active. Gameplay saves are unaffected.";
    }
    return {
      get: () => ({ ...value }),
      status: () => status,
      set(next) {
        if (!validate(next)) return false;
        value = { ...next };
        try {
          storage.setItem(key, JSON.stringify(value));
          status = "Settings saved on this browser.";
        } catch (_) {
          status =
            "Applied for this visit only: browser storage is unavailable. Gameplay can continue.";
        }
        return true;
      },
    };
  }
  return Object.freeze({ key, defaults, validate, effective, createStore });
});
