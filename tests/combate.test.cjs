const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const source = ["../shared/preferences","regras-criacao","calculos","modificacoes", "pericias","treinamento","inventario","equipamentos","condicoes","combate"]
  .map(name => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"), "utf8")).join("\n");
const r = runInNewContext(source + `
  ({equipmentModels, parseWeaponDamage, chooseFavorite, attackProfile, rollWeaponDamage, damageFormula, loadOf, inventoryIssue,
    loadCapacity, capacityOptions, switchGear, equippedLoad, effectiveCategory, protectionPenalty, proficient, rollD20})`);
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
  assert.equal(r.inventoryIssue({...agent,prestige:100},[...equipped,{kind:"shield",equipped:true},
    {...model("Fuzil de assalto"),equipped:true}],0),"");
  assert.match(r.inventoryIssue(agent,Array(3).fill({model:"Utensílio",equipped:true}),0),/mãos/);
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

test("benefícios escolhidos de origem e trilha ajustam categoria, proficiência e dano", () => {
  const item = {...model("Marreta"),workTool:true};
  const worker = r.attackProfile({...agent,origin:"Operário"},item);
  assert.deepEqual([worker.hasTraining,worker.bonus,worker.damageBonus,worker.threat],[true,8,3,19]);
  assert.equal(r.attackProfile({...agent,origin:"Militar"},model("Pistola")).damageBonus,2);
  assert.equal(r.attackProfile({...agent,origin:"Lutador"},model("Faca")).damageBonus,5);
  assert.equal(r.effectiveCategory({...agent,origin:"Engenheiro"},{...model("Bandoleira"),tool:true}),0);
  const sniper = {...agent,addedAbilities:[{name:"A Favorita"},{name:"Técnica Secreta"}]};
  const favorite = {...model("Fuzil de precisão"),favorite:true};
  assert.equal(r.effectiveCategory(sniper,favorite),3);
  assert.equal(r.effectiveCategory({...sniper,nex:10},favorite),2);
  assert.equal(r.effectiveCategory({...sniper,nex:40},favorite),1);
});

test("Mochila de Utilidades desconta um espaço antes e depois de equipar a proteção", () => {
  const armor = {kind:"heavy",utility:true,category:2,size:5};
  const character = {...agent,addedAbilities:[{name:"Mochila de Utilidades"}],inventory:[armor]};
  assert.equal(r.effectiveCategory(character,armor),1);
  assert.equal(r.loadOf([armor],character),4);
  armor.equipped = true;
  character.armor = "heavy";
  assert.equal(r.loadOf([armor],character) + r.equippedLoad(character),4);
});

test("um ataque com Ocultismo também recebe as penalidades de ataque", () => {
  const item = {...model("Faca"),skill:"Ocultismo",attribute:"Intelecto"};
  assert.equal(r.attackProfile({...agent,conditions:["Ofuscado"]},item).score,1);
});

test("motosserra, coronhada e empunhadura alternativa respeitam os dados de cada modo", () => {
  const p = r.attackProfile(agent,model("Motosserra"));
  const values = [.999,0,0,0];
  assert.deepEqual([...r.rollWeaponDamage(p,false,()=>values.shift()).dice],[6,1,1,1]);
  assert.equal(r.attackProfile(agent,{...model("Bastão"),twoHands:true}).faces,8);
  assert.equal(r.attackProfile(agent,{...model("Espingarda"),mode:"Coronhada"}).faces,6);
});

test("Luta usa Agilidade só quando a regra do ataque permite e ela supera Força", () => {
  const knife = model("Faca");
  const hammer = model("Martelo");
  const profile = (forca, agilidade, item) => r.attackProfile({
    ...agent, attributes: {...agent.attributes, Força:forca, Agilidade:agilidade},
  }, item);
  for (const [forca, agilidade, item, expected] of [
    [2,3,knife,"Agilidade"],
    [2,2,knife,"Força"],
    [3,2,{...knife,attribute:"Agilidade"},"Força"],
    [2,3,{...knife,attribute:"Força"},"Força"],
    [2,3,{...hammer,attribute:"Agilidade"},"Força"],
    [2,3,{...hammer,agileAttack:true},"Agilidade"],
    [2,2,{...hammer,agileAttack:true},"Força"],
  ]) {
    const result = profile(forca,agilidade,item);
    assert.equal(result.skill,"Luta");
    assert.equal(result.attribute,expected);
    assert.equal(result.score,expected === "Força" ? forca : agilidade);
  }
  assert.equal(profile(3,1,{...knife,mode:"Arremesso"}).attribute,"Agilidade");
});

test("Arma Atroz e Amaldiçoar Arma alteram o perfil sem multiplicar os dados elementais", () => {
  const knife = model("Faca");
  const base = r.attackProfile(agent,knife);
  const weaponRitual = {count:4,element:"Sangue"};
  const buffed = r.attackProfile(agent,{...knife,atroz:3,weaponRitual});
  assert.equal(buffed.bonus,base.bonus+5);
  assert.equal(buffed.threat,base.threat-2);
  assert.equal(buffed.multiplier,base.multiplier+2);
  assert.match(r.damageFormula(buffed,true),/4d4\+4d6/);
  const inventory = [{...model("Balas curtas"),weaponRitual}];
  const shot = r.attackProfile({...agent,inventory},model("Pistola"));
  assert.equal(shot.additional[0].type,"Sangue");
  assert.equal(shot.additional[0].count,4);
  const edited = r.attackProfile(agent,{...knife,atroz:{tier:3,bonus:7},weaponRitual:{count:3,element:"Sangue"}});
  assert.equal(edited.bonus,base.bonus+7);
  assert.equal(edited.threat,buffed.threat);
  assert.equal(edited.multiplier,buffed.multiplier);
  assert.match(r.damageFormula(edited,true),/4d4\+3d6/);
});

test("modos independentes ignoram trocas antigas de atributo e perícia", () => {
  const gun = {...model("Fuzil de assalto"),skill:"Luta",attribute:"Força",agileAttack:true};
  for (const mode of ["Fogo","Rajada","Arremesso"]) {
    const item = mode === "Arremesso" ? {...model("Lança"),attribute:"Força",skill:"Luta"} : gun;
    const p = r.attackProfile(agent,{...item,mode});
    assert.deepEqual([p.skill,p.attribute],["Pontaria","Agilidade"]);
  }
  const hit = r.attackProfile(agent,{...gun,mode:"Coronhada",attribute:"Agilidade",skill:"Pontaria",damageAttribute:"Agilidade"});
  assert.deepEqual([hit.skill,hit.attribute,hit.ammo,r.damageFormula(hit,true)],["Luta","Força",null,"2d6+2"]);
});

test("A Favorita troca de arma sem duplicar a redução nem alterar a categoria base", () => {
  const items = [model("Fuzil de precisão"),{...model("Pistola"), mods:{Alongada:true,Lancinante:true}}];
  const powers = [{name:"A Favorita",learnedNex:10},{name:"Técnica Secreta",learnedNex:40},{name:"Máquina de Matar",learnedNex:99}];
  const first = r.chooseFavorite(items,0);
  const second = r.chooseFavorite(first,1);
  for (const [nex,reduction] of [[5,0],[10,1],[40,2],[99,3]]) {
    const a = {...agent,nex,addedAbilities:powers};
    assert.equal(r.effectiveCategory(a,first[0]),3-reduction);
    assert.equal(r.effectiveCategory(a,second[0]),3);
    assert.equal(r.effectiveCategory(a,second[1]),4-reduction);
    assert.equal(second[1].category,1);
  }
});

test("dano informado na arma separa o bônus fixo dos dados multiplicados", () => {
  const parsed = r.parseWeaponDamage("1D10 + 2");
  assert.equal(parsed.dice,"1d10");
  assert.equal(parsed.bonus,2);
  assert.equal(r.parseWeaponDamage("2d6−1").bonus,-1);
  for (const bad of ["2d0","1d","100000d6","1d10+1d4","1d6+"]) assert.equal(r.parseWeaponDamage(bad),null);
  const p = r.attackProfile(agent,{...model("Pistola"),damage:parsed.dice,baseDamageBonus:parsed.bonus});
  assert.equal(r.damageFormula(p,true),"2d10+2");
});
