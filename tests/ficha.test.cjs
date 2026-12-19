const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const source = ["regras-criacao", "calculos", "modificacoes", "pericias"]
  .map((name) => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"), "utf8"))
  .join("\n");
const rules = runInNewContext(source + "\n({ rollD20, skillModifiers, skillData, skills, attributeCodes, localSheetStats, adjustResources, stepResource })");

test("alterar NEX ou atributos preserva gastos, limita perdas a zero e mantém recursos intactos cheios", () => {
  const old = { PV: 21, SAN: 12, PE: 5 };
  const current = { PV: 18, SAN: 4 };
  const increased = rules.adjustResources(old, current, { PV: 26, SAN: 15, PE: 10 });
  assert.deepEqual({ ...increased }, { PV: 23, SAN: 7, PE: 10 });
  const decreased = rules.adjustResources(old, current, { PV: 20, SAN: 6, PE: 3 });
  assert.deepEqual({ ...decreased }, { PV: 17, SAN: 0, PE: 3 });
});

test("a recuperação para no máximo e os pontos extras podem ser somados a partir dele", () => {
  assert.equal(rules.stepResource(22, 25, 5), 25);
  assert.equal(rules.stepResource(25, 25, 5), 30);
  assert.equal(rules.stepResource(30, 25, 1), 31);
  assert.equal(rules.stepResource(31, 25, -5), 26);
  assert.equal(rules.stepResource(3, 25, -5), 0);
  const rebased = rules.adjustResources({ PV: 25 }, { PV: 30 }, { PV: 28 });
  assert.equal(rebased.PV, 33);
});

test("rola um d20 por ponto de atributo e soma o bônus só ao maior", () => {
  const samples = [0.2, 0.9999, 0];
  const result = rules.rollD20(3, 7, () => samples.shift());
  assert.deepEqual([...result.dice], [5, 20, 1]);
  assert.equal(result.kept, 20);
  assert.equal(result.total, 27);
});

test("atributo zero escolhe o menor de dois d20, mesmo com bônus negativo", () => {
  const samples = [0.99, 0.1];
  const result = rules.rollD20(0, -5, () => samples.shift());
  assert.deepEqual([...result.dice], [20, 3]);
  assert.equal(result.kept, 3);
  assert.equal(result.total, -2);
});

test("todas as perícias têm um atributo válido e uma descrição", () => {
  assert.equal(rules.skills.length, 28);
  for (const name of rules.skills) {
    const [code, description] = rules.skillData[name];
    assert.ok(rules.attributeCodes[code], name);
    assert.ok(description.length, name);
  }
});

test("graus, bônus extras, especialização de Profissão e penalidades de carga", () => {
  const agent = {
    trainedSkills: ["Profissão (cozinheiro)", "Fortitude"], armor: "heavy",
    ranks: { Crime: 15, Reflexos: 10 }, bonuses: { Crime: 3, Fortitude: -1 },
  };
  assert.equal(rules.skillModifiers(agent, "Profissão").rank, 5);
  assert.equal(rules.skillModifiers(agent, "Reflexos", true).total, 10);
  assert.equal(rules.skillModifiers(agent, "Fortitude", true).total, 4);
  assert.equal(rules.skillModifiers(agent, "Crime", false).total, 13);
  assert.equal(rules.skillModifiers(agent, "Crime", true).total, 8);
  assert.equal(rules.skillModifiers(agent, "Tática").rank, 0);
});

test("proteções acumulam com escudo, afetam carga e respeitam a capacidade máxima", () => {
  const agent = { attributes: { Força: 1, Agilidade: 2, Vigor: 1, Presença: 2 },
    className: "Combatente", nex: 10, origin: "Policial", armor: "light", shield: true };
  assert.equal(rules.localSheetStats({ ...agent, load: 1 }).defense, 21);
  assert.equal(rules.localSheetStats({ ...agent, load: 2 }).defense, 16);
  assert.throws(() => rules.localSheetStats({ ...agent, load: 7 }), /carga/);
});

test("Transcender só troca o ganho de SAN do avanço correspondente e respeita a redução de NEX", () => {
  const cost = runInNewContext(source + "\ntranscendenceCost");
  const agent = { className: "Ocultista", nex: 30, addedAbilities: [
    { name: "Transcender", learnedNex: 15 }, { name: "Transcender", learnedNex: 30 },
    { name: "Transcender", homebrew: true },
  ] };
  assert.equal(cost(agent), 10);
  assert.equal(cost({ ...agent, nex: 20 }), 5);
  assert.equal(cost({ ...agent, nex: 10 }), 0);
  assert.equal(cost({ ...agent, className: "Combatente", origin: "Vítima" }), 8);
});

test("ajustes de PV e SAN acompanham o NEX e o custo de Transcender sem alterar PE", async () => {
  const calculate = runInNewContext(source + "\ncalculateSheet", {
    document:{querySelector:() => ({content:""})},
  });
  const agent = {className:"Combatente",origin:"Investigador",nex:5,
    attributes:{Força:2, Agilidade:1, Vigor:2, Presença:2, Intelecto:2},
    resourceAdjustments:{PV:7,SAN:-2}};
  const low = await calculate(agent,0,"sheet");
  assert.deepEqual({...low.resources},{PV:29,SAN:10,PE:4});
  const high = await calculate({...agent,nex:15,addedAbilities:[{name:"Transcender",learnedNex:15}]},0,"sheet");
  assert.deepEqual({...high.resources},{PV:41,SAN:13,PE:12});
  assert.equal(high.baseResources.SAN,15);
});
