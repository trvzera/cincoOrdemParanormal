const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const source = ["regras-criacao", "habilidades", "rituais", "descricoes", "entradas"]
  .map((name) => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"), "utf8"))
  .join("\n");
const { cardData, ownedEntries, ritualCatalog, abilityCatalog } = runInNewContext(source +
  "\n({cardData, ownedEntries, ritualCatalog, abilityCatalog})");

test("ficha ordena pelo nome visível sem alterar o índice de remoção ou a referência de regra", () => {
  const items = ["Morte/Decadência", "Sangue/Amaldiçoar Arma", "Morte/Cicatrização"];
  const rows = ownedEntries({ rituals: items }, true);
  assert.deepEqual(Array.from(rows, (row) => row.index), [2, 0, 1]);
  assert.equal(rows[0].data.cost, "1");
  assert.equal(rows[2].data.element, "Sangue");
  assert.equal(items[0], "Morte/Decadência");
});

test("todos os rituais têm dados de execução, alcance, alvo ou área, duração e PE", () => {
  for (const entry of ritualCatalog) {
    const data = cardData(entry, true);
    for (const key of ["execution", "range", "target", "duration", "cost", "description"]) {
      assert.ok(data[key], entry.name + " " + key);
    }
  }
  const data = cardData(ritualCatalog.find((item) => item.name === "Cicatrização"), true);
  assert.match(data.discente, /5d8\+5/);
  assert.match(data.verdadeiro, /7d8\+7/);
});

test("separa habilidades iniciais, de origem, de trilha e poderes sem alterar o catálogo", () => {
  const agent = { origin: "Artista", abilities: ["Perito", "Magnum Opus"], initialEdits: [{ name: "À espreita" }],
    addedAbilities: ["A Favorita", "Golpe Pesado"].map((name) => abilityCatalog.find((a) => a.name === name)) };
  const rows = ownedEntries(agent, false);
  assert.deepEqual(Array.from(rows, (row) => row.group), ["Classe", "Origem", "Poderes de classe", "Trilha · Aniquilador"]);
  assert.equal(rows[0].data.name, "À espreita");
  assert.equal(agent.abilities[0], "Perito");
});
