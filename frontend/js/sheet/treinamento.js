function showTrainingStatus(state) {
  const counts = [state.baseLeft === 1 ? "1 livre" : `${state.baseLeft} livres`];
  if (agent.nex >= 35) counts.push(state.advanceLeft === 1 ? "1 avanço" : `${state.advanceLeft} avanços`);
  if (state.powerLeft) counts.push(`${state.powerLeft} do poder`);
  document.querySelector("#training-status").textContent = freeMode() ? "Graus livres" : counts.join(" · ");
  const note = document.querySelector("#training-note");
  note.hidden = !state.suspended.length;
  note.textContent = note.hidden ? "" : "Graus suspensos por limite de NEX, Intelecto ou poder em " + state.suspended.join(", ") + ".";
}

function showPowerChoices() {
  const group = document.querySelector("#power-options");
  const levels = powerLevels.filter((level) => freeMode() || level <= agent.nex);
  const count = levels.filter((level) => agent.trainingPowers?.includes(level)).length;
  document.querySelector("#power-count").textContent = count ? "× " + count : levels.length ? "Escolher" : "NEX 15%";
  group.replaceChildren();
  for (const level of levels) {
    const button = textNode(group, "button", level + "%");
    button.type = "button";
    const selected = Boolean(agent.trainingPowers?.includes(level));
    button.setAttribute("aria-pressed", String(selected));
    button.setAttribute("aria-label", "Treinamento em Perícia no NEX " + level + "%");
    button.onclick = () => {
      const choices = new Set(agent.trainingPowers || []);
      if (selected) choices.delete(level);
      else choices.add(level);
      if (saveChanges({ trainingPowers: [...choices] })) {
        updateTraining();
        group.children[levels.indexOf(level)].focus({ preventScroll: true });
      }
    };
  }
  const note = document.querySelector("#power-note");
  note.textContent = !levels.length ? "Disponível a partir de NEX 15%." :
    "Em 35% você pode avançar para veterano e em 70% para expert." + (agent.nex >= 50 ? " A escolha de 50% usa Versatilidade." : "");
}

