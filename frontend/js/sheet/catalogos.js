const catalogDialog = document.querySelector("#catalog-dialog");
const catalogSource = document.querySelector("#catalog-source");
const catalogSearch = document.querySelector("#catalog-search");
const catalogGroup = document.querySelector("#catalog-group");
const catalogSubgroup = document.querySelector("#catalog-subgroup");
const catalogResults = document.querySelector("#catalog-results");
const catalogStatus = document.querySelector("#catalog-status");
const homebrewForm = document.querySelector("#catalog-homebrew");
const newHomebrew = document.querySelector("#new-homebrew");

const catalogModes = {
  ability: { singular: "habilidade", owned: "addedAbilities", storage: "cinco:homebrew-abilities", entries: abilityCatalog },
  ritual: { singular: "ritual", owned: "rituals", storage: "cinco:homebrew-rituals", entries: ritualCatalog },
};
let catalogType = "ability";
let usingHomebrews = false;

function knownRitualId(saved) {
  if (typeof saved !== "string") return saved.id;
  return savedRitual(saved)?.id || saved;
}

function ritualMetadata(entry) {
  return entry.element + " · " + entry.circle + "º círculo · " + [0, 1, 3, 6, 10][entry.circle] + " PE";
}

function appendDescription(parent, description) {
  if (!description) return;
  for (const paragraph of description.split(/\n\n+|\n(?=Discente |Verdadeiro )/)) {
    const line = textNode(parent, "p", "");
    const label = paragraph.match(/^(?:(?:Discente|Verdadeiro) \([^)]+\)|Afinidade|Pré-requisitos?):/);
    if (label) textNode(line, "strong", label[0]);
    line.append(paragraph.slice(label?.[0].length ?? 0));
  }
}

function appendSavedEntry(parent, title, metadata, description, remove) {
  const card = textNode(parent, "details", "");
  textNode(card, "summary", title);
  if (metadata) textNode(card, "p", metadata).className = "catalog-metadata";
  appendDescription(card, description);
  if (remove) {
    const action = textNode(card, "button", "Remover da ficha");
    action.type = "button";
    action.className = "secondary-button catalog-remove";
    action.setAttribute("aria-label", "Remover " + title + " da ficha");
    action.onclick = remove;
  }
}

function peritoDescription(name, description) {
  if (name !== "Perito" || !agent.expertise?.length) return description;
  return description + "\n\nEspecialidades escolhidas · " + agent.expertise.join(" e ") + ".";
}

function renderLearnedAbilities() {
  const list = document.querySelector("#powers");
  list.replaceChildren();
  const initial = agent.abilities || [];
  initial.forEach((name, index) => {
    const text = agent.homebrew && index === initial.length - 1
      ? agent.homebrew.effect : abilityDescriptions[name] || abilitySummaries[name];
    appendSavedEntry(list, name, "", peritoDescription(name, text || ""));
  });
  const added = agent.addedAbilities || [];
  added.forEach((entry, index) => {
    const text = entry.homebrew ? entry.description || "Homebrew sem descrição." : abilityDescription(entry);
    appendSavedEntry(list, entry.name, entry.element, peritoDescription(entry.name, text), () => {
      if (saveChanges({ addedAbilities: added.filter((_, i) => i !== index) })) renderLearnedAbilities();
    });
  });
  document.querySelector("#training-power").hidden =
    !agent.trainingPowers?.length && !added.some((entry) => entry.name === "Treinamento em Perícia");
  if (!list.children.length) textNode(list, "p", "Nenhuma habilidade adicionada.");
}

function renderLearnedRituals() {
  document.querySelector("#ritual-dt").textContent = "DT " + ritualDifficulty(agent);
  const list = document.querySelector("#learned-rituals");
  list.replaceChildren();
  const known = agent.rituals || [];
  known.forEach((saved, index) => {
    const entry = savedRitual(saved);
    const text = entry?.homebrew ? entry.description || "Homebrew sem descrição." : entry && ritualDescription(entry);
    appendSavedEntry(list, entry ? ritualTitle(entry) : saved, entry ? ritualMetadata(entry) : "", text, () => {
      if (saveChanges({ rituals: known.filter((_, i) => i !== index) })) renderLearnedRituals();
    });
  });
  if (!known.length) textNode(list, "p", "Nenhum ritual adicionado.");
}

function setCatalogOptions(select, choices) {
  select.replaceChildren(...choices.map(([value, title]) => new Option(title, value)));
}

const circleChoices = [1, 2, 3, 4].map((circle) => [String(circle), circle + "º círculo"]);
setCatalogOptions(homebrewForm.elements.element, ritualElements.map((name) => [name, name]));
setCatalogOptions(homebrewForm.elements.circle, circleChoices);

