const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const rules = runInNewContext(["../shared/preferences","regras-criacao","pericias","treinamento","rituais","habilidades","requisitos","progressao"]
  .map((file) => readFileSync(require.resolve("../frontend/js/rules/" + file + ".js"), "utf8")).join("\n") +
  "\n({abilityCatalog, trackGains, atLevel, levelActions, pendingLevels, progression, ritualIssues, ritualCatalog})");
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

test("um salto até 35% separa o treinamento de poder do avanço de grau de combatente", () => {
  const agent = {
    ...hero, nex: 35, className: "Combatente",
    originSkills: ["Artes", "Enganação"],
    trainedSkills: ["Artes", "Enganação", "Luta", "Fortitude", "Investigação", "Iniciativa", "Percepção"],
    trainingPowers: [15], addedAbilities: [
      { group: "Combatente", learnedNex: 10, nex: 10, name: "A Favorita" },
      { group: "Combatente", learnedNex: 15, category: "Poderes de combatente", name: "Treinamento em Perícia" },
    ],
  };
  const pending = (level) => Array.from(rules.levelActions(agent, level).filter((item) => !item.done), (item) => item.key);
  assert.deepEqual(pending(10), []);
  assert.deepEqual(pending(15), ["training"]);
  agent.ranks = { Atletismo: 5, Crime: 5 };
  assert.deepEqual(pending(15), []);
  assert.deepEqual(pending(20), ["attribute"]);
  assert.deepEqual(pending(25), []);
  assert.deepEqual(pending(30), ["power"]);
  assert.deepEqual(pending(35), ["grades"]);
  Object.assign(agent.ranks, { Artes: 10, Enganação: 10, Luta: 10, Fortitude: 10 });
  assert.deepEqual(pending(35), []);
});

test("retomar Transcender oferece apenas a escolha que ainda falta", () => {
  const agent = { ...hero, nex: 15, className: "Especialista",
    addedAbilities: [{ name: "Transcender", category: "Poderes de especialista", learnedNex: 15, group: "Especialista" }] };
  const pending = () => Array.from(rules.levelActions(agent, 15).filter((item) => !item.done), (item) => item.key);
  assert.deepEqual(pending(), ["paranormal"]);
  agent.addedAbilities.push({ name: "Aprender Ritual", learnedNex: 15, group: "Paranormal" });
  assert.deepEqual(pending(), ["learn"]);
  agent.rituals = [{ name: "Luz", learnedNex: 15, learnedByPower: true }];
  assert.deepEqual(pending(), []);
});

test("as 15 trilhas avançam inclusive em saltos, sem duplicar ao voltar e subir de novo", () => {
  const starters = rules.abilityCatalog.filter(a => a.nex === 10);
  assert.equal(starters.length,15);
  for (const entry of starters) {
    const agent = {...hero, className:entry.group, trainedSkills:["Medicina"], nex:10,
      addedAbilities:[{...entry,learnedNex:10,custom:{name:"Minha escolha"}}]};
    assert.equal(rules.trackGains(agent,10,35).length,0);
    const gained = rules.trackGains(agent,10,99);
    assert.deepEqual(Array.from(gained,a=>a.learnedNex),[40,65,99],entry.category);
    assert.ok(gained.every(a=>a.category===entry.category && a.group===entry.group));
    agent.addedAbilities.push(...gained);
    assert.equal(rules.trackGains(agent,10,99).length,0);
    assert.equal(rules.atLevel(agent,40).addedAbilities.length,2);
    const action = rules.levelActions(agent,65).find(a=>a.key==="track");
    assert.ok(action.done);
    assert.equal(action.label,gained[1].name);
  }
});

test("Versatilidade, trilha indefinida, pré-requisitos e escolhas de rituais", () => {
  const starter = (category, learnedNex) => ({...rules.abilityCatalog.find(a=>a.category===category && a.nex===10),learnedNex});
  const agent = {...hero, nex:50, addedAbilities:[starter("Conduíte",50),starter("Graduado",10)]};
  assert.equal(rules.trackGains(hero,5,99).length,0);
  assert.equal(rules.trackGains({...agent,addedAbilities:agent.addedAbilities.slice(0,1)},50,99).length,0);
  const gained = rules.trackGains(agent,10,99);
  assert.ok(gained.every(a=>a.category==="Graduado"));
  agent.addedAbilities.push(...gained);
  assert.ok(rules.levelActions(agent,40).some(a=>a.key==="book" && !a.done));
  assert.ok(rules.levelActions(agent,99).some(a=>a.key==="fear" && !a.done));
  assert.equal(rules.trackGains({...hero,className:"Especialista",addedAbilities:[starter("Médico de Campo",10)]},10,99).length,0);
});
