// Construa o texto com nós do DOM. Descrições personalizadas nunca são HTML.
const highlights = /(?:[+−–-]?\d+d\d+(?:[+−–-]\d+)?|(?:NEX |DT )?\d+%|DT \d+|[+−–-]?\d+ (?:PE|PV|SAN|m|rodadas?|turnos?|cenas?)\b|[+−–-]\d+|\b(?:ação (?:livre|padrão|completa|de movimento)|reação|sustentada|alcance (?:curto|médio|longo|extremo|pessoal)|afinidade|pré-requisitos?|Fortitude|Vontade|Reflexos|Defesa|resistência (?:a dano|paranormal)|camuflagem|abalado|agarrado|alheio|alquebrado|apavorado|asfixiado|atordoado|cego|confuso|debilitado|deprimido|desprevenido|doente|em chamas|enjoado|enlouquecendo|enredado|envenenado|esmorecido|exausto|fascinado|fatigado|fraco|frustrado|imóvel|inconsciente|indefeso|indisposto|lento|machucado|morrendo|ofuscado|paralisado|pasmo|petrificado|sangrando|surdo|surpreendido|suscetível|vulnerável|caído)s?\b)/giu;

function appendHighlighted(parent, text) {
  let offset = 0;
  for (const match of text.matchAll(highlights)) {
    parent.append(text.slice(offset, match.index));
    textNode(parent, "strong", match[0]);
    offset = match.index + match[0].length;
  }
  parent.append(text.slice(offset));
}

function showElement(card, flag, data) {
  card.dataset.element = data.element || "";
  flag.textContent = [data.element, data.circle].filter(Boolean).join(" ");
  flag.hidden = !data.element;
}

function cardHeading(summary, card, data) {
  const heading = textNode(summary, "span", "");
  heading.className = "entry-heading";
  const title = data.trackNex ? data.trackNex + "% · " + data.name : data.name;
  textNode(heading, "strong", title);
  const flag = textNode(heading, "span", "");
  flag.className = "element-flag";
  showElement(card, flag, data);
  return flag;
}

function cardDetails(body, data) {
  const surcharge = agent.conditions?.includes("Alquebrado");
  const attributes = [
    ["Execução", data.execution], ["Alcance", data.range], [data.targetLabel, data.target],
    ["Duração", data.duration], ["Resistência", data.resistance],
    ["Custo", data.cost && (/\bPE\b/i.test(data.cost) ? data.cost : data.cost + " PE")],
    ["Bônus", data.bonus && [data.bonus, data.bonusLabel].filter(Boolean).join(" · ")],
    ["Condição", data.condition],
    ["Resultado", data.formula && [data.outcome, data.outcome === "Dano" && data.damageType, data.formula].filter(Boolean).join(" · ")],
    ["Alquebrado", surcharge && data.cost !== "0" && (data.cost && /^\d+$/.test(data.cost) ? (Number(data.cost) + 1) + " PE no total" : "+1 PE no custo")],
  ].filter(([, value]) => value);
  if (attributes.length) {
    const stats = textNode(body, "dl", "");
    stats.className = "entry-stats";
    for (const [label, value] of attributes) {
      const row = textNode(stats, "div", "");
      textNode(row, "dt", label + ":");
      textNode(row, "dd", value);
    }
  }
  if (data.intro) textNode(body, "p", data.intro).className = "entry-intro";
  for (const paragraph of (data.description || "Sem descrição.").split(/\n\n+/)) {
    appendHighlighted(textNode(body, "p", ""), paragraph);
  }
  for (const key of ["discente", "verdadeiro"]) {
    if (!data[key]) continue;
    const version = textNode(body, "p", "");
    version.className = "ritual-upgrade";
    textNode(version, "strong", key.toUpperCase() + " ");
    appendHighlighted(version, data[key]);
  }
}

function refreshAppliedAbilityEffects() {
  for (const card of document.querySelectorAll("#powers details.owned-entry")) card.refreshAppliedEffect();
}

