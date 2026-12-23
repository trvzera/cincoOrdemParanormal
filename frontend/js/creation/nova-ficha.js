const form = document.querySelector("#creator");
const fields = form.elements;
const tabs = document.querySelector(".steps");
const steps = [...tabs.querySelectorAll("button")];
const panels = [...form.querySelectorAll("section")];
const next = document.querySelector("#next");
const back = document.querySelector("#back");
const error = document.querySelector("#creator-error");
const originList = document.querySelector("#origins");
const empty = document.querySelector("#no-origin");
const originSearch = document.querySelector("#find-origin");
const custom = document.querySelector("#custom");
const diagram = document.querySelector(".diagram");
const attributes = Object.fromEntries(attributeNames.map((name) => [name, 1]));
let step = 0;
let saving = false;

const sources = document.querySelector("#sources");
const editor = document.querySelector("#origin-editor");
const homebrewDialog = document.querySelector("#homebrew");
const homebrewKey = "cinco:origins";
let selectedClass, normalClass;
const survivorMode = () => selectedClass === survivorClass;
const attributeBudget = () => survivorMode() ? 3 : 4;
const creationNex = () => survivorMode() ? 0 : initialNex;
let selectedOrigin;
let homebrewMode = false;

function setupSkills(container) {
  const selectors = [container.elements.firstSkill, container.elements.secondSkill];
  for (const select of selectors) {
    select.add(new Option("Selecione", ""));
    for (const name of skills) select.add(new Option(name, name));
  }
  function sync() {
    selectors.forEach((select, index) => {
      for (const option of select.options) {
        option.disabled = Boolean(option.value) && option.value === selectors[1 - index].value;
      }
    });
  }
  container.addEventListener("change", sync);
  container.addEventListener("reset", () => queueMicrotask(sync));
  return () => selectors.map((select) => select.value).filter(Boolean);
}

const amnesiacSkills = setupSkills(form);
const customSkills = setupSkills(editor);

function benefits() {
  if (selectedOrigin.homebrew) {
    return { trainedSkills: selectedOrigin.skills, abilities: [selectedOrigin.ability] };
  }
  return originBenefits(selectedOrigin.name, amnesiacSkills());
}

function updateControls() {
  const valid = [
    () => Boolean(selectedClass),
    () => selectedOrigin && new Set(benefits().trainedSkills).size === 2,
    () => freeMode() || remainingPoints(attributes, attributeBudget()) === 0,
    () => Boolean(fields.name.value.trim()),
  ];
  next.disabled = saving || !valid[step]();
  next.hidden = step < 2 && next.disabled;
  back.title = step === 0 ? "Voltar para Minhas fichas" : "Voltar à etapa anterior";
  back.disabled = saving;
  steps.forEach((button, index) => {
    button.disabled = saving || !valid.slice(0, index).every((check) => check());
  });
}

function goTo(index) {
  if (saving || !steps[index] || steps[index].disabled) return;
  const changed = step !== index;
  step = index;
  error.hidden = true;
  activateScore(null);
  panels.forEach((panel, i) => {
    panel.hidden = i !== step;
    if (i === step) steps[i].setAttribute("aria-current", "step");
    else steps[i].removeAttribute("aria-current");
  });
  const last = step === panels.length - 1;
  next.innerHTML = last ? `Criar ficha ${icon("check")}` : `Continuar ${icon("arrow-right")}`;
  if (last) document.querySelector("#overview").textContent = [selectedClass.name, selectedOrigin.name, `NEX ${creationNex()}%`, survivorMode() && "Estágio 1"].filter(Boolean).join(" · ");
  if (step === 1) {
    document.querySelector("#survivor-option").setAttribute("aria-pressed", String(survivorMode()));
    positionPill(sources);
    next.innerHTML = `<span></span>${icon("arrow-right")}`;
    next.querySelector("span").textContent = selectedOrigin ? "Usar " + selectedOrigin.name : "Usar origem";
  }
  updateControls();
  positionPill(tabs, true);
  if (!tabs.contains(document.activeElement)) panels[step].querySelector("h1").focus({ preventScroll: true });
  panels[step].scrollTop = 0;
  if (changed) revealSection(panels[step]);
}

