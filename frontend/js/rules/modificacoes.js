// Livro básico, pp. 101–107 e 114. O elemento do efeito determina os dados do teste.
const oppressorOf = {Conhecimento:"Sangue", Energia:"Conhecimento", Morte:"Energia", Sangue:"Morte"};

function affinityOf(character) {
  return character.nex >= 50 && Object.hasOwn(oppressorOf,character.affinity) ? character.affinity : "";
}

function affinityDice(character, element) {
  const own = affinityOf(character);
  if (!own) return 0;
  return element === own ? 2 : element === oppressorOf[own] ? -2 : 0;
}

// Livro básico, pp. 53, 60–66 e 144–147. O item salvo conserva os valores de fábrica.
// Cada chave aparece no máximo uma vez. O valor é true ou a escolha da melhoria.
const upgrades = [];
function upgrade(types, name, effect, element = "", choice = "") {
  upgrades.push({ types: types.split(" "), name, effect, element, choice });
}
const concealment = "−1 espaço e +5 em Crime para ocultar este item, mesmo sem treinamento.";
upgrade("melee gun", "Discreta", concealment);
upgrade("melee gun", "Tática", "Saque a arma como ação livre.");
upgrade("melee", "Certeira", "+2 no teste de ataque.");
upgrade("melee", "Cruel", "+2 no dano.");
upgrade("melee", "Perigosa", "+2 na margem de ameaça.");
upgrade("gun", "Alongada", "+2 no teste de ataque.");
upgrade("gun", "Calibre Grosso", "Um dado a mais no dano básico. Exige munição de calibre grosso.");
upgrade("gun", "Compensador", "Elimina a penalidade de −1d20 da rajada. Exige arma automática.");
upgrade("gun", "Ferrolho Automático", "Libera o modo Rajada.");
upgrade("gun", "Mira Laser", "+2 na margem de ameaça.");
upgrade("gun", "Mira Telescópica", "Aumenta o alcance em uma categoria. Permite Ataque Furtivo em qualquer alcance.");
upgrade("gun", "Silenciador", "Reduz em 2d20 a penalidade de Furtividade para se esconder no turno do disparo.");
upgrade("gun", "Visão de Calor", "O disparo ignora a camuflagem do alvo.");
upgrade("bullet", "Dum Dum", "+1 no multiplicador de crítico da arma que disparar esta bala.");
upgrade("bullet", "Explosiva", "+2d6 de dano adicional, inclusive no crítico.");
upgrade("heavy", "Antibombas", "O revestimento e a viseira protegem contra calor e estilhaços. Receba +5 nos testes de resistência contra efeitos de área. Apenas para proteção pesada.");
upgrade("heavy", "Blindada", "Placas de aço e cerâmica elevam a resistência a dano balístico, corte, impacto e perfuração de 2 para 5. Ocupa mais 1 espaço. Apenas para proteção pesada.");
upgrade("light", "Discreta", concealment + " Incompatível com Reforçada.");
upgrade("armor", "Reforçada", "+2 na Defesa e +1 espaço. Incompatível com Discreta.");
upgrade("accessory", "Aprimorado", "O bônus da perícia principal passa a +5.");
upgrade("accessory kit", "Discreto", concealment);
upgrade("accessory kit", "Função Adicional", "+2 em outra perícia aprovada pelo mestre.", "", "additional");
upgrade("accessory kit", "Aprimorado adicional", "O bônus da Função Adicional passa a +5.");
upgrade("accessory kit", "Instrumental", "Também serve como kit da perícia escolhida.", "", "kit");

