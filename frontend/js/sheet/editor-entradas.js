const entryDialog = document.querySelector("#entry-dialog");
const entryEditor = document.querySelector("#entry-editor");
const deleteDialog = document.querySelector("#entry-delete");

function appendEntryActions(body, row) {
  const actions = textNode(body, "div", "");
  actions.className = "entry-actions";
  const choices = [["Editar", editOwned], ["Excluir", deleteOwned]];
  if (row.ritual) choices.unshift(["Usar", openCasting]);
  if (!row.ritual && (row.data.cost || row.entry.homebrew)) choices.unshift(["Usar", openAbilityUse]);
  for (const [label, action] of choices) {
    if (action === deleteOwned) appendCombatToggle(actions,row.data.name,() => combatEntryPinned(row),() => toggleCombatEntry(row));
    const button = textNode(actions, "button", label);
    button.type = "button";
    if (action === openCasting) {
      button.className = "use-ritual";
      button.insertAdjacentHTML("afterbegin",icon("magic"));
    }
    if (action === openAbilityUse) button.className = "use-ability";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", label + " " + row.data.name);
    button.onclick = () => action(row);
  }
}

function entryError(dialog, message) {
  const error = dialog.querySelector(".save-error");
  error.textContent = message;
  error.hidden = false;
  error.scrollIntoView({ block: "nearest" });
}

function applyEntry(dialog, row, values, linkedChanges = {}) {
  const changes = {...ownedChanges(agent, row, values), ...linkedChanges};
  if (!values && row.group === "Origem" && !row.entry.homebrew) {
    if (agent.originUse === row.entry.name) Object.assign(changes,clearedOriginUse);
    if (row.entry.name === "Antes Só..." && agent.solo) changes.solo = false;
  }
  if (values && row.ritual && !freeMode()) {
    const updated = changes.rituals[row.index];
    const others = changes.rituals.filter((_, i) => i !== row.index);
    if (updated.id !== row.entry.id && others.some((item) => knownRitualId(item) === updated.id)) {
      return entryError(dialog, "A ficha já tem esse ritual com o elemento escolhido.");
    }
    if (updated.circle !== row.entry.circle) {
      const problems = ritualIssues({ ...agent, rituals: others }, updated);
      if (problems.length) return entryError(dialog, problems.join(". ") + ". Confira as restrições nas configurações da ficha.");
    }
  }
  if (!saveChanges(changes, values ? "Alterações salvas." : "Exclusão concluída.")) {
    return entryError(dialog, "Não foi possível salvar. Confira o espaço disponível no navegador.");
  }
  dialog.close();
  const changedBonus = calculated && values && values.bonus !== row.data.bonus && !row.entry.homebrew;
  const changedMobility = changedBonus && ["Patrulha", "Mobilidade Acrobática"].includes(row.entry.name);
  if (changedMobility || ("solo" in changes && calculated)) {
    const stats = localSheetStats({...agent,...capacityOptions(agent),load:loadOf(agent.inventory,agent),unrestricted:true});
    Object.assign(calculated, {defense:stats.defense, speed:stats.speed, effortLimit:stats.effortLimit});
    renderAttributes();
  }
  if (row.ritual || "favoriteRitual" in linkedChanges) {
    renderLearnedRituals();
    renderLearnedAbilities();
  }
  else if ("originUse" in changes || "solo" in changes) {
    abilityResult.hidden = true;
    refreshOriginUse();
  } else if (changes.trainingPowers) updateTraining();
  else renderLearnedAbilities();
  if ("inventory" in linkedChanges) showInventory();
  else if (row.ritual || "combatEntries" in changes) showCombat();
  if (changedMobility) showDefense();
  if (changedBonus && ["Mão Pesada", "Para Bellum", "Balística Avançada", "Ninja Urbano", "Fraternidade Gaudéria"].includes(row.entry.name)) {
    showCombat();
  }
  const card = document.querySelector(`.owned-entry[data-field="${row.field}"][data-index="${row.index}"]`);
  if (values && card) {
    card.open = true;
    card.querySelector("summary").focus();
  } else document.querySelector(row.ritual ? "#add-ritual" : "#add-ability").focus();
}

