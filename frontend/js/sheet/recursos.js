const resourceNames = { PV: "Vida", SAN: "Sanidade", PE: "Esforço" };
const attrForm = document.querySelector("#attribute-editor");
const nexSelect = document.querySelector("#edit-nex");
const armorForm = document.querySelector("#equipment-editor");

function showResources() {
  const group = document.querySelector("#resources");
  group.replaceChildren();
  const reference = document.querySelector("#resource-reference");
  for (const [key, label] of Object.entries(resourceNames)) {
    let max = calculated.resources[key];
    const card = textNode(group, "div", "");
    card.className = "resource";
    card.dataset.resource = key;
    card.innerHTML = `
      <button data-add="-5">${icon("chevrons-left")}</button>
      <button data-add="-1">${icon("chevron-left")}</button>
      <div class="resource-values">
        <strong>${label}</strong>
        <span><input type="number" data-current min="0" step="1" aria-label="${label} atual"> /
          ${key === "PE" ? max : `<input type="number" data-maximum min="1" step="1" aria-label="${label} máxima">`}
        </span>
      </div>
      <button data-add="1">${icon("chevron-right")}</button>
      <button data-add="5">${icon("chevrons-right")}</button>`;
    const field = card.querySelector("[data-current]");
    const maximum = card.querySelector("[data-maximum]");
    const current = () => agent.current?.[key] ?? max;
    function refresh() {
      const value = current();
      field.value = value;
      if (maximum) {
        maximum.value = max;
        maximum.style.width = Math.min(5, String(max).length) + ".35ch";
        maximum.title = label + " máxima · Valor calculado " + calculated.baseResources[key];
      }
      reference.querySelector("#reference-" + key).textContent = value;
      card.style.setProperty("--fill", (100 * Math.min(value / max, 1)) + "%");
      field.style.width = Math.min(5, String(value).length) + ".35ch";
      card.classList.toggle("low", value * 2 <= max);
      field.setAttribute("aria-valuetext", `${value} de ${max}`);
      for (const button of card.querySelectorAll("button[data-add]")) {
        button.disabled = Number(button.dataset.add) < 0 ? value === 0 : value === Number.MAX_SAFE_INTEGER;
      }
    }
    function setValue(value) {
      if (Number.isSafeInteger(value)) {
        const limited = Math.max(0, value);
        if (limited !== current() && saveChanges({ current: { ...agent.current, [key]: limited } })) {
          showDefense();
          if (key === "PV") {
            renderSkills();
            showCombat();
          }
        }
      }
      refresh();
    }
    for (const button of card.querySelectorAll("button[data-add]")) {
      const delta = Number(button.dataset.add);
      button.setAttribute("aria-label", (delta > 0 ? "Aumentar " : "Diminuir ") + label + " em " + Math.abs(delta));
      button.title = button.getAttribute("aria-label");
      button.onclick = () => setValue(stepResource(current(), max, delta));
    }
    for (const input of card.querySelectorAll("input")) {
      input.onfocus = () => input.select();
      input.onkeydown = (event) => {
        if (event.key === "Enter") input.blur();
        if (event.key === "Escape") { refresh(); input.blur(); }
      };
    }
    field.onchange = () => setValue(field.valueAsNumber);
    if (maximum) maximum.onchange = () => {
      const value = maximum.valueAsNumber;
      if (!Number.isSafeInteger(value) || value < 1) {
        notifyError("O máximo deve ser um número inteiro a partir de 1.");
      } else if (value !== max) {
        const resources = { ...calculated.resources, [key]: value };
        const resourceAdjustments = { ...agent.resourceAdjustments, [key]: value - calculated.baseResources[key] };
        const balances = { ...agent.current, [key]: current() };
        if (saveChanges({ resources, resourceAdjustments, current: balances }, label + " máxima alterada para " + value + ".")) {
          calculated.resources = resources;
          max = value;
          showDefense();
          renderSkills();
          showCombat();
        }
      }
      refresh();
    };
    refresh();
  }
  reference.hidden = false;
}

