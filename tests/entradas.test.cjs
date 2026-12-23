const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const source = ["regras-criacao", "calculos", "habilidades", "rituais", "descricoes", "narrativas", "entradas"]
  .map((name) => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"), "utf8"))
  .join("\n");
const { cardData, ownedEntries, ritualCatalog, abilityCatalog, ownedChanges } = runInNewContext(source +
  "\n({cardData, ownedEntries, ritualCatalog, abilityCatalog, ownedChanges})");

test("bônus editado pertence à ficha e pode voltar ao padrão", () => {
  const original = {abilities:["Faro para Pistas"]};
  const [row] = ownedEntries(original, false);
  assert.equal(row.data.bonus, "+5");
  const edited = {...original,...ownedChanges(original, row, {bonus:"+8"})};
  const [updated] = ownedEntries(edited, false);
  assert.equal(updated.data.bonus, "+8");
  assert.equal(ownedEntries(original, false)[0].data.bonus, "+5");
  const restored = {...edited,...ownedChanges(edited, updated, {bonus:""})};
  assert.equal(ownedEntries(restored, false)[0].data.bonus, "+5");
});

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

test("edições e exclusões mantêm os índices das habilidades iniciais e não alteram outra ficha", () => {
  const agent = { abilities: ["Perito", "Eclético"], initialEdits: [null, { name: "Edição anterior" }] };
  const perito = ownedEntries(agent, false).find((row) => row.entry.name === "Perito");
  const edited = { ...agent, ...ownedChanges(agent, perito, { name: "Meu perito", cost: "4" }) };
  assert.equal(edited.abilities[0], "Perito");
  assert.equal(edited.initialEdits[0].cost, "4");
  assert.equal(agent.initialEdits[0], null);
  const deleted = ownedChanges(edited, perito, null);
  assert.equal(deleted.abilities[0], "Eclético");
  assert.equal(deleted.initialEdits[0].name, "Edição anterior");
});

test("personalizar uma versão de Varia preserva o catálogo e atualiza o ID da ficha antiga", () => {
  const agent = { rituals: ["Sangue/Amaldiçoar Arma"] };
  const [row] = ownedEntries(agent, true);
  const result = ownedChanges(agent, row, { ...row.data, circle: "2", element: "Energia", name: "Criação da mesa", cost: "3" });
  assert.equal(result.rituals[0].id, "Energia/Amaldiçoar Arma");
  assert.equal(result.rituals[0].circle, 2);
  assert.equal(result.rituals[0].custom.name, "Criação da mesa");
  assert.equal(result.rituals[0].custom.description, undefined);
  assert.equal(ritualCatalog.find((item) => item.variable).element, "Varia");
});

test("ambientação separada das regras em todas as entradas e identificação de Aprender Ritual", () => {
  for (const entry of [...abilityCatalog, ...ritualCatalog]) {
    const data = cardData(entry, Boolean(entry.circle));
    assert.ok(data.intro?.length > 30 && data.intro !== data.description, entry.name);
    if (entry.name === "Aprender Ritual") assert.equal(data.element, "Varia");
  }
});