function linkedAbilityEditor(panel, row) {
  panel.replaceChildren();
  if (row.ritual || row.entry.homebrew) return () => ({});
  const name = row.entry.name;
  if (name === "Ritual Predileto") {
    const select = favoriteRitualSelect(panel);
    return () => select.disabled ? {} : {favoriteRitual:select.value};
  }
  if (name === "Perito" && agent.className === "Especialista") {
    const selectors = expertiseFields(panel);
    const initial = selectors.map(select => select.value);
    return () => selectors.every((select,index) => select.value === initial[index]) ? {} :
      {expertise:chosenExpertise(selectors)};
  }
  if (name === "A Favorita" && favoriteReduction(agent)) {
    const select = favoriteWeaponSelect(panel);
    const initial = select.value;
    return () => select.value === initial ? {} : {inventory:favoriteWeaponInventory(Number(select.value))};
  }
  return () => ({});
}

function editOwned(row) {
  const fields = entryEditor.elements;
  document.querySelector("#edit-entry-title").textContent = row.ritual ? "Editar ritual" : "Editar habilidade";
  entryEditor.querySelectorAll(".ritual-only").forEach((label) => {
    label.hidden = !row.ritual;
    label.querySelector("textarea,select").disabled = !row.ritual;
  });
  const customEffect = document.querySelector("#entry-homebrew-effect");
  customEffect.replaceChildren();
  customEffect.hidden = !(row.ritual || row.entry.homebrew);
  const elements = row.ritual && row.entry.variable ? variableElements : [...variableElements, "Medo"];
  fields.element.replaceChildren(...elements.map((element) => new Option(element, element)));
  if (!row.ritual) fields.element.prepend(new Option("Sem elemento", ""));
  fields.element.required = row.ritual;
  for (const field of entryEditor.querySelectorAll("[name]")) {
    field.value = row.data[field.name] ?? "";
  }
  if (row.ritual || row.entry.homebrew) buildHomebrewEffectFields(customEffect,row.ritual,row.data,true,row);
  const linkedChoices = document.querySelector("#entry-linked-choices");
  const readLinkedChoices = linkedAbilityEditor(linkedChoices,row);
  linkedChoices.hidden = !linkedChoices.children.length;
  const bonusRule = !row.entry.homebrew && automatedBonuses.get(row.entry.name);
  const example = bonusRule ? defaultEntryBonus(row.entry.name) : "+2 na Defesa";
  fields.bonus.placeholder = example;
  const validateBonus = () => fields.bonus.setCustomValidity(bonusRule && !parseEntryBonus(row.entry.name, fields.bonus.value)
    ? "Use um valor único ou separe os valores por versão conforme o exemplo: " + example : "");
  fields.bonus.oninput = validateBonus;
  document.querySelector("#entry-bonus-hint").textContent = bonusRule
    ? bonusRule.label + ". Use o formato " + example + ". Deixe vazio para restaurar o padrão."
    : "Escreva o valor e onde ele se aplica na mesa.";
  validateBonus();
  let previousCircle = row.data.circle;
  if (row.ritual) fields.circle.onchange = () => {
    if (fields.cost.value === String(circleCost[previousCircle])) fields.cost.value = circleCost[fields.circle.value];
    previousCircle = fields.circle.value;
  };
  entryEditor.onsubmit = (event) => {
    event.preventDefault();
    try {
      const data = new FormData(entryEditor);
      const values = Object.fromEntries(Array.from(data, ([key, value]) => [key, value.trim()]));
      if (row.ritual || row.entry.homebrew) {
        Object.assign(values,readHomebrewEffect(data));
        for (const input of customEffect.querySelectorAll("[data-ritual-effect], select[name$='EffectMode']")) {
          delete values[input.name];
        }
        for (const input of customEffect.querySelectorAll("[name]:disabled")) values[input.name] = "";
        if (!values.cost && row.ritual) values.cost = String(circleCost[values.circle]);
      }
      applyEntry(entryDialog, row, values, readLinkedChoices());
    } catch (error) {
      entryError(entryDialog,error.message);
    }
  };
  entryDialog.showModal();
  entryDialog.scrollTop = 0;
}

function deleteOwned(row) {
  document.querySelector("#delete-entry-title").textContent = row.ritual ? "Excluir ritual?" : "Excluir habilidade?";
  document.querySelector("#delete-entry-message").textContent =
    "“" + row.data.name + "” sairá desta ficha. As edições desse card serão perdidas.";
  document.querySelector("#confirm-entry-delete").onclick = () => applyEntry(deleteDialog, row, null);
  deleteDialog.showModal();
}
