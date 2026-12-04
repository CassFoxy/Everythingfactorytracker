/* Original oscillator cues and bounded playback policy. No game state or RNG. */
(function (root, factory) {
  const model = factory();
  if (typeof module === "object" && module.exports) module.exports = model;
  else root.AudioFeedbackModel = model;
})(globalThis, () => {
  "use strict";
  const cues = Object.freeze({
    mine: [180, 95, 0.07, 0, "mining", 120],
    rare: [660, 990, 0.12, 1, "mining", 120],
    ignition: [110, 220, 0.16, 1, "machine", 900],
    output: [330, 440, 0.1, 0, "machine", 900],
    level: [440, 660, 0.22, 2, "progression", 800],
    milestone: [520, 780, 0.28, 3, "progression", 800],
    achievement: [660, 990, 0.3, 4, "progression", 800],
    rebirth: [440, 880, 0.38, 5, "progression", 800],
    preview: [440, 660, 0.2, 5, "preview", 250],
  });
  function create({
    makeContext,
    preferences,
    hidden = () => false,
    now = () => performance.now(),
  }) {
    let context = null,
      activated = false,
      unavailable = false;
    const voices = new Set(),
      last = new Map();
    function remove(voice) {
      voices.delete(voice);
      try {
        voice.osc.disconnect();
        voice.gain.disconnect();
      } catch (_) {}
    }
    function stopVoice(voice) {
      try {
        voice.osc.stop();
      } catch (_) {}
      remove(voice);
    }
    function stop() {
      for (const voice of [...voices]) stopVoice(voice);
    }
    function suspend() {
      stop();
      try {
        context?.suspend()?.catch(() => {});
      } catch (_) {}
    }
    function activate() {
      if (!preferences().soundEnabled || hidden() || unavailable) return false;
      try {
        context ||= makeContext();
        if (!context) throw new Error("Audio unavailable");
        activated = true;
        context.resume()?.catch(() => {});
        return true;
      } catch (_) {
        unavailable = true;
        activated = false;
        return false;
      }
    }
    function play(name) {
      const cue = cues[name],
        pref = preferences();
      if (
        !cue ||
        !activated ||
        !context ||
        context.state !== "running" ||
        !pref.soundEnabled ||
        pref.volume === 0 ||
        hidden()
      )
        return false;
      const [from, to, duration, priority, group, delay] = cue,
        time = now();
      const previous = last.get(group);
      if (
        previous &&
        time - previous.time < delay &&
        priority <= previous.priority
      )
        return false;
      if ([...voices].some((v) => v.priority > priority)) return false;
      if (voices.size >= 2) {
        const weakest = [...voices].sort((a, b) => a.priority - b.priority)[0];
        if (weakest.priority >= priority) return false;
        stopVoice(weakest);
      }
      let voice;
      try {
        const osc = context.createOscillator(),
          gain = context.createGain(),
          start = context.currentTime;
        voice = { osc, gain, priority };
        voices.add(voice);
        osc.type = "sine";
        osc.frequency.setValueAtTime(from, start);
        osc.frequency.exponentialRampToValueAtTime(to, start + duration);
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(pref.volume * 0.06, start + 0.008);
        gain.gain.linearRampToValueAtTime(0, start + duration);
        osc.connect(gain);
        gain.connect(context.destination);
        osc.onended = () => remove(voice);
        osc.start(start);
        osc.stop(start + duration + 0.01);
        last.set(group, { time, priority });
        return true;
      } catch (_) {
        if (voice) stopVoice(voice);
        return false;
      }
    }
    return Object.freeze({
      activate,
      play,
      stop,
      suspend,
      close() {
        suspend();
        activated = false;
        try {
          context?.close()?.catch(() => {});
        } catch (_) {}
        context = null;
      },
      snapshot: () => ({
        active: voices.size,
        activated,
        unavailable,
        groups: last.size,
      }),
    });
  }
  return Object.freeze({ create });
});
