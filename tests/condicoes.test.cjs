const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const { activeConditions, conditionStats, testPenalty, toggleRound, rollD20 } = runInNewContext(
  ["condicoes", "modificacoes", "pericias", "calculos"].map((n) => readFileSync(require.resolve("../frontend/js/rules/" + n + ".js"), "utf8")).join("\n")
  + "\n({activeConditions, conditionStats, testPenalty, toggleRound, rollD20})");
test("condições derivadas saem junto com a causa e não duplicam a mesma penalidade", () => {
  const active = activeConditions({conditions:["Fatigado","Atordoado","Exausto"]});
  assert.equal(conditionStats(active, 14, 9).defense,9);
  assert.equal(conditionStats(active, 14, 9).speed,4.5);
  assert.equal(testPenalty(active, "Agilidade","Reflexos"),2);
  assert.equal(testPenalty(active, "Presença","Vontade"),0);
  assert.equal(testPenalty(activeConditions({}), "Força","Luta"),0);
  assert.equal(rollD20(-1,0,()=>0).dice.length,3);
});
test("contadores são independentes e não reiniciam com a cura", () => {
  let agent={current:{PV:0,SAN:0}};
  for(const key of ["PV","SAN"]) Object.assign(agent,toggleRound(agent,key,1));
  assert.ok(activeConditions(agent).has("Indefeso"));
  agent.current.PV=1;
  assert.equal(activeConditions(agent).has("Indefeso"),false);
  assert.ok(activeConditions(agent).has("Enlouquecendo"));
  agent.current.PV=0;
  assert.equal(toggleRound(agent,"PV",2).rounds.PV.length,2);
  assert.equal(toggleRound(agent,"PV",1).rounds.SAN.length,1);
});
