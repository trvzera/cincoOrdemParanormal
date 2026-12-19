const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const source = [
  "../frontend/js/shared/agents.js", "../frontend/js/rules/modificacoes.js", "../frontend/js/rules/calculos.js",
  "../frontend/js/rules/condicoes.js", "../frontend/js/rules/dano.js",
].map(path => readFileSync(require.resolve(path), "utf8")).join("\n");
const { damageResistances, previewReceivedDamage } = runInNewContext(
  source + "\n({ damageResistances, previewReceivedDamage })"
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
