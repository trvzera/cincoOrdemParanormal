const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const source = ["shared/preferences","rules/regras-criacao"]
  .map(file => readFileSync(require.resolve("../frontend/js/" + file + ".js"),"utf8")).join("\n");
const rules = runInNewContext(source + "\n({ initialNex, origins, originBenefits, canAdjust, remainingPoints, agentClasses, abilitySummaries, initialResources, trainingPlan })");

test("agentes iniciam com NEX 5 e quatro pontos livres", () => {
  assert.equal(rules.initialNex, 5);
  assert.equal(rules.remainingPoints({ AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 }), 4);
});

test("zerar um atributo devolve um ponto e impede outro zero", () => {
  const values = { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 };
  assert.ok(rules.canAdjust(values, "FOR", -1));
  values.FOR = 0;
  assert.equal(rules.remainingPoints(values), 5);
  assert.ok(!rules.canAdjust(values, "AGI", -1));
  assert.ok(!rules.canAdjust(values, "FOR", -1));
  values.FOR = 1;
  assert.ok(rules.canAdjust(values, "AGI", -1));
});

test("limite inicial de três e bloqueio ao esgotar os pontos", () => {
  const values = { AGI: 3, FOR: 0, INT: 3, PRE: 1, VIG: 1 };
  assert.ok(!rules.canAdjust(values, "AGI", 1));
  assert.ok(rules.canAdjust(values, "VIG", 1));
  values.VIG++;
  assert.equal(rules.remainingPoints(values), 0);
  for (const name in values) assert.ok(!rules.canAdjust(values, name, 1));
});

test("as 33 origens dão duas perícias distintas e uma habilidade", () => {
  assert.equal(new Set(rules.origins.map(({ name }) => name)).size, 33);
  for (const { name } of rules.origins) {
    const chosen = name === "Amnésico" ? ["Crime", "Medicina"] : [];
    const { trainedSkills, abilities } = rules.originBenefits(name, chosen, "");
    assert.equal(new Set(trainedSkills).size, 2, name);
    assert.equal(abilities.length, 1, name);
  }
});

test("trocar para uma origem do livro substitui as escolhas anteriores", () => {
  const { trainedSkills, abilities } = rules.originBenefits("Investigador", ["Luta", "Crime"], "Outro poder");
  assert.deepEqual([...trainedSkills], ["Investigação", "Percepção"]);
  assert.deepEqual([...abilities], ["Faro para Pistas"]);
});

test("as três classes e as 33 origens têm descrições das habilidades iniciais", () => {
  assert.equal(rules.agentClasses.length, 3);
  const names = [...rules.agentClasses.flatMap((item) => item.abilities), ...rules.origins.map((item) => item.ability)];
  assert.equal(new Set(names).size, 37);
  for (const name of names) assert.ok(rules.abilitySummaries[name]?.length, name);
});

test("PV, PE e Sanidade usam os atributos e os benefícios permanentes da origem", () => {
  const [combatente, especialista, ocultista] = rules.agentClasses;
  const stats = { Vigor: 0, Presença: 3 };
  const totals = (type, origin) => ({ ...rules.initialResources(type, stats, origin) });
  assert.deepEqual(totals(combatente, "Desgarrado"), { PV: 21, PE: 5, SAN: 12 });
  assert.deepEqual(totals(especialista, "Universitário"), { PV: 16, PE: 7, SAN: 16 });
  assert.deepEqual(totals(ocultista, "Vítima"), { PV: 12, PE: 7, SAN: 21 });
  assert.equal(totals(ocultista, "Cultista Arrependido").SAN, 10);
});

test("a classe concede perícias fixas e libera uma escolha por repetição", () => {
  const [combatente, especialista, ocultista] = rules.agentClasses;
  const origin = ["Ocultismo", "Religião"];
  const plan = rules.trainingPlan(ocultista, 2, origin);
  assert.deepEqual([...plan.fixed], ["Ocultismo", "Religião", "Vontade"]);
  assert.equal(plan.free, 6);
  assert.equal(rules.trainingPlan(especialista, 3, origin).free, 10);
  const combat = rules.trainingPlan(combatente, 0, origin);
  assert.equal(combat.free, 1);
  assert.deepEqual(Array.from(combat.choices, (group) => [...group]), [["Luta", "Pontaria"], ["Fortitude", "Reflexos"]]);
});

test("as tabelas de progressão cobrem NEX 5% a 99% com os marcos de cada classe", () => {
  const text = readFileSync(require.resolve("../frontend/js/rules/progressao.js"), "utf8");
  const table = runInNewContext(text + "\nprogression");
  for (const { name } of rules.agentClasses) {
    const rows = table(name);
    assert.equal(rows.length, 20);
    rows.forEach(({ nex, limit, feature }, index) => {
      assert.equal(nex, Math.min(99, 5 * (index + 1)));
      assert.equal(limit, index + 1);
      assert.ok(feature, name + " " + nex);
    });
  }
  assert.match(table("Especialista")[7].feature, /veterano/);
  assert.match(table("Especialista")[14].feature, /expert/);
  assert.match(table("Combatente")[16].feature, /\+20/);
  assert.match(table("Ocultista")[16].feature, /4º círculo/);
});
