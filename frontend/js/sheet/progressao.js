const guideToast = document.querySelector("#progress-toast");
const guideDialog = document.querySelector("#progress-dialog");
const guideBody = document.querySelector("#progress-content");
const guideTitle = document.querySelector("#progress-title");
const guideNext = document.querySelector("#progress-next");
const guideSkip = document.querySelector("#progress-skip");
const guideResume = document.querySelector("#resume-progress");
let guiding = false;

function currentMilestone() {
  return progression(agent.className).find((step) => step.nex === agent.pendingNex?.[0]);
}

function showProgressNotice() {
  const step = currentMilestone();
  guideResume.hidden = !step;
  guideToast.hidden = !step || guiding || manualProgress();
  if (guideToast.hidden) return;
  const count = agent.pendingNex.length;
  const more = count > 1 ? " · " + count + " avanços" : "";
  const track = agent.addedAbilities?.find(a => !a.homebrew && a.group === agent.className && a.nex === step.nex);
  const feature = track ? step.feature.replace(/habilidade de trilha/i, track.custom?.name || track.name) : step.feature;
  document.querySelector("#progress-notice-title").textContent = "NEX " + agent.nex + "%" + more;
  document.querySelector("#progress-notice-text").textContent = (count > 1 ? "Comece em " + step.nex + "% · " : "") +
    feature + (agent.className === "Ocultista" ? " e novo ritual" : "") + ".";
}

function completed(action) {
  return { guideDone: [...new Set([...(agent.guideDone || []), action.id])] };
}

function pauseGuide() {
  guiding = false;
  guideDialog.close();
  showProgressNotice();
}

function openProgress() {
  const step = currentMilestone();
  if (!step) return pauseGuide();
  guiding = true;
  guideToast.hidden = true;
  const { nex, feature } = step;
  guideTitle.textContent = "NEX " + nex + "%";
  document.querySelector("#progress-label").textContent = agent.className + " · Destino " + agent.nex + "%";
  guideBody.replaceChildren();
  textNode(guideBody, "h3", feature);
  const type = classInfo(agent.className);
  const lost = agent.addedAbilities?.some((entry) => !entry.homebrew && entry.name === "Transcender" && entry.learnedNex === nex);
  const gain = type.sanityGain + Number(!agent.homebrew && agent.origin === "Vítima");
  const level = nex === 99 ? 20 : nex / 5;
  const pv = type.lifeGain + agent.attributes.Vigor + Number(!agent.homebrew && agent.origin === "Desgarrado");
  const pe = type.effortGain + agent.attributes.Presença + Number(!agent.homebrew && agent.origin === "Universitário" && level % 2 === 1);
  textNode(guideBody, "p", "Já calculado · +" + pv + " PV · +" + pe + " PE · " + (lost ? "0 SAN (Transcender)" : "+" + gain + " SAN")).className = "hint";
  if (nex === 50) {
    const choice = textNode(guideBody, "button", "Afinidade elemental");
    choice.className = "level-action";
    choice.setAttribute("aria-haspopup", "dialog");
    textNode(choice, "span", currentAffinity() || "Escolher elemento ›");
    choice.onclick = chooseAffinity;
  }
  const actions = levelActions(agent, nex);
  for (const action of actions) {
    const option = textNode(guideBody, "button", action.label);
    option.className = "level-action";
    option.dataset.step = action.key;
    option.disabled = action.done;
    textNode(option, "span", action.done ? "Concluído" : "Escolher ›");
    option.onclick = () => chooseProgress(action, nex);
  }
  if (!actions.length) textNode(guideBody, "p", "Este avanço melhora sua habilidade de classe.").className = "hint";
  const pending = actions.some((action) => !action.done);
  guideNext.textContent = agent.pendingNex.length > 1 ? "Próximo NEX" : "Concluir";
  guideNext.disabled = pending;
  guideSkip.hidden = !pending;
  guideSkip.textContent = "Fazer manualmente";
  guideSkip.onclick = guideNext.onclick = () => {
    const changes = { pendingNex: agent.pendingNex.slice(1) };
    if (agent.className === "Especialista" && nex === 40 && !agent.abilities?.includes("Engenhosidade")) {
      changes.abilities = ["Engenhosidade", ...(agent.abilities || [])];
      changes.initialEdits = [null, ...(agent.initialEdits || [])];
    }
    if (!saveChanges(changes)) return;
    if (changes.abilities) renderLearnedAbilities();
    openProgress();
  };
  if (!guideDialog.open) guideDialog.showModal();
  guideDialog.scrollTop = 0;
  revealSection(guideBody);
}

