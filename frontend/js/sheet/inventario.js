const itemForm = document.querySelector("#item-editor");
const prestige = document.querySelector("#prestige");
let editingItem = -1;
let supplyFocus;
let itemSource;

function showInventoryLimits() {
  const profession = skillModifiers(agent, "Profissão").rank;
  const { patent, credit, limits, base, extra, counts } = inventoryLimits(agent, profession);
  const survivor = agent.className === "Sobrevivente";
  prestige.closest(".prestige").hidden = survivor;
  prestige.value = agent.prestige || 0;
  document.querySelector("#patent").textContent = patent;
  document.querySelector("#credit").textContent = credit;
  const panel = document.querySelector("#item-limits");
  // Preserve os campos durante a edição para que Tab e o toque cheguem à próxima categoria.
  if (!panel.children.length) {
    for (const name of categories.slice(1)) {
      const cell = textNode(panel, "div", "");
      textNode(cell, "span", name);
      const counter = textNode(cell, "strong", "");
      const input = document.createElement("input");
      input.type = "text";
      input.inputMode = "numeric";
      input.setAttribute("aria-label", "Limite da categoria " + name);
      input.onfocus = () => input.select();
      counter.append(document.createTextNode(""),input);
      textNode(cell, "small", "");
    }
  }
  const exceeded = [];
  limits.forEach((max, i) => {
    const cell = panel.children[i];
    const name = categories[i + 1];
    cell.querySelector("strong").firstChild.data = counts[i] + " / ";
    const input = cell.querySelector("input");
    input.value = max;
    input.readOnly = survivor;
    input.title = "Padrão da ficha · " + base[i] + ". Apague para restaurar.";
    input.onkeydown = event => {
      if (event.key === "Escape") input.value = max;
      if (["Enter","Escape"].includes(event.key)) input.blur();
    };
    input.onchange = () => {
      const raw = input.value.trim();
      const total = raw ? Number(raw) : base[i];
      if (!/^\d*$/.test(raw) || !Number.isSafeInteger(total)) {
        input.value = max;
        document.querySelector("#quota-note").textContent = "Informe um limite inteiro a partir de zero.";
        return;
      }
      const offsets = [...extra];
      offsets[i] = total - base[i];
      if (offsets[i] !== extra[i] && saveChanges({extraCategorySlots:offsets})) showInventoryLimits();
      else input.value = max;
    };
    cell.querySelector("small").textContent = extra[i] ? "Base " + base[i] : "";
    cell.classList.toggle("exceeded",counts[i] > max);
    if (counts[i] > max) exceeded.push(name);
  });
  const notes = [];
  if (agent.inventory.some(item => effectiveCategory(agent,item) > 4)) notes.push("Há itens acima da categoria IV.");
  if (exceeded.length) notes.push("Acima do limite em " + exceeded.join(", ") + ".");
  if (survivor) notes.push("Até um item de categoria I e itens de categoria 0 compatíveis com a origem.");
  if (!survivor && profession) notes.push("Profissão concede 1 item adicional de categoria " + categories[profession / 5] + ".");
  if (!survivor && !agent.homebrew && agent.origin === "Magnata") notes.push("Crédito ajustado pela origem Magnata.");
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

function favoriteUpgradeLabel(reduction) {
  const name = reduction === 3 ? "Máquina de Matar" : "Técnica Secreta";
  return name + " · redução total de " + categories[reduction] + " na categoria";
}

function favoriteWeaponSelect(panel) {
  const reduction = favoriteReduction(agent);
  const label = textNode(panel,"label","Arma favorita · −I na categoria");
  label.className = "field";
  const select = document.createElement("select");
  label.append(select);
  const current = agent.inventory.findIndex(item => item.kind === "weapon" && item.favorite);
  select.add(new Option("Nenhuma arma", "-1"));
  agent.inventory.forEach((item, index) => {
    if (item.kind !== "weapon") return;
    const before = effectiveCategory(agent,{...item,favorite:false});
    const after = effectiveCategory(agent,{...item,favorite:true});
    select.add(new Option(item.name + " · " + (categories[before] ?? before) + " → " + (categories[after] ?? after),index));
  });
  select.value = String(current);
  if (reduction > 1) textNode(panel, "p", favoriteUpgradeLabel(reduction)).className = "hint";
  select.disabled = select.options.length === 1;
  if (select.disabled) textNode(panel,"p","Adicione uma arma ao inventário para escolher sua favorita.").className = "hint";
  return select;
}

function favoriteWeaponInventory(index) {
  const inventory = chooseFavorite(agent.inventory,index);
  const issue = inventoryIssue(agent,inventory,skillModifiers(agent,"Profissão").rank);
  if (issue && !freeMode()) throw new Error(issue);
  return inventory;
}

function renderFavorite(panel) {
  panel.replaceChildren();
  const select = favoriteWeaponSelect(panel);
  const current = select.value;
  const status = textNode(panel,"p","");
  status.setAttribute("role","status");
  select.onchange = () => {
    try {
      if (!saveChanges({inventory:favoriteWeaponInventory(Number(select.value))})) {
        throw new Error("Não foi possível salvar a escolha.");
      }
    } catch (error) {
      status.textContent = error.message;
      select.value = current;
      return;
    }
    showInventory();
    panel.querySelector("select").focus({preventScroll:true});
  };
}

function showInventory() {
  document.querySelectorAll("#powers .favorite-choice").forEach(renderFavorite);
  showInventoryLimits();
  showCombat();
  showRitualSupplies();
  const items = agent.inventory;
  const load = totalLoad(loadOf(items, agent), agent);
  const { capacity, overloaded } = calculated;
  document.querySelector("#load").textContent = `${spaceFormat.format(load)} / ${capacity} espaços`;
  const bar = document.querySelector("#load-bar");
  bar.max = capacity;
  bar.value = load;
  bar.classList.toggle("overloaded", overloaded);
  document.querySelector("#load-note").textContent = (overloaded
    ? "Sobrecarga. −5 na Defesa e em perícias afetadas, −3 m de deslocamento."
    : `${spaceFormat.format(capacity - load)} espaços livres.`) + (freeMode() ? " Carga livre." : ` Máximo com sobrecarga de ${2 * capacity} espaços.`);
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
    const details = textNode(row, "details", "");
    details.className = "owned-entry";
    const info = textNode(details, "summary", "");
    info.className = "item-info";
    appendPortrait(info, item);
    const heading = textNode(info, "div", "");
    textNode(heading, "strong", item.name);
    if (item.maxHp) textNode(heading, "span", (item.broken ? "Quebrado · " : item.repaired ? "Reparado · " : "") + item.hp + "/" + item.maxHp + " PV");
    const isWeapon = item.kind === "weapon" || item.model === "Soqueira";
    if (item.equipped) textNode(heading, "span", isWeapon ? "Em combate" : "Equipado").className = "ready-weapon";
    else if (item.combatReady) textNode(heading,"span","No combate").className = "ready-weapon";
    const size = itemSize(item, agent);
    const category = effectiveCategory(agent, item);
    const mods = selectedUpgrades(item);
    const favorite = item.favorite ? favoriteReduction(agent) : 0;
    if (favorite) textNode(heading, "span", "A Favorita · −I");
    if (favorite > 1) textNode(heading, "span", favoriteUpgradeLabel(favorite));
    textNode(heading, "span", `Cat. ${categories[category] ?? category} · ${spaceFormat.format(size)} ${size === 1 ? "espaço" : "espaços"}`);
    if (item.paranormalElement) textNode(heading, "span", (item.specialCurse ? "Amaldiçoado · " : "") + item.paranormalElement);
    const upgrades = [...mods, ...(item.customUpgrades || [])];
    if (upgrades.length) textNode(heading, "span", upgrades.map(entry => entry.name).join(" · ")).className = "item-mod-list";
    details.dataset.element = mods.find(entry => entry.element)?.element || item.paranormalElement || "";
    const body = textNode(details, "div", "");
    body.className = "entry-body";
    if (item.photo) appendPortrait(body, item);
    const benefits = itemBenefits(agent,item).filter(([key]) => item[key]).map(([, title]) => title);
    if (item.kind === "weapon") {
      const stats = textNode(body,"dl","");
      stats.className = "weapon-stats";
      showWeaponStats(stats,item);
    }
    const summary = itemSummary(item, true);
    if (summary) textNode(body, "p", summary);
    if (item.bonus) textNode(body, "p", "Bônus · " + item.bonus);
    for (const text of [item.note, item.notes, benefits.join(" · ")]) if (text) textNode(body, "p", text);
    if (item.specialCurse && item.curseEffect) textNode(body, "p", "Maldição · " + item.curseEffect);
    if ((gear[item.kind] || item.kind === "weapon") && !proficient(agent, item)) {
      textNode(body, "p", "Sem proficiência · −2d20").className = "warning";
    }
    for (const entry of upgrades) {
      const line = textNode(body, "p", "");
      const chosen = entry.name === "Conjuração" && item.conjurationRitual
        ? cardData(item.conjurationRitual,true).name : entry.value;
      const choice = entry.choice ? " · " + chosen : "";
      textNode(line, "strong", entry.name + choice + " ");
      appendHighlighted(line, entry.effect);
    }
    const curses = mods.filter(entry => entry.element);
    if (item.equipped && item.model === sightBands) {
      const band = textNode(body,"button",agent.visionUsed ? "Encerrar cena de investigação" : "Procurar pistas · +5 por 2 PE");
      band.className = "secondary-button usage-option";
      band.onclick = () => {
        if (agent.visionUsed) {
          if (saveChanges({visionUsed:false})) showInventory();
        } else {
          openAbilityUse({entry:{name:sightBands},data:{name:sightBands,cost:"2",description:item.note}});
        }
      };
    }
    if (curses.length || item.specialCurse) {
      const benefit = 10 * (curses.length + Number(!!item.specialCurse));
      textNode(body,"p", "Objeto · +" + benefit + " PV, RD e testes de resistência próprios. O preço da maldição dura até o intervalo entre missões.");
    }
    const actions = textNode(body, "div", "");
    actions.className = "entry-actions";
    for (const [key,label] of [["atroz","Arma Atroz"],["weaponRitual","Amaldiçoar Arma"]]) {
      if (!item[key]) continue;
      const line = textNode(body, "p", label + (key === "atroz" ? " · " + signed(atrozAttackBonus(item.atroz)) + " no ataque enquanto sustentada" :
        " · +" + item[key].count + "d6 de " + item[key].element + " até o fim da cena"));
      actions.before(line);
      const end = textNode(actions,"button","Encerrar " + label);
      end.onclick = () => {
        const updated = {...item};
        delete updated[key];
        if (saveChanges({inventory:items.map((it,i) => i === index ? updated : it)})) showInventory();
      };
    }
    const edit = textNode(actions, "button", "Editar");
    edit.setAttribute("aria-haspopup", "dialog");
    edit.setAttribute("aria-label", "Editar " + item.name);
    edit.onclick = () => editItem(index);
    if (!isWeapon) appendCombatToggle(actions,item.name,() => Boolean(agent.inventory[index]?.combatReady),() => {
      const inventory = agent.inventory.map((record,i) => i === index ? {...record,combatReady:!record.combatReady} : record);
      if (saveChanges({inventory})) showCombatShortcuts();
    });
    const remove = textNode(actions, "button", "Remover");
    remove.setAttribute("aria-label", "Remover " + item.name);
    remove.onclick = () => updateItems(items.filter((_, i) => i !== index), index);
    if (canEquip(item) && !item.broken) {
      const toggle = textNode(actions, "button", item.equipped ? "Guardar" : "Equipar");
      toggle.className = "equip-item";
      actions.prepend(toggle);
      toggle.setAttribute("aria-pressed", String(Boolean(item.equipped)));
      toggle.setAttribute("aria-label", (item.equipped ? "Guardar " : "Equipar ") + item.name);
      toggle.onclick = () => updateItems(switchGear(items, index), index, ".equip-item");
    }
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

const itemPhotoFile = document.querySelector("#item-photo-file");
const itemPhotoButton = document.querySelector("#item-photo-button");
const itemPhotoError = document.querySelector("#item-photo-error");
const removeItemPhoto = document.querySelector("#remove-item-photo");
const reframeItemPhoto = document.querySelector("#reframe-item-photo");
let draftPhoto;
let photoRequest = 0;

function showItemPhoto(photo) {
  draftPhoto = photo;
  const image = itemPhotoButton.querySelector("img");
  if (photo) image.src = photo;
  else image.removeAttribute("src");
  image.hidden = removeItemPhoto.hidden = reframeItemPhoto.hidden = !photo;
  itemPhotoButton.querySelector("svg").toggleAttribute("hidden", Boolean(photo));
  itemPhotoButton.querySelector("span").textContent = photo ? "Trocar foto" : "Adicionar foto";
  itemPhotoError.hidden = true;
}

itemPhotoButton.onclick = () => itemPhotoFile.click();
removeItemPhoto.onclick = () => {
  showItemPhoto(null);
  itemPhotoButton.focus();
};
function loadingPhoto(loading) {
  itemForm.querySelector(".primary-button").disabled = loading;
  itemPhotoButton.disabled = removeItemPhoto.disabled = reframeItemPhoto.disabled = loading;
  itemPhotoButton.setAttribute("aria-busy", String(loading));
}
async function adjustItemPhoto(source) {
  const request = ++photoRequest;
  loadingPhoto(true);
  try {
    const photo = await editPhoto(source, "item");
    if (photo && request === photoRequest) showItemPhoto(photo);
  } catch (error) {
    if (request !== photoRequest) return;
    itemPhotoError.textContent = error.message;
    itemPhotoError.hidden = false;
  } finally {
    if (request === photoRequest) loadingPhoto(false);
  }
}
reframeItemPhoto.onclick = () => adjustItemPhoto(draftPhoto);
itemPhotoFile.onchange = () => {
  const file = itemPhotoFile.files[0];
  itemPhotoFile.value = "";
  if (file) adjustItemPhoto(file);
};

function canEquip(item) {
  return gear[item.kind] || item.kind === "weapon" || item.specialCurse ||
    item.group === "Acessórios" || itemSkillBonus(item) || ["Soqueira","Traje hazmat",sightBands].includes(item.model);
}

function itemSummary(item, compact = false) {
  const stats = [];
  if (gear[item.kind]) {
    const p = armorProfile(item, agent);
    stats.push("Defesa +" + p.defense);
    if (p.physical) stats.push("RD " + p.physical + " a balístico, corte, impacto e perfuração", "−5 em perícias de carga");
    if (p.general) stats.push("RD geral " + p.general);
    if (p.fortification) stats.push("Fortificação " + p.fortification + "%");
  } else if (item.kind === "weapon" || item.model === "Soqueira") {
    if (!agent) return "";
    const p = attackProfile(agent, {...item,mode:undefined}, calculated?.overloaded);
    if (!compact || item.kind !== "weapon") {
      stats.push("Dano " + damageFormula(p,false) + " " + p.damageType, p.threat + "/×" + p.multiplier,
        "Alcance " + p.range, item.twoHands ? doubleGrip : item.oneHand ? singleGrip : item.grip);
      if (item.throwable) stats.push("Arremesso " + weaponRange(item,"Arremesso"));
    }
    stats.push(p.skill + " " + signed(p.bonus));
    if (item.agile) stats.push("Ágil");
    if (p.ammo) stats.push(p.ammo + (item.mods?.["Calibre Grosso"] ? " de calibre grosso" : ""));
  } else if (item.damage) stats.push(item.damage + " " + item.damageType);
  if (item.thickAmmo) stats.push("Calibre grosso");
  if (item.ammoModel) stats.push("Compatível com " + item.ammoModel);
  if (item.accessorySkill) stats.push(item.accessorySkill + (item.model === "Kit de perícia" ? " · Kit" : item.mods?.Aprimorado ? " +5" : " +2"));
  if (item.mods?.["Função Adicional"]) stats.push(item.mods["Função Adicional"] + (item.mods["Aprimorado adicional"] ? " +5" : " +2"));
  return stats.filter(Boolean).join(" · ");
}

const weaponBase = document.querySelector("#weapon-base");

function loadWeaponFields(item) {
  weaponBase.hidden = item.kind !== "weapon";
  if (weaponBase.hidden) return;
  const f = itemFields;
  function choices(field, values, value) {
    field.replaceChildren(...values.map(v => new Option(v || "Nenhuma", v)));
    field.value = value;
  }
  choices(f.proficiency, weaponProficiencies, item.proficiency || "simples");
  choices(f.weaponType, weaponTypes, item.type || melee);
  choices(f.grip, weaponGrips, item.grip || singleGrip);
  choices(f.damageType, receivedDamageTypes, item.damageType || "Impacto");
  choices(f.range, weaponRanges, item.range || melee);
  const ammo = new Set(homebrewAmmoNames(agent.inventory));
  if (item.ammo) ammo.add(item.ammo);
  choices(f.ammo, ["",...ammo], item.ammo || "");
  f.baseDamage.value = (item.damage || "1d6") + (item.baseDamageBonus ? signed(item.baseDamageBonus) : "");
  f.secondaryDamage.value = (item.twoHandDamage || "") + (item.twoHandBonus ? signed(item.twoHandBonus) : "");
  f.threat.value = item.threat ?? 20;
  f.multiplier.value = item.multiplier ?? 2;
}

function readWeaponFields(item) {
  if (weaponBase.hidden) return "";
  const f = itemFields;
  item.proficiency = f.proficiency.value;
  item.group = "Armas " + item.proficiency;
  item.type = f.weaponType.value;
  item.grip = f.grip.value;
  item.damageType = f.damageType.value;
  const close = item.type === melee;
  f.ammo.parentElement.hidden = close;
  item.ammo = close ? "" : f.ammo.value;
  f.automatic.parentElement.hidden = item.type !== gun;
  item.automatic = item.type === gun && f.automatic.checked;
  f.range.options[0].disabled = !close;
  if (!close && f.range.value === melee) f.range.value = shortRange;
  item.range = f.range.value;
  item.throwable = close && item.range !== melee;
  const damage = parseWeaponDamage(f.baseDamage.value);
  const secondary = parseWeaponDamage(f.secondaryDamage.value);
  const versatile = item.grip !== doubleGrip;
  f.secondaryDamage.parentElement.hidden = !versatile;
  f.twoHands.parentElement.hidden = !versatile || !secondary;
  item.twoHands = versatile && !!secondary && f.twoHands.checked;
  if (f.oneHand) {
    f.oneHand.parentElement.hidden = versatile;
    item.oneHand = !versatile && f.oneHand.checked;
  }
  if (!damage || (versatile && f.secondaryDamage.value.trim() && !secondary)) return "Use uma fórmula de dano como 1d10 ou 1d10+2.";
  if (!f.threat.validity.valid || !f.multiplier.validity.valid) return "Use crítico de 2 a 20 e multiplicador de 2 a 10.";
  item.damage = damage.dice;
  item.baseDamageBonus = damage.bonus;
  item.twoHandDamage = versatile && secondary ? secondary.dice : "";
  item.twoHandBonus = versatile && secondary ? secondary.bonus : 0;
  item.threat = f.threat.valueAsNumber;
  item.multiplier = f.multiplier.valueAsNumber;
  const allowed = availableUpgrades(item);
  const conflict = Object.keys(item.mods).find(name => !allowed.some(entry => entry.name === name));
  return conflict ? "Remova a melhoria " + conflict + " ou altere o tipo da arma." : "";
}

function showWeaponStats(parent,item) {
  const p = attackProfile(agent,{...item,mode:item.type},calculated?.overloaded);
  const reach = item.type === melee && (item.throwable || item.mods?.Empuxo)
    ? "Arremesso · " + weaponRange(item,"Arremesso") : p.range;
  const alternate = item.twoHandDamage && attackProfile(agent,{...item,mode:item.type,twoHands:!item.twoHands},calculated?.overloaded);
  const rows = [
    ["Proficiência","Armas " + item.proficiency],["Tipo",item.type],["Empunhadura",item.twoHands ? doubleGrip : item.oneHand ? singleGrip : item.grip],
    ["Dano",damageFormula(p,false)],["Tipo de dano",p.damageType],["Alcance",reach],
    ["Crítico",p.threat],["Multiplicador","×" + p.multiplier],
    [alternate ? (item.twoHands ? "Uma mão" : "Duas mãos") : "Dano crítico",alternate ? damageFormula(alternate,false) : damageFormula(p,true)],
  ];
  parent.replaceChildren();
  for (const [label,value] of rows) {
    const field = textNode(parent,"div","");
    textNode(field,"dt",label);
    textNode(field,"dd",value || "—");
  }
}

const itemCurse = document.querySelector("#item-curse");
itemFields.itemType.replaceChildren(...Object.entries(homebrewItemTypes).map(([key, type]) => new Option(type.label,key)));
itemFields.ammoModel.replaceChildren(new Option("Munição personalizada", ""),
  ...munitionModels().map(model => new Option(model,model)));
itemFields.curseElement.replaceChildren(new Option("Sem maldição", ""),
  ...homebrewCurseElements.map(element => new Option(element, element)));

function itemDraft() {
  const value = itemFields.kind.value;
  const model = equipmentModels.get(value);
  const original = agent.inventory[editingItem];
  const kind = original?.kind || model?.kind || itemSource?.kind || value;
  const item = {
    ...model, ...itemSource, ...original, kind,
    name: itemFields.namedItem("item").value.trim(), notes: itemFields.notes.value.trim(),
    bonus: itemFields.bonus.value.trim(),
    size: readItemSize(itemFields.size.value), category: Number(itemFields.category.value),
  };
  if (draftPhoto) item.photo = draftPhoto;
  else delete item.photo;
  if (model) item.model = value;
  if (!itemFields.ammoModel.closest("label").hidden) item.ammoModel = itemFields.ammoModel.value;
  if (!itemCurse.hidden) setHomebrewItemCurse(item, itemFields.curseElement.value, itemFields.curseEffect.value);
  for (const input of itemOptions.querySelectorAll("input")) item[input.name] = input.checked;
  readUpgradeFields(item);
  item.customUpgrades = readCustomUpgrades(new FormData(itemForm));
  itemFields.baseDamage.setCustomValidity(readWeaponFields(item));
  if (itemFields.itemMax.value || itemFields.itemHp.value) {
    item.maxHp = itemFields.itemMax.valueAsNumber;
    item.hp = itemFields.itemHp.value ? itemFields.itemHp.valueAsNumber : item.maxHp;
    item.broken = item.hp === 0;
    if (item.hp !== original?.hp) delete item.repaired;
  }
  if (canEquip(item)) item.equipped = !item.broken && Boolean(item.equipped);
  else if (original?.specialCurse) item.equipped = false;
  return item;
}

function draftInventory(item) {
  let items = [...agent.inventory];
  const index = editingItem < 0 ? items.length : editingItem;
  items[index] = item;
  if (item.kind === "weapon" && item.favorite) items = chooseFavorite(items,index);
  if (!item.equipped) return items;
  items[index] = { ...item, equipped: false };
  return switchGear(items, index);
}

function previewItem() {
  const item = itemDraft();
  if (!itemCurse.hidden) {
    itemFields.curseEffect.closest("label").hidden = !item.specialCurse;
    const equipped = itemFields.equipped;
    const canUse = Boolean(canEquip(item));
    equipped.closest("label").hidden = !canUse;
    if (!canUse) equipped.checked = false;
  }
  const items = draftInventory(item);
  const draft = { ...agent, ...gearChanges(items) };
  const load = totalLoad(loadOf(items, draft), draft);
  const capacity = loadCapacity({ ...draft, ...capacityOptions(draft) });
  const rank = skillModifiers(agent, "Profissão").rank;
  const { counts, limits } = inventoryLimits(draft, rank);
  const i = effectiveCategory(draft, item) - 1;
  document.querySelector("#final-category").textContent = categories[i+1] ?? String(i+1);
  const size = itemSize(item,draft);
  document.querySelector("#final-size").textContent = Number.isFinite(size) ? spaceFormat.format(size) : "—";
  const category = i >= 4 ? "Categoria " + (i+1) + " · acima de IV" : i < 0 ? "Categoria 0 · sem limite" : "Categoria " + categories[i+1] + " · " + counts[i] + "/" + limits[i];
  const issue = itemFields.baseDamage.validationMessage || refreshUpgradeFields(item) ||
    (item.itemType === "cursed" && !item.specialCurse ? "Escolha o elemento da maldição." : inventoryIssue(agent, items, rank));
  const loadWarning = load > 2 * capacity ? "Acima da carga máxima." : load > capacity ? "Sobrecarga · −5 na Defesa e em perícias de carga, −3 m de deslocamento." : "";
  itemBudget.textContent = [category, Number.isFinite(size) && spaceFormat.format(size) + " esp.",
    Number.isFinite(load) && "Carga " + spaceFormat.format(load) + "/" + capacity, issue, loadWarning].filter(Boolean).join(" · ");
  itemBudget.classList.toggle("warning", Boolean(issue || loadWarning));
  const training = (gear[item.kind] || item.kind === "weapon") && !proficient(agent, item)
    ? "Sem proficiência · −2d20 " + (gear[item.kind] ? "em Força e Agilidade." : "no ataque.") : "";
  itemPreview.textContent = [itemSummary(item,false), item.kind !== "weapon" && item.group,
    item.specialCurse && "Amaldiçoado · " + item.paranormalElement, training].filter(Boolean).join(" · ");
  itemError.hidden = true;
}

function loadItemFields(item) {
  const value = itemFields.kind.value;
  const model = equipmentModels.get(value) || gear[value];
  itemFields.namedItem("item").value = item?.name ?? model?.name ?? "";
  itemFields.bonus.value = item?.bonus ?? model?.bonus ?? "";
  itemCurse.hidden = Boolean(model);
  itemFields.curseElement.value = item?.specialCurse ? item.paranormalElement : "";
  itemFields.curseEffect.value = item?.curseEffect ?? "";
  document.querySelector("#item-durability").hidden = !sharedSheet && !item?.maxHp;
  itemFields.itemHp.value = item?.hp ?? "";
  itemFields.itemMax.value = item?.maxHp ?? "";
  itemFields.size.value = spaceFormat.format(item?.size ?? model?.size ?? 1);
  itemFields.category.value = item?.category ?? model?.category ?? 0;
  itemFields.category.disabled = Boolean(model && model.kind !== "weapon" && !freeMode());
  itemOptions.replaceChildren();
  const base = {...model, ...item, kind:item?.kind || model?.kind || value};
  if (model) base.model = value;
  const hasAmmoModel = !model && base.group === "Munições";
  itemFields.ammoModel.closest("label").hidden = !hasAmmoModel;
  itemFields.ammoModel.value = item?.ammoModel || "";
  const note = document.querySelector("#item-rule");
  note.textContent = base.note || "";
  note.hidden = !base.note;
  loadWeaponFields(base);
  buildUpgradeFields(base);
  buildCustomUpgrades(document.querySelector("#item-custom-upgrades"),base.customUpgrades,previewItem);
  function option(key, title) {
    const label = textNode(itemOptions, "label", "");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.name = key;
    box.checked = Boolean(base[key]);
    label.append(box, title);
  }
  if (!itemCurse.hidden || canEquip(base)) option("equipped", "Equipar agora");
  if (base.kind === "weapon") {
    option("agile", "Ágil");
    option("automatic", "Automática");
    option("twoHands", "Usar com duas mãos");
  }
  if (model?.veteranGrip && (skillModifiers(agent,"Luta").rank >= 10 || freeMode())) option("oneHand", "Empunhar com uma mão · Veterano em Luta");
  for (const [key, title, reduction] of itemBenefits(agent, itemDraft())) {
    const inUse = agent.inventory.some((other,i) => i !== editingItem && other[key]);
    if (key === "favorite") {
      const action = inUse ? "Transferir A Favorita para esta arma" : title;
      option(key, action + " · −I na categoria" + (reduction > 1 ? " · " + favoriteUpgradeLabel(reduction) : ""));
    }
    else if (!inUse) option(key, title + (reduction ? " · −" + reduction + " categoria" + (reduction > 1 ? "s" : "") : " · com aval do mestre"));
  }
  previewItem();
}

function editItem(index, modelChoice, returnFocus, thickAmmo = false, initialItem = null) {
  supplyFocus = returnFocus;
  editingItem = index;
  const newCustom = index < 0 && !initialItem && !modelChoice;
  itemSource = initialItem || (newCustom ? {homebrew:true, itemType:"equipment", kind:"item", group:"Operacionais"} : null);
  const item = agent.inventory[index] ?? itemSource;
  const model = modelChoice ?? item?.model ?? item?.kind;
  itemFields.kind.value = !item?.homebrew && (equipmentModels.has(model) || Object.hasOwn(gear, model)) ? model : "item";
  itemFields.itemType.closest("label").hidden = !newCustom;
  itemFields.itemType.value = homebrewItemType(item);
  photoRequest++;
  loadingPhoto(false);
  showItemPhoto(item?.photo);
  itemFields.notes.value = item?.notes ?? item?.description ?? "";
  loadItemFields(thickAmmo ? {...item, thickAmmo:true} : item);
  document.querySelector("#item-heading").textContent = item?.name || "Adicionar item";
  itemForm.querySelector(".primary-button").textContent = index >= 0 ? "Salvar item" : "Adicionar item";
  itemDialog.showModal();
  itemDialog.scrollTop = 0;
  itemPanels.scrollTop = 0;
  if (index < 0 && itemFields.kind.value === "item") itemFields.namedItem("item").focus();
}

itemFields.itemType.onchange = () => {
  const itemType = itemFields.itemType.value;
  const {kind, group} = homebrewItemTypes[itemType];
  itemSource = {homebrew:true, itemType, kind, group};
  const common = {
    name:itemFields.namedItem("item").value, bonus:itemFields.bonus.value,
    category:Number(itemFields.category.value), size:readItemSize(itemFields.size.value) || 0,
    itemType: itemType, kind, group,
  };
  setHomebrewItemCurse(common, itemFields.curseElement.value, itemFields.curseEffect.value);
  loadItemFields(common);
};

itemFields.ammoModel.onchange = () => {
  buildUpgradeFields(itemDraft());
  previewItem();
};

async function updateItems(items, index, selector = ".item-info") {
  const target = itemDialog.open ? itemForm : inventoryStatus;
  const issue = inventoryIssue(agent, items, skillModifiers(agent, "Profissão").rank);
  if (issue && !freeMode()) {
    const error = itemDialog.open ? itemError : inventoryStatus;
    if (itemDialog.open) itemBudget.textContent = itemBudget.textContent.split(" · " + issue)[0];
    error.hidden = false;
    error.textContent = issue + " Para ignorar os limites, desabilite as restrições nas configurações.";
    error.classList.add("warning");
    error.scrollIntoView({ block:"nearest" });
    return;
  }
  inventoryStatus.replaceChildren();
  const equipment = items.map(item => {
    const accepted = acceptedCurses(item);
    return accepted.length ? {...item, acceptedCurses:accepted} : item;
  });
  const changes = gearChanges(equipment);
  if (!equippedWith(changes, "Sádica") && equippedWith(agent,"Sádica")) {
    changes.sadismBonus = 0;
    changes.sadismDamage = 0;
  }
  if (!await changeStats(changes, target)) {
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
  if (row && selector === ".equip-item" && row.querySelector("details .equip-item")) row.querySelector("details").open = true;
  (row?.querySelector(selector) || document.querySelector("#add-item")).focus();
}

document.querySelector("#cancel-item").onclick = () => itemDialog.close();
itemForm.oninput = previewItem;
itemForm.onsubmit = event => {
  event.preventDefault();
  if (itemPhotoButton.disabled) return;
  const item = itemDraft();
  if (item.customUpgrades.some(upgrade => !upgrade.name || !upgrade.effect)) {
    itemError.hidden = false;
    itemError.textContent = "Preencha o nome e o efeito da melhoria personalizada.";
    return;
  }
  if (item.itemType === "cursed" && !item.specialCurse) {
    itemError.hidden = false;
    itemError.textContent = "Escolha o elemento da maldição.";
    itemFields.curseElement.focus();
    return;
  }
  if (item.maxHp !== undefined && (!Number.isSafeInteger(item.maxHp) || item.maxHp < 1 ||
      !Number.isSafeInteger(item.hp) || item.hp < 0 || item.hp > item.maxHp)) {
    itemError.textContent = "Informe os PV máximos do objeto e um valor atual entre zero e o máximo.";
    itemError.hidden = false;
    itemError.scrollIntoView({ block:"nearest" });
    return;
  }
  const issue = itemFields.baseDamage.validationMessage || refreshUpgradeFields(item);
  if (issue && (!freeMode() || !itemFields.baseDamage.validity.valid)) {
    itemBudget.textContent = itemBudget.textContent.split(" · " + issue)[0];
    itemError.textContent = issue;
    itemError.hidden = false;
    itemError.scrollIntoView({block:"nearest"});
    return;
  }
  if (!item.name || !validItemSize(item.size)) {
    itemError.textContent = "Informe o nome e uma quantidade válida de espaços.";
    itemError.hidden = false;
    return;
  }
  updateItems(draftInventory(item), editingItem < 0 ? agent.inventory.length : editingItem);
};