function isAbility() {
  return catalogType === "ability";
}

function catalogHomebrews() {
  const saved = JSON.parse(localStorage.getItem(catalogModes[catalogType].storage) || "[]");
  if (!Array.isArray(saved)) throw new Error("Catálogo inválido");
  return saved;
}

function setCatalogNav(nav, label, choices) {
  nav.setAttribute("aria-label", label);
  nav.replaceChildren();
  nav.parentElement.hidden = !choices.length;
  nav.dataset.value = choices[0]?.[0] ?? "";
  for (const [value, title] of choices) {
    const button = textNode(nav, "button", title);
    button.type = "button";
    button.value = value;
    button.setAttribute("aria-pressed", String(value === nav.dataset.value));
    button.onclick = () => {
      nav.dataset.value = value;
      for (const sibling of nav.children) sibling.setAttribute("aria-pressed", String(sibling === button));
      positionPill(nav, true);
      if (button.offsetLeft < nav.scrollLeft + 32 ||
          button.offsetLeft + button.offsetWidth > nav.scrollLeft + nav.clientWidth - 32) {
        nav.scrollLeft = button.offsetLeft - (nav.clientWidth - button.offsetWidth) / 2;
      }
      if (nav === catalogGroup && isAbility()) updateSubgroup();
      renderCatalog();
    };
  }
  nav.scrollLeft = 0;
  nav.updateEdges();
  positionPill(nav);
}