upgrade("weapon", "Antielemento", "Gaste 2 PE antes do ataque contra uma criatura do elemento escolhido. Se acertar, some 4d8 ao dano.", "Conhecimento", "element");
upgrade("weapon", "Ritualística", "Pague o custo de um ritual de área ou com alvo de um ser para armazená-lo. Ao acertar, libere-o como ação livre no alvo e esvazie a arma. Escolha o ritual em Combate.", "Conhecimento");
upgrade("weapon", "Senciente", "Movimento e 2 PE para flutuar e atacar uma vez por rodada com os mesmos valores. Alcance mínimo curto. Mantenha por 1 PE no início do turno ou a arma cai. Apanhar exige movimento e soltar novamente é livre.", "Conhecimento");
upgrade("contact", "Empuxo", "Arremesse em alcance curto ou um passo além do alcance original, com mais um dado de dano. A arma retorna no turno e pode ser pega como reação.", "Energia");
upgrade("weapon", "Energética", "Por 2 PE no ataque, receba +5 para acertar. Todo o dano vira Energia e ignora resistência.", "Energia");
upgrade("weapon", "Vibrante", "Concede Ataque Extra uma vez por rodada por 2 PE. Se já conhece a habilidade, pague 1 PE.", "Energia");
upgrade("weapon", "Consumidora", "O alvo atingido fica lento pela cena. Por 2 PE ao atacar, também fica imóvel por uma rodada se for atingido.", "Morte");
upgrade("weapon", "Erosiva", "+1d8 de Morte. Por 2 PE ao atacar, um acerto causa também 2d4 de Morte no início dos próximos dois turnos da vítima.", "Morte");
upgrade("weapon", "Repulsora", "+2 de Defesa ao empunhar. Ao bloquear, gaste 2 PE por mais +5 na Defesa.", "Morte");
upgrade("weapon", "Lancinante", "+1d8 de Sangue. Este dado também se multiplica no crítico.", "Sangue");
upgrade("weapon", "Predadora", "Dobra a margem de ameaça antes dos demais ajustes. Ignora camuflagem e cobertura leves. Aumenta o alcance de armas à distância em uma categoria.", "Sangue");
upgrade("weapon", "Sanguinária", "Cada acerto causa sangramento cumulativo de 1d6 por rodada. No crítico o alvo fica fraco e você recebe 2d10 PV temporários.", "Sangue");

upgrade("armor", "Abascanta", "+5 para resistir a rituais. Uma vez por cena, use uma reação e pague o custo do ritual que o tem como alvo para refleti-lo ao conjurador, mantendo os parâmetros e assumindo as escolhas.", "Conhecimento");
upgrade("armor", "Profética", "Resistência a Conhecimento 10. Por 2 PE, role de novo um teste de resistência.", "Conhecimento");
upgrade("armor", "Sombria", "+5 em Furtividade, sem penalidade de carga nessa perícia. Por uma ação de movimento e 1 PE, disfarce a proteção de roupa comum.", "Conhecimento");
upgrade("armor", "Cinética", "+2 de Defesa e resistência a dano 2. Na proteção pesada a resistência é 5.", "Energia");
upgrade("armor", "Lépida", "+10 em Atletismo e +3 m de deslocamento. Por 2 PE, ignore terreno difícil, escale com o deslocamento normal e ignore dano de quedas de até 9 m até o fim do turno.", "Energia");
upgrade("armor", "Voltaica", "Resistência a Energia 10. Com movimento e 2 PE, emita arcos pela cena. Ao fim de cada turno seu, seres adjacentes sofrem 2d6 de Energia.", "Energia");
upgrade("armor", "Letárgica", "+2 de Defesa. Chance de ignorar o dano adicional de críticos e ataques furtivos de 25% ou 50% com proteção pesada.", "Morte");
upgrade("armor", "Repulsiva", "Resistência a Morte 10. Com movimento e 2 PE, cubra-se de Lodo pela cena. Quem o atacar corpo a corpo sofre 2d8 de Morte.", "Morte");
upgrade("armor", "Regenerativa", "Resistência a Sangue 10. Use uma ação de movimento e 1 PE para recuperar 1d12 PV.", "Sangue");
upgrade("armor", "Sádica", "No início do seu turno, ganhe +1 no ataque e no dano para cada 10 pontos de dano sofrido desde o fim do seu turno anterior.", "Sangue");

upgrade("accessory", "Carisma", "+1 em Presença, sem alterar os PE.", "Conhecimento");
upgrade("accessory", "Conjuração", "Empunhe para conjurar um ritual de 1º círculo sem componentes ou gestos. Se já o conhece, reduza o custo em 1 PE.", "Conhecimento", "ritual");
upgrade("accessory", "Escudo Mental", "Resistência mental 10.", "Conhecimento");
upgrade("accessory", "Reflexão", "Uma vez por rodada, pague o custo em PE de um ritual que tem você como alvo para devolvê-lo ao conjurador.", "Conhecimento");
upgrade("accessory", "Sagacidade", "+1 em Intelecto, sem conceder perícias nem graus de treinamento.", "Conhecimento");
upgrade("accessory", "Defesa", "+5 na Defesa.", "Energia");
upgrade("accessory", "Destreza", "+1 em Agilidade.", "Energia");
upgrade("accessory", "Potência", "+1 na DT de habilidades, poderes e rituais.", "Energia");
upgrade("accessory", "Esforço Adicional", "+5 PE após um dia de uso.", "Morte");
upgrade("accessory", "Disposição", "+1 em Vigor.", "Sangue");
upgrade("accessory", "Pujança", "+1 em Força.", "Sangue");
upgrade("accessory", "Vitalidade", "+15 PV após um dia de uso.", "Sangue");
upgrade("accessory", "Proteção Elemental", "Resistência 10 ao elemento escolhido, que também define o elemento desta maldição.", "Varia", "element");