function setupInitialChoices() {
  if (agent.initialSetupPending === false || !agent.attributes) return;
  const initial = trainingState(agent);
  // Fichas pessoais antigas de NEX inicial ainda podem concluir as escolhas sob demanda.
  const pendingLegacy = agent.initialSetupPending === undefined && !sampleFor(agent) && agent.nex === initialNex &&
    (initial.baseLeft > 0 || initial.chosen.includes("") ||
      (agent.className === "Especialista" && agent.expertise?.length !== 2) ||
      (agent.className === "Ocultista" && (agent.rituals?.length || 0) < 3));
  if (!agent.initialSetupPending && !pendingLegacy) return;
  const button = document.querySelector("#finish-setup");
  const dialog = document.querySelector("#training-dialog");
  const editor = document.querySelector("#training-editor");
  const message = editor.querySelector(".save-error");
  const submit = editor.querySelector(".primary-button");
  const type = agentClasses.find((entry) => entry.name === agent.className);
  const plan = trainingPlan(type, agent.attributes.Intelecto, (agent.originSkills || []).map(baseSkill));
  document.querySelector("#initial-granted").textContent = plan.fixed.length
    ? "Já treinadas pela classe ou origem · " + plan.fixed.join(", ")
    : "";
  const groups = type.choices.map((options, index) => {
    const label = textNode(editor.querySelector("#class-options"), "label", options.join(" ou "));
    label.className = "field";
    const select = document.createElement("select");
    select.add(new Option("Selecione", ""));
    for (const name of options) select.add(new Option(name, name));
    select.value = initial.chosen[index];
    label.append(select);
    return select;
  });
  const boxes = skills.filter((name) => !plan.fixed.includes(name)).map((name) => {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = name;
    box.checked = initial.optional.includes(name);
    label.append(box, name);
    editor.querySelector("#optional-skills").append(label);
    return box;
  });

  function makeSelections(id, count, label) {
    const fieldset = document.querySelector(id);
    fieldset.hidden = !count;
    return Array.from({ length: count }, (_, index) => {
      const field = textNode(fieldset.querySelector(".select-fields"), "label", label + " " + (index + 1));
      field.className = "field";
      const select = document.createElement("select");
      field.append(select);
      return select;
    });
  }
  const expertise = makeSelections("#initial-expertise", type.name === "Especialista" ? 2 : 0, "Especialidade");
  const openingRituals = makeSelections("#initial-rituals", type.name === "Ocultista" ? 3 : 0, "Ritual");
  const firstCircleChoices = ritualCatalog.filter((entry) => entry.circle === 1)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((entry) => [entry.id, entry.name]);
  const elementFields = openingRituals.map((select, index) => {
    const label = document.createElement("label");
    label.className = "field";
    label.textContent = "Elemento do ritual " + (index + 1);
    const element = document.createElement("select");
    element.add(new Option("Selecione", ""));
    for (const name of variableElements) element.add(new Option(name, name));
    label.append(element);
    select.parentElement.after(label);
    return element;
  });

  function syncOptions(selects, choices) {
    const values = selects.map((select) => select.value);
    selects.forEach((select, index) => {
      select.replaceChildren(new Option("Selecione", ""));
      for (const [value, title] of choices) {
        const option = new Option(title, value);
        option.disabled = values.some((chosen, i) => i !== index && chosen === value);
        select.add(option);
      }
      select.value = choices.some(([value]) => value === values[index]) ? values[index] : "";
    });
    return selects.map((select) => select.value);
  }

  function refresh() {
    const chosen = groups.map((select) => select.value);
    const optional = boxes.filter((box) => box.checked && !chosen.includes(box.value)).map((box) => box.value);
    const free = plan.free + chosen.filter((name) => plan.fixed.includes(name)).length;
    const remaining = free - optional.length;
    for (const box of boxes) {
      box.parentElement.hidden = chosen.includes(box.value);
      box.disabled = !freeMode() && !box.checked && remaining <= 0;
    }
    const count = editor.querySelector("#skill-count");
    count.textContent = freeMode() ? "Treinamento livre" : remaining < 0 ? `Desmarque ${-remaining} perícia(s).`
      : remaining ? `Escolha mais ${remaining} perícia(s).` : "Perícias livres preenchidas.";
    const trainedSkills = [...new Set([...(agent.originSkills || []), ...type.granted, ...chosen.filter(Boolean), ...optional])];
    const trained = new Set(trainedSkills.map(baseSkill));
    const eligible = [...trained].filter((name) => !["Luta", "Pontaria"].includes(name));
    const expertChoices = syncOptions(expertise, eligible.map((name) => [name, name]));
    const ritualChoices = syncOptions(openingRituals, firstCircleChoices);
    const selectedRituals = ritualChoices.map((id, i) => {
      const entry = ritualCatalog.find((ritual) => ritual.id === id);
      const element = elementFields[i];
      element.parentElement.hidden = !entry?.variable;
      element.disabled = !entry?.variable;
      if (!entry?.variable) element.value = "";
      return entry && resolveRitual(entry, element.value);
    });
    const missingElement = selectedRituals.includes(null);
    submit.disabled = missingElement || !freeMode() && (remaining !== 0 || [...chosen, ...expertChoices, ...ritualChoices].some((value) => !value));
    const ranks = { ...agent.ranks };
    for (const name of new Set([...Object.keys(ranks), ...(agent.trainedSkills || []).map(baseSkill)])) {
      if (!trained.has(name)) delete ranks[name];
    }
    for (const name of trained) ranks[name] = Math.max(5, ranks[name] || 0);
    const changes = { initialSetupPending: false, trainedSkills, training: { chosen, optional }, ranks };
    if (expertise.length) changes.expertise = expertChoices.filter(Boolean);
    if (openingRituals.length) {
      const known = [...(agent.rituals || [])];
      for (const entry of selectedRituals.filter(Boolean)) {
        if (!known.some((saved) => knownRitualId(saved) === entry.id)) known.push(entry);
      }
      changes.rituals = known;
    }
    return changes;
  }

  function open() {
    message.hidden = true;
    const current = trainingState(agent);
    groups.forEach((select, index) => { select.value = current.chosen[index]; });
    boxes.forEach((box) => { box.checked = current.optional.includes(box.value); });
    expertise.forEach((select, index) => {
      select.replaceChildren(new Option("", agent.expertise?.[index] || ""));
    });
    const known = (agent.rituals || []).map(savedRitual).filter((item) => item?.circle === 1 && !item.homebrew);
    openingRituals.forEach((select, index) => {
      const entry = known[index];
      const id = entry?.variable ? "Varia/" + entry.name : entry?.id;
      select.replaceChildren(new Option("", id || ""));
      elementFields[index].value = entry?.variable ? entry.element : "";
    });
    refresh();
    dialog.showModal();
  }

  button.hidden = false;
  button.onclick = open;
  editor.onchange = refresh;
  editor.onsubmit = (event) => {
    event.preventDefault();
    const changes = refresh();
    if (submit.disabled) return;
    if (!saveChanges(changes)) {
      message.textContent = "Não foi possível salvar as escolhas. Tente novamente.";
      message.hidden = false;
      return;
    }
    button.hidden = true;
    dialog.close();
    updateTraining();
    renderLearnedRituals();
  };
  return open;
}
