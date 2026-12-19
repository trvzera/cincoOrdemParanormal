const itemTabs = document.querySelector("#item-tabs");
const itemPanels = document.querySelector("#item-panels");
const itemChoices = document.querySelector("#item-choices");
const itemUpgrades = document.querySelector("#item-upgrades");
const itemCurses = document.querySelector("#item-curses");
setupCatalogStrip(itemTabs);

function selectItemPanel() {
  for (const panel of itemPanels.children) {
    panel.hidden = panel.id !== itemTabs.dataset.value;
    if (!panel.hidden) revealSection(panel);
  }
  itemPanels.scrollTop = 0;
}

function upgradeSelect(parent, title, choices, value) {
  const label = textNode(parent, "label", title);
  label.className = "field";
  const select = document.createElement("select");
  for (const choice of choices) select.add(new Option(choice, choice));
  if (choices.includes(value)) select.value = value;
  label.append(select);
  return select;
}

function upgradeChoices(entry) {
  switch (entry.choice) {
    case "kit": return [...kitSkills];
    case "additional": return skills.filter(name => !["Luta","Pontaria"].includes(name));
    case "element": return variableElements;
    case "ritual": return ritualCatalog.filter(r => r.circle === 1)
      .flatMap(r => r.variable ? variableElements.map(e => r.name + " · " + e) : r.name).sort(compareNames);
    default: return [];
  }
}

function upgradeCheckbox(parent, key, title, checked) {
  const label = textNode(parent, "label", "");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = Boolean(checked);
  input.name = key;
  label.append(input, title);
  return input;
}

function buildUpgradeFields(item) {
  itemChoices.replaceChildren();
  itemUpgrades.replaceChildren();
  itemCurses.replaceChildren();
  const types = upgradeTypes(item);
  if (types.includes("accessory") || types.includes("kit")) {
    const kit = types.includes("kit");
    const choices = kit ? [...kitSkills] : skills.filter(name => !["Luta","Pontaria"].includes(name));
    const primary = upgradeSelect(itemChoices, kit ? "Kit de perícia" : "Perícia principal · +2", ["Selecione", ...choices], item.accessorySkill);
    primary.options[0].value = "";
    primary.name = "accessorySkill";
  }
  if (item.group === "Munições" && item.model !== "Flechas") {
    upgradeCheckbox(itemChoices,"thickAmmo","Munição de calibre grosso · mesma categoria",item.thickAmmo);
  }
  const tabs = [["item-base","Item"]];
  const available = availableUpgrades(item);
  for (const [panel, label, cursed] of [[itemUpgrades,"Modificações",false],[itemCurses,"Maldições",true]]) {
    const entries = available.filter(entry => Boolean(entry.element) === cursed);
    if (!cursed) entries.sort((a,b) => compareNames(a.name,b.name));
    if (!entries.length) continue;
    tabs.push([panel.id,label]);
    textNode(panel,"p",cursed
      ? "Agente especial ou superior. A primeira maldição soma II à categoria e cada outra soma I. Elementos opressores são incompatíveis."
      : "Cada modificação soma I à categoria. Marque para aplicar ou desmarque para remover.").className = "mod-hint";
    if (cursed && types.includes("accessory")) {
      upgradeCheckbox(panel,"fullDay","Já completei um dia de uso",item.fullDay);
      if (item.model === "Vestimenta") upgradeCheckbox(panel,"held","Empunhar para Conjuração · uma mão",item.held);
    }
    const grid = textNode(panel,"div","");
    grid.className = "mod-grid";
    let group;
    for (const entry of entries) {
      if (entry.element && group !== entry.element) {
        group = entry.element;
        const section = textNode(grid,"h3",group);
        section.className = "mod-element";
        section.dataset.element = group;
      }
      const card = textNode(grid,"div","");
      card.className = "mod-option";
      card.dataset.name = entry.name;
      card.onclick = event => {
        if (event.target.closest("label,select,input")) return;
        check.click();
      };
      const value = item.mods?.[entry.name];
      const check = upgradeCheckbox(card,"upgrade",entry.name,value);
      check.value = entry.name;
      const description = textNode(card,"p",entry.effect);
      description.id = "effect-" + upgrades.indexOf(entry);
      check.setAttribute("aria-describedby", description.id);
      if (entry.choice) upgradeSelect(card, "Escolha para " + entry.name, upgradeChoices(entry), value);
    }
  }
  setCatalogNav(itemTabs, "Edição do equipamento", tabs, selectItemPanel);
  itemTabs.parentElement.hidden = tabs.length < 2;
  selectItemPanel();
}

