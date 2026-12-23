const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const source = [
  "../frontend/js/shared/agents.js", "../frontend/js/rules/modificacoes.js", "../frontend/js/rules/calculos.js",
  "../frontend/js/rules/condicoes.js", "../frontend/js/rules/dano.js",
].map(path => readFileSync(require.resolve(path), "utf8")).join("\n");
const { damageResistances, previewReceivedDamage, affinityDice } = runInNewContext(
  source + "\n({ damageResistances, previewReceivedDamage, affinityDice })"
);

test("resistência reduz cada dano por tipo e não gera cura", () => {
  const resistances = damageResistances({
    armor: "heavy", damageResistance: { Corte: 1, Fogo: 4 },
    resistances: "Eletricidade 2\nBalístico, corte, impacto e perfuração 2",
  });
  const result = previewReceivedDamage([
    {type:"Corte",value:5}, {type:"Fogo",value:2}, {type:"Eletricidade",value:5},
  ], resistances);
  assert.deepEqual([result.raw,result.final], [12,6]);
  assert.deepEqual(Array.from(result.rows, row => row.reduction), [2,2,2]);
});

test("poder e condição acumulam e o valor manual serve como mínimo", () => {
  const resistances = damageResistances({
    conditions: ["Petrificado"], damageResistance: { Paranormal: 12 },
    addedAbilities: [{ name:"Resistir a <Elemento>", element:"Sangue" }],
  });
  const result = previewReceivedDamage([
    {type:"Sangue",value:15}, {type:"Fogo",value:15},
  ], resistances);
  assert.deepEqual(Array.from(result.rows, row => row.applied), [0,5]);
  assert.equal(previewReceivedDamage([{type:"Corte",value:-1}], resistances), null);
});

test("afinidade muda o número de dados contra efeitos, sem alterar o dano por si só", () => {
  for (const [affinity,oppressor] of [["Morte","Energia"],["Sangue","Morte"],["Energia","Conhecimento"],["Conhecimento","Sangue"]]) {
    const agent = {affinity,nex:50};
    assert.equal(affinityDice(agent,affinity),2);
    assert.equal(affinityDice(agent,oppressor),-2);
    assert.equal(affinityDice(agent,"Medo"),0);
    assert.equal(affinityDice({...agent,nex:45},affinity),0);
    assert.equal(damageResistances(agent).size,0);
    const power = {name:"Resistir a <Elemento>",element:affinity};
    agent.addedAbilities = [power];
    assert.equal(damageResistances(agent).get(affinity),10);
    agent.addedAbilities.push(power);
    assert.equal(damageResistances(agent).get(affinity),20);
    assert.equal(damageResistances({...agent,affinity:oppressor}).get(affinity),10);
  }
});

test("vulnerabilidade dobra apenas os tipos selecionados antes de aplicar RD", () => {
  const resistance = damageResistances({resistances:"RD 3 contra Fogo", damageResistance:{Corte:2}});
  const result = previewReceivedDamage([{type:"Fogo",value:5},{type:"Corte",value:6}], resistance, ["Fogo", "Fogo"]);
  assert.deepEqual([result.raw,result.extra,result.final], [11,5,11]);
  assert.deepEqual(Array.from(result.rows,row => row.vulnerable), [true,false]);
  assert.deepEqual(Array.from(result.rows,row => row.reduction), [3,2]);
});