steps.forEach((button, i) => button.addEventListener("click", () => goTo(i)));
back.addEventListener("click", () => {
  if (step === 0) location.assign("../index.html");
  else goTo(step - 1);
});
enableSegmentKeys(tabs);
enableSegmentKeys(sources);
for (const group of [tabs, sources]) {
  new ResizeObserver(() => positionPill(group)).observe(group);
}

function addText(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

setupClasses((entry) => {
  selectedClass = normalClass = entry;
  refreshScores();
  goTo(1);
});

document.querySelector("#start-survivor").onclick = () => {
  selectedClass = survivorClass;
  refreshScores();
  goTo(1);
};

document.querySelector("#survivor-option").onclick = event => {
  const active = survivorMode();
  selectedClass = active ? normalClass : survivorClass;
  event.currentTarget.setAttribute("aria-pressed", String(survivorMode()));
  refreshScores();
  if (!selectedClass) goTo(0);
};

const manualSkills = document.querySelector("#skill-choice");

function addOrigin(entry) {
  const option = document.createElement("div");
  option.className = "choice";
  option.dataset.search = normalized([entry.name, entry.ability, ...entry.skills].join(" "));
  option.innerHTML = `
    <details>
      <summary>${icon("chevron-down")}<span><strong></strong><small></small></span></summary>
      <div class="choice-body"></div>
    </details>
    <button type="button" class="pick" aria-pressed="false">${icon("plus")}${icon("check")}</button>`;
  option.querySelector("strong").textContent = entry.name;
  option.querySelector("small").textContent = entry.ability;
  const body = option.querySelector(".choice-body");
  const description = entry.homebrew ? entry.description : originDescriptions[entry.name];
  if (description) addText(body, "p", description);
  addText(body, "h2", "Perícias treinadas");
  addText(body, "p", entry.skills.length ? entry.skills.join(" e ") : "Duas à escolha do mestre.");
  addText(body, "h2", entry.ability);
  const effect = entry.homebrew ? entry.effect : abilitySummaries[entry.ability];
  if (effect) addText(body, "p", effect);
  const button = option.querySelector(".pick");
  button.setAttribute("aria-label", "Selecionar " + entry.name);
  button.setAttribute("aria-pressed", String(selectedOrigin?.name === entry.name));
  button.onclick = () => {
    originList.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    selectedOrigin = entry;
    manualSkills.hidden = entry.skills.length > 0;
    next.querySelector("span").textContent = "Usar " + entry.name;
    updateControls();
    if (next.disabled) fields.firstSkill.focus();
    else goTo(2);
  };
  originList.append(option);
}

function filterOrigins() {
  const term = normalized(originSearch.value.trim());
  let matches = 0;
  for (const option of originList.children) {
    option.hidden = !option.dataset.search.includes(term);
    if (!option.hidden) matches++;
  }
  originList.scrollTop = 0;
  empty.hidden = matches > 0;
  empty.textContent = homebrewMode && !originList.children.length
    ? "Crie sua primeira origem em “Nova origem” para usá-la nesta ficha."
    : "Nenhuma origem encontrada. Tente outro termo.";
  updateControls();
}

function readHomebrews() {
  const items = JSON.parse(localStorage.getItem(homebrewKey) ?? "[]");
  if (!Array.isArray(items) || !items.every((item) =>
    item?.homebrew === true && typeof item.name === "string" && typeof item.ability === "string" &&
    Array.isArray(item.skills) && item.skills.length === 2 && new Set(item.skills).size === 2 &&
    item.skills.every((skill) => skills.includes(skill)))) throw new Error("Origens inválidas");
  return items;
}

function showOrigins(useHomebrews) {
  const changed = homebrewMode !== useHomebrews;
  homebrewMode = useHomebrews;
  custom.hidden = !homebrewMode;
  originSearch.value = "";
  error.hidden = true;
  Array.from(sources.children).forEach((button, i) => button.setAttribute("aria-pressed", String(i === Number(homebrewMode))));
  positionPill(sources, true);
  originList.replaceChildren();
  try {
    const catalog = homebrewMode ? readHomebrews() : origins;
    for (const entry of catalog) addOrigin(entry);
  } catch {
    error.textContent = "Não foi possível ler suas origens salvas neste navegador.";
    error.hidden = false;
  }
  manualSkills.hidden = selectedOrigin?.name !== "Amnésico";
  filterOrigins();
  if (changed) revealSection(originList.children.length ? originList : empty);
}

originSearch.addEventListener("input", filterOrigins);
Array.from(sources.children).forEach((button, i) => button.addEventListener("click", () => showOrigins(i === 1)));
custom.addEventListener("click", () => homebrewDialog.showModal());
editor.querySelector('button[type="button"]').addEventListener("click", () => homebrewDialog.close());
editor.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = editor.elements;
  const message = editor.querySelector('[role="alert"]');
  const entry = {
    homebrew: true, name: data.originName.value.trim(), description: data.description.value.trim(),
    skills: customSkills(), ability: data.power.value.trim(), effect: data.effect.value.trim(),
  };
  message.hidden = false;
  if (!entry.name || !entry.ability || new Set(entry.skills).size !== 2) {
    message.textContent = "Informe o nome, duas perícias diferentes e a habilidade.";
    return;
  }
  try {
    const items = readHomebrews();
    if ([...items, ...origins].some((item) => normalized(item.name) === normalized(entry.name))) {
      message.textContent = "Já existe uma origem com esse nome. Escolha outro nome.";
      return;
    }
    localStorage.setItem(homebrewKey, JSON.stringify([entry, ...items]));
  } catch {
    message.textContent = "Não foi possível salvar a origem. Verifique os dados e o espaço disponível no navegador.";
    return;
  }
  message.hidden = true;
  homebrewDialog.close();
  editor.reset();
  selectedOrigin = entry;
  showOrigins(true);
  goTo(2);
});
showOrigins(false);

