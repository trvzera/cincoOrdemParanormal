const toast = document.querySelector("#roll-toast");
const rollAnnouncement = document.querySelector("#roll-announcement");
const rollFeedback = document.querySelector("#roll-feedback");
const skillDialog = document.querySelector("#skill-dialog");
let toastTimer;
let rollSource;
let toastHovered = false;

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
  if (toast.hidden || toast.classList.contains("leaving")) return;
  clearTimeout(toastTimer);
  toast.classList.add("leaving");
  toastHovered = false;
  if (toast.contains(document.activeElement)) {
    document.activeElement.blur();
    rollSource?.focus({ preventScroll: true });
  }
  toastTimer = setTimeout(() => { toast.hidden = true; }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 260);
}

function scheduleRollDismissal() {
  if (toast.hidden || toast.classList.contains("leaving")) return;
  clearTimeout(toastTimer);
  if (!toastHovered && !toast.matches(":focus-within")) toastTimer = setTimeout(dismissRoll, 6000);
}

toast.addEventListener("pointerenter", (event) => {
  if (event.pointerType !== "mouse") return;
  toastHovered = true;
  scheduleRollDismissal();
});
toast.addEventListener("pointerleave", () => {
  toastHovered = false;
  scheduleRollDismissal();
});
toast.addEventListener("focusin", scheduleRollDismissal);
toast.addEventListener("focusout", () => queueMicrotask(scheduleRollDismissal));
toast.addEventListener("scroll", scheduleRollDismissal, { capture: true, passive: true });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !document.querySelector("dialog[open]")) dismissRoll();
});

function signed(value) {
  return value >= 0 ? "+" + value : "−" + Math.abs(value);
}

function rollTest(attribute, skill, attack, context = "", ability = null, against = "") {
  if (!agent.attributes) return notifyError("Informe os atributos antes de rolar.");
  const active = activeConditions(agent);
  if (context === sightBands) active.delete("Desprevenido");
  if (skill === "Reflexos" && active.has("Indefeso")) {
    presentRoll({
      title: "Reflexos", result: "failure", label: "Falha automática",
      detail: "O agente está indefeso.", sound: false,
    });
    return;
  }
  const penalty = testPenalty(active, attribute, skill);
  const armor = protectionPenalty(agent, attribute);
  const profile = attack?.profile;
  const elemental = affinityDice(agent,against);
  const score = (profile?.score ?? equipmentAttributes(agent)[attribute] - penalty - armor) + elemental;
  const modifier = skill ? skillModifiers(agent, skill, calculated?.overloaded) : null;
  const situational = context ? Math.max(0,(context === sightBands ? 10 : 5) - modifier.equipment) : 0;
  const baseBonus = profile?.bonus ?? ((modifier?.total || 0) + situational);
  const pool = ["Agilidade", "Força", "Vigor"].includes(attribute) ? "Vigor" : "Intelecto";
  const charges = agent.interlude?.[pool] || 0;
  let extra = 0;
  if (charges && confirm("Usar +1d6 de " + (pool === "Vigor" ? "exercício" : "leitura") + " neste teste? Restam " + charges + ".")) {
    if (!saveChanges({ interlude: { ...agent.interlude, [pool]: charges - 1 } })) return;
    extra = 1 + Math.floor(Math.random() * 6);
  }
  const { dice, kept, bonus, total } = rollD20(score, baseBonus + (ability?.bonus || 0) + extra);
  const result = kept === 1 ? "failure" : kept >= (profile?.threat ?? 20) ? "critical" : "normal";
  const selected = score <= 0 ? "Menor dado" : dice.length === 1 ? "Dado" : "Maior dado";
  const notes = [];
  if (extra) notes.push("Interlúdio · +1d6 → " + extra);
  if (elemental) notes.push("Efeito de " + against + " · " + signed(elemental) + "d20 por afinidade");
  if (ability) notes.push(ability.note);
  if (context) notes.push(context + " · equipamento +" + (modifier.equipment + situational));
  if (context !== "Ocultar item discreto" && skill && trainedOnly.has(skill) && !modifier.rank && !ability?.trained) notes.push("Esta perícia exige treinamento.");
  if (profile) {
    for (const [reason, n] of profile.penalties) notes.push(reason + " · −" + n + "d20");
    if (attack.choices?.erosion) notes.push("Se acertar · 2d4 de Morte nos próximos dois turnos do alvo.");
    if (attack.choices?.drain) notes.push("Se acertar · imóvel por uma rodada.");
    if (profile.unsupported) notes.push("Sem apoio · −5");
  } else {
    if (penalty) notes.push("Condições · −" + penalty + "d20");
    if (armor) notes.push("Proteção sem proficiência · −2d20");
  }
  if (modifier?.penalty) notes.push("Carga e proteção · −" + modifier.penalty);
  presentRoll({
    title: attack?.item.name || skill || attribute, dice, kept, total, result, notes,
    price: cursePrice(agent)[attribute],
    subtitle: [attack && skill, skill && attribute, dice.length + "d20"].filter(Boolean).join(" · "),
    label: result === "normal" ? "Total" : result === "failure" ? "Falha crítica" : "Crítico",
    detail: selected + " " + kept + (skill || ability ? " · Bônus " + signed(bonus) : ""),
  });
}

