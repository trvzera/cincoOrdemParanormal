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

const upgradeCatalog = document.querySelector("#upgrade-catalog");
const upgradeSearch = document.querySelector("#upgrade-search");
const upgradeResults = document.querySelector("#upgrade-results");

function openUpgradeCatalog(entries, panel) {
  const cursed = panel === itemCurses;
  const title = cursed ? "Adicionar maldição" : "Adicionar modificação";
  document.querySelector("#upgrade-title").textContent = title;
  const current = itemDraft();
  const cost = cursed && !selectedUpgrades(current).some(entry => entry.element) ? "II" : "I";
  function renderOptions() {
    upgradeResults.replaceChildren();
    const term = normalized(upgradeSearch.value.trim());
    const filtered = entries.filter(entry => normalized([entry.name,entry.element,entry.effect].join(" ")).includes(term));
    const remaining = filtered.filter(entry => !current.mods[entry.name]).length;
    document.querySelector("#upgrade-status").textContent = !filtered.length ? "Nenhuma opção encontrada."
      : !remaining ? "Todas as opções desta lista já foram adicionadas."
      : (remaining === 1 ? "1 disponível" : remaining + " disponíveis") + " · +" + cost + " na categoria do item";
    let group;
    for (const entry of filtered) {
      if (entry.element && entry.element !== group) {
        group = entry.element;
        textNode(upgradeResults, "h3", group).className = "entry-section";
      }
      const card = textNode(upgradeResults,"article","");
      card.className = "catalog-entry";
      const details = textNode(card,"details","");
      cardHeading(textNode(details,"summary",""), card, entry);
      const body = textNode(details,"div","");
      appendHighlighted(textNode(body,"p",""),entry.effect);
      const added = Boolean(current.mods[entry.name]);
      const add = textNode(card,"button",added ? "Adicionada" : "Adicionar");
      add.type = "button";
      add.className = "secondary-button";
      add.disabled = added;
      add.setAttribute("aria-label", (added ? "Já adicionada · " : "Adicionar ") + entry.name);
      add.onclick = () => {
        upgradeCatalog.close();
        const selected = appendUpgrade(panel, entry);
        selected.open = true;
        previewItem();
        const focus = selected.querySelector("select") || selected.querySelector("summary");
        focus.focus({preventScroll:true});
        focus.scrollIntoView({block:"nearest"});
        revealSection(selected);
      };
    }
    upgradeResults.scrollTop = 0;
  }
  upgradeSearch.value = "";
  upgradeSearch.oninput = renderOptions;
  renderOptions();
  upgradeCatalog.showModal();
  upgradeCatalog.scrollTop = 0;
}

// Apenas os cartões do editor compõem o rascunho. Cancelar preserva o item salvo.
function appendUpgrade(panel, entry, value) {
  const list = panel.querySelector(".applied-upgrades");
  const card = textNode(list,"details","");
  card.className = "owned-entry";
  card.dataset.name = entry.name;
  const summary = textNode(card,"summary","");
  const flag = cardHeading(summary, card, entry);
  const body = textNode(card,"div","");
  body.className = "entry-body";
  appendHighlighted(textNode(body,"p",""),entry.effect);
  if (entry.choice) {
    const select = upgradeSelect(body, "Escolha para " + entry.name, upgradeChoices(entry), value);
    const detail = entry.element === "Varia" ? null : textNode(summary.querySelector(".entry-heading"),"small","");
    function updateChoice() {
      if (detail) detail.textContent = select.value;
      else showElement(card,flag,{element:select.value});
    }
    select.oninput = updateChoice;
    updateChoice();
  }
  const actions = textNode(body,"div","");
  actions.className = "entry-actions";
  const remove = textNode(actions,"button","Remover");
  remove.type = "button";
  remove.setAttribute("aria-label","Remover " + entry.name);
  remove.onclick = () => {
    const next = card.nextElementSibling || card.previousElementSibling;
    card.remove();
    previewItem();
    (next?.querySelector("summary") || panel.querySelector(".add-upgrade")).focus();
  };
  return card;
}

