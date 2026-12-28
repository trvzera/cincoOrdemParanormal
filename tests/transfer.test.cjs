const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {runInNewContext} = require("node:vm");
const code = ["shared/agents", "library/transfer"].map(path =>
  readFileSync(require.resolve("../frontend/js/" + path + ".js"), "utf8")).join("\n");
const {exportedAgent, importJSON, importCopies} = runInNewContext(
  code + "\n({exportedAgent, importJSON, importCopies})", {crypto:{randomUUID:() => "original"}});
const agent = {
  id:"original", name:"Vitória", createdAt:"2026-12-01T00:00:00.000Z", className:"Ocultista", origin:"Investigador", nex:5,
  attributes:{Força:1, Agilidade:2, Intelecto:3, Presença:2, Vigor:1}, current:{PV:0, SAN:12, PE:1},
  resourceAdjustments:{PV:3}, rounds:{PV:[1,2]}, initialSetupPending:false,
  abilities:["Faro para Pistas"], initialEdits:[{cost:"3", description:"Meu efeito"}],
  addedAbilities:[{name:"Sexto sentido", homebrew:true, custom:{cost:"2"}}],
  rituals:["Cicatrização",{name:"Decadência",circle:1,element:"Morte"}],
  inventory:[{name:"Faca",size:0.5,kind:"weapon",damage:"1d4",type:"Corpo a corpo",multiplier:2,threat:19,mods:{Cruel:true}}],
  photo:"data:image/jpeg;base64,AAAA"
};
test("JSON antigo e novo mantêm os dados, mas recebem outro identificador", () => {
  for (const value of [agent, exportedAgent(agent)]) {
    const [copy] = importCopies(importJSON(JSON.stringify(value)), [agent]);
    assert.notEqual(copy.id, agent.id);
    assert.deepEqual({...JSON.parse(JSON.stringify(copy)),id:agent.id},agent);
  }
});
test("biblioteca restaura cada ficha separadamente e valida o lote todo", () => {
  const data = {format:"cinco-library", version:1, agents:[agent, agent]};
  const copies = importCopies(importJSON(JSON.stringify(data)), [agent]);
  assert.equal(new Set([agent,...copies].map(a => a.id)).size,3);
  data.agents.push({name:"incompleta"});
  assert.throws(() => importJSON(JSON.stringify(data)));
});
test("mantém efeitos de rituais aprendidos e armazenados no JSON", () => {
  const effects = [{outcome:"Dano",damageType:"Energia",formula:"2d6"},{outcome:"Condição",note:"Vulnerável"}];
  const original = {...agent,
    rituals:[{name:"Faísca",homebrew:true,custom:{normalEffects:effects}}],
    inventory:[{...agent.inventory[0],storedRitual:"Faísca",storedEffects:effects}],
  };
  const [copy] = importJSON(JSON.stringify(exportedAgent(original)));
  assert.deepEqual(JSON.parse(JSON.stringify(copy.rituals[0].custom.normalEffects)),effects);
  assert.deepEqual(JSON.parse(JSON.stringify(copy.inventory[0].storedEffects)),effects);
});
test("rejeita JSON alheio, versão incompatível e dados inválidos antes da gravação", () => {
  for (const patch of [{cincoVersion:2},{className:"Outro"},{nex:100},{attributes:{}},{photo:"https://example.org/x"},
    {inventory:[{name:"Item",size:1,photo:"https://example.org/x"}]},{notes:[]},
    {training:{}},{inventory:[{kind:"weapon",name:"teste",size:1,damage:"10000000d4"}]},{abilities:[{}]}, {current:{PV:-2}}]) {
    assert.throws(() => importJSON(JSON.stringify({...agent,...patch})));
  }
  for (const value of ["null", "{}", "{", '{"__proto__":{}}']) assert.throws(() => importJSON(value));
});
