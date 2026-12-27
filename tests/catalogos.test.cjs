const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const source = ["habilidades", "modificacoes", "rituais", "calculos"]
  .map((name) => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"), "utf8"))
  .join("\n");
const { abilityCatalog, ritualCatalog, ritualDifficulty, resolveRitual, savedRitual } =
  runInNewContext(source + "\n({ abilityCatalog, ritualCatalog, ritualDifficulty, resolveRitual, savedRitual })");

test("poderes repetidos mantêm sua classe e cada trilha tem quatro marcos", () => {
  assert.equal(new Set(abilityCatalog.map((entry) => entry.id)).size, abilityCatalog.length);
  const shared = abilityCatalog.filter((entry) => entry.name === "Treinamento em Perícia");
  assert.equal(shared.length, 3);
  for (const [group, powerCount] of [["Combatente", 19], ["Especialista", 15], ["Ocultista", 16]]) {
    const powers = abilityCatalog.filter((entry) => entry.group === group && entry.category.startsWith("Poderes"));
    const trails = abilityCatalog.filter((entry) => entry.group === group && entry.nex);
    assert.equal(powers.length, powerCount);
    assert.equal(new Set(trails.map((entry) => entry.category)).size, 5);
    for (const nex of [10, 40, 65, 99]) assert.equal(trails.filter((entry) => entry.nex === nex).length, 5);
  }
});

test("o catálogo mostra uma entrada de Varia e preserva versões já aprendidas", () => {
  assert.equal(new Set(ritualCatalog.map((entry) => entry.id)).size, ritualCatalog.length);
  assert.deepEqual([1, 2, 3, 4].map((circle) => ritualCatalog.filter((entry) => entry.circle === circle).length), [26, 22, 18, 17]);
  assert.equal(ritualCatalog.filter((entry) => entry.element === "Medo" && entry.circle === 4).length, 5);
  assert.equal(ritualCatalog.filter((entry) => entry.variable && entry.circle === 1).length, 1);
  const curse = ritualCatalog.find((entry) => entry.variable);
  for (const element of ["Sangue", "Conhecimento", "Morte", "Energia"]) {
    const resolved = resolveRitual(curse, element);
    assert.equal(resolved.id, element + "/Amaldiçoar Arma");
    assert.equal(savedRitual(resolved.id).element, element);
    assert.equal(savedRitual("Amaldiçoar Arma · " + element).element, element);
  }
  assert.equal(resolveRitual(curse, ""), null);
  assert.equal(resolveRitual(curse, "Medo"), null);
  assert.equal(curse.element, "Varia");
});

test("a DT usa Presença e o limite base de PE, inclusive em NEX 99%", () => {
  assert.equal(ritualDifficulty({ nex: 5, attributes: { Presença: 3 }, origin: "Universitário" }), 14);
  assert.equal(ritualDifficulty({ nex: 99, attributes: { Presença: 5 } }), 35);
});