function presentRoll({ title, subtitle, dice = [], kept, total, result, label, detail, notes = [], sound = true, price = 0, logDetails = [] }) {
  if (typeof sharedSheet !== "undefined" && sharedSheet) {
    sharedSheet.roll([title, subtitle, dice.length && "[" + dice.join(", ") + "]", detail, label,
      total == null ? "" : String(total), ...logDetails].filter(Boolean).join(" · ").slice(0,1000));
  }
  clearTimeout(toastTimer);
  if (sound) playRollSounds(result === "critical" ? 20 : result === "failure" ? 1 : null);
  else stopRollSounds();
  const focused = document.activeElement;
  const hadFocus = !toast.hidden && !toast.classList.contains("leaving") && toast.contains(focused);
  if (!hadFocus) rollSource = focused;
  toast.replaceChildren();
  toast.classList.toggle("roll-without-total", total === undefined);
  toast.dataset.result = result;
  showRollFeedback(sound ? result : "normal");

  const head = textNode(toast, "div", "");
  head.className = "section-title roll-header";
  const heading = textNode(head, "div", "");
  heading.className = "roll-heading";
  textNode(heading, "strong", title);
  if (subtitle) textNode(heading, "span", subtitle);

  const close = textNode(head, "button", "");
  close.type = "button";
  close.className = "icon-button roll-close";
  close.setAttribute("aria-label", "Fechar resultado");
  close.innerHTML = icon("x");
  close.onclick = dismissRoll;

  if (dice.length) {
    const results = textNode(toast, "div", "");
    results.className = "dice";
    results.setAttribute("role", "group");
    results.setAttribute("aria-label", "Dados rolados");
    if (dice.length > 8) results.tabIndex = 0;
    const keptIndex = dice.indexOf(kept);
    for (const [i, face] of dice.entries()) {
      const die = textNode(results, i === keptIndex ? "b" : "span", face);
      if (i === keptIndex) textNode(die, "span", " · dado aproveitado").className = "sr-only";
    }
  }

  const line = textNode(toast, "div", "");
  line.className = "roll-total";
  const breakdown = textNode(line, "div", "");
  breakdown.className = "roll-detail";
  textNode(breakdown, "strong", label);
  textNode(breakdown, "span", detail);
  if (total !== undefined) textNode(line, "b", total);
  if (notes.length) {
    const list = textNode(toast, "ul", "");
    list.className = "roll-notes";
    for (const note of notes) textNode(list, "li", note);
  }

  if (price) {
    const fail = textNode(toast, "button", "Falhei · perder " + price + " SAN");
    fail.className = "secondary-button";
    fail.onclick = () => {
      const sanity = agent.current?.SAN ?? calculated.resources.SAN;
      if (!saveChanges({current:{...agent.current, SAN:Math.max(0,sanity-price)}})) return;
      showResources();
      showDefense();
      dismissRoll();
    };
  }
  toast.classList.remove("leaving");
  toast.hidden = false;
  toast.scrollTop = 0;
  if (hadFocus) close.focus({ preventScroll: true });
  rollAnnouncement.replaceChildren(document.createTextNode(
    [title, subtitle, total === undefined ? label : label + " " + total, detail, ...notes].filter(Boolean).join(". ")
  ));
  scheduleRollDismissal();
}