function favoriteRitualSelect(body) {
  const label = textNode(body, "label", "Ritual predileto");
  label.className = "field";
  const select = textNode(label, "select", "");
  select.add(new Option("Escolher um ritual", ""));
  const learned = ownedEntries(agent,true);
  for (const {entry,data} of learned) {
    select.add(new Option(data.name + (data.element ? " · " + data.element : ""), ritualIdentity(entry)));
  }
  select.value = agent.favoriteRitual ?? "";
  select.disabled = !learned.length;
  if (!learned.length) textNode(body, "p", "Adicione um ritual à ficha para escolher seu predileto.").className = "hint";
  return select;
}

function showFavoriteRitual(body) {
  const panel = textNode(body, "div", "");
  panel.className = "entry-choice";
  const select = favoriteRitualSelect(panel);
  select.onchange = () => {
    if (!saveChanges({favoriteRitual:select.value}, "Ritual predileto atualizado.")) select.value = agent.favoriteRitual ?? "";
    refreshAppliedAbilityEffects();
    renderLearnedRituals();
  };
}

function expertiseFields(parent) {
  const {active} = trainingState(agent);
  const eligible = skills.filter(name => !["Luta","Pontaria"].includes(name) && active[name] >= 5);
  return [0,1].map(index => {
    const label = textNode(parent,"label","Especialidade " + (index + 1));
    label.className = "field";
    const select = textNode(label,"select","");
    select.add(new Option("Selecionar perícia", ""));
    for (const name of eligible) select.add(new Option(name));
    select.value = agent.expertise?.[index] ?? "";
    return select;
  });
}

function chosenExpertise(selectors) {
  const expertise = selectors.map(select => select.value);
  if (!expertise.every(Boolean) || expertise[0] === expertise[1]) {
    throw new Error("Escolha duas perícias treinadas e diferentes para Perito.");
  }
  return expertise;
}

function editExpertise(body) {
  const form = textNode(body,"form","");
  form.className = "perito-editor";
  const selectors = expertiseFields(form);
  const save = textNode(form,"button","Salvar especialidades");
  save.className = "secondary-button";
  const status = textNode(form,"p","");
  status.setAttribute("role","status");
  form.onsubmit = event => {
    event.preventDefault();
    try {
      if (saveChanges({expertise:chosenExpertise(selectors)})) status.textContent = "Especialidades salvas.";
    } catch (error) {
      status.textContent = error.message;
    }
  };
}

