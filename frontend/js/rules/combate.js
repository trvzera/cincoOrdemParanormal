// Ataque e dano usam dados separados. Somente os dados básicos entram no multiplicador.
function workWeapon(character, item) {
  return !character.homebrew && character.origin === "Operário" && item.workTool && item.proficiency !== "pesadas";
}

function proficient(character, item) {
  const extra = character.extraProficiencies || [];
  if (item.kind === "light") return ["Combatente", "Especialista"].includes(character.className) || extra.includes("light");
  if (item.kind === "heavy" || item.kind === "shield") return activePower(character, "Proteção Pesada") || extra.includes("heavy");
  if (item.proficiency === "simples" || extra.includes(item.proficiency) || workWeapon(character, item)) return true;
  if (item.type === gun && item.ammo === "Balas longas" && activePower(character, "Mira de Elite")) return true;
  if (item.proficiency === "pesadas") return activePower(character, "Armamento Pesado");
  return character.className === "Combatente" ||
    activePower(character, item.type === gun ? "Balística Avançada" : "Ninja Urbano");
}

function protectionPenalty(character, attribute) {
  if (!["Força", "Agilidade"].includes(attribute)) return 0;
  return character.inventory?.some(item => gear[item.kind] && item.equipped && !proficient(character, item)) ? 2 : 0;
}

function weaponModes(item) {
  const modes = [item.type];
  if (item.type === melee) modes.push("Arremesso");
  if (item.automatic || item.mods?.["Ferrolho Automático"]) modes.push("Rajada");
  if (item.type === gun) modes.push("Coronhada");
  return modes;
}

function attackLabel(item, mode) {
  if (mode === gun) return "Tiro";
  return mode === melee ? item.damageType : mode;
}

function combatWeapon(character, item) {
  if (item.model !== "Soqueira") return item;
  const martial = activePower(character, "Artista Marcial");
  const faces = !martial ? 3 : character.nex >= 70 ? 10 : character.nex >= 35 ? 8 : 6;
  return { ...item, type:melee, grip:lightGrip, proficiency:"simples", damage:"1d" + faces,
    damageType:"Impacto", threat:20, multiplier:2, range:melee, agile:martial };
}

function compatibleAmmo(character, item) {
  if (!item.ammo) return [];
  return (character.inventory || []).filter(pack => hasSupply([pack], item.ammo)
    && Boolean(pack.thickAmmo) === Boolean(item.mods?.["Calibre Grosso"]));
}

function parseWeaponDamage(raw) {
  const parts = /^([1-9]\d?d[1-9]\d{0,2})([+-]\d{1,4})?$/.exec(raw.replaceAll(" ","").replace("−","-").toLowerCase());
  return parts ? {dice:parts[1], bonus:Number(parts[2] || 0)} : null;
}

function weaponRange(item, mode) {
  if (mode === "Coronhada" || mode === melee) return melee;
  const ranges = [shortRange, mediumRange, "Longo · 36 m", "Extremo · 90 m"];
  if (mode === "Arremesso") {
    const base = item.throwable ? Math.max(0,ranges.indexOf(item.range)) : 0;
    return ranges[Math.min(3,base + Number(Boolean(item.mods?.Empuxo && item.throwable)))];
  }
  const step = Number(!!item.mods?.["Mira Telescópica"]) + Number(!!item.mods?.Predadora);
  return ranges[Math.min(3, Math.max(0, ranges.indexOf(item.range)) + step)];
}

function atrozAttackBonus(effect) {
  if (typeof effect === "object" && effect) return effect.bonus || 0;
  return effect ? effect > 1 ? 5 : 2 : 0;
}