function upgradeTypes(item) {
  if (item.kind === "weapon" || item.model === "Soqueira") {
    if (item.type === "Fogo") return ["weapon", "gun"];
    return item.type === "Disparo" ? ["weapon", "melee"] : ["weapon", "melee", "contact"];
  }
  if (["light", "heavy", "shield"].includes(item.kind)) return ["armor", item.kind];
  if (["Balas curtas", "Balas longas"].includes(item.model || item.ammoModel)) return ["bullet"];
  if (item.model === "Kit de perícia") return ["kit"];
  if (["Vestimenta", "Utensílio"].includes(item.model) || item.itemType === "accessory" || item.group === "Acessórios") return ["accessory"];
  return [];
}

function availableUpgrades(item) {
  const types = upgradeTypes(item);
  return upgrades.filter(entry => entry.types.some(type => types.includes(type)));
}

function accessorySkills() {
  return Object.keys(skillData).filter(name => !["Luta","Pontaria"].includes(name));
}

function upgradeChoices(entry) {
  switch (entry.choice) {
    case "kit": return [...kitSkills];
    case "additional": return accessorySkills();
    case "element": return variableElements;
    case "ritual": return ritualCatalog.filter(ritual => ritual.circle === 1)
      .flatMap(ritual => ritual.variable ? variableElements.map(element => ritual.name + " · " + element) : ritual.name)
      .sort((a, b) => a.localeCompare(b, "pt-BR"));
    default: return [];
  }
}

function selectedUpgrades(item) {
  if (!item.mods) return [];
  return availableUpgrades(item).filter(entry => item.mods[entry.name]).map(entry => ({
    ...entry, element: entry.element === "Varia" ? item.mods[entry.name] : entry.element,
    value: item.mods[entry.name],
  }));
}

function categoryCost(item) {
  const chosen = selectedUpgrades(item);
  return chosen.length + Number(chosen.some(entry => entry.element));
}

function upgradeIssue(item) {
  const m = item.mods || {};
  if (m.Compensador && !item.automatic && !m["Ferrolho Automático"]) return "Compensador exige uma arma automática.";
  if (m.Reforçada && m.Discreta) return "Reforçada e Discreta são incompatíveis.";
  if (m["Aprimorado adicional"] && !m["Função Adicional"]) return "Escolha Função Adicional antes de aprimorá-la.";
  if (m["Função Adicional"] && m["Função Adicional"] === item.accessorySkill) return "Escolha uma perícia diferente para a Função Adicional.";
  const elements = new Set(selectedUpgrades(item).map(entry => entry.element));
  for (const [b,a] of Object.entries(oppressorOf)) {
    if (elements.has(a) && elements.has(b)) return a + " e " + b + " são elementos opressores e não podem ficar no mesmo item.";
  }
  return "";
}

function equippedWith(character, name) {
  return character.inventory?.some(item => item.equipped && item.mods?.[name]) || false;
}

function equipmentAttributes(character) {
  const attributes = { ...character.attributes };
  for (const [key, name] of Object.entries({ Força:"Pujança", Agilidade:"Destreza", Intelecto:"Sagacidade", Vigor:"Disposição", Presença:"Carisma" })) {
    if (equippedWith(character, name)) attributes[key]++;
  }
  return attributes;
}

function modifiedSpaces(item) {
  const m = item.mods || {};
  return Number(!!m.Blindada) + Number(!!m.Reforçada) - Number(!!(m.Discreto || m.Discreta));
}