function chooseProgress(action, nex) {
  const character = atLevel(agent, nex);
  if (action.key === "attribute") return chooseAttribute(action, nex);
  if (["grades", "training"].includes(action.key)) return chooseGrades(action, character);
  guideDialog.close();
  if (["paranormal", "learn"].includes(action.key)) {
    afterPower({ name: action.key === "learn" ? "Aprender Ritual" : "Transcender" }, nex, openProgress);
    return;
  }
  if (["track", "power"].includes(action.key)) {
    const group = agent.className;
    let learned;
    openCatalog("ability", {
      character, group, title: action.label, count: 1, prompt: "NEX " + nex + "%", bookOnly: true,
      filter: (item) => item.group === group && (action.key === "track" ? item.nex === nex :
        item.category.startsWith("Poderes de ") || (nex === 50 && item.nex === 10)),
      commit([entry]) {
        learned = { ...entry, learnedNex: nex, ...(nex === 50 && {acquiredFrom:"Versatilidade"}) };
        const changes = { ...completed(action), addedAbilities: [...(agent.addedAbilities || []), learned] };
        if (action.key === "track") {
          changes.addedAbilities.push(...trackGains({ ...agent, ...changes }, nex, agent.nex));
        }
        if (entry.name === "Treinamento em Perícia") changes.trainingPowers = [...new Set([...(agent.trainingPowers || []), nex])];
        if (!saveChanges(changes)) return false;
        updateTraining();
        return true;
      },
      next: () => afterPower(learned, nex, openProgress),
    });
    return;
  }
  const maximum = 1 + [25,55,85].filter((level) => level <= nex).length;
  const special = action.key !== "ritual";
  const count = action.key === "book" && nex === 40 ? character.attributes.Intelecto : 1;
  openCatalog("ritual", {
    title: action.label, prompt: "NEX " + nex + "%", count, character,
    filter(item) {
      if (action.key === "curse") return item.variable;
      if (action.key === "fear") return item.element === "Medo" && item.circle === 4 &&
        character.addedAbilities.some((power) => power.name === item.name);
      return item.circle <= maximum && !(item.element === "Medo" && item.circle === 4);
    },
    commit(entries) {
      const sources = {ritual:"Escolhido pelo Outro Lado",expanded:"Saber Ampliado",book:"Grimório Ritualístico",curse:"Lâmina Maldita"};
      const learned = entries.map((item) => ({ ...item, learnedNex: nex, specialGrant: special,
        acquiredFrom:sources[action.key] || item.name }));
      if (!saveChanges({ ...completed(action), rituals: [...(agent.rituals || []), ...learned] })) return false;
      renderLearnedRituals();
      return true;
    },
    next: openProgress,
  });
}

function chooseAttribute(action, nex) {
  guideBody.replaceChildren();
  textNode(guideBody, "h3", "Escolha um atributo para aumentar em 1");
  for (const name of attributeNames) {
    const value = agent.attributes[name];
    const button = textNode(guideBody, "button", name);
    button.className = "level-action";
    textNode(button, "span", value + " → " + (value + 1));
    button.disabled = value >= (freeMode() ? 99 : 5);
    button.onclick = async () => {
      const changes = { ...completed(action), attributes: { ...agent.attributes, [name]: value + 1 } };
      if (await changeStats(changes, guideBody)) openProgress();
    };
  }
  showStepBack();
}

function showStepBack() {
  guideNext.disabled = true;
  guideNext.textContent = "Confirmar";
  guideSkip.hidden = false;
  guideSkip.textContent = "Voltar";
  guideSkip.onclick = openProgress;
  guideNext.onclick = null;
  revealSection(guideBody);
}

function chooseGrades(action, character) {
  const state = trainingState(character);
  const training = action.key === "training";
  const max = training ? Math.min(2, state.powerLeft) : Math.min(advancesPerClass[agent.className] + character.attributes.Intelecto, state.advanceLeft);
  const selected = new Map();
  guideBody.replaceChildren();
  textNode(guideBody, "h3", "Escolha perícias diferentes para avançar um grau");
  const count = textNode(guideBody, "p", "");
  count.className = "hint";
  count.setAttribute("role", "status");
  const list = textNode(guideBody, "div", "");
  list.className = "grade-options";
  showStepBack();
  const refresh = () => {
    count.textContent = selected.size + " de " + max + " avanços";
    guideNext.disabled = selected.size !== max;
    for (const box of list.querySelectorAll("input")) box.disabled = !box.checked && selected.size >= max;
  };
  for (const name of skills) {
    const rank = state.active[name] || 0;
    const next = rank + 5;
    if ((!training && !rank) || next > state.maxGrade || !rankChanges(character, state, name, next)) continue;
    const option = textNode(list, "label", "");
    const box = document.createElement("input");
    box.type = "checkbox";
    option.append(box, name + " · +" + next);
    box.onchange = () => {
      if (box.checked) selected.set(name, next);
      else selected.delete(name);
      refresh();
    };
  }
  refresh();
  guideNext.onclick = () => {
    const ranks = { ...agent.ranks, ...Object.fromEntries(selected) };
    const active = trainingState({ ...character, ranks }).active;
    if ([...selected].some(([name, rank]) => active[name] !== rank)) {
      count.textContent = "Revise os graus. Há uma escolha incompatível com este nível.";
      return;
    }
    if (!saveChanges({ ...completed(action), ranks })) return;
    updateTraining();
    openProgress();
  };
}

guideDialog.oncancel = (event) => { event.preventDefault(); pauseGuide(); };
document.querySelector("#pause-progress").onclick = pauseGuide;
document.querySelector("#start-progress").onclick = guideResume.onclick = openProgress;
document.querySelector("#skip-progress").onclick = () => {
  if (saveChanges({ pendingNex: [] })) showProgressNotice();
};
catalogDialog.addEventListener("close", () => {
  if (guiding && !catalogDialog.open && !guideDialog.open) openProgress();
});
