const conditionDialog = document.querySelector("#condition-dialog");
const conditionOptions = document.querySelector("#condition-options");

const effectTip = document.querySelector("#effect-tip");
const automaticNotes = {
  Machucado: "Metade dos PV ou menos. Algumas habilidades usam essa condição.",
  Perturbado: "Metade da SAN ou menos. Aplique um efeito de insanidade na primeira ocorrência da cena.",
  Morrendo: "Com 0 PV, marque cada início de turno. Três marcas na mesma cena indicam morte.",
  Enlouquecendo: "Com 0 SAN, marque cada início de turno. Três marcas na mesma cena indicam insanidade.",
};

let activeBadge;
let hideTimer;
function hideEffectTip() {
  clearTimeout(hideTimer);
  effectTip.hidden = true;
  activeBadge = null;
}

function leaveEffectTip() {
  // Permite atravessar o espaço entre o efeito e a explicação com o ponteiro.
  hideTimer = setTimeout(() => {
    if (!activeBadge?.matches(":focus-visible, :hover") && !effectTip.matches(":hover")) hideEffectTip();
  }, 200);
}

function positionEffectTip() {
  if (!activeBadge) return;
  const rect = activeBadge.getBoundingClientRect();
  const area = activeBadge.closest(".column").getBoundingClientRect();
  if (rect.bottom < Math.max(0, area.top) || rect.top > Math.min(innerHeight, area.bottom)) return hideEffectTip();
  const above = rect.top - effectTip.offsetHeight - 8;
  const top = above >= 8 ? above : Math.min(rect.bottom + 8, innerHeight - effectTip.offsetHeight - 8);
  effectTip.style.left = Math.max(10, Math.min(innerWidth - effectTip.offsetWidth - 10, rect.left)) + "px";
  effectTip.style.top = Math.max(8, top) + "px";
}

function showEffectTip(badge, name, lines) {
  clearTimeout(hideTimer);
  activeBadge = badge;
  effectTip.replaceChildren();
  textNode(effectTip, "strong", name);
  for (const line of lines) textNode(effectTip, "span", line);
  effectTip.hidden = false;
  positionEffectTip();
}

effectTip.onmouseenter = () => clearTimeout(hideTimer);
effectTip.onmouseleave = leaveEffectTip;
window.addEventListener("scroll", positionEffectTip, true);
window.addEventListener("resize", positionEffectTip);
document.addEventListener("keydown", (event) => { if (event.key === "Escape") hideEffectTip(); });
document.addEventListener("pointerdown", (event) => {
  if (!event.target.closest(".effect-badge, #effect-tip")) hideEffectTip();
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
    const lines = [conditions[name]?.[0] || automaticNotes[name]];
    for (const derived of conditions[name]?.slice(1) || []) lines.push(derived + " · " + conditions[derived][0]);
    // A descrição deve existir antes do foco, inclusive no primeiro acesso por teclado.
    const description = textNode(chip, "span", lines.join(" "));
    description.hidden = true;
    description.id = "effect-description-" + list.children.length;
    badge.setAttribute("aria-describedby", description.id);
    badge.onmouseenter = badge.onclick = () => showEffectTip(badge, name, lines);
    badge.onfocus = () => {
      badge.scrollIntoView({ block: "nearest", inline: "nearest" });
      showEffectTip(badge, name, lines);
    };
    badge.onmouseleave = leaveEffectTip;
    badge.onblur = () => { if (activeBadge === badge) hideEffectTip(); };
    if (own) {
      const remove = textNode(chip, "button", "×");
      remove.setAttribute("aria-label", "Remover " + name);
      remove.onclick = () => {
        if (setConditions(agent.conditions.filter((item) => item !== name))) {
          (list.querySelector(".effect-badge") || document.querySelector("#manage-effects")).focus();
        }
      };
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
  showCombat();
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
          showCombat();
          document.querySelector('[data-resource="' + key + '"] input').focus();
        }
      };
    }
  }
}