function usageOption(panel, name, title, active) {
  const toggle = textNode(panel, "button", title);
  toggle.type = "button";
  toggle.name = name;
  toggle.className = "secondary-button usage-option";
  toggle.setAttribute("aria-pressed", String(Boolean(active)));
  toggle.onclick = () => {
    toggle.setAttribute("aria-pressed", String(toggle.getAttribute("aria-pressed") !== "true"));
    previewItem();
  };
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
  if (item.chooseElement) {
    const element = upgradeSelect(itemChoices, "Elemento", ["Selecione", ...variableElements], item.paranormalElement);
    element.options[0].value = "";
    element.name = "paranormalElement";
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
    const heading = textNode(panel,"div","");
    heading.className = "upgrade-heading";
    textNode(heading,"h3",label);
    const add = textNode(heading,"button","");
    add.type = "button";
    add.className = "secondary-button add-upgrade";
    add.setAttribute("aria-label",cursed ? "Adicionar maldição" : "Adicionar modificação");
    add.setAttribute("aria-haspopup","dialog");
    add.innerHTML = icon("plus") + "Adicionar";
    add.onclick = () => openUpgradeCatalog(entries,panel);
    textNode(panel,"p",cursed
      ? "A primeira maldição soma II à categoria e as demais somam I. Exige patente de Agente especial ou superior."
      : "Cada modificação soma I à categoria do item.").className = "mod-hint";
    textNode(panel,"div","").className = "applied-upgrades";
    textNode(panel,"p",cursed ? "Nenhuma maldição adicionada." : "Nenhuma modificação adicionada.").className = "mod-empty";
    for (const entry of entries) {
      const value = item.mods?.[entry.name];
      if (value) appendUpgrade(panel,entry,value);
    }
    if (cursed && types.includes("accessory")) {
      usageOption(panel,"fullDay","Já completei um dia de uso",item.fullDay);
      if (item.model === "Vestimenta") usageOption(panel,"held","Empunhar para Conjuração · uma mão",item.held);
    }
  }
  setCatalogNav(itemTabs, "Edição do equipamento", tabs, selectItemPanel);
  itemTabs.parentElement.hidden = tabs.length < 2;
  selectItemPanel();
}

function readUpgradeFields(item) {
  item.mods = {};
  for (const card of itemPanels.querySelectorAll(".applied-upgrades > details")) {
    item.mods[card.dataset.name] = card.querySelector("select")?.value ?? true;
  }
  if (itemFields.thickAmmo) item.thickAmmo = itemFields.thickAmmo.checked;
  if (itemFields.fullDay) item.fullDay = Boolean(item.mods.Vitalidade || item.mods["Esforço Adicional"]) &&
    itemFields.fullDay.getAttribute("aria-pressed") === "true";
  if (itemFields.held) item.held = Boolean(item.mods.Conjuração) && itemFields.held.getAttribute("aria-pressed") === "true";
  if (!item.mods.Ritualística) delete item.storedRitual;
  if (itemFields.paranormalElement) item.paranormalElement = itemFields.paranormalElement.value;
  if (itemFields.accessorySkill) item.accessorySkill = itemFields.accessorySkill.value;
}

function refreshUpgradeFields(item) {
  if (itemFields.fullDay) itemFields.fullDay.hidden = !item.mods.Vitalidade && !item.mods["Esforço Adicional"];
  if (itemFields.held) itemFields.held.hidden = !item.mods.Conjuração;
  if (itemFields.paranormalElement && !item.paranormalElement) return "Escolha o elemento na aba Item.";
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
    const actions = textNode(body, "div", "");
    actions.className = "entry-actions";
    const cast = textNode(actions, "button", "Usar");
    cast.className = "use-ritual";
    cast.setAttribute("aria-haspopup","dialog");
    cast.setAttribute("aria-label","Usar " + data.name + " com " + item.name);
    cast.insertAdjacentHTML("afterbegin",icon("magic"));
    cast.onclick = () => openCasting({entry,data,accessory:true,known});
  }
}

function ritualStorage(parent, item, index) {
  const box = textNode(parent,"details","");
  textNode(box,"summary","Ritualística · " + (item.storedRitual || "Arma vazia"));
  if (item.storedRitual) {
    combatButton(box,"Descarregar no alvo atingido",item.name,() => {
      const inventory = [...agent.inventory];
      inventory[index] = {...item,storedRitual:null,storedTier:null,storedRule:null};
      if (!saveChanges({inventory})) return;
      showCombat();
      const tier = item.storedTier || 0;
      const formula = ritualDice.get(item.storedRule)?.[tier];
      const roll = formula ? ritualRoll(formula) : {};
      const label = formula ? ritualLabel({ruleName:item.storedRule},tier) : "Resolva o efeito na mesa";
      presentRoll({...roll, title:item.storedRitual, label, result:"normal",
        detail:formula || item.name, sound:Boolean(formula)});
    });
    return;
  }
  const eligible = ownedEntries(agent,true).filter(({data}) =>
    /^1 (ser|pessoa|animal|criatura)\b/i.test(data.target) || /área/i.test(data.targetLabel));
  if (!eligible.length) {
    textNode(box,"p","Aprenda um ritual de área ou que tenha um ser como alvo para armazená-lo aqui.");
    return;
  }
  for (const row of eligible) {
    combatButton(box,"Armazenar " + row.data.name,item.name,() => openCasting({...row,storeAt:index}))
      .setAttribute("aria-haspopup","dialog");
  }
}