if (freeMode()) document.querySelector("#score-help").textContent =
  "Toque nos círculos ou use as setas. As restrições estão desativadas nas configurações da ficha.";
const { refreshScores, activateScore } = setupAttributeControls(diagram, attributes, (values, name, change) => canAdjust(values, name, change, attributeBudget()), () => {
  const points = remainingPoints(attributes, attributeBudget());
  document.querySelector("#remaining").innerHTML = `<b>${points}</b> ${points === 1 ? "ponto disponível" : "pontos disponíveis"}`;
  if (freeMode()) document.querySelector("#remaining").textContent = "Distribuição livre";
  updateControls();
}, document.querySelector("#score-status"));

document.querySelector("#reset").addEventListener("click", () => {
  for (const name of attributeNames) attributes[name] = 1;
  activateScore(null);
  refreshScores();
});

form.addEventListener("input", updateControls);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  updateControls();
  if (next.disabled) return;
  if (step < panels.length - 1) return goTo(step + 1);
  saving = true;
  updateControls();
  try {
    const originData = benefits();
    const agent = {
      id: newAgentId(), className: selectedClass.name, origin: selectedOrigin.name, nex: creationNex(),
      originSkills: originData.trainedSkills,
      trainedSkills: trainingPlan(selectedClass, attributes.Intelecto, originData.trainedSkills).fixed,
      homebrew: selectedOrigin.homebrew ? selectedOrigin : undefined,
      initialSetupPending: true,
      abilities: [...selectedClass.abilities, ...originData.abilities],
      attributes: { ...attributes }, name: fields.name.value.trim(),
      appearance: fields.appearance.value.trim(), personality: fields.personality.value.trim(),
      history: fields.history.value.trim(), objective: fields.objective.value.trim(),
    };
    try {
      agent.resources = (await calculateSheet(agent, 0, freeMode() ? "sheet" : "creation")).resources;
    } catch (failure) {
      saving = false;
      updateControls();
      error.textContent = "Não foi possível calcular a ficha. Verifique a conexão com o servidor e tente novamente.";
      error.hidden = false;
      return;
    }
    // Lê de novo ao salvar para manter fichas criadas em outras abas.
    agent.createdAt = new Date().toISOString();
    writeAgents([agent, ...readAgents()]);
    location.replace(agentUrl(agent.id));
  } catch (err) {
    saving = false;
    updateControls();
    error.textContent = err.name === "QuotaExceededError"
      ? "O espaço deste navegador acabou. Guarde uma cópia das suas fichas antes de liberar espaço."
      : "Não foi possível salvar. Verifique os dados locais do navegador antes de tentar novamente.";
    error.hidden = false;
  }
});
refreshScores();
positionPill(tabs);
