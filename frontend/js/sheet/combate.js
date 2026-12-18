const combatWeapons = document.querySelector("#combat-weapons");
const combatItems = document.querySelector("#combat-items");

function combatButton(parent, title, name, action) {
  const button = textNode(parent, "button", title);
  button.type = "button";
  button.className = "secondary-button";
  button.setAttribute("aria-label", title + " · " + name);
  button.onclick = action;
  return button;
}

function damageRoll(item, profile, critical) {
  const result = rollWeaponDamage(profile, critical);
  const title = critical ? "Dano crítico ×" + profile.multiplier : "Dano";
  presentRoll({
    title: item.name, subtitle: title + " · " + profile.damageType,
    dice: result.dice, total: result.total, detail: damageFormula(profile, critical),
    result: critical ? "critical" : "normal", label: "Dano total",
  });
}

function weaponCard(item, index) {
  const card = textNode(combatWeapons, "article", "");
  card.className = "weapon-card";
  card.dataset.index = index;
  const header = textNode(card, "header", "");
  textNode(header, "h3", item.name);
  const tag = textNode(header, "span", "");
  const description = textNode(card,"p","");
  const attackSetup = textNode(card, "div", "");
  attackSetup.className = "attack-setup";
  const attackRule = textNode(attackSetup, "strong", "");
  attackRule.id = "attack-rule-" + index;
  const changeAttack = combatButton(attackSetup, "Trocar perícia/atributo", item.name, () => {
    fields.hidden = !fields.hidden;
    changeAttack.setAttribute("aria-expanded", String(!fields.hidden));
  });
  const fields = textNode(card, "div", "");
  fields.className = "combat-fields";
  fields.id = "attack-fields-" + index;
  fields.hidden = true;
  changeAttack.setAttribute("aria-expanded", "false");
  changeAttack.setAttribute("aria-controls", fields.id);
  const preview = textNode(card, "p", "");
  preview.className = "attack-preview";
  preview.setAttribute("role","status");
  const notes = textNode(card, "p", "");
  notes.className = "warning";
  const ammo = textNode(card, "div", "");
  ammo.className = "supply-line";
  const ammoStatus = textNode(ammo, "span", "");
  const addAmmo = textNode(ammo, "button", "Adicionar munição");
  addAmmo.className = "secondary-button";
  addAmmo.setAttribute("aria-haspopup", "dialog");
  addAmmo.onclick = () => editItem(-1, profile.ammo, () =>
    combatWeapons.querySelector(`[data-index="${index}"] .combat-actions .primary-button`));
  const actions = textNode(card,"div","");
  actions.className = "combat-actions";
  const options = textNode(card,"details","");
  textNode(options, "summary", "Ajustar ataque e dano");
  const tweaks = textNode(options,"div","");
  tweaks.className = "combat-fields";
  const breakdown = textNode(options,"p","");
  const controls = {};
  let profile;
  function change(key, value) {
    const updated = { ...item, [key]: value };
    if (key === "mode") {
      delete updated.skill;
      delete updated.attribute;
      delete updated.damageAttribute;
      delete updated.agileAttack;
    }
    const inventory = [...agent.inventory];
    inventory[index] = updated;
    if (saveChanges({inventory})) item = updated;
    refresh();
  }

  function field(parent, key, title, choices) {
    const label = textNode(parent,"label",title);
    label.className = "field";
    const control = document.createElement(choices ? "select" : "input");
    control.name = key;
    if (choices) {
      for (const value of choices) control.add(new Option(value, value));
      control.onchange = () => change(key, control.value);
    } else {
      control.type = "number";
      control.step = "1";
      control.onchange = () => {
        if (!control.value) control.value = "0";
        if (Number.isSafeInteger(control.valueAsNumber)) change(key, control.valueAsNumber);
        else refresh();
      };
    }
    label.append(control);
    controls[key] = control;
  }
  field(fields,"skill","Perícia",["Luta","Pontaria",...skills.filter(s => !["Luta","Pontaria"].includes(s))]);
  field(fields,"attribute","Atributo",["Automático", ...attributeNames]);
  if (weaponModes(item).length > 1) field(tweaks,"mode","Modo",weaponModes(item));
  field(tweaks,"damageAttribute","Atributo do dano",["Automático","Nenhum",...attributeNames]);
  field(tweaks,"attackBonus","Extra no ataque");
  field(tweaks,"damageBonus","Extra no dano");
  for (const [key, text, enabled] of [
    ["agileAttack","Uma regra deste ataque permite usar Agilidade com Luta",true],
    ["supported","Arma apoiada",item.tripod],
    ["aimed","Mirar · Veterano em Pontaria",item.sniper],
  ]) {
    if (!enabled) continue;
    const label = textNode(key === "agileAttack" ? fields : tweaks,"label","");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = Boolean(item[key]);
    check.onchange = () => change(key,check.checked);
    label.append(check,text);
    controls[key] = check;
  }
  const attack = combatButton(actions, "Ataque", item.name, () => rollTest(profile.attribute, profile.skill, {item,profile}));
  attack.className = "primary-button";
  attack.setAttribute("aria-describedby", attackRule.id);
  attack.insertAdjacentHTML("afterbegin", icon("d20"));
  combatButton(actions, "Dano", item.name, () => damageRoll(item,profile,false));
  combatButton(actions, "Crítico", item.name, () => damageRoll(item,profile,true));
  combatButton(options, "Restaurar padrão", item.name, () => {
    const inventory = [...agent.inventory];
    const next = { ...item };
    for (const key of Object.keys(controls)) delete next[key];
    inventory[index] = next;
    if (saveChanges({inventory})) item = next;
    refresh();
  });

  function refresh() {
    profile = attackProfile(agent,item,calculated.overloaded);
    const p = profile;
    attackRule.textContent = p.skill + " · " + p.attribute;
    for (const [key, field] of Object.entries(controls)) {
      if (field.type === "checkbox") field.checked = Boolean(item[key]);
      else if (field.type === "number") field.value = item[key] ?? 0;
      else if (key === "damageAttribute") field.value = item[key] || "Automático";
      else field.value = item[key] || p[key];
    }
    const attribute = controls.attribute;
    attribute.options[0].textContent = "Automático · " + p.defaultAttribute;
    const agility = [...attribute.options].find(option => option.value === "Agilidade");
    agility.disabled = p.skill === "Luta" && !p.canUseAgility;
    attribute.value = (agility.disabled && item.attribute === "Agilidade") ? "Automático" : item.attribute || "Automático";
    controls.agileAttack.parentElement.hidden = p.skill !== "Luta" || p.agileWeapon;
    tag.textContent = p.threat + "/×" + p.multiplier;
    description.textContent = [damageFormula(p,false) + " " + p.damageType, p.mode,
      p.mode === "Arremesso" ? shortRange : p.mode === "Coronhada" || p.mode === melee ? "" : item.range, item.agile && "Ágil"].filter(Boolean).join(" · ");
    const dice = p.score > 0 ? p.score + "d20" : (2 - p.score) + "d20 (menor)";
    preview.textContent = p.attribute + " · " + dice + " " + signed(p.bonus) + " · Crítico " + damageFormula(p,true);
    const warnings = p.penalties.map(([name, count]) => name + " −" + count + "d20");
    if (p.unsupported) warnings.push("Sem apoio −5");
    const missingAmmo = p.ammo && !hasSupply(agent.inventory, p.ammo);
    ammo.hidden = !p.ammo;
    addAmmo.hidden = !missingAmmo;
    ammoStatus.textContent = p.ammo ? p.ammo + (missingAmmo ? " · faltando" : " · no inventário") : "";
    ammoStatus.classList.toggle("warning", Boolean(missingAmmo));
    attack.disabled = Boolean(missingAmmo && !freeMode());
    if (trainedOnly.has(p.skill) && !p.modifiers.rank) warnings.push("Esta perícia exige treinamento");
    notes.textContent = warnings.join(" · ");
    notes.hidden = !warnings.length;
    breakdown.textContent = [
      "Ataque · " + ranks[p.modifiers.rank / 5] + " " + signed(p.modifiers.rank) + ", extra da perícia " + signed(p.modifiers.extra) +
        (p.modifiers.penalty ? ", carga −" + p.modifiers.penalty : "") + ".",
      "Dano · " + p.count + "d" + p.faces + (p.extraDice ? " + " + p.extraDice + "d" + p.faces + " adicional" : "") +
        p.damageParts.map(([name,value]) => ", " + name + " " + signed(value)).join("") + ".",
      item.group + " · " + (p.hasTraining ? "Com proficiência" : "Sem proficiência") + ".",
      item.note, item.notes,
    ].filter(Boolean).join("\n");
  }
  refresh();
}

function showCombat() {
  if (!calculated) return;
  combatWeapons.replaceChildren();
  combatItems.replaceChildren();
  const items = agent.inventory.map((item,index) => ({item,index})).sort((a,b) => compareNames(a.item.name,b.item.name));
  for (const {item,index} of items) {
    if (item.kind === "weapon" && item.equipped) weaponCard(item,index);
  }
  if (!combatWeapons.children.length) {
    textNode(combatWeapons,"p","Nenhuma arma equipada. Equipe uma arma no inventário para rolar ataques e dano.").className = "combat-empty";
  }
  const tools = items.filter(({item}) => item.kind === "item" && item.damage);
  if (tools.length) textNode(combatItems,"h3","Itens de combate").className = "entry-section";
  for (const {item} of tools) {
    const [count,faces] = item.damage.split("d").map(Number);
    combatButton(combatItems,item.name + " · " + itemSummary(item), "Rolar dano", () =>
      damageRoll(item,{count,faces,extraDice:0,damageBonus:0,damageType:item.damageType},false));
  }
}
