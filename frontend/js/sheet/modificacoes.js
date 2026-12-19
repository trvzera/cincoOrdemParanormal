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
    case "stored": {
      const eligible = ownedEntries(agent,true).filter(({data}) =>
        /^1 (ser|pessoa|animal|criatura)\b/i.test(data.target) || data.targetLabel?.includes("Área") || data.targetLabel === "Alvo ou área");
      return ["Sem ritual", ...eligible.map(row => row.data.name)];
    }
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