function rollSkill(name) {
  rollTest(attributeCodes[skillData[name][0]], name);
}

function skillBonusEquation(name, modifiers, extra = modifiers.extra) {
  const equipment = equipmentSkillEffect(agent,name);
  const sources = [
    [agent.readingSkill === name && (trainingState(agent).active[name] || 0) < 5 ? "Bagagem de Leitura" : "treinamento",modifiers.rank],
    [equipment.source,equipment.bonus],
    ...skillPowerBonuses(agent,name),
    ["ajuste manual",extra],
    ["carga ou proteção",-modifiers.penalty],
  ].filter(([,value]) => value);
  const total = signed(modifiers.total + extra - modifiers.extra);
  return total + (sources.length ? " = " + sources.map(([source,value],index) =>
    (index ? (value < 0 ? " − " : " + ") + Math.abs(value) : signed(value)) + " " + source).join("") : "");
}

function showSkill(name) {
  const [code, description] = skillData[name];
  const attribute = attributeCodes[code];
  const modifiers = skillModifiers(agent, name, calculated?.overloaded);
  const {rank} = modifiers;
  const info = document.querySelector("#skill-info");
  document.querySelector("#skill-heading").textContent = name;
  info.replaceChildren();
  textNode(info, "strong", attribute + " · " + ranks[rank / 5] + " (" + signed(rank) + ")");
  textNode(info, "p", description);
  const score = equipmentAttributes(agent)[attribute];
  if (score !== undefined) {
    const active = activeConditions(agent);
    const armor = protectionPenalty(agent, attribute);
    const effective = score - testPenalty(active, attribute, name) - armor;
    if (armor) textNode(info, "p", "Proteção sem proficiência · −2d20.");
    const rule = active.has("Indefeso") && name === "Reflexos" ? "Indefeso · falha automática" :
      effective <= 0 ? (2 - effective) + "d20, menor resultado" : effective + "d20, maior resultado";
    textNode(info, "p", rule + ". Bônus " + skillBonusEquation(name,modifiers) + ".");
  }
  if (agent.solo && !agent.homebrew && agent.origin === "Revoltado") textNode(info,"p","Antes Só... · +1 incluído no teste.");
  if (trainedOnly.has(name)) textNode(info, "p", "O uso desta perícia exige treinamento.");
  if (loadSkills.has(name)) textNode(info, "p", "Sofre penalidades de carga e de proteção pesada.");
  if (kitSkills.has(name)) {
    const kit = agent.inventory.find(item => item.mods?.Instrumental === name || (item.model === "Kit de perícia" && item.accessorySkill === name));
    textNode(info, "p", kit ? "Kit disponível · " + kit.name : "Alguns usos exigem um kit. Sem ele, aplique −5 em Extra.");
  }
  const affinity = currentAffinity();
  const against = document.createElement("select");
  if (affinity) {
    const field = textNode(info,"label","Efeito contra o qual você está testando");
    field.className = "field";
    against.id = "test-element";
    against.add(new Option("Teste comum ou outro elemento",""));
    for (const element of [affinity,oppressorOf[affinity]]) {
      const change = affinityDice(agent,element);
      const amount = score - testPenalty(activeConditions(agent), attribute, name) - protectionPenalty(agent,attribute) + change;
      const dice = amount > 0 ? amount + "d20, maior" : (2 - amount) + "d20, menor";
      against.add(new Option(element + " (" + signed(change) + "d20) · " + dice,element));
    }
    field.append(against);
  }
  const contexts = resistanceContexts(agent,name);
  for (const [skill,power,label,value] of [
    ["Tecnologia","Hacker","Invadir sistema",5],
    ["Ocultismo","Identificação Paranormal","Identificar criatura, objeto ou ritual",10],
  ]) {
    if (name !== skill || !activePower(agent,power)) continue;
    const action = textNode(info,"button",label + " · " + signed(value));
    action.type = "button";
    action.className = "secondary-button";
    action.onclick = () => {
      skillDialog.close();
      rollTest(attribute,name,null,"",{bonus:value,note:signed(value) + " " + power},against.value);
    };
  }
  if (["Fortitude","Reflexos","Vontade"].includes(name)) {
    for (const [label,sources] of [
      ["Teste de resistência",powerResistanceTests(agent,false)],
      ["Resistir a efeito paranormal",powerResistanceTests(agent,true)],
    ]) {
      if (!sources.length) continue;
      const value = sources.reduce((sum,[,bonus]) => sum + bonus,0);
      const action = textNode(info,"button",label + " · " + signed(value));
      action.type = "button";
      action.className = "secondary-button";
      action.onclick = () => {
        skillDialog.close();
        rollTest(attribute,name,null,"",{bonus:value,note:sources.map(([power,amount]) =>
          signed(amount) + " " + power).join(" · ")},against.value);
      };
    }
  }
  if (["Fortitude","Reflexos","Vontade"].includes(name) && agent.inventory.some(item => item.equipped && item.model === sightBands)) contexts.push(sightBands);
  for (const context of contexts) {
    const special = textNode(info,"button", context === sightBands ? "Faixas · até alcance médio · +10" : context + " · rolar com +5 de item");
    special.className = "secondary-button";
    special.onclick = () => {
      skillDialog.close();
      rollTest(attribute, name, null, context, null, against.value);
    };
  }
  const button = document.querySelector("#roll-skill");
  button.disabled = score === undefined;
  button.onclick = () => { skillDialog.close(); rollTest(attribute,name,null,"",null,against.value); };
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
    const breakdown = textNode(heading, "small", "");
    breakdown.className = "skill-tags";
    const automatic = equipmentSkillEffect(agent, name);
    const extraAutomatic = automatic.bonus + skillPowerBonuses(agent,name).reduce((sum,[,value]) => sum + value,0);
    const modifiers = skillModifiers(agent, name, calculated?.overloaded);
    function showBreakdown(extra) {
      breakdown.textContent = skillBonusEquation(name,modifiers,extra);
    }
    showBreakdown(modifiers.extra);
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
    select.value = state.active[name] || 0;
    select.title = ranks[select.value / 5] + " · " + name;
    row.dataset.rank = rank;
    const input = document.createElement("input");
    input.type = "number";
    input.step = "1";
    input.value = extra + extraAutomatic;
    input.setAttribute("aria-label", "Bônus extra de " + name);
    input.title = "Inclui bônus de itens e habilidades. Digite o total extra que deseja.";
    input.addEventListener("focus", () => input.select());
    input.onkeydown = (event) => {
      if (event.key === "Enter") input.blur();
      if (event.key === "Escape") {
        input.value = (agent.bonuses?.[name] ?? 0) + extraAutomatic;
        input.blur();
      }
    };
    input.onchange = () => {
      const bonus = input.valueAsNumber - extraAutomatic;
      if (!Number.isSafeInteger(bonus) || !saveChanges({ bonuses: { ...agent.bonuses, [name]: bonus } })) {
        input.value = (agent.bonuses?.[name] ?? 0) + extraAutomatic;
      }
      showBreakdown(agent.bonuses?.[name] ?? 0);
      showDefense();
      showCombat();
    };
    select.onchange = () => {
      const value = Number(select.value);
      const changes = rankChanges(agent, state, name, value);
      if (!changes) {
        select.value = state.active[name] || 0;
        return;
      }
      if (!saveChanges(changes)) {
        select.value = state.active[name] || 0;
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
