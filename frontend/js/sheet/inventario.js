const itemForm = document.querySelector("#item-editor");
const prestige = document.querySelector("#prestige");
let editingItem = -1;
let supplyFocus;

function showInventoryLimits() {
  const profession = skillModifiers(agent, "Profissão").rank;
  const { patent, credit, limits, extra, counts } = inventoryLimits(agent, profession);
  prestige.value = agent.prestige || 0;
  document.querySelector("#patent").textContent = patent;
  document.querySelector("#credit").textContent = credit;
  const panel = document.querySelector("#item-limits");
  panel.replaceChildren();
  const exceeded = [];
  limits.forEach((max, i) => {
    const cell = textNode(panel, "div", "");
    const name = categories[i + 1];
    textNode(cell, "span", name);
    textNode(cell, "strong", counts[i] + " / " + max);
    if (extra[i]) textNode(cell, "small", "+" + extra[i] + " extra");
    if (counts[i] > max) {
      exceeded.push(name);
      cell.className = "exceeded";
    }
  });
  const notes = [];
  if (exceeded.length) notes.push("Acima do limite em " + exceeded.join(", ") + ".");
  if (profession) notes.push("Profissão concede 1 item adicional de categoria " + categories[profession / 5] + ".");
  if (!agent.homebrew && agent.origin === "Magnata") notes.push("Crédito ajustado pela origem Magnata.");
  const note = document.querySelector("#quota-note");
  note.textContent = notes.join(" ");
  note.classList.toggle("exceeded", exceeded.length > 0);
}

const limitsDialog = document.querySelector("#item-limits-dialog");
const limitsForm = document.querySelector("#item-limits-editor");
const extraSlots = [...limitsForm.querySelectorAll('[name="extra"]')];
const limitPreview = document.querySelector("#item-limits-preview");

function renderLimitsPreview() {
  const values = extraSlots.map(input => input.valueAsNumber);
  const valid = values.every(value => Number.isSafeInteger(value) && value >= 0);
  limitsForm.querySelector('button[type="submit"]').disabled = !valid;
  if (!valid) {
    limitPreview.textContent = "Informe valores inteiros a partir de zero.";
    return null;
  }
  const { limits } = inventoryLimits({ ...agent, extraCategorySlots: values }, skillModifiers(agent, "Profissão").rank);
  limitPreview.textContent = limits.map((limit, i) => categories[i + 1] + " · " + limit).join("  /  ");
  return values;
}

document.querySelector("#edit-item-limits").onclick = () => {
  const { extra } = inventoryLimits(agent, skillModifiers(agent, "Profissão").rank);
  extraSlots.forEach((input, i) => { input.value = extra[i]; });
  renderLimitsPreview();
  limitsDialog.showModal();
};
limitsForm.oninput = renderLimitsPreview;
limitsForm.onsubmit = event => {
  event.preventDefault();
  const values = renderLimitsPreview();
  if (values && saveChanges({ extraCategorySlots: values })) {
    showInventoryLimits();
    limitsDialog.close();
  }
};

prestige.onchange = () => {
  const value = prestige.valueAsNumber;
  if (Number.isSafeInteger(value) && value >= 0) saveChanges({ prestige: value });
  showInventoryLimits();
};
prestige.onkeydown = (event) => {
  if (event.key === "Enter") prestige.blur();
  if (event.key === "Escape") { prestige.value = agent.prestige || 0; prestige.blur(); }
};

