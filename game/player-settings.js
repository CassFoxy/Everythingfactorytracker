/* GAME26: preferences never enter the authoritative gameplay save. */
(() => {
  "use strict";
  const storage = {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
  };
  const store = PreferencesModel.createStore(storage),
    motion = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (id) => document.getElementById(id);
  let returnFocus = null;
  function effective() {
    return PreferencesModel.effective(store.get(), motion.matches);
  }
  function apply() {
    document.documentElement.dataset.feedback = effective();
    document.documentElement.dataset.celebrations = String(
      store.get().celebrations,
    );
    window.dispatchEvent(new Event("tefi-preferences"));
    render();
  }
  function render() {
    if (!$("settingsModal")) return;
    const pref = store.get();
    $("settingsSound").checked = pref.soundEnabled;
    $("settingsVolume").value = String(Math.round(pref.volume * 100));
    $("settingsVolumeValue").textContent = Math.round(pref.volume * 100) + "%";
    $("settingsAnimation").value = pref.animation;
    $("settingsParticles").checked = pref.particles;
    $("settingsCelebrations").checked = pref.celebrations;
    $("settingsPreview").disabled = !pref.soundEnabled;
    $("settingsMotionStatus").textContent =
      "Effective feedback: " +
      effective() +
      (motion.matches
        ? ". Your system reduced-motion preference takes priority over Standard."
        : ". Status, progress and notifications always remain available.");
    $("settingsStorageStatus").textContent = store.status();
  }
  function set(patch) {
    if (!store.set({ ...store.get(), ...patch })) return false;
    apply();
    return true;
  }
  function close() {
    $("settingsModal").style.display = "none";
    if (returnFocus?.isConnected && !returnFocus.closest("[inert]"))
      returnFocus.focus();
    returnFocus = null;
  }
  function open() {
    if (
      $("gameRoot").inert ||
      [...document.querySelectorAll('.modal,[role="dialog"]')].some(
        (n) => !n.hidden && getComputedStyle(n).display !== "none",
      )
    )
      return;
    returnFocus = document.activeElement;
    render();
    $("settingsModal").style.display = "flex";
    $("settingsClose").focus();
  }
  function start() {
    if (store.get().soundEnabled)
      $("settingsAudioStatus").textContent =
        "Sound is enabled. Playback becomes available after a user interaction in this visit.";
    $("settingsButton").addEventListener("click", open);
    $("settingsClose").addEventListener("click", close);
    $("settingsSound").addEventListener("change", (event) => {
      set({ soundEnabled: event.target.checked });
      if (event.target.checked) globalThis.TEFIAudio?.activate();
    });
    $("settingsVolume").addEventListener("input", (event) =>
      set({ volume: Number(event.target.value) / 100 }),
    );
    $("settingsAnimation").addEventListener("change", (event) =>
      set({ animation: event.target.value }),
    );
    $("settingsParticles").addEventListener("change", (event) =>
      set({ particles: event.target.checked }),
    );
    $("settingsCelebrations").addEventListener("change", (event) =>
      set({ celebrations: event.target.checked }),
    );
    $("settingsDefaults").addEventListener("click", () => {
      store.set(PreferencesModel.defaults());
      apply();
    });
    $("settingsPreview").addEventListener("click", () =>
      globalThis.TEFIAudio?.preview(),
    );
    $("settingsModal").addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
      if (event.key !== "Tab") return;
      const controls = [
        ...$("settingsModal").querySelectorAll(
          "button:not(:disabled),input,select",
        ),
      ];
      const first = controls[0],
        last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    const observer = new MutationObserver(() => {
      if ($("gameRoot").inert && $("settingsModal").style.display !== "none")
        close();
    });
    observer.observe($("gameRoot"), {
      attributes: true,
      attributeFilter: ["inert"],
    });
    window.addEventListener("pagehide", () => observer.disconnect(), {
      once: true,
    });
    apply();
  }
  motion.addEventListener("change", apply);
  globalThis.TEFISettings = Object.freeze({
    get: store.get,
    effective,
    set,
    open,
    close,
  });
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
