// Ataque e dano usam dados separados. Somente os dados básicos entram no multiplicador.
function workWeapon(character, item) {
  return !character.homebrew && character.origin === "Operário" && item.workTool && item.proficiency !== "pesadas";
}

function proficient(character, item) {
  const extra = character.extraProficiencies || [];
  if (item.kind === "light") return character.className !== "Ocultista" || extra.includes("light");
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
  if (item.automatic) modes.push("Rajada");
  if (item.type === gun) modes.push("Coronhada");
  return modes;
}

function attackProfile(character, item, overload) {
  const mode = weaponModes(item).includes(item.mode) ? item.mode : item.type;
  const butt = mode === "Coronhada";
  const close = mode === melee || butt;
  const ranged = !close && mode !== "Arremesso";
  const firearm = ranged && item.type === gun;
  const skill = item.skill || (close ? "Luta" : "Pontaria");
  const agileWeapon = mode === melee && item.agile;
  const agileAttack = skill === "Luta" && Boolean(agileWeapon || item.agileAttack);
  const canUseAgility = agileAttack && character.attributes.Agilidade > character.attributes.Força;
  const defaultAttribute = skill === "Luta"
    ? (canUseAgility ? "Agilidade" : "Força")
    : (attributeCodes[skillData[skill]?.[0]] ?? (close ? "Força" : "Agilidade"));
  const selectedAttribute = item.attribute;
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
  if (mode === "Rajada") penalties.push(["Rajada", 1]);
  if (mode === "Arremesso" && !item.throwable) penalties.push(["Arremesso improvisado", 1]);
  if (item.chainsaw) penalties.push(["Motosserra", 1]);
  const score = character.attributes[attribute] - penalties.reduce((sum, [, n]) => sum + n, 0);
  const unsupported = firearm && item.tripod && !item.supported && character.attributes.Força < 4;
  const bonus = modifiers.total + Number(work) + (item.attackBonus || 0) - (unsupported ? 5 : 0);
  const formula = butt ? (item.grip === doubleGrip ? "1d6" : "1d4") :
    item.twoHands && item.twoHandDamage ? item.twoHandDamage : item.damage;
  const [count, faces] = formula.split("d").map(Number);
  const damageType = butt ? "Impacto" : item.damageType;
  const agileDamage = item.agile && attribute === "Agilidade" &&
    character.attributes.Agilidade > character.attributes.Força;
  const damageAttribute = (item.damageAttribute !== "Automático" && item.damageAttribute) || (close || mode === "Arremesso" || item.strength
    ? (agileDamage ? "Agilidade" : "Força") : "Nenhum");
  const damageParts = [];
  if (damageAttribute !== "Nenhum") damageParts.push([damageAttribute, character.attributes[damageAttribute]]);
  if (work) damageParts.push(["Ferramenta de Trabalho", 1]);
  if (close && !character.homebrew && character.origin === "Lutador") damageParts.push(["Mão Pesada", 2]);
  if (firearm && !character.homebrew && character.origin === "Militar") damageParts.push(["Para Bellum", 2]);
  if (firearm && power("Balística Avançada")) damageParts.push(["Balística Avançada", 2]);
  if (firearm && item.ammo === "Balas longas" && power("Mira de Elite")) damageParts.push(["Mira de Elite", character.attributes.Intelecto]);
  if (!firearm && mode !== "Arremesso" && power("Ninja Urbano")) damageParts.push(["Ninja Urbano", 2]);
  if (ranged && power("Tiro Certeiro")) damageParts.push(["Tiro Certeiro", character.attributes.Agilidade]);
  if (item.damageBonus) damageParts.push(["Extra", item.damageBonus]);
  const damageBonus = damageParts.reduce((sum, [, value]) => sum + value, 0);
  const extraDice = Number(master) + Number(mode === "Rajada") + Number(close && power("Golpe Pesado"));
  const aimed = firearm && item.sniper && item.aimed && skillModifiers(character, "Pontaria").rank >= 10;
  const threat = Math.max(2, (butt ? 20 : item.threat) - Number(work) - 2 * Number(master) - Number(power("Golpe de Sorte")) - (aimed ? 5 : 0));
  return { mode, skill, attribute, defaultAttribute, agileWeapon, canUseAgility, modifiers, hasTraining, unsupported, penalties, score, bonus, damageParts,
    damageBonus, damageAttribute, count, faces, extraDice, damageType, threat, multiplier: butt ? 2 : item.multiplier,
    chainsaw: item.chainsaw, ammo: butt ? null : item.ammo };
}

function damageFormula(profile, critical) {
  const { count, faces, extraDice, damageBonus, multiplier } = profile;
  const dice = count * (critical ? multiplier : 1) + extraDice;
  return dice + "d" + faces + (damageBonus ? (damageBonus > 0 ? "+" : "") + damageBonus : "");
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
  return { dice, total: Math.max(0, dice.reduce((sum, n) => sum + n, damageBonus)) };
}