function attackProfile(character, item, overload, actions = {}) {
  item = combatWeapon(character, item);
  const attributes = equipmentAttributes(character);
  const m = item.mods || {};
  const mode = weaponModes(item).includes(item.mode) ? item.mode : item.type;
  const butt = mode === "Coronhada";
  const close = mode === melee || butt;
  const ranged = !close && mode !== "Arremesso";
  const firearm = ranged && item.type === gun;
  const supplies = butt ? [] : compatibleAmmo(character, item);
  const ammo = supplies[actions.pack] || supplies[0];
  const energized = Boolean(m.Energética && actions.energy);
  const skill = butt ? "Luta" : mode === melee ? item.skill || "Luta" : "Pontaria";
  const agileWeapon = mode === melee && item.agile;
  const agileAttack = mode === melee && skill === "Luta" && Boolean(agileWeapon || item.agileAttack);
  const canUseAgility = agileAttack && attributes.Agilidade > attributes.Força;
  const defaultAttribute = skill === "Luta"
    ? (canUseAgility ? "Agilidade" : "Força")
    : (attributeCodes[skillData[skill]?.[0]] ?? (close ? "Força" : "Agilidade"));
  const selectedAttribute = mode === melee && skill !== "Pontaria" ? item.attribute : null;
  const agilityBlocked = skill === "Luta" && selectedAttribute === "Agilidade" && !canUseAgility;
  const attribute = !selectedAttribute || selectedAttribute === "Automático" || agilityBlocked
    ? defaultAttribute
    : selectedAttribute;
  const modifiers = skillModifiers(character, skill, overload);
  const power = name => activePower(character, name);
  const work = Boolean(workWeapon(character, item));
  const master = Boolean(item.favorite && power("A Favorita") && power("Máquina de Matar"));
  const hasTraining = butt || proficient(character, item);
  const penalties = [];
  const conditions = testPenalty(activeConditions(character), attribute, skill, true);
  if (conditions) penalties.push(["Condições", conditions]);
  if (protectionPenalty(character, attribute)) penalties.push(["Proteção sem proficiência", 2]);
  if (!hasTraining) penalties.push(["Arma sem proficiência", 2]);
  if (mode === "Rajada" && !m.Compensador) penalties.push(["Rajada", 1]);
  if (mode === "Arremesso" && !item.throwable && !m.Empuxo) penalties.push(["Arremesso improvisado", 1]);
  if (item.chainsaw) penalties.push(["Motosserra", 1]);
  const score = attributes[attribute] - penalties.reduce((sum, [, n]) => sum + n, 0);
  const unsupported = firearm && item.tripod && !item.supported && attributes.Força < 4;
  const sadism = equippedWith(character, "Sádica") ? character.sadismBonus || 0 : 0;
  const accuracy = m.Certeira || (firearm && m.Alongada) ? 2 : 0;
  const atrozEffect = item.type === melee ? item.atroz : null;
  const atroz = atrozEffect?.tier ?? atrozEffect ?? 0;
  const retaliation = actions.retaliate && !character.homebrew && character.originUse === "Fraternidade Gaudéria"
    ? learnedBonus(character, "Fraternidade Gaudéria") : 0;
  const bonus = modifiers.total + retaliation + atrozAttackBonus(atrozEffect) + accuracy + sadism + (energized ? 5 : 0) + Number(work) + (item.attackBonus || 0) - (unsupported ? 5 : 0);
  const formula = butt ? (item.grip === doubleGrip ? "1d6" : "1d4") :
    item.twoHands && item.twoHandDamage ? item.twoHandDamage : item.damage;
  const [baseCount, faces] = formula.split("d").map(Number);
  const count = baseCount + Number(!!(firearm && m["Calibre Grosso"]));
  const damageType = energized ? "Energia" : butt ? "Impacto" : item.damageType;
  const agileDamage = mode === melee && item.agile && attribute === "Agilidade" &&
    attributes.Agilidade > attributes.Força;
  const damageAttribute = (mode === melee && item.damageAttribute !== "Automático" && item.damageAttribute) || (close || mode === "Arremesso" || item.strength
    ? (agileDamage ? "Agilidade" : "Força") : "Nenhum");
  const damageParts = [];
  if (damageAttribute !== "Nenhum") damageParts.push([damageAttribute, attributes[damageAttribute]]);
  if (item.model === "Soqueira") damageParts.push(["Soqueira", 1]);
  if (m.Cruel) damageParts.push(["Cruel", 2]);
  if (sadism) damageParts.push(["Sádica", sadism]);
  if (work) damageParts.push(["Ferramenta de Trabalho", 1]);
  if (close && !character.homebrew && character.origin === "Lutador") damageParts.push(["Mão Pesada", learnedBonus(character, "Mão Pesada")]);
  if (firearm && !character.homebrew && character.origin === "Militar") damageParts.push(["Para Bellum", learnedBonus(character, "Para Bellum")]);
  if (firearm && power("Balística Avançada")) damageParts.push(["Balística Avançada", learnedBonus(character, "Balística Avançada")]);
  if (firearm && item.ammo === "Balas longas" && power("Mira de Elite")) damageParts.push(["Mira de Elite", attributes.Intelecto]);
  if (!firearm && mode !== "Arremesso" && power("Ninja Urbano")) damageParts.push(["Ninja Urbano", learnedBonus(character, "Ninja Urbano")]);
  if (ranged && power("Tiro Certeiro")) damageParts.push(["Tiro Certeiro", attributes.Agilidade]);
  const fixed = item.twoHands && item.twoHandDamage ? item.twoHandBonus : item.baseDamageBonus;
  if (!butt && fixed) damageParts.push(["Arma",fixed]);
  if (item.damageBonus) damageParts.push(["Extra", item.damageBonus]);
  const damageBonus = damageParts.reduce((sum, [, value]) => sum + value, 0);
  const extraDice = Number(!!(m.Empuxo && mode === "Arremesso")) + Number(master) + Number(mode === "Rajada") + Number(close && power("Golpe Pesado"));
  const aimed = firearm && item.sniper && item.aimed && skillModifiers(character, "Pontaria").rank >= 10;
  const additional = [];
  const curse = (item.type === melee ? item : ammo)?.weaponRitual;
  if (Number.isInteger(curse?.count) && curse.count > 0 && curse.count <= 20) {
    additional.push({count:curse.count,faces:6,type:curse.element});
  }
  if (ammo?.mods?.Explosiva) additional.push({count:2, faces:6, type:damageType});
  if (m.Lancinante) additional.push({count:1, faces:8, type:energized ? "Energia" : "Sangue", multiply:true});
  if (m.Erosiva) additional.push({count:1, faces:8, type:energized ? "Energia" : "Morte"});
  if (m.Antielemento && actions.anti) additional.push({count:4, faces:8, type:damageType});
  const baseThreat = butt ? 20 : item.threat;
  const margin = 21 - (21 - baseThreat) * (m.Predadora ? 2 : 1);
  const threat = Math.max(2, margin - (atroz === 3 ? 2 : Number(!!atroz)) - (m.Perigosa || (firearm && m["Mira Laser"]) ? 2 : 0) - Number(work) - 2 * Number(master) - Number(power("Golpe de Sorte")) - (aimed ? 5 : 0));
  return { mode, skill, attribute, defaultAttribute, agileWeapon, canUseAgility, modifiers, hasTraining, unsupported, penalties, score, bonus, damageParts,
    damageBonus, damageAttribute, count, faces, extraDice, damageType, threat, multiplier: butt ? 2 : item.multiplier + (atroz === 3 ? 2 : 0) + Number(!!ammo?.mods?.["Dum Dum"]),
    supplies, accuracy, energized, additional, range: weaponRange(item, mode),
    chainsaw: item.chainsaw, ammo: butt ? null : item.ammo };
}

