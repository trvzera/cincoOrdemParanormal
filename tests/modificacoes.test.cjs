const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const source = ["../shared/agents","../shared/homebrews","../shared/preferences","regras-criacao","modificacoes","calculos","pericias","treinamento","inventario","equipamentos","condicoes","combate","rituais","dano"]
  .map(name => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"), "utf8")).join("\n");
const r = runInNewContext(source + `
({acceptedCurses, cursePrice, resistanceContexts, equipmentModels, gear, availableUpgrades, inventoryIssue, effectiveCategory, upgradeIssue, armorProfile,
  equipmentAttributes, equipmentEffects, localSheetStats, loadOf, capacityOptions, gearChanges, equippedLoad,
  skillModifiers, damageResistances, previewReceivedDamage, ritualDifficulty, attackProfile, rollWeaponDamage, damageFormula,
  setHomebrewItemCurse})`);
const agent = {className:"Combatente", nex:10, attributes:{Força:2, Agilidade:2, Intelecto:1, Vigor:2, Presença:2}, inventory:[]};
const model = (name, mods = {}) => ({...(r.equipmentModels.get(name) || {...r.gear[name], kind:name}), model:name, equipped:true, mods});
const character = (...items) => ({...agent, ...r.gearChanges(items)});
const stats = a => r.localSheetStats({...a, ...r.capacityOptions(a), load:r.loadOf(a.inventory, a)});
const names = item => r.availableUpgrades(item).map(m => m.name);

test("carga suporta espaços fracionários mesmo com proteção equipada", () => {
  const armor = {...model("light"), size:0.5};
  const accessory = {name:"Pingente", kind:"item", itemType:"accessory", size:0.5, mods:{Aprimorado:true}};
  const a = character(armor,accessory);
  assert.equal(r.loadOf(a.inventory, a), 0.5);
  assert.equal(r.equippedLoad(a), 0.5);
  assert.equal(r.loadOf(a.inventory,a) + r.equippedLoad(a), 1);
  assert.ok(names(accessory).includes("Aprimorado"));
});

test("compatibilidade, requisitos e elementos opressores nos dois sentidos", () => {
  assert(names(model("Soqueira")).includes("Empuxo"));
  assert(!names(model("Arco")).includes("Empuxo"));
  assert(!names(model("Cartuchos")).includes("Explosiva"));
  assert(!names(model("Kit de perícia")).includes("Destreza"));
  assert(!names(model("shield")).includes("Blindada"));
  assert.match(r.upgradeIssue(model("light",{Discreta:true,Reforçada:true})),/incompatíveis/);
  assert.match(r.upgradeIssue(model("Pistola",{Compensador:true})),/automática/);
  assert.equal(r.upgradeIssue(model("Pistola",{Compensador:true,"Ferrolho Automático":true})),"");
  assert.match(r.upgradeIssue(model("Faca",{Lancinante:true,Erosiva:true})),/opressores/);
  assert.match(r.upgradeIssue(model("Vestimenta",{Destreza:true,"Proteção Elemental":"Conhecimento"})),/opressores/);
  assert.equal(r.upgradeIssue(model("Faca",{Lancinante:true,Empuxo:true})),"");
});

test("categoria soma melhorias antes das reduções e exige patente mínima", () => {
  const item = model("Espada",{Cruel:true,Lancinante:true,Predadora:true});
  assert.equal(r.effectiveCategory(agent, item),5);
  assert.match(r.inventoryIssue(agent,[item]),/50 PP/);
  const elite = {...agent,prestige:200,addedAbilities:[{name:"A Favorita"}]};
  assert.match(r.inventoryIssue(elite,[item]),/IV/);
  item.favorite = true;
  assert.equal(r.effectiveCategory(elite,item),4);
  assert.equal(r.inventoryIssue(elite,[item]),"");
});

test("proteção pesada blindada com Tanque de Guerra, escudo e carga ao guardar", () => {
  const heavy = model("heavy",{Blindada:true,Reforçada:true});
  const a = {...character(heavy,model("shield")),addedAbilities:[{name:"Tanque de Guerra"}]};
  assert.equal(stats(a).defense,28);
  assert.equal(r.equippedLoad(a),7+2);
  const rd = r.damageResistances(a);
  for (const kind of ["Corte","Balístico","Impacto","Perfuração"]) assert.equal(rd.get(kind),7);
  assert(!rd.has("Fogo"));
  const stored = character({...heavy,equipped:false});
  assert.equal(stats(stored).defense,12);
  assert.equal(r.damageResistances(stored).size,0);
  assert.equal(r.loadOf(stored.inventory),7);
});

test("Cinética, resistência elemental e fortificação não alteram a base", () => {
  const a = character(model("light",{Cinética:true}), model("Vestimenta",{"Proteção Elemental":"Sangue"}));
  const result = r.previewReceivedDamage([{type:"Fogo",value:6},{type:"Sangue",value:12}],r.damageResistances(a));
  assert.equal(result.final,6);
  assert.equal(stats(a).defense,19);
  assert.equal(r.equipmentEffects(character(model("shield",{Letárgica:true}),model("heavy",{Letárgica:true}))).fortification,75);
});

test("acessórios usam o maior bônus por perícia e preservam extras, atributos e PE de base", () => {
  const one = {...model("Vestimenta",{Aprimorado:true,"Função Adicional":"Fortitude","Aprimorado adicional":true,Carisma:true}),accessorySkill:"Reflexos"};
  const two = {...model("Utensílio",{Carisma:true}),accessorySkill:"Reflexos"};
  const a = {...character(one,two), bonuses:{Reflexos:3}};
  assert.equal(r.equipmentAttributes(a).Presença,3);
  assert.equal(r.ritualDifficulty(a),15);
  assert.equal(stats(a).resources.PE,stats(agent).resources.PE);
  assert.equal(r.skillModifiers(a,"Reflexos").total,8);
  assert.equal(r.skillModifiers(a,"Fortitude").total,5);
  assert.equal(a.attributes.Presença,2);
  const stealth = character(model("heavy",{Sombria:true}));
  assert.equal(r.skillModifiers(stealth,"Furtividade",true).total,5);
  assert.equal(r.skillModifiers(stealth,"Crime",true).total,-10);
});

test("bônus de um dia dependem do uso e Disposição afeta PV sem editar o Vigor", () => {
  const item = model("Vestimenta",{Vitalidade:true,Disposição:true});
  const pv = stats(agent).resources.PV;
  assert.equal(stats(character(item)).resources.PV,pv+2);
  assert.equal(stats(character({...item,fullDay:true})).resources.PV,pv+17);
  assert.equal(stats(character({...item,fullDay:true,equipped:false})).resources.PV,pv);
});

test("Predadora dobra antes de Perigosa e Lancinante multiplica no crítico", () => {
  const p = r.attackProfile(agent,model("Espada",{Predadora:true,Perigosa:true,Lancinante:true,Cruel:true,Certeira:true}));
  assert.equal(p.threat,15);
  assert.equal(p.bonus,2);
  assert.equal(r.damageFormula(p,true),"2d8+2d8+4");
  assert.equal(r.rollWeaponDamage(p,true,()=>0).total,8);
});

test("munição respeita calibre e não mistura pacotes ou multiplica Explosiva", () => {
  const a = character(model("Balas curtas"), {...model("Balas curtas",{Explosiva:true,"Dum Dum":true}),thickAmmo:true});
  const weapon = {...model("Revólver",{"Calibre Grosso":true,"Ferrolho Automático":true,Compensador:true,"Mira Laser":true,Alongada:true}), mode:"Rajada"};
  const p = r.attackProfile(a,weapon);
  assert.equal(p.supplies.length,1);
  assert.equal(p.score,2);
  assert.equal(p.threat,17);
  assert.equal(p.bonus,2);
  assert.equal(r.damageFormula(p,true),"13d6+2d6");
  assert.equal(r.damageFormula(r.attackProfile(a,model("Revólver")),true),"6d6");
  assert.equal(r.damageFormula(r.attackProfile(a,{...weapon,mode:"Coronhada"}),false),"1d4+2");
});

test("Empuxo só aumenta o dano do arremesso e Energética depende da ativação", () => {
  const item = model("Faca",{Empuxo:true,Energética:true});
  assert.equal(r.damageFormula(r.attackProfile(agent,item),false),"1d4+2");
  const p = r.attackProfile(agent,{...item,mode:"Arremesso"},false,{energy:true});
  assert.equal(p.bonus,5);
  assert.equal(p.damageType,"Energia");
  assert.match(p.range,/Médio/);
  assert.equal(r.damageFormula(p,false),"2d4+2");
});

test("soqueira usa os dados de Artista Marcial com bônus e maldições", () => {
  const a = {...agent, nex:35, addedAbilities:[{name:"Artista Marcial"}]};
  const p = r.attackProfile(a,model("Soqueira",{Erosiva:true}));
  assert.equal(r.damageFormula(p,true),"2d8+1d8+3");
  assert.equal(r.rollWeaponDamage(p,true,()=>0).groups[1].type,"Morte");
});

test("o preço das maldições é cumulativo e continua após guardar a peça", () => {
  const item = model("Espada",{Predadora:true,Lancinante:true});
  const stored = {...item, equipped:false, acceptedCurses:r.acceptedCurses(item)};
  assert.equal(r.cursePrice(character(item)).Força,4);
  assert.equal(r.cursePrice(character(stored)).Vigor,4);
  assert.equal(r.cursePrice(character({...stored,equipped:true})).Vigor,4);
});

test("traje hazmat fornece resistência química e diferencia testes de área e ambiente", () => {
  const a = character(model("Traje hazmat"), model("heavy",{Antibombas:true}));
  assert.equal(r.damageResistances(a).get("Químico"),10);
  assert.equal(r.resistanceContexts(a,"Fortitude").length,2);
  assert.equal(r.resistanceContexts(a,"Luta").length,0);
});

test("origens dos marca-páginas distinguem bônus fixos, condicionais e treino temporário", () => {
  const stats = (origin,solo) => r.localSheetStats({...agent,origin,solo,load:0,mode:"sheet"});
  const base = stats("Acadêmico");
  assert.equal(stats("Ginasta").speed,base.speed+3);
  assert.equal(stats("Ginasta").defense,base.defense+2);
  const gymnast = r.localSheetStats({...agent,origin:"Ginasta",load:0,abilities:["Mobilidade Acrobática"],
    initialEdits:[{bonus:"+4 / +5"}]});
  assert.equal(gymnast.defense,base.defense+4);
  assert.equal(gymnast.speed,base.speed+5);
  assert.equal(stats("Revoltado",false).defense,base.defense);
  assert.equal(stats("Revoltado",true).effortLimit,base.effortLimit+1);
  const writer = {...agent,origin:"Escritor",readingSkill:"Ciências"};
  assert.equal(r.skillModifiers(writer,"Ciências").rank,5);
  assert.equal(r.skillModifiers({...writer,readingSkill:""},"Ciências").rank,0);
  assert.equal(r.skillModifiers({...writer,homebrew:{}},"Ciências").rank,0);
  const rebel = {...agent,origin:"Revoltado",solo:true};
  assert.equal(r.skillModifiers(rebel,"Ciências").total,1);
  const rider = {...agent,origin:"Gaudério Abutre",originUse:"Fraternidade Gaudéria"};
  const knife = model("Faca");
  assert.equal(r.attackProfile(rider,knife,false,{retaliate:true}).bonus,r.attackProfile(rider,knife).bonus+2);
});

test("Faixas da Vidência contam como uma única maldição especial de Morte", () => {
  const bands = model("Faixas da Vidência");
  assert.equal(bands.size,1);
  assert.equal(r.effectiveCategory(agent,bands),2);
  assert.match(r.inventoryIssue({...agent,prestige:20},[bands],0),/50 PP/);
  const acceptedCurses = r.acceptedCurses(bands);
  assert.equal(acceptedCurses.length,1);
  assert.equal(r.cursePrice({inventory:[{...bands,acceptedCurses,equipped:false}]}).Presença,2);
});

test("item amaldiçoado homebrew segue as regras de patente e preço da maldição", () => {
  const item = {name:"Pingente", kind:"item", category:2, size:1};
  r.setHomebrewItemCurse(item, "Sangue", "  Efeito da mesa.  ");
  assert.equal(item.curseEffect,"Efeito da mesa.");
  assert.match(r.inventoryIssue(agent,[item],0),/50 PP/);
  assert.equal(r.inventoryIssue({...agent,prestige:50},[item],0),"");
  assert.equal(r.effectiveCategory(agent,item),2);
  const equipped = {...item,equipped:true};
  assert.equal(r.cursePrice({...agent,inventory:[equipped]}).Força,2);
  const stored = {...item,equipped:false,acceptedCurses:r.acceptedCurses(equipped)};
  assert.equal(r.cursePrice({...agent,inventory:[stored]}).Vigor,2);
  r.setHomebrewItemCurse(item, "", "");
  assert.equal(r.inventoryIssue(agent,[{...item,category:0}],0),"");
  assert.equal(item.curseEffect,undefined);
});

test("munição homebrew compatível com balas curtas aceita Dum Dum e altera o crítico", () => {
  const ammo = {name:"Cartucho artesanal", kind:"item", itemType:"ammo", group:"Munições",
    ammoModel:"Balas curtas", category:0, size:1, mods:{"Dum Dum":true}};
  const weapon = model("Pistola");
  const a = character(ammo);
  assert(names(ammo).includes("Dum Dum"));
  assert.equal(r.attackProfile(a,weapon).supplies[0].name,ammo.name);
  assert.equal(r.attackProfile(a,weapon).multiplier,weapon.multiplier + 1);
});