function readUpgradeFields(item) {
  item.mods = {};
  for (const check of itemPanels.querySelectorAll('[name="upgrade"]:checked')) {
    const choice = check.closest(".mod-option").querySelector("select");
    item.mods[check.value] = choice?.value ?? true;
  }
  for (const key of ["thickAmmo", "fullDay", "held"]) {
    const box = itemPanels.querySelector('[name="' + key + '"]');
    if (box) item[key] = box.checked;
  }
  if (!item.mods.Ritualística) delete item.storedRitual;
  if (itemFields.accessorySkill) item.accessorySkill = itemFields.accessorySkill.value;
}

function refreshUpgradeFields(item) {
  for (const card of itemPanels.querySelectorAll(".mod-option")) {
    const active = Boolean(item.mods[card.dataset.name]);
    const select = card.querySelector("select");
    if (select) select.parentElement.hidden = !active;
    card.classList.toggle("chosen",active);
  }
  if (itemFields.fullDay) {
    const delayed = item.mods.Vitalidade || item.mods["Esforço Adicional"];
    itemFields.fullDay.parentElement.hidden = !delayed;
    if (!delayed) item.fullDay = false;
  }
  if (itemFields.held) itemFields.held.parentElement.hidden = !item.mods.Conjuração;
  if (itemFields.accessorySkill && !item.accessorySkill) return "Selecione a perícia principal na aba Item.";
  const issue = upgradeIssue(item);
  if (issue) return issue;
  if (!freeMode() && !(agent.prestige >= 50) && selectedUpgrades(item).some(entry => entry.element)
      && !selectedUpgrades(agent.inventory[editingItem] || {}).some(entry => entry.element)) {
    return "Maldições exigem patente Agente especial (50 PP).";
  }
  return "";
}

// As ações com alvo externo mostram o resultado para a mesa. A ficha só altera seus próprios recursos.
function rollItemEffect(title, count, faces, type, cost = 0, heal = false) {
  if (cost && !spendEquipmentEffort(cost)) return;
  const dice = Array.from({length:count}, () => 1 + Math.floor(Math.random() * faces));
  const total = dice.reduce((sum,value) => sum + value, 0);
  let detail = count + "d" + faces;
  if (heal) {
    const life = currentLife();
    const next = Math.max(life, Math.min(calculated.resources.PV, life + total));
    if (next !== life && !saveChanges({current:{...agent.current, PV:next}})) return;
    showResources();
    showDefense();
    showCombat();
    detail += " · PV " + life + " → " + next;
  }
  presentRoll({title, dice, total, detail, result:"normal", label:type});
}