function armorProfile(item, character) {
  const m = item.mods || {};
  const heavy = item.kind === "heavy";
  const tank = heavy && activePower(character, "Tanque de Guerra") ? 2 : 0;
  const base = heavy ? 10 : item.kind === "shield" ? 2 : 5;
  const defense = base + tank + (m.Reforçada ? 2 : 0) + (m.Cinética || m.Letárgica ? 2 : 0);
  const physical = heavy ? (m.Blindada ? 5 : 2) + tank : 0;
  const general = m.Cinética ? (heavy ? 5 : 2) + tank : 0;
  const fortification = m.Letárgica ? (heavy ? 50 : 25) : 0;
  return { defense, base, physical, general, fortification };
}

function equipmentEffects(character) {
  const worn = (character.inventory || []).filter(i => i.equipped);
  const armor = worn.filter(i => ["heavy","light","shield"].includes(i.kind));
  const profiles = armor.map(item => armorProfile(item, character));
  const defense = profiles.reduce((sum, p) => sum + p.defense - p.base, 0)
    + Math.max(equippedWith(character,"Defesa") ? 5 : 0, equippedWith(character,"Repulsora") ? 2 : 0);
  return {
    defense, fortification: profiles.reduce((sum, p) => sum + p.fortification, 0),
    spaces: armor.reduce((sum, item) => sum + itemSize(item, character) - gear[item.kind].size, 0),
    speed: equippedWith(character, "Lépida") ? 3 : 0,
    life: worn.some(i => i.fullDay && i.mods?.Vitalidade) ? 15 : 0,
    effort: worn.some(i => i.fullDay && i.mods?.["Esforço Adicional"]) ? 5 : 0,
  };
}

function equipmentSkillEffect(character, name) {
  let effect = {bonus:0, source:""};
  for (const item of character.inventory || []) {
    if (!item.equipped) continue;
    const m = item.mods || {};
    let bonus = 0;
    if (item.accessorySkill === name && item.model !== "Kit de perícia") bonus = Math.max(bonus, m.Aprimorado ? 5 : 2);
    if (m["Função Adicional"] === name) bonus = Math.max(bonus, m["Aprimorado adicional"] ? 5 : 2);
    if (name === "Atletismo" && m.Lépida) bonus = Math.max(bonus, 10);
    if (name === "Furtividade" && m.Sombria) bonus = Math.max(bonus, 5);
    const table = itemSkillBonus(item);
    if (table?.skill === name) bonus = Math.max(bonus, table.bonus);
    if (bonus > effect.bonus) effect = {bonus, source:item.name || item.model || "Equipamento"};
  }
  return effect;
}

function itemSkillBonus(item) {
  const match = /^\+(\d{1,2})\s+(?:em|na perícia)\s+(.+)$/iu.exec(String(item.bonus ?? "").trim());
  if (!match) return null;
  const skill = Object.keys(skillData).find(name => name.localeCompare(match[2], "pt-BR", {sensitivity:"base"}) === 0);
  return skill ? {skill, bonus:Number(match[1])} : null;
}

function equipmentSkill(character, name) {
  return equipmentSkillEffect(character,name).bonus;
}

// O preço começa ao usar o item e continua até o intervalo entre missões (p. 145).
const curseAttributes = { Conhecimento:["Intelecto"], Energia:["Agilidade"], Morte:["Presença"], Sangue:["Força","Vigor"] };

function acceptedCurses(item) {
  const accepted = new Set(item.acceptedCurses || []);
  if (item.equipped) {
    if (item.specialCurse) accepted.add(item.paranormalElement + "/" + (item.model || "Homebrew"));
    for (const entry of selectedUpgrades(item)) {
      if (entry.element) accepted.add(entry.element + "/" + entry.name);
    }
  }
  return [...accepted];
}

function cursePrice(character) {
  const price = {};
  for (const item of character.inventory || []) {
    for (const id of acceptedCurses(item)) {
      for (const attribute of curseAttributes[id.split("/")[0]] || []) {
        price[attribute] = (price[attribute] || 0) + 2;
      }
    }
  }
  return price;
}

function resistanceContexts(character, skill) {
  const contexts = [];
  if (["Fortitude","Reflexos","Vontade"].includes(skill)) {
    if (equippedWith(character,"Antibombas")) contexts.push("Efeito de área");
    if (equippedWith(character,"Abascanta")) contexts.push("Ritual");
    if (character.inventory?.some(item => item.equipped && item.model === "Traje hazmat")) contexts.push("Efeito ambiental");
  }
  if (skill === "Crime" && character.inventory?.some(item => item.mods?.Discreta || item.mods?.Discreto)) {
    contexts.push("Ocultar item discreto");
  }
  return contexts;
}