function additionalDamage(profile, critical) {
  return (profile.additional || []).map(group => ({...group,
    count: group.count * (critical && group.multiply ? profile.multiplier : 1),
  }));
}

function damageFormula(profile, critical) {
  const { count, faces, extraDice, damageBonus, multiplier } = profile;
  const dice = count * (critical ? multiplier : 1) + extraDice;
  const extras = additionalDamage(profile, critical).map(g => "+" + g.count + "d" + g.faces).join("");
  return dice + "d" + faces + extras + (damageBonus ? (damageBonus > 0 ? "+" : "") + damageBonus : "");
}

function rollWeaponDamage(profile, critical, random = Math.random) {
  const { count, faces, multiplier, extraDice, damageBonus } = profile;
  let amount = count * (critical ? multiplier : 1) + extraDice;
  const dice = [];
  for (let i = 0; i < amount; i++) {
    const value = 1 + Math.floor(random() * faces);
    dice.push(value);
    if (profile.chainsaw && value === 6 && amount < 1000) amount++;
  }
  const groups = [{type:profile.damageType, value:Math.max(0, dice.reduce((sum, n) => sum + n, damageBonus))}];
  for (const group of additionalDamage(profile, critical)) {
    let value = 0;
    for (let i = 0; i < group.count; i++) {
      const die = 1 + Math.floor(random() * group.faces);
      dice.push(die);
      value += die;
    }
    groups.push({type:group.type, value});
  }
  return { dice, groups, total: groups.reduce((sum, group) => sum + group.value, 0) };
}
