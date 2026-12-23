const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const source = ["../shared/preferences", "regras-criacao", "calculos", "modificacoes", "pericias", "treinamento", "inventario"]
  .map((name) => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"), "utf8"))
  .join("\n");
const rules = runInNewContext(source + "\n({ trainingState, rankChanges, skillModifiers, inventoryLimits, restoreInventory, switchGear, gearChanges, loadOf, equippedLoad, gear })");

function fighter(changes = {}) {
  return {
    className: "Combatente", originSkills: ["Artes", "Enganação"],
    nex: 5, attributes: { Intelecto: 1 }, ...changes,
  };
}

test("treinamentos manuais ocupam as mesmas vagas do editor e respeitam os obrigatórios", () => {
  const agent = fighter({ trainedSkills: ["Artes", "Enganação", "Luta", "Ciências"],
    ranks: { Ciências: 5, Luta: 5, Reflexos: 5, Acrobacia: 5 } });
  const state = rules.trainingState(agent);
  assert.deepEqual([...state.chosen], ["Luta", "Reflexos"]);
  assert.deepEqual([...state.optional], ["Ciências", "Acrobacia"]);
  assert.equal(state.baseLeft, 0);
  assert.equal(rules.rankChanges(agent, state, "Iniciativa", 5), null);
  assert.equal(rules.rankChanges(agent, state, "Artes", 0), null);
  assert.equal(rules.rankChanges(agent, state, "Luta", 10), null);
  assert.ok(rules.rankChanges(agent, state, "Acrobacia", 0));
});

test("treinamento repetido da origem libera outra escolha e Profissão é contabilizada uma vez", () => {
  const state = rules.trainingState(fighter({ originSkills: ["Fortitude", "Profissão (cozinheiro)"],
    training: { chosen: ["Luta", "Fortitude"] }, ranks: { Luta: 5, Profissão: 5 } }));
  assert.equal(state.baseLeft, 3);
  assert.equal(state.active.Profissão, 5);
  assert.equal(state.optional.length, 0);
});

test("NEX 35 e 70 concedem os avanços por classe mais Intelecto", () => {
  for (const [className, count] of [["Combatente", 3], ["Especialista", 6], ["Ocultista", 4]]) {
    assert.equal(rules.trainingState(fighter({ className, nex: 30 })).advanceLeft, 0);
    assert.equal(rules.trainingState(fighter({ className, nex: 35 })).advanceLeft, count);
    assert.equal(rules.trainingState(fighter({ className, nex: 70 })).advanceLeft, count * 2);
  }
  const agent = fighter({ nex: 35, ranks: { Luta: 10, Reflexos: 10, Artes: 10 } });
  const state = rules.trainingState(agent);
  assert.equal(rules.rankChanges(agent, state, "Enganação", 10), null);
  assert.equal(rules.rankChanges(agent, state, "Artes", 15), null);
  agent.nex = 70;
  assert.ok(rules.rankChanges(agent, rules.trainingState(agent), "Artes", 15));
});

test("baixar o NEX suspende avanços sem apagar as escolhas nem aplicar bônus indevidos", () => {
  const agent = fighter({ ranks: { Artes: 15 }, bonuses: { Artes: 1 } });
  assert.equal(rules.skillModifiers(agent, "Artes").total, 6);
  assert.deepEqual([...rules.trainingState(agent).suspended], ["Artes"]);
  agent.nex = 35;
  assert.equal(rules.skillModifiers(agent, "Artes").total, 11);
  agent.nex = 70;
  assert.equal(rules.skillModifiers(agent, "Artes").total, 16);
});

test("Treinamento em Perícia libera dois graus distintos por escolha conforme o nível da aquisição", () => {
  const agent = fighter({ nex: 15, trainingPowers: [15, 15, 30], ranks: { Crime: 5, Diplomacia: 5 } });
  assert.equal(rules.trainingState(agent).powerLeft, 2);
  Object.assign(agent.ranks, { Ciências: 5, Acrobacia: 5 });
  assert.equal(rules.trainingState(agent).powerLeft, 0);
  agent.nex = 30;
  assert.equal(rules.trainingState(agent).powerLeft, 2);
  agent.nex = 35;
  Object.assign(agent.ranks, { Crime: 10, Diplomacia: 10, Artes: 10 });
  assert.equal(rules.rankChanges(agent, rules.trainingState(agent), "Ciências", 10), null);
  agent.nex = 45;
  agent.trainingPowers.push(45);
  assert.ok(rules.rankChanges(agent, rules.trainingState(agent), "Ciências", 10));
});

test("tabela de patentes, crédito, limites e contagem das categorias I a IV", () => {
  for (const [prestige, patent, credit, expected] of [
    [0, "Recruta", "Baixo", [2, 0, 0, 0]], [19, "Recruta", "Baixo", [2, 0, 0, 0]],
    [20, "Operador", "Médio", [3, 1, 0, 0]], [50, "Agente especial", "Médio", [3, 2, 1, 0]],
    [100, "Oficial de operações", "Alto", [3, 3, 2, 1]], [200, "Agente de elite", "Ilimitado", [3, 3, 3, 2]],
  ]) {
    const result = rules.inventoryLimits({ prestige, inventory: [0, 1, 1, 4].map((category) => ({ category })) }, 0);
    assert.equal(result.patent, patent);
    assert.equal(result.credit, credit);
    assert.deepEqual([...result.limits], expected);
    assert.deepEqual([...result.counts], [2, 0, 0, 1]);
  }
  const bonus = rules.inventoryLimits({ origin: "Magnata", prestige: 50 }, 10);
  assert.equal(bonus.credit, "Alto");
  assert.deepEqual([...bonus.limits], [3, 3, 1, 0]);
});

test("equipamento antigo permanece no inventário e equipar uma segunda proteção substitui a primeira", () => {
  const legacy = { armor: "heavy", shield: true, inventory: [{ name: "Lanterna", size: 1 }] };
  const items = rules.restoreInventory(legacy);
  assert.equal(items.length, 3);
  assert.equal(rules.restoreInventory({ ...legacy, inventory: items }).length, 3);
  items.push({ kind: "light", ...rules.gear.light });
  const next = rules.switchGear(items, 3);
  assert.equal(next[1].equipped, false);
  const changes = rules.gearChanges(next);
  assert.equal(changes.armor, "light");
  assert.equal(changes.shield, true);
  assert.equal(rules.loadOf(next) + rules.equippedLoad(changes), 10);
  const unequipped = rules.switchGear(next, 3);
  assert.equal(rules.gearChanges(unequipped).armor, "none");
  assert.equal(rules.loadOf(unequipped) + rules.equippedLoad(rules.gearChanges(unequipped)), 10);
});

test("vagas extras por categoria somam com patente e Profissão", () => {
  const calculated = rules.inventoryLimits(fighter({ extraCategorySlots:[1,2,0,3], prestige:20 }),5);
  assert.deepEqual([...calculated.limits],[5,3,0,3]);
  assert.deepEqual([...calculated.extra],[1,2,0,3]);
});