function showDefense() {
  if (!calculated) return;
  // O bônus de Antes Só... vale em testes, não é um segundo bônus de reação.
  const reaction = {...agent, solo:false};
  const reflex = skillModifiers(reaction, "Reflexos");
  const fortitude = skillModifiers(reaction, "Fortitude");
  const active = activeConditions(agent, calculated.resources);
  const { defense } = conditionStats(active, calculated.defense, calculated.speed);
  showConditions();
  document.querySelector("#defense").textContent = defense;
  document.querySelector("#dodge").textContent = active.has("Indefeso") ? "—" : defense + reflex.total;
  document.querySelector("#block").textContent = Math.max(0, fortitude.total);
  const summary = document.querySelector("#equipment-summary");
  summary.replaceChildren();
  const type = classInfo(agent.className);
  const proficiencies = [type.proficiencies];
  for (const [power, group] of [
    ["Armamento Pesado","Armas pesadas"], ["Ninja Urbano","Armas táticas corpo a corpo e de disparo, exceto de fogo"],
    ["Balística Avançada","Armas de fogo táticas"], ["Mira de Elite","Armas de fogo de balas longas"],
    ["Proteção Pesada","Proteções pesadas e escudos"],
  ]) {
    if (activePower(agent, power)) proficiencies.push(group + ".");
  }
  for (const box of proficiencyBoxes) {
    if (agent.extraProficiencies?.includes(box.value)) proficiencies.push(box.parentElement.textContent + ".");
  }
  const tool = agent.inventory.find(item => workWeapon(agent, item));
  if (tool) proficiencies.push(tool.name + " (Ferramenta de Trabalho).");
  if (agent.proficiencies) proficiencies.push(agent.proficiencies);
  const equipped = agent.inventory.filter((item) => gear[item.kind] && item.equipped).map((item) => item.name);
  const effects = equipmentEffects(agent);
  const resistances = [...damageResistances(agent, calculated.resources)].map(([type, value]) => type + " " + value);
  const affinity = currentAffinity();
  if (affinity) resistances.push("Testes contra " + affinity + " +2d20");
  if (effects.fortification) resistances.push("Fortificação " + effects.fortification + "%");
  if (equippedWith(agent, "Escudo Mental")) resistances.push("Mental 10");
  for (const [name, value] of [
    ["Proteções", equipped.join(" e ") || "Sem proteção"],
    ["Resistências", resistances.join(" · ") || "Nenhuma"],
    ...(affinity ? [["Vulnerabilidade", "Testes contra " + oppressorOf[affinity] + " −2d20"]] : []),
    ["Proficiências", [...new Set(proficiencies)].join(" ")],
  ]) {
    textNode(summary, "h3", name);
    textNode(summary, "p", value);
  }
  if (agent.inventory.some(item => item.equipped && item.model === sightBands)) {
    const nearby = new Set(active);
    nearby.delete("Desprevenido");
    const base = conditionStats(nearby,calculated.defense,calculated.speed).defense;
    textNode(summary,"h3",sightBands);
    textNode(summary,"p","Até alcance médio · Defesa " + base + " · Esquiva " +
      (nearby.has("Indefeso") ? "—" : base + reflex.total + 10) + " · +10 em resistências. Além desse alcance, você está cego.");
  }
  const price = Object.entries(cursePrice(agent));
  if (price.length) {
    textNode(summary, "h3", "Preço da maldição");
    textNode(summary, "p", "Por falha · " + price.map(([attr, cost]) => attr + " −" + cost + " SAN").join(" · "));
    if (agent.inventory.some(item => item.acceptedCurses?.length && !item.equipped)) {
      const end = textNode(summary, "button", "Entre missões · liberar itens guardados");
      end.className = "secondary-button";
      end.onclick = () => {
        const inventory = agent.inventory.map(item => item.equipped ? item : {...item, acceptedCurses:[]});
        if (saveChanges({inventory})) {
          showDefense();
          showInventory();
        }
      };
    }
  }
  if (agent.resistances) textNode(summary, "p", agent.resistances).className = "hint";
  if (protectionPenalty(agent, "Força")) {
    textNode(summary, "p", "Proteção sem proficiência · −2d20 nos testes de Força e Agilidade.").className = "warning";
  }
  if (!fortitude.rank) {
    textNode(summary, "p", "Bloquear exige treinamento em Fortitude.").className = "hint";
  }
}

