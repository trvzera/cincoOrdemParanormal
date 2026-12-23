const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const code = ["shared/preferences", "sheet/sons"]
  .map(file => readFileSync(require.resolve("../frontend/js/" + file + ".js"),"utf8")).join("\n");

function setup() {
  const timers = new Set();
  const played = [];
  const loaded = [];
  let ready;
  let storedVolume = null;
  class Audio {
    constructor(src) { this.name = src.split("/").pop(); loaded.push(this.name); }
    play() {
      this.paused = false;
      played.push(this);
      return ready;
    }
    pause() { this.paused = true; }
  }
  const play = runInNewContext(code + "\nplayRollSounds", {
    Audio, Math: { random: () => 0, floor: Math.floor },
    window: { addEventListener() {} },
    localStorage: { getItem() { return storedVolume; } },
    setTimeout(fn, delay) {
      assert.equal(delay, 120);
      timers.add(fn);
      return fn;
    },
    clearTimeout(fn) { timers.delete(fn); },
  });
  return {
    play, played, loaded, timers,
    loading(promise) { ready = promise; },
    volume(value) { storedVolume = String(value); },
    tick() {
      for (const fn of timers) fn();
      timers.clear();
    },
  };
}

test("dados, críticos e falhas alternam mesmo quando o sorteio sempre dá o mesmo número", async () => {
  const bank = setup();
  for (const face of [20, 1, 12, 20, 1]) {
    await bank.play(face);
    bank.tick();
  }
  assert.deepEqual(bank.played.map((audio) => audio.name), [
    "dados-1.mp3", "critico-1.mp3", "dados-2.mp3", "falha-1.mp3", "dados-1.mp3",
    "dados-2.mp3", "critico-2.mp3", "dados-1.mp3", "falha-2.mp3",
  ]);
});

test("rolar de novo pausa os dois sons e cancela o próximo efeito pendente", async () => {
  const bank = setup();
  await bank.play(20);
  bank.tick();
  await bank.play(1);
  assert.ok(bank.played[0].paused && bank.played[1].paused);
  assert.equal(bank.timers.size, 1);
  await bank.play(10);
  assert.equal(bank.timers.size, 0);
  bank.tick();
  assert.equal(bank.played.length, 4);
  assert.equal(bank.played.at(-1).paused, false);
});

test("um play atrasado não dispara o resultado de uma rolagem já cancelada", async () => {
  const bank = setup();
  let finish;
  bank.loading(new Promise((resolve) => { finish = resolve; }));
  const previous = bank.play(20);
  bank.loading(undefined);
  await bank.play(12);
  finish();
  await previous;
  bank.tick();
  assert.equal(bank.played.length, 2);
  assert.ok(bank.played[0].paused);
});

test("volume ajusta os dados e o som do resultado, e zero silencia os dois", async () => {
  const bank = setup();
  bank.volume(50);
  await bank.play(20);
  bank.tick();
  assert.deepEqual(bank.played.map(audio => audio.volume),[0.5,0.19]);
  bank.volume(0);
  await bank.play(1);
  bank.tick();
  assert.equal(bank.played.length,2);
  assert.ok(bank.played.every(audio => audio.paused));
});

test("carrega só os sons sorteados, sob demanda, e reaproveita os já tocados", async () => {
  const bank = setup();
  assert.deepEqual(bank.loaded, []);
  bank.volume(0);
  await bank.play(20);
  assert.deepEqual(bank.loaded, []);
  bank.volume(100);
  await bank.play(10);
  assert.deepEqual(bank.loaded, ["dados-1.mp3"]);
  await bank.play(20);
  bank.tick();
  await bank.play(10);
  assert.deepEqual(bank.loaded, ["dados-1.mp3", "dados-2.mp3", "critico-1.mp3"]);
});
