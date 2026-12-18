const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const source = ["regras-criacao","calculos","pericias","treinamento","inventario","equipamentos","condicoes","combate"]
  .map(name => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"), "utf8")).join("\n");
const r = runInNewContext(source + `
  ({equipmentModels, attackProfile, rollWeaponDamage, damageFormula, loadOf, inventoryIssue,
    loadCapacity, capacityOptions, switchGear, protectionPenalty, proficient, rollD20})`);
const model = name => ({ ...r.equipmentModels.get(name), model: name });
const agent = { className:"Especialista", nex:5, inventory:[], attributes:{ Força:2, Intelecto:2, Agilidade:3 },
  trainedSkills:["Luta","Pontaria"], bonuses:{ Luta:2, Pontaria:1 } };

test("catálogo mantém a ficha mecânica das 34 armas e dos pacotes de munição", () => {
  const all = [...r.equipmentModels.values()];
  const weapons = all.filter(i => i.kind === "weapon");
  assert.equal(weapons.length, 34);
  assert.equal(all.filter(i => i.group === "Munições").length,6);
  for (const item of weapons) {
    assert.match(item.damage,/^\d+d\d+$/);
    assert.ok(item.damageType && item.range && item.grip && item.proficiency);
    if (item.ammo) assert.ok(r.equipmentModels.has(item.ammo));
  }
});

test("armas mantêm a carga e não substituem a proteção ao equipar", () => {
  const bag = [{ kind:"light", size:2, equipped:true }, model("Espada"), model("Pistola")];
  const equipped = r.switchGear(r.switchGear(bag,1),2);
  assert.equal(r.loadOf(equipped),2);
  assert.equal(equipped.filter(i => i.equipped).length,3);
  assert.match(r.inventoryIssue({...agent,prestige:100},[...equipped,{kind:"shield",equipped:true}],0),/mãos/);
  assert.match(r.inventoryIssue(agent,[model("Fuzil de assalto")],0),/Categoria II/);
  assert.equal(r.inventoryIssue(agent,[model("Fuzil de assalto")],10),"");
  assert.equal(r.inventoryIssue({...agent,inventory:bag},bag,0),"");
});

test("mochila militar e Inventário Otimizado alteram a capacidade uma vez", () => {
  const inventory = [model("Mochila militar"),model("Mochila militar")];
  const options = r.capacityOptions({ ...agent, inventory, addedAbilities:[{name:"Inventário Otimizado"}] });
  assert.equal(r.loadCapacity({...agent,...options}),22);
});

test("ataque ágil usa Luta, Agilidade, treinamento, extra e bônus da arma", () => {
  const p = r.attackProfile(agent,{...model("Faca"),attribute:"Agilidade",attackBonus:3,damageBonus:2});
  assert.deepEqual([p.skill,p.score,p.bonus,p.threat],["Luta",3,10,19]);
  assert.equal(r.damageFormula(p,true),"2d4+5");
  assert.equal(r.rollWeaponDamage(p,true,()=>0).total,7);
  assert.equal(r.attackProfile(agent,{...model("Faca"),mode:"Arremesso"}).skill,"Pontaria");
});

test("crítico multiplica só os dados da arma, inclusive com rajada", () => {
  const p = r.attackProfile({...agent,className:"Combatente"},{...model("Fuzil de assalto"),mode:"Rajada",damageBonus:4});
  assert.deepEqual([p.skill,p.score,p.bonus,p.threat,p.multiplier],["Pontaria",2,6,19,3]);
  assert.equal(r.damageFormula(p,true),"7d10+4");
  assert.equal(r.rollWeaponDamage(p,true,()=>0).total,11);
  const hit = r.attackProfile(agent,{...model("Pistola"),mode:"Coronhada"});
  assert.deepEqual([hit.skill,hit.damageType,hit.damageBonus,hit.threat],["Luta","Impacto",2,20]);
});

test("proficiência, condições e armadura podem reduzir os dados abaixo de zero", () => {
  const character = {...agent,conditions:["Fraco"],inventory:[{kind:"shield",equipped:true}]};
  const p = r.attackProfile(character,model("Espada"));
  assert.equal(p.score,-3);
  assert.equal(r.rollD20(p.score,p.bonus).dice.length,5);
  assert.equal(r.protectionPenalty(character,"Intelecto"),0);
  const powers = ["Proteção Pesada","Ninja Urbano","Balística Avançada"].map(name=>({name}));
  const trained = {...character,addedAbilities:powers};
  assert.equal(r.attackProfile(trained,model("Espada")).score,1);
  assert.equal(r.attackProfile(trained,model("Espingarda")).damageBonus,2);
  assert.equal(r.proficient(trained,model("Bazuca")),false);
  assert.equal(r.proficient({...agent,extraProficiencies:["pesadas"]},model("Bazuca")),true);
});