function combatEquipmentActions() {
  const choices = [];
  const add = (name, text, callback) => {
    if (equippedWith(agent,name)) choices.push([name, text, callback]);
  };
  add("Regenerativa","Curar 1d12 PV · 1 PE", () => rollItemEffect("Regenerativa",1,12,"Cura",1,true));
  add("Sanguinária","Rolar 2d10 PV temporários", () => rollItemEffect("Sanguinária",2,10,"PV temporários"));
  add("Erosiva","Dano contínuo · 2d4", () => rollItemEffect("Erosiva",2,4,"Morte"));
  add("Voltaica","Arcos · 2d6", () => rollItemEffect("Voltaica",2,6,"Energia"));
  add("Repulsiva","Retaliação · 2d8", () => rollItemEffect("Repulsiva",2,8,"Morte"));
  const chance = equipmentEffects(agent).fortification;
  if (chance) choices.push(["Letárgica","Fortificação · " + chance + "%", () => {
    const roll = 1 + Math.floor(Math.random() * 100);
    presentRoll({ title:"Fortificação", label:roll <= chance ? "Ignore o dano extra" : "Aplique o dano extra",
      detail:"1d100 · até " + chance, total:roll, result:"normal" });
  }]);
  for (const [name, cost, text] of [
    ["Vibrante",activePower(agent,"Ataque Extra") ? 1 : 2,"Ataque Extra"],
    ["Senciente",2,"Fazer flutuar"], ["Senciente",1,"Sustentar"],
    ["Repulsora",2,"Bloqueio · Defesa " + (Number(document.querySelector("#defense").textContent) + 5)],
    ["Lépida",2,"Movimento sobrenatural"], ["Voltaica",2,"Ativar arcos"],
    ["Repulsiva",2,"Ativar Lodo"], ["Sombria",1,"Disfarçar proteção"],
    ["Profética",2,"Repetir teste de resistência"],
  ]) {
    add(name,text + " · " + cost + " PE", () => {
      if (spendEquipmentEffort(cost)) presentRoll({title:name,label:text,detail:"−" + cost + " PE",sound:false});
    });
  }
  if (!choices.length) return;
  const box = textNode(combatItems,"details","");
  textNode(box,"summary","Efeitos dos equipamentos");
  for (const [name, text, onClick] of choices) combatButton(box,name + " · " + text,"Equipamento",onClick);
}

function ritualFromAccessory(item) {
  if (!item.equipped || item.model === "Vestimenta" && !item.held) return;
  const selection = item.mods?.Conjuração;
  if (selection) return savedRitual(selection);
}

function showItemRituals() {
  const panel = document.querySelector("#item-rituals");
  panel.replaceChildren();
  const listed = new Set();
  for (const item of agent.inventory) {
    const entry = ritualFromAccessory(item);
    if (!entry || listed.has(entry.id)) continue;
    listed.add(entry.id);
    if (!panel.children.length) textNode(panel, "h3", "Conjuração").className = "entry-section";
    const data = cardData(entry,true);
    const known = agent.rituals?.some(saved => savedRitual(saved)?.id === entry.id);
    const card = textNode(panel,"details","");
    card.className = "owned-entry";
    cardHeading(textNode(card,"summary",""), card, data);
    const body = textNode(card,"div","");
    body.className = "entry-body";
    textNode(body,"p",item.name + " · sem gestos ou componentes." + (known ? " Custo −1 PE, mínimo 1 PE." : ""));
    cardDetails(body,data);
  }
}

function ritualStorage(parent, item, index) {
  const box = textNode(parent,"details","");
  textNode(box,"summary","Ritualística · " + (item.storedRitual || "Arma vazia"));
  function update(ritual, cost) {
    const inventory = [...agent.inventory];
    inventory[index] = {...inventory[index], storedRitual:ritual};
    if (cost ? spendEquipmentEffort(cost,{inventory},cost) : saveChanges({inventory})) {
      showCombat();
      combatWeapons.querySelector(`[data-index="${index}"] details summary`)?.focus();
    }
  }
  if (item.storedRitual) {
    combatButton(box,"Descarregar no alvo atingido",item.name,() => update(null,0));
    return;
  }
  const eligible = ownedEntries(agent,true).filter(({data}) =>
    /^1 (ser|pessoa|animal|criatura)\b/i.test(data.target) || /área/i.test(data.targetLabel));
  if (!eligible.length) {
    textNode(box,"p","Aprenda um ritual de área ou que tenha um ser como alvo para armazená-lo aqui.");
    return;
  }
  for (const {data} of eligible) {
    const cost = (parseInt(data.cost,10) || circleCost[data.circle] || 1) + Number(activeConditions(agent).has("Alquebrado"));
    combatButton(box,"Armazenar " + data.name + " · " + cost + " PE",item.name,() => update(data.name,cost));
  }
}
