const toast = document.querySelector("#roll-toast");
const rollFeedback = document.querySelector("#roll-feedback");
const skillDialog = document.querySelector("#skill-dialog");
let toastTimer;

function showRollFeedback(result) {
  // Reinicie o pulso mesmo em dois críticos seguidos. Uma rolagem comum interrompe o anterior.
  if (rollFeedback.hasAttribute("data-result")) {
    delete rollFeedback.dataset.result;
    void rollFeedback.offsetWidth;
  }
  if (result !== "normal" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    rollFeedback.dataset.result = result;
  }
}

rollFeedback.onanimationend = () => { delete rollFeedback.dataset.result; };

function dismissRoll() {
  clearTimeout(toastTimer);
  toast.classList.add("leaving");
  toastTimer = setTimeout(() => { toast.hidden = true; }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 260);
}

function signed(value) {
  return value >= 0 ? "+" + value : "−" + Math.abs(value);
}

function rollTest(attribute, skill) {
  if (!agent.attributes) return notifyError("Informe os atributos antes de rolar.");
  const active = activeConditions(agent);
  if (skill === "Reflexos" && active.has("Indefeso")) {
    clearTimeout(toastTimer);
    toast.replaceChildren();
    toast.classList.remove("leaving");
    toast.dataset.result = "normal";
    textNode(toast, "strong", "Reflexos · Falha automática");
    textNode(toast, "p", "O agente está indefeso.");
    toast.hidden = false;
    toastTimer = setTimeout(dismissRoll, 6000);
    return;
  }
  const penalty = testPenalty(active, attribute, skill);
  const score = agent.attributes[attribute] - penalty;
  const modifier = skill ? skillModifiers(agent, skill, calculated?.overloaded) : null;
  const { dice, kept, bonus, total } = rollD20(score, modifier?.total ?? 0);
  playRollSounds(kept);
  toast.replaceChildren();
  const critical = kept === 20 || kept === 1;
  toast.dataset.result = kept === 20 ? "critical" : kept === 1 ? "failure" : "normal";
  showRollFeedback(toast.dataset.result);
  const head = textNode(toast, "div", "");
  head.className = "section-title";
  const heading = textNode(head, "div", "");
  textNode(heading, "strong", skill || attribute);
  textNode(heading, "span", [skill && attribute, dice.length + "d20"].filter(Boolean).join(" · "));
  const close = textNode(head, "button", "");
  close.className = "icon-button";
  close.setAttribute("aria-label", "Fechar resultado");
  close.innerHTML = icon("x");
  close.onclick = dismissRoll;
  const results = textNode(toast, "div", "");
  results.className = "dice";
  for (const [i, face] of dice.entries()) {
    const chosen = i === dice.indexOf(kept);
    const die = textNode(results, chosen ? "b" : "span", face);
    if (chosen) die.setAttribute("aria-label", "Resultado escolhido " + face);
  }
  const line = textNode(toast, "div", "");
  line.className = "roll-total";
  const breakdown = textNode(line, "div", "");
  textNode(breakdown, "strong", critical ? (kept === 20 ? "Crítico" : "Falha crítica") : "Total");
  const selected = score <= 0 ? "Menor dado" : dice.length === 1 ? "Dado" : "Maior dado";
  textNode(breakdown, "span", `${selected} ${kept}` + (skill ? ` · Bônus ${signed(bonus)}` : ""));
  textNode(line, "b", total).setAttribute("aria-label", "Total " + total);
  if (skill && trainedOnly.has(skill) && !modifier.rank) textNode(toast, "small", "Esta perícia exige treinamento.");
  if (penalty) textNode(toast, "small", "Condições · −" + penalty + "d20");
  if (modifier?.penalty) textNode(toast, "small", "O bônus inclui a penalidade de carga de −" + modifier.penalty);
  toast.classList.remove("leaving");
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(dismissRoll, 6000);
}

function rollSkill(name) {
  rollTest(attributeCodes[skillData[name][0]], name);
}

