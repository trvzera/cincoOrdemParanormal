const combatWeapons = document.querySelector("#combat-weapons");
const combatItems = document.querySelector("#combat-items");
const combatPinned = document.querySelector("#combat-pinned");

function combatEntryPinned(row) {
  return (agent.combatEntries || []).includes(combatEntryKey(row));
}

function toggleCombatEntry(row) {
  const key = combatEntryKey(row);
  const entries = new Set(agent.combatEntries || []);
  if (entries.has(key)) entries.delete(key);
  else entries.add(key);
  if (saveChanges({combatEntries:[...entries]})) showCombatShortcuts();
}

function appendCombatToggle(parent,name,selected,toggle) {
  const button = textNode(parent,"button","");
  button.type = "button";
  function update() {
    button.setAttribute("aria-pressed",String(selected()));
    button.textContent = selected() ? "No combate" : "Equipar no combate";
    button.setAttribute("aria-label",(selected() ? "Remover do combate" : "Equipar no combate") + " · " + name);
  }
  button.onclick = () => { toggle(); update(); };
  update();
}

function showCombatShortcuts() {
  if (!calculated) return;
  const open = new Set([...combatPinned.querySelectorAll("details[open]")].map(card => card.dataset.key));
  combatPinned.replaceChildren();
  const entries = [...ownedEntries(agent,true),...ownedEntries(agent,false)].filter(combatEntryPinned);
  const items = agent.inventory.map((item,index) => ({item,index})).filter(({item}) => item.combatReady);
  combatPinned.hidden = !entries.length && !items.length;
  if (combatPinned.hidden) return;
  textNode(combatPinned,"h3","Atalhos de combate").className = "entry-section";
  function cardFor(key,title,data) {
    const card = textNode(combatPinned,"details","");
    card.className = "owned-entry";
    card.dataset.key = key;
    card.open = open.has(key);
    const head = textNode(card,"summary","");
    cardHeading(head,card,{...data,name:title});
    const body = textNode(card,"div","");
    body.className = "entry-body";
    return body;
  }
  for (const row of entries) {
    const body = cardFor(combatEntryKey(row),row.data.name,row.data);
    cardDetails(body,row.data);
    if (row.ritual || row.entry.homebrew || row.data.cost) {
      const actions = textNode(body,"div","");
      actions.className = "combat-actions entry-choice";
      combatButton(actions,row.ritual ? "Conjurar" : "Usar habilidade",row.data.name,() =>
        row.ritual ? openCasting(row) : openAbilityUse(row)).setAttribute("aria-haspopup","dialog");
    }
  }
  for (const {item,index} of items) {
    const body = cardFor("item/" + index,item.name,{element:item.paranormalElement});
    const description = [itemSummary(item,true),item.bonus,item.note,item.notes,item.curseEffect].filter(Boolean);
    for (const detail of description) textNode(body,"p",detail);
    const actions = textNode(body,"div","");
    actions.className = "combat-actions entry-choice";
    if (!item.broken && item.kind === "item" && item.damage) {
      const [count,faces] = item.damage.split("d").map(Number);
      combatButton(actions,"Rolar dano",item.name,() =>
        damageRoll(item,{count,faces,extraDice:0,damageBonus:0,damageType:item.damageType},false));
    }
    const ritual = ritualFromAccessory(item);
    if (ritual) combatButton(actions,"Conjurar",item.name,() =>
      openCasting({entry:ritual,data:cardData(ritual,true),accessory:true})).setAttribute("aria-haspopup","dialog");
    combatButton(actions,"Editar item",item.name,() => editItem(index)).setAttribute("aria-haspopup","dialog");
  }
}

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
    notes: [
      result.groups.length > 1 && result.groups.map(g => g.value + " " + g.type).join(" · "),
      profile.energized && "Ignora resistência a dano.",
      item.mods?.Sanguinária && "Sangramento +1d6 por rodada." + (critical ? " Alvo fraco. Receba 2d10 PV temporários." : ""),
      item.mods?.Consumidora && "Alvo lento pela cena.",
    ].filter(Boolean),
    result: critical ? "critical" : "normal", label: "Dano total",
  });
}

