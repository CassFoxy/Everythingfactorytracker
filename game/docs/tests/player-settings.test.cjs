"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const P = require("../../preferences-model.js"),
  A = require("../../audio-feedback-model.js");
test("GAME26 defaults are silent and loading does not write", () => {
  let writes = 0;
  const store = P.createStore({ getItem: () => null, setItem: () => writes++ });
  assert.equal(store.get().soundEnabled, false);
  assert.equal(writes, 0);
  assert.equal(P.effective(store.get(), true), "reduced");
});
for (const value of [
  null,
  {},
  { ...P.defaults(), volume: NaN },
  { ...P.defaults(), volume: 2 },
  { ...P.defaults(), version: 2 },
  { ...P.defaults(), soundEnabled: 1 },
  { ...P.defaults(), animation: "fast" },
  { ...P.defaults(), extra: true },
]) {
  test(
    "GAME26 malformed preferences fall back without gameplay recovery " +
      JSON.stringify(value),
    () => {
      assert.equal(P.validate(value), false);
      const store = P.createStore({
        getItem: () => JSON.stringify(value),
        setItem: () => assert.fail(),
      });
      assert.deepEqual(store.get(), P.defaults());
      assert.match(store.status(), /defaults/);
    },
  );
}
test("GAME26 preferences persist independently and reset deliberately", () => {
  const data = new Map([["ef_incremental", "untouched"]]);
  const storage = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
  };
  const store = P.createStore(storage);
  store.set({ ...store.get(), volume: 0.7, animation: "off" });
  assert.equal(P.createStore(storage).get().volume, 0.7);
  store.set(P.defaults());
  assert.deepEqual(store.get(), P.defaults());
  assert.equal(data.get("ef_incremental"), "untouched");
});
test("GAME26 blocked preferences apply for current visit", () => {
  const store = P.createStore({
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  });
  assert.equal(store.set({ ...store.get(), animation: "off" }), true);
  assert.equal(store.get().animation, "off");
  assert.match(store.status(), /visit only/);
  assert.equal(store.set({}), false);
});
for (const mode of ["standard", "reduced", "off"])
  test("GAME26 effective mode " + mode, () => {
    assert.equal(
      P.effective({ ...P.defaults(), animation: mode }, false),
      mode,
    );
    assert.equal(
      P.effective({ ...P.defaults(), animation: mode }, true),
      mode === "standard" ? "reduced" : mode,
    );
  });
function harness() {
  let pref = P.defaults(),
    hidden = false,
    time = 0,
    created = 0;
  const nodes = [],
    params = [];
  const param = () => ({
    setValueAtTime(v) {
      params.push(v);
    },
    linearRampToValueAtTime(v) {
      params.push(v);
    },
    exponentialRampToValueAtTime() {},
  });
  const context = {
    state: "running",
    currentTime: 0,
    destination: {},
    resume() {
      this.state = "running";
      return Promise.resolve();
    },
    suspend() {
      this.state = "suspended";
      return Promise.resolve();
    },
    close() {
      this.state = "closed";
      return Promise.resolve();
    },
    createGain() {
      return { gain: param(), connect() {}, disconnect() {} };
    },
    createOscillator() {
      const n = {
        frequency: param(),
        connect() {},
        disconnect() {},
        start() {},
        stop() {},
      };
      nodes.push(n);
      return n;
    },
  };
  const audio = A.create({
    makeContext: () => {
      created++;
      return context;
    },
    preferences: () => pref,
    hidden: () => hidden,
    now: () => time,
  });
  return {
    audio,
    nodes,
    params,
    context,
    created: () => created,
    enable: () => {
      pref.soundEnabled = true;
    },
    volume: (v) => {
      pref.volume = v;
    },
    hide: (v) => {
      hidden = v;
    },
    tick: () => {
      time += 1000;
    },
  };
}
test("GAME26 no autoplay, explicit activation, bounded conservative volume", () => {
  const h = harness();
  assert.equal(h.audio.activate(), false);
  assert.equal(h.created(), 0);
  h.enable();
  assert.equal(h.audio.play("mine"), false);
  h.audio.activate();
  assert.equal(h.audio.play("mine"), true);
  assert.ok(h.params.includes(0.015));
  h.volume(0);
  h.tick();
  assert.equal(h.audio.play("mine"), false);
});
test("GAME26 repeated mining throttles, priorities suppress routine cues and voices stay bounded", () => {
  const h = harness();
  h.enable();
  h.audio.activate();
  assert.equal(h.audio.play("mine"), true);
  assert.equal(h.audio.play("mine"), false);
  assert.equal(h.audio.play("achievement"), true);
  assert.equal(h.audio.play("output"), false);
  assert.equal(h.audio.play("rebirth"), true);
  assert.equal(h.audio.snapshot().active, 2);
  for (let i = 0; i < 1000; i++) {
    h.tick();
    h.audio.play("mine");
  }
  assert.ok(h.audio.snapshot().active <= 2);
  assert.ok(h.audio.snapshot().groups <= 4);
  h.audio.stop();
  assert.equal(h.audio.snapshot().active, 0);
});
test("GAME26 ended voices, hidden tabs and shutdown clean up without backlog", () => {
  const h = harness();
  h.enable();
  h.audio.activate();
  h.audio.play("mine");
  h.nodes[0].onended();
  assert.equal(h.audio.snapshot().active, 0);
  h.tick();
  h.audio.play("output");
  h.hide(true);
  h.audio.suspend();
  assert.equal(h.audio.play("rebirth"), false);
  assert.equal(h.audio.snapshot().active, 0);
  h.hide(false);
  assert.equal(h.audio.play("output"), false);
  h.audio.close();
  assert.equal(h.context.state, "closed");
  assert.equal(h.audio.activate(), true);
  assert.equal(h.created(), 2); // A later user gesture can resume after a cached-page return.
  h.audio.close();
});
test("GAME26 unsupported and throwing audio implementations are harmless", () => {
  for (const makeContext of [
    () => null,
    () => {
      throw Error();
    },
  ]) {
    const audio = A.create({
      makeContext,
      preferences: () => ({ ...P.defaults(), soundEnabled: true }),
    });
    assert.equal(audio.activate(), false);
    assert.equal(audio.play("mine"), false);
    audio.close();
  }
});
