const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {runInNewContext} = require("node:vm");

const code = ["../shared/agents","regras-criacao","calculos","habilidades","rituais","descricoes","narrativas",
  "entradas","equipamentos","uso-habilidades","conjuracao"]
  .map(name => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"),"utf8")).join("\n");
const r = runInNewContext(code + "\n({castRequirements, ritualRoll, ritualCatalog, cardData, savedRitual, canEnchant, equipmentModels})");
const agent = {nex:55,className:"Ocultista",inventory:[]};
function row(name) {
  const entry = {...r.savedRitual(name)};
  return {entry,data:r.cardData(entry,true)};
}
test("todas as versões do catálogo têm custos legíveis, sem executar texto de homebrew", () => {
  for (const ritual of r.ritualCatalog) {
    const spell = row(ritual.variable ? "Energia/" + ritual.name : ritual.name);
    for (const [tier,key] of ["description","discente","verdadeiro"].entries()) {
      if (!spell.data[key]) continue;
      const plan = r.castRequirements(agent,spell,tier,"",true,true);
      assert.equal(plan.error,undefined,spell.entry.name);
      assert.equal(plan.base,[0,1,3,6,10][ritual.circle]);
      assert.ok(tier ? plan.extra > 0 : plan.extra === 0);
      if (plan.formula) assert.ok(r.ritualRoll(plan.formula,0,()=>0).total > 0);
    }
  }
  const custom = row("Decadência");
  custom.entry.homebrew = true;
  assert.equal(r.castRequirements(agent,custom,0,"Morte").formula,undefined);
});
test("componentes só dispensados pelo elemento, acessório ou preferência", () => {
  const spell = row("Decadência");
  assert.match(r.castRequirements(agent,spell,0,"Energia").error,/Morte/);
  assert.equal(r.castRequirements(agent,spell,0,"Morte").formula,"2d8+2");
  assert.equal(r.castRequirements(agent,{...spell,accessory:true},0).base,1);
  assert.equal(r.castRequirements(agent,spell,0,"",true).base,1);
  const inventory = [{model:"Componentes ritualísticos de Morte"}];
  assert.equal(r.castRequirements({...agent,inventory},spell,0).base,1);
  assert.equal(inventory.length,1);
  assert.equal(r.castRequirements(agent,row("Cinerária"),1).permanent,2);
});
test("dispensar componentes não dispensa círculo ou afinidade", () => {
  const spell = row("Sangue/Amaldiçoar Arma");
  assert.match(r.castRequirements({...agent,nex:50},spell,2,"Sangue",true).error,/3º/);
  assert.match(r.castRequirements(agent,spell,2,"Energia",true).error,/afinidade/);
  assert.equal(r.castRequirements(agent,spell,2,"Sangue",true).extra,5);
  assert.ok(r.canEnchant(r.equipmentModels.get("Balas curtas"),"curse"));
  assert.ok(!r.canEnchant(r.equipmentModels.get("Balas curtas"),"atroz"));
  assert.ok(!r.canEnchant(r.equipmentModels.get("Pistola"),"curse"));
});
test("multiplica o dano da Deflagração e soma Ritual Potente uma vez", () => {
  assert.equal(r.ritualRoll("3d10×10",3,()=>0).total,33);
  assert.equal(r.ritualRoll("2d8+2",3,()=>0).total,7);
});