function showSkill(name) {
  const [code, description] = skillData[name];
  const attribute = attributeCodes[code];
  const { rank, extra, penalty, total } = skillModifiers(agent, name, calculated?.overloaded);
  const info = document.querySelector("#skill-info");
  document.querySelector("#skill-heading").textContent = name;
  info.replaceChildren();
  textNode(info, "strong", attribute + " · " + ranks[rank / 5] + " (" + signed(rank) + ")");
  textNode(info, "p", description);
  const score = agent.attributes?.[attribute];
  if (score !== undefined) {
    const active = activeConditions(agent);
    const effective = score - testPenalty(active, attribute, name);
    const rule = active.has("Indefeso") && name === "Reflexos" ? "Indefeso · falha automática" :
      effective <= 0 ? (2 - effective) + "d20, menor resultado" : effective + "d20, maior resultado";
    textNode(info, "p", rule + ". Bônus total " + signed(total) + " (grau " + signed(rank) +
      ", extra " + signed(extra) + (penalty ? ", carga −" + penalty : "") + ").");
  }
  if (trainedOnly.has(name)) textNode(info, "p", "O uso desta perícia exige treinamento.");
  if (loadSkills.has(name)) textNode(info, "p", "Sofre penalidades de carga e de proteção pesada.");
  if (kitSkills.has(name)) textNode(info, "p", "Alguns usos exigem um kit. Sem ele, aplique −5 em Extra.");
  const button = document.querySelector("#roll-skill");
  button.disabled = score === undefined;
  button.onclick = () => { skillDialog.close(); rollSkill(name); };
  skillDialog.showModal();
}

function renderSkills() {
  const state = trainingState(agent);
  showTrainingStatus(state);
  const rows = document.querySelector("#skill-rows");
  rows.replaceChildren();
  for (const name of skills) {
    const row = textNode(rows, "div", "");
    row.className = "skill-row skill-grid";
    const heading = textNode(row, "button", name);
    heading.className = "skill-name";
    heading.setAttribute("aria-haspopup", "dialog");
    heading.onclick = () => showSkill(name);
    const code = skillData[name][0];
    textNode(row, "abbr", code).title = attributeCodes[code];
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Grau de " + name);
    for (const [index, rank] of ranks.entries()) {
      const option = new Option(index ? "+" + index * 5 : "0", index * 5);
      option.title = rank;
      const grade = index * 5;
      if ((state.active[name] || 0) !== grade) {
        option.disabled = !rankChanges(agent, state, name, grade);
      }
      select.add(option);
    }
    const { rank, extra } = skillModifiers(agent, name);
    select.value = rank;
    select.title = ranks[rank / 5] + " · " + name;
    row.dataset.rank = rank;
    const input = document.createElement("input");
    input.type = "number";
    input.step = "1";
    input.value = extra;
    input.setAttribute("aria-label", "Bônus extra de " + name);
    input.addEventListener("focus", () => input.select());
    input.onkeydown = (event) => {
      if (event.key === "Enter") input.blur();
      if (event.key === "Escape") {
        input.value = agent.bonuses?.[name] ?? 0;
        input.blur();
      }
    };
    input.onchange = () => {
      const bonus = input.valueAsNumber;
      if (!Number.isSafeInteger(bonus) || !saveChanges({ bonuses: { ...agent.bonuses, [name]: bonus } })) {
        input.value = agent.bonuses?.[name] ?? 0;
      }
      showDefense();
    };
    select.onchange = () => {
      const value = Number(select.value);
      const changes = rankChanges(agent, state, name, value);
      if (!changes) {
        select.value = rank;
        return;
      }
      if (!saveChanges(changes)) {
        select.value = rank;
        return;
      }
      const scroll = document.querySelector("#skill-scroll").scrollTop;
      updateTraining();
      document.querySelector("#skill-scroll").scrollTop = scroll;
      rows.children[skills.indexOf(name)].querySelector("select").focus({ preventScroll: true });
    };
    const roll = document.createElement("button");
    roll.className = "icon-button roll";
    roll.innerHTML = icon("d20");
    const penalty = testPenalty(activeConditions(agent), attributeCodes[code], name);
    roll.title = "Rolar " + name + (penalty ? " (−" + penalty + "d20)" : "");
    if (penalty) roll.classList.add("penalized");
    roll.setAttribute("aria-label", roll.title);
    roll.onclick = () => rollSkill(name);
    row.append(select, input, roll);
  }
}
