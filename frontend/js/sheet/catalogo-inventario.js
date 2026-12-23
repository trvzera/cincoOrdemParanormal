const inventoryGroups = {
  ranged: "Armas de disparo",
  melee: "Armas brancas",
  ammo: "Munições",
  armor: "Proteções",
  accessory: "Acessórios",
  equipment: "Equipamentos",
  paranormal: "Itens paranormais",
  homebrew: "Homebrews",
};
const inventoryGroupOrder = Object.keys(inventoryGroups);
const inventoryCategories = document.querySelector("#inventory-categories");
const inventorySearch = document.querySelector("#inventory-search");
const inventoryProficiency = document.querySelector("#inventory-proficiency");
const inventoryResults = document.querySelector("#inventory-results");
const inventoryCatalogStatus = document.querySelector("#inventory-catalog-status");

function inventoryGroup(item) {
  if (item.kind === "weapon") return item.type === melee ? "melee" : "ranged";
  if (Object.hasOwn(gear, item.kind)) return "armor";
  if (item.group === "Acessórios" || item.itemType === "accessory") return "accessory";
  if (item.group === "Paranormais") return "paranormal";
  return item.group === "Munições" ? "ammo" : "equipment";
}

function compareInventoryGroups(left, right) {
  return inventoryGroupOrder.indexOf(left) - inventoryGroupOrder.indexOf(right);
}

const inventoryEntries = [
  ...[...equipmentModels].map(([model, item]) => ({ ...item, model })),
  ...Object.entries(gear).map(([kind, item]) => ({ ...item, kind, model: kind })),
].map(item => ({ ...item, section: inventoryGroup(item) }))
  .sort((a, b) => compareInventoryGroups(a.section, b.section) || compareNames(a.name, b.name));

function inventoryAttributes(item) {
  const details = [];
  const summary = itemSummary(item);
  if (summary) details.push(summary);
  if (item.kind === "weapon") details.push(item.type + " · Armas " + item.proficiency);
  if (Object.hasOwn(gear,item.kind)) {
    const proficiency = item.kind === "light" ? "Proteções leves" : "Proteções pesadas e escudos";
    details.push(proficiency);
  }
  if (item.section === "ammo") {
    const compatible = inventoryEntries.filter(entry => entry.ammo === item.model).map(entry => entry.name);
    if (compatible.length) details.push("Compatível com " + compatible.join(", ") + ".");
  }
  if (item.group && item.section === "equipment") details.push(item.group);
  if (item.bonus) details.push("Bônus · " + item.bonus);
  if (item.ammoModel) details.push("Compatível com " + item.ammoModel + ".");
  if (item.note) details.push(item.note);
  for (const mod of selectedUpgrades(item)) details.push(mod.name + (mod.choice ? " · " + mod.value : ""));
  for (const mod of item.customUpgrades || []) details.push(mod.name + " · " + mod.effect);
  if (item.homebrew && item.notes) details.push(item.notes);
  if (item.specialCurse && item.curseEffect) details.push("Maldição · " + item.curseEffect);
  return details;
}