function renderAttributes() {
  const levels = progression(agent.className);
  const classType = classInfo(agent.className);
  document.querySelector("#progression-gains").textContent =
    agent.nex === 0 ? "Sobrevivente · NEX 0% · Estágio 1" :
    `Por nível após 5% · +${classType.lifeGain} PV + VIG · +${classType.effortGain} PE + PRE · +${classType.sanityGain} SAN`;
  const table = document.querySelector("#sheet-progression tbody");
  table.replaceChildren();
  for (const { nex, feature } of levels) {
    const row = table.insertRow();
    const current = nex === agent.nex;
    const level = textNode(row, "th", nex + "%");
    level.scope = "row";
    if (current) level.setAttribute("aria-current", "step");
    textNode(row, "td", feature);
  }

  renderAttributeDiagram();
  if (!nexSelect.options.length) {
    for (const { nex } of levels) nexSelect.add(new Option(nex + "%", nex));
  }
  nexSelect.value = agent.nex;
  document.querySelector("#nex").textContent = agent.nex + "%";
  document.querySelector("#pe-limit").textContent = calculated.effortLimit;
  document.querySelector("#speed").textContent = calculated.speed + " m";
}

const draftAttributes = {};
const attributeDialog = document.querySelector("#attribute-dialog");
const attributeEditor = setupAttributeControls(
  document.querySelector("#attribute-inputs"), draftAttributes,
  (values, name, delta) => values[name] + delta >= 0 && (delta < 0 || values[name] < (freeMode() ? 99 : 5)),
  () => {
    const expected = (agent.nex === 0 ? 8 : 9) + [20, 50, 80, 95].filter((level) => agent.nex >= level).length;
    const used = Object.values(draftAttributes).reduce((sum, value) => sum + value, 0);
    document.querySelector("#attribute-hint").textContent = `${used} pontos · ${expected} previstos no NEX ${agent.nex}%`;
  },
  document.querySelector("#attribute-status"),
);
document.querySelector("#edit-attributes").onclick = () => {
  for (const name of attributeNames) draftAttributes[name] = agent.attributes?.[name] ?? 1;
  attributeEditor.activateScore(null);
  attributeEditor.refreshScores();
  attributeDialog.showModal();
};
attributeDialog.onclick = (event) => {
  if (event.target === attributeDialog) attributeDialog.close();
};
attrForm.onsubmit = async (event) => {
  event.preventDefault();
  if (await changeStats({ attributes: { ...draftAttributes } }, attrForm)) attributeDialog.close();
};
nexSelect.onchange = async () => {
  const nex = Number(nexSelect.value);
  nexSelect.disabled = true;
  const pendingNex = manualProgress() ? [] : pendingLevels(agent, nex);
  const changes = { nex, pendingNex };
  const gains = trackGains(agent, agent.nex, nex);
  if (gains.length) changes.addedAbilities = [...agent.addedAbilities, ...gains];
  if (!await changeStats(changes, document.querySelector("#nex-message"))) nexSelect.value = agent.nex;
  else showProgressNotice();
  nexSelect.disabled = false;
};
document.querySelector("#equip").onclick = () => {
  openSheetArea(2, 3);
  document.querySelector("#inventory h2").focus({ preventScroll: true });
};
document.querySelector("#combat-inventory").onclick = () => document.querySelector("#equip").click();
const proficiencyBoxes = armorForm.querySelectorAll("input[type=checkbox]");
const typedResistanceFields = new Map();
const typedResistancePanel = document.querySelector("#typed-resistances");
for (const type of resistanceTypes) {
  const label = document.createElement("label");
  label.textContent = type;
  label.className = "field";
  const input = document.createElement("input");
  input.type = "number";
  input.min = "0";
  input.max = String(Number.MAX_SAFE_INTEGER);
  input.step = "1";
  label.append(input);
  typedResistancePanel.append(label);
  typedResistanceFields.set(type, input);
}
document.querySelector("#edit-equipment-notes").onclick = () => {
  for (const box of proficiencyBoxes) box.checked = agent.extraProficiencies?.includes(box.value) || false;
  armorForm.elements.resistances.value = agent.resistances || "";
  for (const [type, input] of typedResistanceFields) input.value = agent.damageResistance?.[type] || "";
  armorForm.elements.proficiencies.value = agent.proficiencies || "";
  armorForm.closest("dialog").showModal();
};
armorForm.onsubmit = (event) => {
  event.preventDefault();
  const damageResistance = Object.fromEntries([...typedResistanceFields]
    .map(([type, input]) => [type, input.valueAsNumber])
    .filter(([, value]) => Number.isSafeInteger(value) && value > 0));
  const changes = {
    damageResistance,
    extraProficiencies: [...proficiencyBoxes].filter(box => box.checked).map(box => box.value),
    resistances: armorForm.elements.resistances.value.trim(),
    proficiencies: armorForm.elements.proficiencies.value.trim(),
  };
  if (saveChanges(changes)) {
    showDefense();
    renderSkills();
    showInventory();
    armorForm.closest("dialog").close();
  }
};
