const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {runInNewContext} = require("node:vm");

const code = ["../shared/agents","regras-criacao","calculos","habilidades","rituais","descricoes","narrativas",
  "entradas","equipamentos","modificacoes","dano","uso-habilidades","conjuracao"]
  .map(name => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"),"utf8")).join("\n");
const r = runInNewContext(code + "\n({abilityPayment, bargainRecovery, bargainLoss, castRequirements, ritualDuration, ritualRoll, ritualEffectsFor, ritualCatalog, ritualDifficulty, cardData, savedRitual, canEnchant, equipmentModels, conjurationHomebrews, ownedChanges, ownedEntries,entrySource})");
const agent = {nex:55,className:"Ocultista",inventory:[]};
function row(name) {
  const entry = {...r.savedRitual(name)};
  return {entry,data:r.cardData(entry,true)};
}
test("efeitos por versão preservam rituais antigos e permitem substituir ou herdar a lista", () => {
  assert.equal(r.ritualEffectsFor(row("Decadência"),0)[0].formula,"2d8+2");
  const damage = {outcome:"Dano",formula:"2d6",damageType:"Energia"};
  const condition = {outcome:"Condição",note:"Vulnerável por um turno"};
  const spell = {entry:{homebrew:true},data:{
    normalEffects:[damage,condition],
    discenteFormula:"3d6",
    verdadeiroEffects:[{outcome:"Cura",formula:"1d4"}],
  }};
  assert.deepEqual(Array.from(r.ritualEffectsFor(spell,1),effect => effect.formula),["3d6",undefined]);
  assert.equal(r.ritualEffectsFor(spell,1)[1],condition);
  assert.equal(r.ritualEffectsFor(spell,2)[0].outcome,"Cura");
  assert.equal(r.ritualEffectsFor(spell,0)[0].formula,"2d6");
});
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

test("Predileto reconhece homebrew aprendido, acumula com Conjuração e respeita o mínimo de PE", () => {
  const entry = {id:"ritual-autor",name:"Fagulha",homebrew:true,circle:1,element:"Energia",
    custom:{formula:"3d10-2",discente:"(+2 PE) · Duas fagulhas",discenteFormula:"4d10"}};
  const caster = {...agent,rituals:[entry],favoriteRitual:entry.id,addedAbilities:[{name:"Ritual Predileto"}]};
  const spell = {entry,data:r.cardData(entry,true),accessory:true};
  const plan = r.castRequirements(caster,spell,1,"",true);
  assert.deepEqual(Array.from(plan.discounts),["Ritual Predileto","Conjuração"]);
  assert.equal(plan.formula,"4d10");
  assert.equal(r.abilityPayment({base:plan.base+plan.extra,minimum:plan.base,surcharge:0,
    reduction:plan.discounts.length,spent:0,balance:8,limit:5,free:false}).cost,1);
  assert.equal(r.castRequirements({...caster,rituals:[]},spell,1,"",true).discounts.length,0);
  assert.equal(r.ritualRoll("3d10-2",0,()=>0).total,1);
});

test("Especialista e Mestre em Elemento atuam no elemento escolhido e Rituais Eficientes afeta a DT geral", () => {
  const caster = {...agent,attributes:{Presença:3},addedAbilities:[
    {name:"Especialista em Elemento",element:"Morte"},{name:"Mestre em Elemento",element:"Morte"},
    {name:"Rituais Eficientes",learnedNex:65},
  ]};
  assert.deepEqual(Array.from(r.castRequirements(caster,row("Decadência"),0,"Morte").discounts),["Mestre em Elemento"]);
  assert.equal(r.castRequirements(caster,row("Luz"),0,"Energia").discounts.length,0);
  assert.equal(r.ritualDifficulty(caster,"Morte"),26);
  assert.equal(r.ritualDifficulty({...caster,nex:65},"Morte"),33);
  assert.equal(r.ritualDifficulty({...caster,nex:65},"Energia"),31);
});

test("os rituais antigos aprendidos por poder mantêm a origem", () => {
  const entry = {...r.savedRitual("Luz"),learnedByPower:true};
  assert.equal(r.entrySource(agent,{entry,ritual:true}),"Aprender Ritual");
  assert.equal(r.entrySource(agent,{entry:{...entry,acquiredFrom:"Grimório Ritualístico"},ritual:true}),"Grimório Ritualístico");
});

test("Conjuração encontra homebrews antigos de 1º círculo e mantém os outros círculos fora da lista", () => {
  const caster = {...agent,rituals:["Luz",
    {id:"fogo",name:"Fogo-fátuo",element:"Energia",circle:"1"},
    {id:"eco",name:"Eco Espectral",element:"Morte",custom:{circle:"1"}},
    {id:"tempestade",name:"Tempestade",homebrew:true,element:"Energia",circle:2},
    {id:"variavel",name:"Marca Variável",homebrew:true,element:"Varia",circle:1}]};
  const options = r.conjurationHomebrews(caster);
  assert.deepEqual(Array.from(options, ({entry}) => entry.id),["fogo","eco"]);
  assert.ok(options.every(({entry,data}) => entry.homebrew && data.circle === 1));
});

test("ao trocar o elemento do ritual predileto, o vínculo acompanha o novo ID", () => {
  const favoriteRitual = "Sangue/Amaldiçoar Arma";
  const caster = {...agent,rituals:[favoriteRitual],favoriteRitual};
  const [spell] = r.ownedEntries(caster,true);
  const edited = r.ownedChanges(caster,spell,{...spell.data,element:"Energia"});
  assert.equal(edited.favoriteRitual,"Energia/Amaldiçoar Arma");
  assert.equal(r.ownedChanges(caster,spell,null).favoriteRitual,"");
});

test("Barganha Insana restaura PV e PE e só cobra SAN permanente ao fim da cena", () => {
  const spell = row("Barganha Insana");
  assert.equal(r.castRequirements(agent,spell,0,"Morte",false,false).base,6);
  const stats = {resources:{PV:24,PE:30,SAN:21},baseResources:{SAN:19}};
  const saved = {...agent,current:{PV:3,PE:7,SAN:15},conditions:["Fraco"],resourceAdjustments:{PV:1,SAN:2}};
  const first = {...saved,...r.bargainRecovery(saved,stats.resources,1)};
  assert.deepEqual({...first.current},{PV:24,PE:30,SAN:15});
  assert.equal(first.conditions.length,0);
  assert.equal(first.pendingBargains,1);
  const next = {...first,...r.bargainRecovery(first,stats.resources,24)};
  const end = r.bargainLoss(next,stats,3);
  assert.equal(end.pendingBargains,1);
  assert.equal(end.current.SAN,12);
  assert.equal(end.resources.SAN,18);
  assert.deepEqual({...end.resourceAdjustments},{PV:1,SAN:-1});
});


test("lê a duração do ritual e aplica a duração da versão avançada", () => {
  assert.equal(r.ritualDuration(row("Cicatrização").data,0), null);
  assert.equal(r.ritualDuration(row("Arma Atroz").data,0).kind, "sustain");
  assert.equal(r.ritualDuration(row("Amaldiçoar Arma").data,0).kind, "scene");
  assert.equal(r.ritualDuration(row("Chamas do Caos").data,1).kind, "sustain");
  assert.equal(r.ritualDuration({duration:"3 rodadas"},0).rounds, 3);
  assert.equal(r.ritualDuration({duration:"até o fim da rodada"},0).kind, "round-end");
  assert.equal(r.ritualDuration({duration:"permanente"},0).kind, "manual");
});

test("conjurações de arma usam o bônus editado da versão escolhida", () => {
  const sharp = row("Arma Atroz");
  sharp.data.bonus = "+3 / +7 / +8";
  assert.equal(r.castRequirements(agent,sharp,1,"Sangue",true,true).effectBonus,7);
  const cursed = row("Sangue/Amaldiçoar Arma");
  cursed.data.bonus = "+3d6";
  assert.equal(r.castRequirements(agent,cursed,2,"Sangue",true,true).effectBonus,3);
});
