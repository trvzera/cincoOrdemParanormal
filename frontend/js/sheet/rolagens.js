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

function rollTest(attribute, skill, attack) {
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
  const armor = protectionPenalty(agent, attribute);
  const profile = attack?.profile;
  const score = profile?.score ?? agent.attributes[attribute] - penalty - armor;
  const modifier = skill ? skillModifiers(agent, skill, calculated?.overloaded) : null;
  const { dice, kept, bonus, total } = rollD20(score, profile?.bonus ?? modifier?.total ?? 0);
  const result = kept === 1 ? "failure" : kept >= (profile?.threat ?? 20) ? "critical" : "normal";
  const selected = score <= 0 ? "Menor dado" : dice.length === 1 ? "Dado" : "Maior dado";
  const notes = [];
  if (skill && trainedOnly.has(skill) && !modifier.rank) notes.push("Esta perícia exige treinamento.");
  if (profile) {
    for (const [reason, n] of profile.penalties) notes.push(reason + " · −" + n + "d20");
    if (profile.unsupported) notes.push("Sem apoio · −5");
  } else {
    if (penalty) notes.push("Condições · −" + penalty + "d20");
    if (armor) notes.push("Proteção sem proficiência · −2d20");
  }
  if (modifier?.penalty) notes.push("Carga e proteção · −" + modifier.penalty);
  presentRoll({
    title: attack?.item.name || skill || attribute, dice, kept, total, result, notes,
    subtitle: [attack && skill, skill && attribute, dice.length + "d20"].filter(Boolean).join(" · "),
    label: result === "normal" ? "Total" : result === "failure" ? "Falha crítica" : "Crítico",
    detail: selected + " " + kept + (skill ? " · Bônus " + signed(bonus) : ""),
  });
}

function presentRoll({ title, subtitle, dice, kept, total, result, label, detail, notes = [] }) {
  playRollSounds(result === "critical" ? 20 : result === "failure" ? 1 : null);
  toast.replaceChildren();
  toast.dataset.result = result;
  showRollFeedback(result);
  const head = textNode(toast, "div", "");
  head.className = "section-title";
  const heading = textNode(head, "div", "");
  textNode(heading, "strong", title);
  textNode(heading, "span", subtitle);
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
  textNode(breakdown, "strong", label);
  textNode(breakdown, "span", detail);
  textNode(line, "b", total);
  for (const note of notes) textNode(toast, "small", note);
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
    const armor = protectionPenalty(agent, attribute);
    const effective = score - testPenalty(active, attribute, name) - armor;
    if (armor) textNode(info, "p", "Proteção sem proficiência · −2d20.");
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

const skillOrder = document.querySelector("#skill-order");
skillOrder.onclick = () => {
  const byRank = skillOrder.getAttribute("aria-pressed") !== "true";
  skillOrder.setAttribute("aria-pressed", String(byRank));
  skillOrder.textContent = byRank ? "Por nome" : "Por grau";
  renderSkills();
  document.querySelector("#skill-scroll").scrollTop = 0;
};

function renderSkills() {
  const state = trainingState(agent);
  showTrainingStatus(state);
  const rows = document.querySelector("#skill-rows");
  rows.replaceChildren();
  const byRank = skillOrder.getAttribute("aria-pressed") === "true";
  const order = [...skills].sort((a,b) => (byRank && (state.active[b] || 0) - (state.active[a] || 0)) || compareNames(a,b));
  for (const name of order) {
    const row = textNode(rows, "div", "");
    row.className = "skill-row skill-grid";
    const heading = textNode(row, "button", name);
    heading.className = "skill-name";
    heading.setAttribute("aria-haspopup", "dialog");
    heading.onclick = () => showSkill(name);
    const tags = [];
    if (trainedOnly.has(name)) tags.push("Só treinado");
    if (loadSkills.has(name)) {
      const penalty = skillModifiers(agent, name, calculated?.overloaded).penalty;
      tags.push(penalty ? "Carga −" + penalty : "Carga");
    }
    if (kitSkills.has(name)) tags.push("Kit");
    if (tags.length) textNode(heading, "small", tags.join(" · ")).className = "skill-tags";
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
      showCombat();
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
      rows.querySelector('select[aria-label="Grau de ' + name + '"]').focus();
    };
    const roll = document.createElement("button");
    roll.className = "icon-button roll";
    roll.innerHTML = icon("d20");
    const penalty = testPenalty(activeConditions(agent), attributeCodes[code], name) + protectionPenalty(agent, attributeCodes[code]);
    roll.title = "Rolar " + name + (penalty ? " (−" + penalty + "d20)" : "");
    if (penalty) roll.classList.add("penalized");
    roll.setAttribute("aria-label", roll.title);
    roll.onclick = () => rollSkill(name);
    row.append(select, input, roll);
  }
}