function weaponCard(item, index) {
  const card = textNode(combatWeapons, "article", "");
  card.className = "weapon-card";
  card.dataset.index = index;
  const header = textNode(card, "header", "");
  textNode(header, "h3", item.name);
  const weapon = combatWeapon(agent,item);
  const modes = weaponModes(weapon);
  const adjustable = weapon.type === melee;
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
  changeAttack.hidden = !adjustable;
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
  addAmmo.onclick = () => {
    const name = profile.ammo;
    let custom;
    if (!equipmentModels.has(name)) {
      try { custom = loadHomebrews("item").find(pack => pack.group === "Munições" && pack.name === name); } catch {}
      custom ||= {name, homebrew:true, itemType:"ammo", kind:"item", group:"Munições", size:1, category:0};
    }
    editItem(-1, name, () => combatWeapons.querySelector(`[data-index="${index}"] .combat-actions .primary-button`),
      Boolean(item.mods?.["Calibre Grosso"]), custom);
  };
  const ammoChoice = document.createElement("select");
  ammoChoice.setAttribute("aria-label", "Munição de " + item.name);
  ammoChoice.onchange = () => { choices.pack = Number(ammoChoice.value); refresh(); };
  ammo.append(ammoChoice);
  const choices = {};
  const triggers = textNode(card, "div", "");
  triggers.className = "combat-fields";
  const m = item.mods || {};
  for (const [key, label] of [["energy", m.Energética && "Energética"], ["anti", m.Antielemento && "Antielemento · " + m.Antielemento],
    ["erosion", m.Erosiva && "Erosiva · dano contínuo"], ["drain", m.Consumidora && "Consumidora · imobilizar"]]) {
    if (!label) continue;
    const field = textNode(triggers, "label", "");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.onchange = () => { choices[key] = input.checked; refresh(); };
    field.append(input, label + " · 2 PE ao atacar");
  }
  if (!agent.homebrew && agent.originUse === "Fraternidade Gaudéria") {
    const field = textNode(triggers,"label","");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.onchange = () => { choices.retaliate = check.checked; refresh(); };
    field.append(check,"Próximo turno contra o agressor · " + signed(learnedBonus(agent,"Fraternidade Gaudéria")) + " no ataque");
  }
  triggers.hidden = !triggers.children.length;
  function effortCost() {
    return ["energy","anti","erosion","drain"].filter(key => choices[key]).length * 2;
  }
  const attacks = textNode(card,"div","");
  if (m.Ritualística) ritualStorage(card, item, index);
  const options = textNode(card,"details","");
  textNode(options, "summary", "Ajustar ataque e dano");
  const tweaks = textNode(options,"div","");
  tweaks.className = "combat-fields";
  const breakdown = textNode(options,"p","");
  const controls = {};
  let profile;
  function change(key, value) {
    const updated = { ...item, [key]: value };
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
  if (adjustable) {
    field(fields,"skill","Perícia",["Luta","Pontaria",...skills.filter(s => !["Luta","Pontaria"].includes(s))]);
    field(fields,"attribute","Atributo",["Automático", ...attributeNames]);
    field(tweaks,"damageAttribute","Atributo do dano",["Automático","Nenhum",...attributeNames]);
  }
  field(tweaks,"attackBonus","Extra no ataque");
  field(tweaks,"damageBonus","Extra no dano");
  for (const [key, text, enabled] of [
    ["agileAttack","Uma regra deste ataque permite usar Agilidade com Luta",adjustable],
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
  const rows = modes.map((mode,i) => {
    const label = attackLabel(weapon,mode);
    const butt = mode === "Coronhada";
    const group = butt ? textNode(attacks,"details","") : attacks;
    if (butt) {
      group.className = "butt-attack";
      textNode(group,"summary",label);
    }
    const row = textNode(group,"div","");
    row.className = "attack-mode";
    const rule = i ? textNode(row,"p","") : attackRule;
    rule.id = "attack-rule-" + index + "-" + i;
    const summary = i ? textNode(row,"p","") : preview;
    const actions = textNode(row,"div","");
    actions.className = "combat-actions";
    const current = () => attackProfile(agent,{...item,mode},calculated.overloaded,choices);
    const attack = combatButton(actions,label,item.name,() => {
      const cost = effortCost();
      if (cost && !spendEquipmentEffort(cost)) return;
      const profile = current();
      rollTest(profile.attribute,profile.skill,{item,profile,choices});
      refresh();
    });
    attack.className = butt ? "secondary-button" : "primary-button";
    attack.setAttribute("aria-describedby",rule.id);
    attack.insertAdjacentHTML("afterbegin",icon("d20"));
    const name = label + " · " + item.name;
    const damage = combatButton(actions,"Dano",name,() => damageRoll(item,current(),false));
    const critical = combatButton(actions,"Crítico",name,() => damageRoll(item,current(),true));
    return () => {
      const p = current();
      const dice = p.score > 0 ? p.score + "d20" : (2 - p.score) + "d20 (menor)";
      rule.textContent = p.skill + " · " + p.attribute + (i ? " · " + p.range + " · " + p.threat + "/×" + p.multiplier : "");
      summary.textContent = (i ? "" : p.attribute + " · ") + dice + " " + signed(p.bonus) +
        (i ? " · " + damageFormula(p,false) + " " + p.damageType : "") + " · Crítico " + damageFormula(p,true);
      if (i && p.penalties.length) summary.textContent += " · " + p.penalties.map(([name,n]) => name + " −" + n + "d20").join(" · ");
      const blocked = Boolean(p.ammo && !p.supplies.length && !suppliesOptional());
      attack.disabled = damage.disabled = critical.disabled = blocked;
      return p;
    };
  });
  combatButton(options, "Restaurar padrão", item.name, () => {
    const inventory = [...agent.inventory];
    const next = { ...item };
    for (const key of Object.keys(controls)) delete next[key];
    inventory[index] = next;
    if (saveChanges({inventory})) item = next;
    refresh();
  });

  function refresh() {
    profile = rows.map(update => update())[0];
    const p = profile;
    for (const [key, field] of Object.entries(controls)) {
      if (field.type === "checkbox") field.checked = Boolean(item[key]);
      else if (field.type === "number") field.value = item[key] ?? 0;
      else if (key === "damageAttribute") field.value = item[key] || "Automático";
      else field.value = item[key] || p[key];
    }
    if (adjustable) {
      controls.attribute.disabled = p.skill === "Pontaria";
      const attribute = controls.attribute;
      attribute.options[0].textContent = "Automático · " + p.defaultAttribute;
      const agility = [...attribute.options].find(option => option.value === "Agilidade");
      agility.disabled = p.skill === "Luta" && !p.canUseAgility;
      attribute.value = (attribute.disabled || (agility.disabled && item.attribute === "Agilidade")) ? "Automático" : item.attribute || "Automático";
      controls.agileAttack.parentElement.hidden = p.skill !== "Luta" || p.agileWeapon;
    }
    tag.textContent = p.threat + "/×" + p.multiplier;
    description.textContent = [damageFormula(p,false) + " " + p.damageType, p.mode,
      p.range === melee ? "" : p.range, combatWeapon(agent,item).agile && "Ágil",
      ...p.additional.filter(g => g.type !== p.damageType).map(g => "+" + g.count + "d" + g.faces + " " + g.type + " incluso")].filter(Boolean).join(" · ");
    const warnings = p.penalties.map(([name, count]) => name + " −" + count + "d20");
    if (p.unsupported) warnings.push("Sem apoio −5");
    const missingAmmo = p.ammo && !p.supplies.length;
    ammoChoice.hidden = p.supplies.length < 2;
    ammoChoice.replaceChildren();
    p.supplies.forEach((pack, i) => {
      const label = [pack.name, ...Object.keys(pack.mods || {})].join(" · ");
      ammoChoice.add(new Option(label, i));
    });
    ammoChoice.value = String(choices.pack || 0);
    ammo.hidden = !p.ammo;
    addAmmo.hidden = !missingAmmo;
    const ammoName = p.ammo + (m["Calibre Grosso"] ? " de calibre grosso" : "");
    ammoStatus.textContent = p.ammo ? ammoName + (missingAmmo ? " · faltando" : " · no inventário") : "";
    if (p.supplies.length === 1) {
      for (const name of Object.keys(p.supplies[0].mods || {})) ammoStatus.textContent += " · " + name;
    }
    ammoStatus.classList.toggle("warning", Boolean(missingAmmo));
    if (item.atroz) warnings.push("Arma Atroz · " + signed(atrozAttackBonus(item.atroz)) + " no ataque");
    if (effortCost()) warnings.push("Cada ataque marcado gasta " + effortCost() + " PE.");
    if (p.energized) warnings.push("Ignora resistência a dano");
    if (trainedOnly.has(p.skill) && !p.modifiers.rank) warnings.push("Esta perícia exige treinamento");
    notes.textContent = warnings.join(" · ");
    notes.hidden = !warnings.length;
    breakdown.textContent = [
      "Ataque · " + ranks[p.modifiers.rank / 5] + " " + signed(p.modifiers.rank) + ", extra da perícia " + signed(p.modifiers.extra) +
        (p.modifiers.equipment ? ", equipamento +" + p.modifiers.equipment : "") +
        (p.accuracy ? ", precisão +" + p.accuracy : "") +
        (p.modifiers.penalty ? ", carga −" + p.modifiers.penalty : "") + ".",
      "Dano · " + p.count + "d" + p.faces + (p.extraDice ? " + " + p.extraDice + "d" + p.faces + " adicional" : "") +
        p.damageParts.map(([name,value]) => ", " + name + " " + signed(value)).join("") + ".",
      item.group + " · " + (p.hasTraining ? "Com proficiência" : "Sem proficiência") + ".",
      ...selectedUpgrades(item).map(entry => entry.name + " · " + entry.effect),
      item.note, item.notes,
    ].filter(Boolean).join("\n");
  }
  refresh();
}

function spendEquipmentEffort(cost, changes = {}, minimum = 2) {
  const pe = agent.current?.PE ?? calculated.resources.PE;
  const clock = sharedSheet?.clock;
  const payment = abilityPayment({base:cost,minimum,surcharge:0,reduction:0,
    balance:freeMode() ? Math.max(pe,cost) : pe,limit:calculated.effortLimit,spent:clock?.spent ?? 0,free:freeMode()});
  if (payment.error || clock?.paused) {
    presentRoll({title:"Maldição", label:"Gasto indisponível",
      detail:clock?.paused ? "O mestre pausou o combate." : payment.error,sound:false});
    return false;
  }
  if (!saveChanges({...changes, current:{...agent.current, PE:payment.after}}, "", timedAction(cost, minimum))) return false;
  showResources();
  return true;
}

function showCombat() {
  if (!calculated) return;
  combatWeapons.replaceChildren();
  combatItems.replaceChildren();
  showCombatShortcuts();
  const items = agent.inventory.map((item,index) => ({item,index})).sort((a,b) => compareNames(a.item.name,b.item.name));
  for (const {item,index} of items) {
    if ((item.kind === "weapon" || item.model === "Soqueira") && item.equipped) weaponCard(item,index);
  }
  if (!combatWeapons.children.length) {
    textNode(combatWeapons,"p","Nenhuma arma equipada. Equipe uma arma no inventário para rolar ataques e dano.").className = "combat-empty";
  }
  if (equippedWith(agent,"Sádica")) {
    const damage = agent.sadismDamage || 0;
    textNode(combatItems, "p", "Sádica · bônus atual +" + (agent.sadismBonus || 0) + " · " + damage + " de dano recebido");
    combatButton(combatItems, "Iniciar turno · +" + Math.floor(damage / 10), "Sádica", () => {
      if (saveChanges({sadismDamage:0, sadismBonus:Math.floor(damage / 10)})) showCombat();
    });
  }
  combatEquipmentActions();
  const tools = items.filter(({item}) => !item.broken && item.kind === "item" && item.damage);
  if (tools.length) textNode(combatItems,"h3","Itens de combate").className = "entry-section";
  for (const {item} of tools) {
    const [count,faces] = item.damage.split("d").map(Number);
    combatButton(combatItems,item.name + " · " + itemSummary(item), "Rolar dano", () =>
      damageRoll(item,{count,faces,extraDice:0,damageBonus:0,damageType:item.damageType},false));
  }
}