for (const nav of [catalogGroup, catalogSubgroup]) {
  enableSegmentKeys(nav);
  const strip = document.createElement("div");
  strip.className = "filter-strip";
  nav.replaceWith(strip);
  strip.append(nav);
  const arrows = [-1, 1].map((direction) => {
    const arrow = document.createElement("button");
    strip.append(arrow);
    arrow.type = "button";
    arrow.className = "icon-button";
    arrow.innerHTML = icon(direction < 0 ? "chevron-left" : "chevron-right");
    arrow.setAttribute("aria-label", direction < 0 ? "Ver opções anteriores" : "Ver próximas opções");
    arrow.setAttribute("aria-controls", nav.id);
    arrow.onclick = () => nav.scrollBy({ left: direction * nav.clientWidth * .7,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    return arrow;
  });
  nav.updateEdges = () => {
    const left = nav.scrollLeft > 1;
    const right = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1;
    arrows[0].hidden = !left;
    arrows[1].hidden = !right;
    nav.classList.toggle("has-left", left);
    nav.classList.toggle("has-right", right);
  };
  nav.addEventListener("scroll", nav.updateEdges, { passive: true });
  new ResizeObserver(() => {
    positionPill(nav);
    nav.updateEdges();
  }).observe(nav);
}

function updateSubgroup() {
  if (!isAbility()) {
    setCatalogNav(catalogSubgroup, "Círculo", [["", "Todos"], ...circleChoices]);
    return;
  }
  const group = catalogGroup.dataset.value;
  const categories = new Set(abilityCatalog.filter((entry) => entry.group === group).map((entry) => entry.category));
  categories.delete("Habilidades de classe");
  const choices = Array.from(categories, (name) => [name, name.startsWith("Poderes de ") ? "Poderes" : name]);
  if (group === "Paranormal") choices.unshift(["", "Todas"]);
  setCatalogNav(catalogSubgroup, "Categoria ou trilha", choices);
}

function updateCatalogFilters() {
  const groups = isAbility() ? Object.entries(abilityCatalogGroups) : ritualElements.map((name) => [name, name]);
  setCatalogNav(catalogGroup, isAbility() ? "Seção" : "Elemento",
    isAbility() && usingHomebrews ? [] : [["", isAbility() ? "Todas" : "Todos"], ...groups]);
  newHomebrew.hidden = !usingHomebrews;
  newHomebrew.querySelector("span").textContent = isAbility() ? "Nova habilidade" : "Novo ritual";
  updateSubgroup();
}

function isKnown(entry) {
  if (isAbility()) {
    if (!entry.homebrew && repeatablePowers.includes(entry.name)) return false;
    if (!entry.homebrew && agent.abilities?.includes(entry.name)) return true;
    return agent.addedAbilities?.some((owned) => owned.id === entry.id ||
      (!entry.homebrew && !owned.homebrew && owned.name === entry.name));
  }
  return agent.rituals?.some((owned) => knownRitualId(owned) === entry.id);
}

function entryDescription(entry) {
  if (entry.homebrew) return entry.description || "Homebrew sem descrição.";
  return isAbility() ? abilityDescription(entry) : ritualDescription(entry);
}

function catalogIssues(entry, active) {
  if (freeMode()) return [];
  return isAbility() ? abilityIssues(agent, entry, active) : ritualIssues(agent, entry);
}

function refreshCatalogActions() {
  const active = trainingState(agent).active;
  document.querySelector("#catalog-policy-text").textContent = freeMode()
    ? "Restrições desativadas." : "Você pode desabilitar as restrições em";
  for (const card of catalogResults.querySelectorAll(".catalog-entry")) card.refresh(active);
}

function addCatalogEntry(entry, repeat = false) {
  if (!isAbility() && entry.element === "Varia") {
    catalogStatus.textContent = "Escolha um elemento antes de adicionar o ritual.";
    return;
  }
  if (isKnown(entry) && !(repeat && freeMode())) return;
  const issues = catalogIssues(entry);
  if (issues.length) {
    catalogStatus.textContent = "Não é possível adicionar. " + issues.join(" · ") + ".";
    refreshCatalogActions();
    return;
  }
  const field = catalogModes[catalogType].owned;
  if (!isAbility() && !freeMode() && ritualIssues(agent, entry, false).length) {
    entry = { ...entry, learnedByPower: true };
  }
  if (!saveChanges({ [field]: [...(agent[field] || []), entry] })) {
    catalogStatus.textContent = "Não foi possível adicionar à ficha. Tente novamente.";
    return;
  }
  if (isAbility()) {
    renderLearnedAbilities();
    if (entry.name === "Treinamento em Perícia") document.querySelector("#training-power").open = true;
  } else renderLearnedRituals();
  catalogStatus.textContent = entry.name + " entrou na ficha.";
  refreshCatalogActions();
}

function appendCatalogEntry(section, entry, index) {
  const card = textNode(section, "article", "");
  card.className = "catalog-entry";
  const info = textNode(card, "details", "");
  const summary = textNode(info, "summary", "");
  const title = entry.name;
  textNode(summary, "strong", title);
  if (!isAbility()) textNode(summary, "small", ritualMetadata(entry));
  const body = textNode(info, "div", "");
  const reason = textNode(body, "small", "");
  reason.className = "catalog-reason";
  reason.id = "catalog-reason-" + index;
  appendDescription(body, entryDescription(entry));
  let selection = entry;
  const repeat = textNode(body, "button", "Adicionar novamente");
  repeat.type = "button";
  repeat.className = "secondary-button repeat-entry";
  repeat.onclick = () => addCatalogEntry(selection, true);
  const button = textNode(card, "button", "");
  button.type = "button";
  button.className = "secondary-button";
  const variable = !isAbility() && entry.element === "Varia";
  if (variable || (isAbility() && !entry.homebrew && elementalChoices.includes(entry.name))) {
    const options = variable ? variableElements : ritualElements.slice(0, entry.name === "Resistir a <Elemento>" ? 4 : 5);
    const previous = knownPowers(agent).find((power) => power.name === "Especialista em Elemento");
    const selected = variable ? "Varia" : (entry.name === "Mestre em Elemento" && previous?.element) || options[0];
    selection = { ...entry, element: selected };
    const group = textNode(body, "div", "");
    body.prepend(group);
    if (variable) textNode(group, "span", "Escolha o elemento");
    group.className = "element-choice";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "Elemento de " + title);
    for (const name of options) {
      const option = textNode(group, "button", name);
      option.type = "button";
      option.setAttribute("aria-pressed", String(name === selected));
      option.onclick = () => {
        selection = variable ? resolveRitual(entry, name) : { ...entry, element: name };
        for (const sibling of group.children) sibling.setAttribute("aria-pressed", String(sibling === option));
        if (variable) summary.querySelector("small").textContent = ritualMetadata(selection);
        card.refresh();
      };
    }
    enableSegmentKeys(group);
  }
  button.onclick = () => {
    if ((selection.element && isAbility() && !info.open) || (variable && selection.element === "Varia")) {
      info.open = true;
      (body.querySelector("button[aria-pressed=true]") || body.querySelector(".element-choice button"))?.focus();
      return;
    }
    addCatalogEntry(selection);
  };
  card.refresh = (active) => {
    const known = isKnown(selection);
    repeat.hidden = !known || !freeMode();
    const issues = known ? [] : catalogIssues(selection, active);
    const label = known ? "Adicionado" : issues.length ? "Bloqueado" : variable && selection.element === "Varia" ? "Escolher" : "Adicionar";
    button.textContent = label;
    button.disabled = Boolean(known || issues.length);
    button.setAttribute("aria-disabled", String(button.disabled));
    button.setAttribute("aria-label", label + " " + title);
    reason.hidden = !issues.length;
    reason.textContent = issues.join(" · ");
    if (issues.length) summary.setAttribute("aria-describedby", reason.id);
    else summary.removeAttribute("aria-describedby");
  };
}

function renderCatalog() {
  catalogResults.replaceChildren();
  catalogStatus.textContent = "";
  catalogResults.scrollTop = 0;
  let entries = catalogModes[catalogType].entries;
  if (usingHomebrews) {
    try {
      entries = catalogHomebrews();
    } catch {
      catalogStatus.textContent = "Não foi possível ler seus homebrews.";
      return;
    }
  }
  const term = normalized(catalogSearch.value.trim());
  const group = catalogGroup.dataset.value;
  const category = catalogSubgroup.dataset.value;
  const matches = entries.filter((entry) => {
    const title = entry.name;
    if (!normalized(title).includes(term)) return false;
    if (isAbility()) return usingHomebrews || ((!group || entry.group === group) && (!category || entry.category === category));
    const elementMatches = !group || entry.element === group;
    return elementMatches && (!category || entry.circle === Number(category));
  });
  if (!matches.length) {
    refreshCatalogActions();
    textNode(catalogResults, "p", "Nenhum resultado com esses filtros.").className = "catalog-empty";
    return;
  }
  const sections = new Map();
  for (const [index, entry] of matches.entries()) {
    const section = usingHomebrews ? "Homebrews" : isAbility()
      ? abilityCatalogGroups[entry.group] : entry.circle + "º círculo";
    if (!sections.has(section)) {
      const block = textNode(catalogResults, "section", "");
      textNode(block, "h3", section);
      sections.set(section, block);
    }
    appendCatalogEntry(sections.get(section), entry, index);
  }
  refreshCatalogActions();
}

function changeCatalogSource(homebrews) {
  usingHomebrews = homebrews;
  catalogSource.children[0].setAttribute("aria-pressed", String(!homebrews));
  catalogSource.children[1].setAttribute("aria-pressed", String(homebrews));
  positionPill(catalogSource, true);
  catalogStatus.textContent = "";
  homebrewForm.hidden = true;
  catalogResults.hidden = false;
  document.querySelector(".catalog-filters").hidden = false;
  updateCatalogFilters();
  renderCatalog();
}

function openCatalog(type) {
  catalogType = type;
  catalogSearch.value = "";
  document.querySelector("#catalog-title").textContent = "Adicionar " + catalogModes[type].singular;
  catalogDialog.showModal();
  changeCatalogSource(false);
  catalogSearch.focus({ preventScroll: true });
}

document.querySelector("#add-ability").onclick = () => openCatalog("ability");
document.querySelector("#add-ritual").onclick = () => openCatalog("ritual");
Array.from(catalogSource.children).forEach((button, index) => button.onclick = () => changeCatalogSource(Boolean(index)));
enableSegmentKeys(catalogSource);
new ResizeObserver(() => positionPill(catalogSource)).observe(catalogSource);

catalogSearch.oninput = renderCatalog;

newHomebrew.onclick = () => {
  homebrewForm.reset();
  homebrewForm.querySelector(".catalog-homebrew-filters").hidden = isAbility();
  catalogResults.hidden = true;
  document.querySelector(".catalog-filters").hidden = true;
  homebrewForm.hidden = false;
  homebrewForm.elements.title.focus();
};

document.querySelector("#cancel-homebrew").onclick = () => {
  homebrewForm.hidden = true;
  catalogResults.hidden = false;
  document.querySelector(".catalog-filters").hidden = false;
  newHomebrew.focus();
};

homebrewForm.onsubmit = (event) => {
  event.preventDefault();
  const fields = homebrewForm.elements;
  const name = fields.title.value.trim();
  if (!name) {
    catalogStatus.textContent = "Informe um nome para o homebrew.";
    return;
  }
  try {
    const entries = catalogHomebrews();
    const entry = { id: newAgentId(), name, description: fields.description.value.trim(), homebrew: true };
    if (!isAbility()) Object.assign(entry, { element: fields.element.value, circle: Number(fields.circle.value) });
    const repeated = entries.some((saved) => normalized(saved.name) === normalized(name) &&
      saved.element === entry.element && saved.circle === entry.circle);
    if (repeated) {
      catalogStatus.textContent = "Já existe um homebrew com esse nome nesta categoria.";
      return;
    }
    localStorage.setItem(catalogModes[catalogType].storage, JSON.stringify([entry, ...entries]));
    catalogSearch.value = "";
    changeCatalogSource(true);
    catalogStatus.textContent = name + " foi salvo em Homebrews.";
    catalogResults.querySelector("summary")?.focus();
  } catch {
    catalogStatus.textContent = "Não foi possível salvar o homebrew. Verifique o espaço disponível no navegador.";
  }
};