function showInventory() {
  showInventoryLimits();
  showCombat();
  showRitualSupplies();
  const items = agent.inventory;
  const load = loadOf(items, agent) + equippedLoad(agent);
  const { capacity, overloaded } = calculated;
  document.querySelector("#load").textContent = `${load} / ${capacity} espaços`;
  const bar = document.querySelector("#load-bar");
  bar.max = capacity;
  bar.value = load;
  bar.classList.toggle("overloaded", overloaded);
  document.querySelector("#load-note").textContent = (overloaded
    ? "Sobrecarga. −5 na Defesa e em perícias afetadas, −3 m de deslocamento."
    : `${capacity - load} espaços livres.`) + (freeMode() ? " Carga livre." : ` Máximo com sobrecarga de ${2 * capacity} espaços.`);
  const list = document.querySelector("#items");
  list.replaceChildren();
  if (!items.length) textNode(list, "li", "Nenhum item no inventário.").className = "hint";
  const sorted = items.map((item, index) => ({ item, index, group: inventoryGroup(item) }));
  sorted.sort((a, b) => compareInventoryGroups(a.group, b.group) || compareNames(a.item.name, b.item.name));
  let previous;
  for (const { item, index, group } of sorted) {
    if (previous !== group) {
      const heading = textNode(list, "li", "");
      heading.className = "item-heading";
      textNode(heading, "h3", inventoryGroups[group]).className = "entry-section";
      previous = group;
    }
    const row = textNode(list, "li", "");
    row.dataset.index = index;
    const info = textNode(row, "button", "");
    info.className = "item-info";
    info.setAttribute("aria-haspopup", "dialog");
    info.title = "Editar " + item.name;
    info.onclick = () => editItem(index);
    textNode(info, "strong", item.name);
    const size = itemSize(item, agent);
    const category = effectiveCategory(agent, item);
    textNode(info, "span", `Cat. ${categories[category]} · ${size} ${size === 1 ? "espaço" : "espaços"}`);
    const benefits = itemBenefits(agent,item).filter(([key]) => item[key]).map(([, title]) => title);
    if (benefits.length) textNode(info, "span", benefits.join(" · "));
    if (item.damage) textNode(info, "span", itemSummary(item));
    if (item.notes) textNode(info, "span", item.notes);
    if (gear[item.kind] || item.kind === "weapon") {
      if (!proficient(agent, item)) textNode(info, "span", "Sem proficiência · −2d20").className = "warning";
      const toggle = textNode(row, "button", item.equipped ? "Guardar" : "Equipar");
      toggle.className = "equip-item";
      toggle.setAttribute("aria-pressed", String(Boolean(item.equipped)));
      toggle.setAttribute("aria-label", (item.equipped ? "Guardar " : "Equipar ") + item.name);
      toggle.onclick = () => updateItems(switchGear(items, index), index, ".equip-item");
    }
    const remove = textNode(row, "button", "");
    remove.className = "icon-button";
    remove.setAttribute("aria-label", "Remover " + item.name);
    remove.innerHTML = icon("trash-2");
    remove.onclick = () => updateItems(items.filter((_, i) => i !== index), index);
  }
}

const itemDialog = document.querySelector("#item-dialog");
const inventoryCatalog = document.querySelector("#inventory-catalog");
const itemFields = itemForm.elements;
const itemOptions = document.querySelector("#item-options");
const itemBudget = document.querySelector("#item-budget");
const itemPreview = document.querySelector("#item-preview");
const itemError = itemForm.querySelector(".save-error");
const inventoryStatus = document.querySelector("#inventory-status");

function itemSummary(item) {
  const stats = [];
  if (item.damage) stats.push((item.twoHands ? item.twoHandDamage : item.damage) + " " + item.damageType);
  if (item.kind === "weapon") {
    stats.push(item.threat + "/×" + item.multiplier, item.range, item.twoHands ? doubleGrip : item.oneHand ? singleGrip : item.grip);
    if (item.agile) stats.push("Ágil");
    if (item.ammo) stats.push(item.ammo);
  }
  return stats.join(" · ");
}

function itemDraft() {
  const value = itemFields.kind.value;
  const model = equipmentModels.get(value);
  const original = agent.inventory[editingItem];
  const kind = original?.kind || model?.kind || value;
  const item = {
    ...model, ...original, kind,
    name: itemFields.namedItem("item").value.trim(), notes: itemFields.notes.value.trim(),
    size: itemFields.size.valueAsNumber, category: Number(itemFields.category.value),
  };
  if (model) item.model = value;
  for (const input of itemOptions.querySelectorAll("input")) item[input.name] = input.checked;
  if (item.kind === "weapon" || gear[item.kind]) item.equipped = Boolean(item.equipped);
  return item;
}

function draftInventory(item) {
  const items = [...agent.inventory];
  const index = editingItem < 0 ? items.length : editingItem;
  items[index] = item;
  if (!item.equipped) return items;
  items[index] = { ...item, equipped: false };
  return switchGear(items, index);
}

function previewItem() {
  const item = itemDraft();
  const items = draftInventory(item);
  const draft = { ...agent, ...gearChanges(items) };
  const load = loadOf(items, draft) + equippedLoad(draft);
  const capacity = loadCapacity({ ...draft, ...capacityOptions(draft) });
  const rank = skillModifiers(agent, "Profissão").rank;
  const { counts, limits } = inventoryLimits(draft, rank);
  const i = effectiveCategory(draft, item) - 1;
  const category = i < 0 ? "Categoria 0 · sem limite" : "Categoria " + categories[i+1] + " · " + counts[i] + "/" + limits[i];
  const issue = inventoryIssue(agent, items, rank);
  const loadWarning = load > 2 * capacity ? "Acima da carga máxima." : load > capacity ? "Sobrecarga · −5 na Defesa e em perícias de carga, −3 m de deslocamento." : "";
  itemBudget.textContent = [category, Number.isFinite(load) && "Carga " + load + "/" + capacity, issue, loadWarning].filter(Boolean).join(" · ");
  itemBudget.classList.toggle("warning", Boolean(issue || loadWarning));
  const training = (gear[item.kind] || item.kind === "weapon") && !proficient(agent, item)
    ? "Sem proficiência · −2d20 " + (gear[item.kind] ? "em Força e Agilidade." : "no ataque.") : "";
  itemPreview.textContent = [itemSummary(item), item.group, item.note, training].filter(Boolean).join(" · ");
  itemError.hidden = true;
}

