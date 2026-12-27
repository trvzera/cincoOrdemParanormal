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
let catalogChoice = null;
const choiceBar = document.querySelector("#catalog-choice");
const choiceSave = document.querySelector("#choice-save");

function updateChoice() {
  const { selected, prompt, count, offset = 0 } = catalogChoice;
  document.querySelector("#choice-count").textContent = prompt + " · " + (offset + selected.size) + "/" + (offset + count);
  choiceSave.disabled = selected.size !== count;
  const chips = document.querySelector("#choice-chips");
  chips.replaceChildren();
  for (const [id, entry] of selected) {
    const name = entry.name + (entry.variable ? " · " + entry.element : "");
    const chip = textNode(chips, "button", name);
    textNode(chip, "span", " ×").setAttribute("aria-hidden", "true");
    chip.setAttribute("aria-label", "Desmarcar " + name);
    chip.onclick = () => {
      const index = Array.from(chips.children).indexOf(chip);
      toggleChoice(entry);
      (chips.children[index] || chips.lastElementChild || catalogSearch).focus();
    };
  }
  refreshCatalogActions();
}

function toggleChoice(entry) {
  const { selected, count } = catalogChoice;
  if (selected.has(entry.id)) selected.delete(entry.id);
  else if (selected.size < count) selected.set(entry.id, entry);
  updateChoice();
}

choiceSave.onclick = async () => {
  const task = catalogChoice;
  if (!task || task.selected.size !== task.count) return;
  choiceSave.disabled = true;
  try {
    if (!await task.commit([...task.selected.values()])) {
      catalogStatus.textContent = "Não foi possível salvar a escolha. Confira a ficha e tente novamente.";
      return;
    }
    catalogDialog.close();
    catalogChoice = null;
    task.next?.();
  } finally {
    if (catalogChoice === task) choiceSave.disabled = false;
  }
};

function knownRitualId(saved) {
  if (typeof saved !== "string") return saved.id;
  return savedRitual(saved)?.id || saved;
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

function setCatalogNav(nav, label, choices, onChange = () => {
  if (nav === catalogGroup && isAbility()) updateSubgroup();
  renderCatalog();
  revealSection(catalogResults);
}) {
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
      if (nav.dataset.value === value) return;
      nav.dataset.value = value;
      for (const sibling of nav.children) sibling.setAttribute("aria-pressed", String(sibling === button));
      positionPill(nav, true);
      if (button.offsetLeft < nav.scrollLeft + 32 ||
          button.offsetLeft + button.offsetWidth > nav.scrollLeft + nav.clientWidth - 32) {
        nav.scrollLeft = button.offsetLeft - (nav.clientWidth - button.offsetWidth) / 2;
      }
      onChange();
    };
  }
  nav.scrollLeft = 0;
  nav.updateEdges();
  positionPill(nav);
}

