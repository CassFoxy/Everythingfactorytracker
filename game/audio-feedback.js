/* Optional procedural audio, activated only by a user gesture in this visit. */
(() => {
  "use strict";
  function blocked(preview = false) {
    return (
      document.hidden ||
      !!document.querySelector("#gameRoot[inert]") ||
      [...document.querySelectorAll('.modal,[role="dialog"]')].some(
        (n) =>
          !(preview && n.id === "settingsModal") &&
          !n.hidden &&
          getComputedStyle(n).display !== "none",
      )
    );
  }
  const audio = AudioFeedbackModel.create({
    preferences: () => TEFISettings.get(),
    hidden: () => document.hidden,
    makeContext: () => {
      const Constructor = window.AudioContext || window.webkitAudioContext;
      return Constructor ? new Constructor() : null;
    },
  });
  function status(text) {
    const node = document.getElementById("settingsAudioStatus");
    if (node && node.textContent !== text) node.textContent = text;
  }
  function activate() {
    const ok = audio.activate();
    if (audio.snapshot().unavailable)
      status(
        "Audio is unavailable in this browser. Gameplay continues silently.",
      );
    else if (ok)
      status("Sound enabled. Use Preview sound to test the current volume.");
    return ok;
  }
  function play(name) {
    if (!blocked()) return audio.play(name);
    return false;
  }
  function gesture(event) {
    if (event.isTrusted && !document.hidden && TEFISettings.get().soundEnabled)
      activate();
  }
  document.addEventListener("pointerdown", gesture, { passive: true });
  document.addEventListener("keydown", gesture);
  window.addEventListener("tefi-preferences", () => {
    audio.stop();
    if (!TEFISettings.get().soundEnabled) {
      audio.suspend();
      status("Sound effects are off.");
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) audio.suspend();
  });
  const observer = new MutationObserver(() => {
    if (blocked(true)) audio.stop();
  });
  observer.observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden", "inert", "style"],
  });
  window.addEventListener(
    "pagehide",
    () => {
      audio.close();
      observer.disconnect();
    },
    { once: true },
  );
  globalThis.TEFIAudio = Object.freeze({
    activate,
    play,
    preview() {
      if (!blocked(true) && activate()) audio.play("preview");
    },
    stop: audio.stop,
    snapshot: audio.snapshot,
  });
})();
