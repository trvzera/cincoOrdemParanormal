const damageDialog = document.querySelector("#damage-dialog");
const damageForm = document.querySelector("#damage-editor");
const damageRows = document.querySelector("#damage-rows");
const addDamage = document.querySelector("#add-damage");
const applyDamage = damageForm.querySelector('button[type="submit"]');
const receivedDamageSummary = document.querySelector("#damage-summary");
const receivedDamageAnnouncement = document.querySelector("#damage-announcement");

function addDamageRow() {
  const row = textNode(damageRows, "fieldset", "");
  row.className = "damage-row";
  textNode(row, "legend", "");
  const fields = textNode(row, "div", "");
  fields.className = "damage-fields";
  const typeLabel = textNode(fields, "label", "Tipo de dano");
  typeLabel.className = "field";
  const select = document.createElement("select");
  select.required = true;
  select.add(new Option("Selecione", ""));
  for (const type of receivedDamageTypes) select.add(new Option(type, type));
  typeLabel.append(select);

  const valueLabel = textNode(fields, "label", "Valor");
  valueLabel.className = "field";
  const value = document.createElement("input");
  value.type = "number";
  value.inputMode = "numeric";
  value.required = true;
  value.min = "1";
  value.step = "1";
  valueLabel.append(value);

  const remove = textNode(fields, "button", "");
  remove.type = "button";
  remove.className = "icon-button";
  remove.innerHTML = icon("trash-2");
  remove.onclick = () => {
    const sibling = row.previousElementSibling || row.nextElementSibling;
    row.remove();
    updateDamagePreview();
    sibling?.querySelector("input").focus();
  };
  textNode(row, "p", "");
  updateDamagePreview();
  return select;
}

function currentLife() {
  return agent.current?.PV ?? calculated.resources.PV;
}

function updateDamagePreview() {
  const rows = [...damageRows.children];
  const resistances = damageResistances(agent, calculated.resources);
  const vulnerabilities = agent.damageVulnerabilities || [];
  const entries = rows.map((row, i) => {
    const number = i + 1;
    row.querySelector("legend").textContent = "Dano " + number;
    const remove = row.querySelector("button");
    remove.hidden = rows.length === 1;
    remove.setAttribute("aria-label", "Remover dano " + number);
    const type = row.querySelector("select").value;
    const value = row.querySelector("input").valueAsNumber;
    const preview = previewReceivedDamage([{ type, value }], resistances, vulnerabilities)?.rows[0];
    row.querySelector("p").textContent = preview
      ? (preview.vulnerable ? "Vulnerabilidade ×2 · " : "") + `Resistência −${preview.reduction} · ${preview.applied} PV de dano`
      : "";
    return { type, value };
  });
  const preview = previewReceivedDamage(entries, resistances, vulnerabilities);
  addDamage.disabled = applyDamage.disabled = !preview;
  const before = currentLife();
  const after = Math.max(0, before - (preview?.final ?? 0));
  const extra = preview?.extra ? `+${preview.extra} por vulnerabilidade · ` : "";
  receivedDamageSummary.textContent = preview
    ? `${preview.raw} de dano · ${extra}${preview.raw + preview.extra - preview.final} absorvido · ${preview.final} aplicado · PV ${before} → ${after}`
    : "Preencha o tipo e o valor de cada dano.";
  return preview;
}

for (const trigger of document.querySelectorAll(".receive-damage")) {
  trigger.onclick = () => {
    if (!calculated) return;
    damageRows.replaceChildren();
    damageForm.querySelector(".save-error").hidden = true;
    const select = addDamageRow();
    damageDialog.showModal();
    select.focus();
  };
}
addDamage.onclick = () => addDamageRow().focus();
damageForm.oninput = updateDamagePreview;
damageForm.onsubmit = event => {
  event.preventDefault();
  if (!damageDialog.open) return;
  const preview = updateDamagePreview();
  if (!preview) return;
  const before = currentLife();
  const after = Math.max(0, before - preview.final);
  const changes = { current: { ...agent.current, PV: after } };
  if (equippedWith(agent,"Sádica")) changes.sadismDamage = (agent.sadismDamage || 0) + preview.final;
  if (after !== before && !saveChanges(changes)) {
    const error = damageForm.querySelector(".save-error");
    error.textContent = sheetError.textContent;
    error.hidden = false;
    return;
  }
  showResources();
  showDefense();
  renderSkills();
  showCombat();
  receivedDamageAnnouncement.textContent = `Dano aplicado. PV ${before} para ${after}.`;
  damageDialog.close();
};