function renderOwned(ritual) {
  const list = document.querySelector(ritual ? "#learned-rituals" : "#powers");
  list.replaceChildren();
  let group;
  for (const row of ownedEntries(agent, ritual)) {
    if (group !== row.group) {
      group = row.group;
      textNode(list, "h3", group).className = "entry-section";
    }
    const card = textNode(list, "details", "");
    card.className = "owned-entry";
    card.dataset.field = row.field;
    card.dataset.index = row.index;
    const summary = textNode(card, "summary", "");
    cardHeading(summary, card, row.data);
    const source = entrySource(agent, row);
    if (source) textNode(summary.querySelector(".entry-heading"), "small", "Adquirido por " + source).className = "entry-source";
    const body = textNode(card, "div", "");
    body.className = "entry-body";
    if (!ritual) {
      const badge = textNode(summary, "span", "");
      badge.className = "applied-ability";
      const symbol = textNode(badge, "span", "");
      symbol.setAttribute("aria-hidden", "true");
      const badgeLabel = textNode(badge, "span", "");
      const note = textNode(body, "p", "");
      note.className = "applied-ability-note";
      card.refreshAppliedEffect = () => {
        const effect = calculated ? appliedAbilityEffect(agent, row) : "";
        const available = !row.entry.homebrew && (row.entry.learnedNex || row.entry.nex || 0) <= agent.nex;
        const support = available && Object.hasOwn(integratedAbilityEffects,row.entry.name)
          ? integratedAbilityEffects[row.entry.name] : "";
        const homebrewSupport = row.entry.homebrew && (row.data.formula || row.data.bonusSkill)
          ? "Rolagem ao usar a habilidade" : "";
        const partialEffect = available && Object.hasOwn(partialAbilityEffects,row.entry.name)
          ? partialAbilityEffects[row.entry.name] : "";
        const partial = partialEffect || (!(effect || support || homebrewSupport) && abilityPrice(row.data.cost) !== null &&
          String(row.data.cost ?? "").trim() !== "");
        const summaryText = effect || support || homebrewSupport;
        badge.dataset.integration = summaryText ? "integrated" : partial ? "partial" : "manual";
        badge.title = summaryText || partialEffect || (partial ? "A ficha registra o uso e o custo. Resolva o efeito na mesa." : "Aplique o efeito na mesa.");
        symbol.textContent = summaryText ? "✓" : partial ? "◐" : "○";
        badgeLabel.textContent = effect ? " Ativo" : summaryText ? " Integrada" : partial ? " Parcial" : " Manual";
        note.hidden = !summaryText && !partialEffect;
        note.textContent = effect ? "Aplicado na ficha · " + effect : summaryText || partialEffect;
      };
      card.refreshAppliedEffect();
    }
    cardDetails(body, row.data);
    if (!ritual && row.entry.name === "Perito" && !row.entry.homebrew && agent.className === "Especialista") {
      editExpertise(body);
    }
    if (!ritual && !row.entry.homebrew && row.entry.name === "A Favorita" && favoriteReduction(agent)) {
      const selector = textNode(body, "div", "");
      selector.className = "favorite-choice";
      renderFavorite(selector);
    }
    if (!ritual && !row.entry.homebrew && row.entry.name === "Ritual Predileto" && activePower(agent,"Ritual Predileto")) {
      showFavoriteRitual(body);
    }
    if (ritual && activePower(agent,"Ritual Predileto") && agent.favoriteRitual === ritualIdentity(row.entry)) {
      textNode(body, "p", "Ritual Predileto · −1 PE ao conjurar").className = "applied-ability-note";
    }
    if (!ritual && row.group === "Origem" && !row.entry.homebrew) originControls(body,row.entry.name);
    if (!ritual && !row.entry.homebrew && row.entry.name === "Expansão de Conhecimento" && expansionSlots(agent) > 0) {
      const choose = textNode(body, "button", "Escolher poder de outra classe");
      choose.className = "secondary-button usage-option";
      choose.onclick = () => chooseExpandedPower(agent.nex);
    }
    appendEntryActions(body, row);
  }
  if (!list.children.length && !(ritual && agent.inventory.some(ritualFromAccessory))) textNode(list, "p", ritual ? "Nenhum ritual adicionado." : "Nenhuma habilidade adicionada.");
}

function renderLearnedAbilities() {
  renderOwned(false);
  document.querySelector("#training-power").hidden =
    !agent.trainingPowers?.length && !agent.addedAbilities?.some((entry) => entry.name === "Treinamento em Perícia");
}

function showRitualSupplies() {
  const panel = document.querySelector("#ritual-supplies");
  const summary = panel.querySelector("summary");
  const list = document.querySelector("#ritual-supply-list");
  const elements = new Set(ownedEntries(agent, true).map(({ data }) => data.element));
  const affinity = currentAffinity();
  const required = [...componentModels].filter(([element]) => elements.has(element) && element !== affinity);
  panel.hidden = required.length === 0;
  list.replaceChildren();
  let missing = 0;
  for (const [element, name] of required) {
    const available = hasSupply(agent.inventory, name);
    const row = textNode(list, "div", "");
    row.className = "supply-line";
    const status = textNode(row, "span", element + (available ? " · no inventário" : " · faltando"));
    if (available) continue;
    missing++;
    status.className = "warning";
    const add = textNode(row, "button", "Adicionar " + element);
    add.className = "secondary-button";
    add.setAttribute("aria-haspopup", "dialog");
    add.onclick = () => editItem(-1, name, () => summary);
  }
  summary.textContent = missing ? `Componentes ritualísticos · ${missing} faltando` : "Componentes ritualísticos · no inventário";
  if (required.length) {
    const note = textNode(list, "p", "Confira os elementos dos rituais. Medo e elementos com afinidade dispensam componentes.");
    note.className = "supply-note";
  }
}

function renderLearnedRituals() {
  document.querySelector("#ritual-dt").textContent = "DT " + ritualDifficulty(agent);
  renderOwned(true);
  showPendingBargain();
  showItemRituals();
  showRitualSupplies();
}
