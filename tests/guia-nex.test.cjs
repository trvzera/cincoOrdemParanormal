const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const rules = runInNewContext(["regras-criacao","pericias","treinamento","rituais","habilidades","requisitos","progressao"]
  .map((file) => readFileSync(require.resolve("../frontend/js/rules/" + file + ".js"), "utf8")).join("\n") +
  "\n({atLevel, levelActions, pendingLevels, progression, ritualIssues, ritualCatalog})");
const hero = { nex: 5, className: "Ocultista", attributes: { Intelecto: 2, Força: 2, Agilidade: 2, Vigor: 2, Presença: 1 } };
test("avanços unem filas, preservam etapas antigas e respeitam o teto de 99%", () => {
  const levels = rules.pendingLevels(hero,99);
  assert.equal(levels.length,19);
  assert.deepEqual(Array.from(levels.slice(-3)),[90,95,99]);
  assert.deepEqual(Array.from(rules.pendingLevels({ ...hero,nex:20,pendingNex:[15,20] },30)),[15,20,25,30]);
  assert.deepEqual(Array.from(rules.pendingLevels({ ...hero,nex:20,pendingNex:[15,20] },15)),[15]);
});
test("cada avanço de ocultista inclui um ritual e usa os pré-requisitos do nível em revisão", () => {
  for (const nex of rules.pendingLevels(hero,99)) {
    assert.ok(rules.levelActions(hero,nex).some((step) => step.key === "ritual"));
  }
  const before = rules.atLevel({ ...hero, nex:55, addedAbilities:[{name:"Saber Ampliado",learnedNex:50}] },15);
  assert.equal(before.addedAbilities.length,0);
  assert.ok(rules.ritualIssues(before,rules.ritualCatalog.find((item) => item.circle === 2)).length);
});
test("não duplica aumentos de atributo e distingue versatilidade do poder de classe", () => {
  const character = { ...hero, className:"Combatente", guideDone:["20/attribute"] };
  assert.equal(rules.levelActions(character,20)[0].done,true);
  assert.deepEqual(Array.from(rules.levelActions(character,50), (step) => step.key),["attribute","power"]);
  assert.equal(rules.levelActions(character,25).length,0);
});