function loadItemFields(item) {
  const value = itemFields.kind.value;
  const model = equipmentModels.get(value) || gear[value];
  itemFields.namedItem("item").value = item?.name ?? model?.name ?? "";
  itemFields.size.value = item?.size ?? model?.size ?? 1;
  itemFields.size.readOnly = Boolean(model);
  itemFields.category.value = item?.category ?? model?.category ?? 0;
  itemFields.category.disabled = Boolean(model && !freeMode());
  itemOptions.replaceChildren();
  function option(key, title) {
    const label = textNode(itemOptions, "label", "");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.name = key;
    box.checked = Boolean(item?.[key]);
    label.append(box, title);
  }
  if (model?.kind === "weapon" || gear[value]) option("equipped", "Equipar agora");
  if (model?.twoHandDamage) option("twoHands", "Usar com duas mãos · " + model.twoHandDamage);
  if (model?.veteranGrip && (skillModifiers(agent,"Luta").rank >= 10 || freeMode())) option("oneHand", "Empunhar com uma mão · Veterano em Luta");
  for (const [key, title, reduction] of itemBenefits(agent, itemDraft())) {
    const inUse = agent.inventory.some((other,i) => i !== editingItem && other[key]);
    if (!inUse) option(key, title + (reduction ? " · −" + reduction + " categoria" + (reduction > 1 ? "s" : "") : " · com aval do mestre"));
  }
  previewItem();
}

function editItem(index, modelChoice, returnFocus) {
  supplyFocus = returnFocus;
  editingItem = index;
  const item = agent.inventory[index];
  const model = modelChoice ?? item?.model ?? item?.kind;
  itemFields.kind.value = equipmentModels.has(model) || Object.hasOwn(gear, model) ? model : "item";
  itemFields.notes.value = item?.notes || "";
  loadItemFields(item);
  document.querySelector("#item-heading").textContent = item ? "Editar item" : "Adicionar item";
  itemForm.querySelector(".primary-button").textContent = item ? "Salvar item" : "Adicionar item";
  itemDialog.showModal();
  itemDialog.scrollTop = 0;
  if (!item && itemFields.kind.value === "item") itemFields.namedItem("item").focus();
}

async function updateItems(items, index, selector = ".item-info") {
  const target = itemDialog.open ? itemForm : inventoryStatus;
  const issue = inventoryIssue(agent, items, skillModifiers(agent, "Profissão").rank);
  if (issue && !freeMode()) {
    const error = itemDialog.open ? itemError : inventoryStatus;
    error.hidden = false;
    error.textContent = issue + " Para ignorar os limites, desabilite as restrições nas configurações.";
    error.classList.add("warning");
    error.scrollIntoView({ block:"nearest" });
    return;
  }
  inventoryStatus.replaceChildren();
  if (!await changeStats(gearChanges(items), target)) {
    target.querySelector(".save-error")?.scrollIntoView({block:"nearest"});
    return;
  }
  if (itemDialog.open) {
    const returnFocus = supplyFocus;
    itemDialog.close();
    if (inventoryCatalog.open) inventoryCatalog.close();
    if (returnFocus) {
      returnFocus()?.focus({ preventScroll: true });
      return;
    }
  }
  const rows = document.querySelectorAll("#items li[data-index]");
  const row = [...rows].find(el => Number(el.dataset.index) === index);
  (row?.querySelector(selector) || document.querySelector("#add-item")).focus();
}

document.querySelector("#cancel-item").onclick = () => itemDialog.close();
itemForm.oninput = previewItem;
itemForm.onsubmit = event => {
  event.preventDefault();
  const item = itemDraft();
  if (!item.name || !Number.isSafeInteger(item.size)) {
    itemError.textContent = "Informe o nome e uma quantidade válida de espaços.";
    itemError.hidden = false;
    return;
  }
  updateItems(draftInventory(item), editingItem < 0 ? agent.inventory.length : editingItem);
};
