const itemForm = document.querySelector("#item-editor");
const prestige = document.querySelector("#prestige");
let editingItem = -1;

function showInventoryLimits() {
  const profession = skillModifiers(agent, "Profissão").rank;
  const { patent, credit, limits, counts } = inventoryLimits(agent, profession);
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
  const items = agent.inventory;
  const load = loadOf(items) + equippedLoad(agent);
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
  const groups = { light: "Proteções", heavy: "Proteções", shield: "Escudos" };
  const sorted = items.map((item, index) => ({ item, index, group: groups[item.kind] || "Itens comuns" }));
  sorted.sort((a, b) => compareNames(a.group, b.group) || compareNames(a.item.name, b.item.name));
  let previous;
  for (const { item, index, group } of sorted) {
    if (previous !== group) {
      const heading = textNode(list, "li", "");
      heading.className = "item-heading";
      textNode(heading, "h3", group).className = "entry-section";
      previous = group;
    }
    const row = textNode(list, "li", "");
    const info = textNode(row, "button", "");
    info.className = "item-info";
    info.setAttribute("aria-label", "Editar " + item.name);
    info.onclick = () => editItem(index);
    textNode(info, "strong", item.name);
    textNode(info, "span", `Cat. ${categories[item.category]} · ${item.size} ${item.size === 1 ? "espaço" : "espaços"}`);
    if (gear[item.kind]) {
      const toggle = textNode(row, "button", item.equipped ? "Equipado" : "Equipar");
      toggle.className = "equip-item";
      toggle.setAttribute("aria-pressed", String(Boolean(item.equipped)));
      toggle.setAttribute("aria-label", (item.equipped ? "Desequipar " : "Equipar ") + item.name);
      toggle.onclick = () => updateItems(switchGear(items, index));
    }
    const remove = textNode(row, "button", "");
    remove.className = "icon-button";
    remove.setAttribute("aria-label", "Remover " + item.name);
    remove.innerHTML = icon("trash-2");
    remove.onclick = () => updateItems(items.filter((_, i) => i !== index));
  }
}

function closeItemEditor() {
  editingItem = -1;
  itemForm.hidden = true;
  document.querySelector("#add-item").hidden = false;
  document.querySelector("#items").inert = false;
}

async function updateItems(items) {
  const target = itemForm.hidden ? document.querySelector("#inventory-status") : itemForm;
  if (await changeStats(gearChanges(items), target)) closeItemEditor();
}

function editItem(index) {
  editingItem = index;
  const item = agent.inventory[index];
  const fields = itemForm.elements;
  fields.kind.value = item?.kind || "item";
  fields.namedItem("item").value = item?.name || "";
  fields.size.value = item?.size ?? 1;
  fields.size.readOnly = Boolean(gear[item?.kind]);
  fields.category.value = item?.category ?? 0;
  itemForm.querySelector(".primary-button").textContent = item ? "Salvar item" : "Adicionar item";
  const error = itemForm.querySelector(".save-error");
  if (error) error.hidden = true;
  document.querySelector("#items").inert = true;
  document.querySelector("#add-item").hidden = true;
  itemForm.hidden = false;
  itemForm.scrollIntoView({ block: "nearest" });
  fields.kind.focus({ preventScroll: true });
}

document.querySelector("#add-item").onclick = () => editItem(-1);
document.querySelector("#cancel-item").onclick = closeItemEditor;
itemForm.elements.kind.onchange = () => {
  const fields = itemForm.elements;
  const type = gear[fields.kind.value];
  const name = fields.namedItem("item");
  if (!name.value.trim() || Object.values(gear).some((entry) => entry.name === name.value)) name.value = type?.name || "";
  fields.size.value = type?.size ?? 1;
  fields.size.readOnly = Boolean(type);
  fields.category.value = type?.category ?? 0;
};
itemForm.onsubmit = (event) => {
  event.preventDefault();
  const fields = itemForm.elements;
  const name = fields.namedItem("item").value.trim();
  const kind = fields.kind.value;
  const size = gear[kind]?.size ?? fields.size.valueAsNumber;
  if (!name || !Number.isSafeInteger(size)) return;
  const items = [...agent.inventory];
  const item = { name, kind, size, category: Number(fields.category.value) };
  if (editingItem === -1) items.push(item);
  else {
    item.equipped = items[editingItem].kind === kind && Boolean(items[editingItem].equipped);
    items[editingItem] = item;
  }
  updateItems(items);
};