function appendInventoryEntry(parent, item, known) {
  const card = textNode(parent, "article", "");
  card.className = "catalog-entry";
  const details = textNode(card, "details", "");
  const summary = textNode(details, "summary", "");
  const heading = textNode(summary, "span", "");
  textNode(heading, "strong", item.name);
  const category = effectiveCategory(agent, item);
  const space = item.size === 1 ? " espaço" : " espaços";
  textNode(heading, "small", "Categoria " + categories[category] + " · " + spaceFormat.format(item.size) + space);
  if (item.specialCurse) textNode(heading, "small", "Amaldiçoado · " + item.paranormalElement);
  if (known !== null) {
    const status = textNode(heading, "small", known ? "Com proficiência" : "Sem proficiência");
    status.className = known ? "inventory-trained" : "inventory-untrained";
  }

  const body = textNode(details, "div", "");
  for (const detail of inventoryAttributes(item)) textNode(body, "p", detail);
  if (known === false) {
    const penalty = Object.hasOwn(gear,item.kind) ? "nos testes de Força e Agilidade" : "no ataque";
    textNode(body, "p", "Sem proficiência, aplique −2d20 " + penalty + ".").className = "catalog-reason";
  }
  const quantity = agent.inventory.filter(entry => item.homebrew
    ? entry.kind === item.kind && (entry.id != null ? entry.id === item.id : entry.name === item.name)
    : (entry.model || entry.kind) === item.model).length;
  if (quantity) textNode(body, "p", "No inventário · " + quantity);
  if (!body.children.length) textNode(body, "p", "Ocupa " + spaceFormat.format(item.size) + space + " no inventário.");

  const add = textNode(card, "button", "Adicionar");
  add.type = "button";
  add.className = "secondary-button";
  add.setAttribute("aria-label", "Adicionar " + item.name);
  add.setAttribute("aria-haspopup", "dialog");
  add.onclick = item.homebrew
    ? () => editItem(-1, "item", undefined, false, item)
    : () => editItem(-1, item.model);
}

function renderInventoryCatalog() {
  const section = inventoryCategories.dataset.value;
  const term = normalized(inventorySearch.value.trim());
  const filter = inventoryProficiency.value;
  const bySection = new Map();
  let count = 0;
  inventoryResults.replaceChildren();
  inventoryResults.scrollTop = 0;
  let custom = [];
  let unreadable = false;
  try {
    custom = loadHomebrews("item").map(({description, ...item}) =>
      ({...item, homebrew:true, kind:item.kind || "item", section:"homebrew", notes:description}));
  } catch {
    unreadable = true;
  }
  for (const item of [...inventoryEntries, ...custom]) {
    const groupKey = item.homebrew && section && section !== "homebrew" ? inventoryGroup(item) : item.section;
    if (section && groupKey !== section) continue;
    if (term && !normalized(item.name).includes(term)) continue;
    const hasRequirement = item.kind === "weapon" || Object.hasOwn(gear,item.kind);
    const known = hasRequirement ? Boolean(proficient(agent, item)) : null;
    if (filter === "known" && known !== true) continue;
    if (filter === "unknown" && known !== false) continue;
    if (filter && filter !== "known" && filter !== "unknown" && item.proficiency !== filter) continue;
    if (!bySection.has(groupKey)) {
      const group = textNode(inventoryResults, "section", "");
      textNode(group, "h3", inventoryGroups[groupKey]);
      bySection.set(groupKey, group);
    }
    appendInventoryEntry(bySection.get(groupKey), item, known);
    count++;
  }
  inventoryCatalogStatus.textContent = count === 1 ? "1 item encontrado" : `${count} itens encontrados`;
  if (unreadable) inventoryCatalogStatus.textContent += " · Não foi possível ler os homebrews.";
  if (!count) textNode(inventoryResults, "p", "Nenhum item com esses filtros.").className = "catalog-empty";
}

function changeInventoryCategory() {
  const section = inventoryCategories.dataset.value;
  const nonCombat = ["ammo","accessory","equipment","paranormal","homebrew"].includes(section);
  const armor = section === "armor";
  inventoryProficiency.parentElement.hidden = nonCombat;
  for (const option of [...inventoryProficiency.options].slice(3)) option.disabled = armor;
  if (nonCombat || inventoryProficiency.selectedOptions[0]?.disabled) inventoryProficiency.value = "";
  renderInventoryCatalog();
}

setupCatalogStrip(inventoryCategories);
inventoryProficiency.onchange = renderInventoryCatalog;
inventorySearch.oninput = renderInventoryCatalog;
document.querySelector("#new-custom-item").onclick = () => editItem(-1);
document.querySelector("#add-item").onclick = () => {
  inventorySearch.value = "";
  inventoryProficiency.value = "";
  setCatalogNav(inventoryCategories, "Categorias do inventário", [["", "Todos"], ...Object.entries(inventoryGroups)], changeInventoryCategory);
  changeInventoryCategory();
  inventoryCatalog.showModal();
  inventoryCatalog.scrollTop = 0;
};