function setupCatalogStrip(nav) {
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
for (const nav of [catalogGroup, catalogSubgroup]) setupCatalogStrip(nav);

function updateSubgroup() {
  if (!isAbility()) {
    setCatalogNav(catalogSubgroup, "Círculo", catalogChoice?.initial ? [circleChoices[0]] : [["", "Todos"], ...circleChoices]);
    return;
  }
  const group = catalogChoice?.group || catalogGroup.dataset.value;
  const categories = new Set(abilityCatalog.filter((entry) => entry.group === group).map((entry) => entry.category));
  categories.delete("Habilidades de classe");
  if (catalogChoice?.group) {
    for (const category of categories) {
      if (!abilityCatalog.some((item) => item.category === category && catalogChoice.filter(item))) categories.delete(category);
    }
  }
  const choices = Array.from(categories, (name) => [name, name.startsWith("Poderes de ") ? "Poderes" : name]);
  if (group === "Paranormal" || catalogChoice?.group) choices.unshift(["", "Todas"]);
  setCatalogNav(catalogSubgroup, "Categoria ou trilha", choices);
}

function updateCatalogFilters() {
  const groups = isAbility() ? Object.entries(abilityCatalogGroups) : ritualElements.map((name) => [name, name]);
  setCatalogNav(catalogGroup, isAbility() ? "Seção" : "Elemento",
    isAbility() && (usingHomebrews || catalogChoice?.group) ? [] : [["", isAbility() ? "Todas" : "Todos"], ...groups]);
  newHomebrew.hidden = !usingHomebrews;
  newHomebrew.querySelector("span").textContent = isAbility() ? "Nova habilidade" : "Novo ritual";
  updateSubgroup();
}

function isKnown(entry) {
  if (isAbility()) {
    if (!entry.homebrew && repeatablePowers.includes(entry.name)) return false;
    if (!entry.homebrew && agent.abilities?.includes(entry.name)) return true;
    if (!entry.homebrew && entry.name === "Resistir a <Elemento>") {
      const character = catalogChoice?.character || agent;
      const copies = knownPowers(character).filter(p => p.name === entry.name && p.element === entry.element).length;
      return copies >= (affinityOf(character) === entry.element ? 2 : 1);
    }
    return agent.addedAbilities?.some((owned) => owned.id === entry.id ||
      (!entry.homebrew && !owned.homebrew && owned.name === entry.name));
  }
  return agent.rituals?.some((owned) => knownRitualId(owned) === entry.id);
}

function catalogIssues(entry, active) {
  if (freeMode()) return [];
  const character = catalogChoice?.character || agent;
  return isAbility() ? abilityIssues(character, entry, active) : ritualIssues(character, entry);
}

function refreshCatalogActions() {
  const active = trainingState(catalogChoice?.character || agent).active;
  document.querySelector("#catalog-policy-text").textContent = catalogChoice ? "Desative as orientações nas" : freeMode()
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
  if (catalogChoice) return toggleChoice(entry);
  const field = catalogModes[catalogType].owned;
  if (!isAbility() && !freeMode() && ritualIssues(agent, entry, false).length) {
    entry = { ...entry, learnedByPower: true, acquiredFrom:"Aprender Ritual" };
  }
  if (isAbility()) {
    entry = { ...entry, learnedNex: acquisitionLevel(entry, agent) };
    if (!entry.homebrew && entry.group !== agent.className && entry.category?.startsWith("Poderes de ") && expansionSlots(agent)) {
      entry.acquiredFrom = "Expansão de Conhecimento";
    } else if (!entry.homebrew && entry.group === "Paranormal") {
      const powers = knownPowers(agent);
      const levels = powers.filter(power => power.name === "Transcender").map(power => power.learnedNex);
      const used = powers.filter(power => power.group === "Paranormal");
      const level = levels.find(nex => !used.some(power => power.learnedNex === nex));
      if (level) Object.assign(entry,{learnedNex:level,acquiredFrom:"Transcender"});
      else if (!agent.homebrew && agent.origin === "Cultista Arrependido" &&
        !used.some(power => !power.acquiredFrom || power.acquiredFrom === "Cultista Arrependido")) entry.acquiredFrom = "Cultista Arrependido";
    }
  }
  const entries = [...(agent[field] || []), entry];
  if (isAbility() && !entry.homebrew && entry.group === agent.className && entry.nex === 10 &&
      agent.nex >= 10 && !knownPowers(agent).some(a => a.group === agent.className && a.nex)) {
    // Ao preencher manualmente uma ficha avançada, a primeira trilha vem do NEX 10%.
    entry.learnedNex = 10;
    entries.push(...trackGains({ ...agent, addedAbilities: entries }, 10, agent.nex));
  }
  if (!saveChanges({ [field]: entries })) {
    catalogStatus.textContent = "Não foi possível adicionar à ficha. Tente novamente.";
    return;
  }
  if (isAbility()) {
    renderLearnedAbilities();
    if (entry.name === "Treinamento em Perícia") document.querySelector("#training-power").open = true;
    if (!entry.homebrew && ["Transcender", "Aprender Ritual", "Expansão de Conhecimento"].includes(entry.name)) {
      catalogDialog.close();
      afterPower(entry, entry.learnedNex);
      return;
    }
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
  const data = cardData(entry, !isAbility());
  const flag = cardHeading(summary, card, data);
  const body = textNode(info, "div", "");
  const reason = textNode(body, "small", "");
  reason.className = "catalog-reason";
  reason.id = "catalog-reason-" + index;
  cardDetails(body, data);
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
        for (const sibling of group.querySelectorAll("button")) sibling.setAttribute("aria-pressed", String(sibling === option));
        showElement(card, flag, selection);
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
    repeat.hidden = Boolean(catalogChoice) || !known || !freeMode();
    const issues = known ? [] : catalogIssues(selection, active);
    const label = known ? "Adicionado" : issues.length ? "Bloqueado" : variable && selection.element === "Varia" ? "Escolher" : "Adicionar";
    const picked = catalogChoice?.selected.has(selection.id);
    const full = catalogChoice && catalogChoice.selected.size >= catalogChoice.count;
    button.textContent = picked ? "Remover" : label;
    button.disabled = Boolean(!picked && (known || issues.length || full));
    if (catalogChoice) button.setAttribute("aria-pressed", String(picked));
    button.setAttribute("aria-disabled", String(button.disabled));
    button.setAttribute("aria-label", button.textContent + " " + title);
    reason.hidden = !issues.length;
    reason.textContent = issues.join(" · ");
    if (issues.length) reason.insertAdjacentHTML("afterbegin", icon("lock"));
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
    if (catalogChoice?.filter && !catalogChoice.filter(entry)) return false;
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
  const sectionName = (entry) => isAbility()
    ? usingHomebrews ? "Homebrews" : abilityCatalogGroups[entry.group]
    : entry.element;
  const trackNex = (entry) => isAbility() && !usingHomebrews && !entry.homebrew ? entry.nex || 0 : 0;
  matches.sort((a, b) => compareNames(sectionName(a), sectionName(b)) ||
    trackNex(a) - trackNex(b) || compareNames(a.name, b.name));
  const sections = new Map();
  for (const [index, entry] of matches.entries()) {
    const section = sectionName(entry);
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
  const changed = usingHomebrews !== homebrews;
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
  if (changed) revealSection(catalogResults);
}

function openCatalog(type, task = null) {
  catalogChoice = task && { ...task, selected: new Map() };
  choiceBar.hidden = !task;
  document.querySelector("#manual-rituals").hidden = !task?.initial;
  catalogSource.hidden = Boolean(task?.bookOnly);
  if (task) updateChoice();
  catalogType = type;
  catalogSearch.value = "";
  document.querySelector("#catalog-title").textContent = task?.title || "Adicionar " + catalogModes[type].singular;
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
  buildHomebrewEffectFields(document.querySelector("#catalog-homebrew-effect"), !isAbility());
  homebrewForm.querySelector(".catalog-homebrew-filters").hidden = isAbility();
  catalogResults.hidden = true;
  document.querySelector(".catalog-filters").hidden = true;
  homebrewForm.hidden = false;
  revealSection(homebrewForm);
  homebrewForm.elements.title.focus();
};

document.querySelector("#cancel-homebrew").onclick = () => {
  homebrewForm.hidden = true;
  catalogResults.hidden = false;
  document.querySelector(".catalog-filters").hidden = false;
  revealSection(catalogResults);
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
    const entry = { id: newAgentId(), name, description: fields.description.value.trim(),
      bonus:fields.bonus.value.trim(), homebrew: true, custom:readHomebrewEffect(new FormData(homebrewForm)) };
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
  } catch (error) {
    catalogStatus.textContent = error.name === "QuotaExceededError" ? "O armazenamento do navegador está cheio." : error.message;
  }
};

// As escolhas encadeadas também funcionam quando o jogador adiciona um poder manualmente.
function chooseExpandedPower(nex, done = () => {}) {
  if (!expansionSlots(agent)) return done();
  let learned;
  openCatalog("ability", {
    title:"Expansão de Conhecimento", prompt:"Poder de outra classe", count:1, bookOnly:true,
    filter: item => item.group !== agent.className && item.category.startsWith("Poderes de "),
    commit([choice]) {
      learned = {...choice,learnedNex:nex,acquiredFrom:"Expansão de Conhecimento"};
      if (!saveChanges({addedAbilities:[...agent.addedAbilities,learned]})) return false;
      renderLearnedAbilities();
      return true;
    },
    next:() => afterPower(learned,nex,done),
  });
}

function afterPower(entry, nex, done = () => {}) {
  if (entry.homebrew) return done();
  const character = { ...agent, nex };
  if (entry.name === "Transcender") {
    let learned;
    openCatalog("ability", {
      title: "Poder paranormal", prompt: "Transcender · NEX " + nex + "%", count: 1,
      bookOnly: true, group: "Paranormal", character, filter: (item) => item.group === "Paranormal",
      commit([choice]) {
        learned = { ...choice, learnedNex: nex, acquiredFrom:"Transcender" };
        if (!saveChanges({ addedAbilities: [...agent.addedAbilities, learned] })) return false;
        renderLearnedAbilities();
        return true;
      },
      next: () => afterPower(learned, nex, done),
    });
  } else if (entry.name === "Aprender Ritual") {
    const maximum = nex >= 75 ? 3 : nex >= 45 ? 2 : 1;
    openCatalog("ritual", {
      title: "Aprender Ritual", prompt: "Escolha até o " + maximum + "º círculo", count: 1,
      character, filter: (item) => freeMode() || item.circle <= maximum,
      commit([ritual]) {
        const learned = { ...ritual, learnedByPower: true, learnedNex: nex, acquiredFrom:"Aprender Ritual" };
        if (!saveChanges({ rituals: [...(agent.rituals || []), learned] })) return false;
        renderLearnedRituals();
        return true;
      },
      next: done,
    });
  } else if (entry.name === "Expansão de Conhecimento") chooseExpandedPower(nex,done);
  else done();
}
