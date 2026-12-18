const conditionDialog = document.querySelector("#condition-dialog");
const conditionOptions = document.querySelector("#condition-options");

const effectTip = document.querySelector("#effect-tip");
const automaticNotes = {
  Machucado: "Metade dos PV ou menos. Algumas habilidades usam essa condição.",
  Perturbado: "Metade da SAN ou menos. Aplique um efeito de insanidade na primeira ocorrência da cena.",
  Morrendo: "Com 0 PV, marque cada início de turno. Três marcas na mesma cena indicam morte.",
  Enlouquecendo: "Com 0 SAN, marque cada início de turno. Três marcas na mesma cena indicam insanidade.",
};

function hideEffectTip() {
  effectTip.hidden = true;
}

function showEffectTip(badge, name) {
  effectTip.replaceChildren();
  textNode(effectTip, "strong", name);
  textNode(effectTip, "span", conditions[name]?.[0] || automaticNotes[name]);
  for (const derived of conditions[name]?.slice(1) || []) {
    textNode(effectTip, "span", derived + " · " + conditions[derived][0]);
  }
  effectTip.hidden = false;
  const rect = badge.getBoundingClientRect();
  const top = rect.top - effectTip.offsetHeight - 8;
  effectTip.style.left = Math.max(10, Math.min(innerWidth - effectTip.offsetWidth - 10, rect.left)) + "px";
  effectTip.style.top = (top >= 8 ? top : rect.bottom + 8) + "px";
}

window.addEventListener("scroll", () => {
  if (effectTip.hidden) return;
  const hovered = document.querySelector(".effect-badge:hover");
  if (hovered) showEffectTip(hovered, hovered.textContent);
  else hideEffectTip();
}, true);
window.addEventListener("resize", hideEffectTip);
document.addEventListener("keydown", (event) => { if (event.key === "Escape") hideEffectTip(); });
document.addEventListener("pointerdown", (event) => {
  if (!event.target.closest(".effect-badge")) hideEffectTip();
});

function showConditions() {
  hideEffectTip();
  const active = activeConditions(agent, calculated.resources);
  const list = document.querySelector("#effect-list");
  list.replaceChildren();
  for (const name of active) {
    const own = agent.conditions?.includes(name);
    const chip = textNode(list, "span", "");
    const badge = textNode(chip, "button", name);
    badge.className = "effect-badge";
    badge.setAttribute("aria-describedby", "effect-tip");
    badge.onmouseenter = badge.onfocus = badge.onclick = () => showEffectTip(badge, name);
    badge.onmouseleave = badge.onblur = hideEffectTip;
    if (own) {
      const remove = textNode(chip, "button", "×");
      remove.setAttribute("aria-label", "Remover " + name);
      remove.onclick = () => setConditions(agent.conditions.filter((item) => item !== name));
    }
  }
  const note = document.querySelector("#effect-note");
  const notes = [];
  const { defense, speed } = conditionStats(active, calculated.defense, calculated.speed);
  document.querySelector("#speed").textContent = speed.toLocaleString("pt-BR") + " m";
  if (active.has("Caído")) notes.push("Defesa corpo a corpo " + (defense - 5) + " · À distância " + (defense + 5));
  if (active.has("Indefeso")) notes.push("Falha automática em Reflexos.");
  if (active.has("Alquebrado")) notes.push("Custo adicional de 1 PE por habilidade ou ritual.");
  if (["Inconsciente", "Atordoado", "Surpreendido", "Pasmo"].some((name) => active.has(name))) notes.push("Sem ações.");
  if (active.has("Perturbado")) notes.push("Na primeira vez na cena, aplique um efeito de insanidade.");
  note.textContent = notes.join(" ");
  note.hidden = !notes.length;
  showRounds();
}

function setConditions(selected) {
  if (!saveChanges({ conditions: selected })) return false;
  showDefense();
  renderSkills();
  renderLearnedAbilities();
  renderLearnedRituals();
  return true;
}

document.querySelector("#manage-effects").onclick = () => {
  conditionOptions.replaceChildren();
  for (const [name, [description]] of Object.entries(conditions)) {
    const label = textNode(conditionOptions, "label", "");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = name;
    box.checked = Boolean(agent.conditions?.includes(name));
    label.append(box);
    const copy = textNode(label, "span", "");
    textNode(copy, "strong", name);
    textNode(copy, "small", description);
  }
  conditionDialog.showModal();
  conditionDialog.scrollTop = 0;
};
document.querySelector("#save-effects").onclick = () => {
  if (setConditions(Array.from(conditionOptions.querySelectorAll(":checked"), (box) => box.value))) conditionDialog.close();
};

function showRounds() {
  for (const [key, label, result] of [["PV", "Morrendo", "Morto"], ["SAN", "Enlouquecendo", "Insano"]]) {
    const panel = document.querySelector('[data-resource="' + key + '"]');
    if (!panel) continue;
    panel.querySelector("[data-counter]")?.remove();
    const marks = agent.rounds?.[key] || [];
    const zero = (agent.current?.[key] ?? calculated.resources[key]) === 0;
    if (!zero && !marks.length) continue;
    const group = textNode(panel, "div", "");
    group.dataset.counter = key;
    group.setAttribute("aria-live", "polite");
    const title = zero ? (marks.length === 3 ? result : label) : "Rodadas anteriores";
    textNode(group, "strong", title + " · " + marks.length + "/3");
    const controls = textNode(group, "div", "");
    for (const number of [1, 2, 3]) {
      const mark = textNode(controls, "button", number);
      mark.setAttribute("aria-label", label + " · Rodada " + number);
      mark.setAttribute("aria-pressed", String(marks.includes(number)));
      mark.onclick = () => {
        if (saveChanges(toggleRound(agent, key, number))) {
          showRounds();
          panel.querySelector('[data-counter="' + key + '"] button:nth-child(' + number + ')')?.focus({ preventScroll: true });
        }
      };
    }
    if (zero) {
      const heal = textNode(controls, "button", "Curar +1 " + key);
      heal.onclick = () => {
        if (saveChanges({ current: { ...agent.current, [key]: 1 } })) {
          showResources();
          showDefense();
          renderSkills();
        }
      };
    }
  }
}
