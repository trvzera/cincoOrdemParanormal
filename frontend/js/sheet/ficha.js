const sheetId = new URLSearchParams(location.search).get("id");
const sheetError = document.querySelector("#record-error");
const statusLine = document.querySelector("#sheet-status");
const recordTabs = document.querySelector("#record-tabs");
const recordPanels = document.querySelector("#record-panels");
let agent;
let calculated;

function textNode(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function notifyError(message) {
  sheetError.textContent = message;
  sheetError.hidden = false;
}

function saveChanges(changes, message = "") {
  try {
    const agents = readAgents();
    const current = agents.find((item) => item.id === agent.id);
    if (!current) throw new Error("Ficha removida");
    // Adicionar ou excluir Transcender precisa alterar o máximo e o saldo na mesma gravação.
    if (calculated && changes.addedAbilities && !changes.resources) {
      const delta = transcendenceCost(agent) - transcendenceCost({ ...agent, ...changes });
      if (delta) {
        changes.resources = { ...calculated.resources, SAN: calculated.resources.SAN + delta };
        changes.current = adjustResources(calculated.resources, agent.current, changes.resources);
      }
    }
    Object.assign(current, changes);
    writeAgents(agents);
    Object.assign(agent, changes);
    if (calculated && changes.addedAbilities && changes.resources) {
      calculated.resources = changes.resources;
      showResources();
      showDefense();
    }
    if (calculated && changes.addedAbilities) {
      const stats = localSheetStats({ ...agent, ...capacityOptions(agent), origin: agent.homebrew ? "" : agent.origin,
        load: loadOf(agent.inventory, agent), unrestricted: true });
      for (const key of ["capacity", "defense", "speed", "overloaded"]) calculated[key] = stats[key];
      showDefense();
      renderSkills();
      showInventory();
    }
    sheetError.hidden = true;
    statusLine.textContent = message;
    return true;
  } catch {
    notifyError("Não foi possível salvar. Confira se a ficha ainda existe e se há espaço no navegador.");
    return false;
  }
}

function selectSection(index) {
  const changed = recordPanels.children[index].hidden;
  Array.from(recordTabs.children).forEach((button, i) => {
    button.setAttribute("aria-pressed", String(i === index));
    recordPanels.children[i].hidden = i !== index;
  });
  statusLine.textContent = "";
  positionPill(recordTabs, true);
  syncMobileNav();
  if (changed) revealSection(recordPanels.children[index]);
}
Array.from(recordTabs.children).forEach((button, i) => {
  button.addEventListener("click", () => {
    if (phoneLayout.matches) openSheetArea(2, i);
    else selectSection(i);
  });
});
enableSegmentKeys(recordTabs);
new ResizeObserver(() => positionPill(recordTabs)).observe(recordTabs);

function updateTraining() {
  renderSkills();
  showPowerChoices();
  showInventoryLimits();
  if (calculated) showCombat();
  renderLearnedAbilities();
  showDefense();
}

let calculating = false;

function refreshStats() {
  document.querySelector("#record-attributes").hidden = false;
  renderAttributes();
  showResources();
  showDefense();
  showInventory();
  renderSkills();
  document.querySelector("#add-item").disabled = false;
  document.querySelector("#edit-nex").disabled = false;
  document.querySelector("#equip").disabled = false;
}

async function changeStats(changes, form) {
  if (calculating) return false;
  calculating = true;
  const submit = form.querySelector("button.primary-button");
  if (submit) submit.disabled = true;
  let error = form.querySelector(".save-error");
  if (!error) {
    error = textNode(form, "p", "");
    error.className = "save-error";
    error.setAttribute("role", "alert");
  }
  error.hidden = true;
  try {
    const draft = { ...agent, ...changes };
    const load = loadOf(draft.inventory, draft);
    const capacity = loadCapacity({ ...draft, ...capacityOptions(draft) });
    // Ao reativar as regras, permita reduzir o excesso em várias etapas.
    const excess = load + equippedLoad(draft) - 2 * capacity;
    const previousExcess = calculated ? loadOf(agent.inventory, agent) + equippedLoad(agent) - 2 * calculated.capacity : 0;
    if (!freeMode() && excess > Math.max(0, previousExcess)) {
      error.textContent = `A carga com os equipamentos ultrapassa o limite de ${capacity * 2} espaços.`;
      error.hidden = false;
      return false;
    }
    const stats = await calculateSheet(draft, load, "sheet");
    if (changes.nex || changes.attributes || changes.inventory) {
      const previous = calculated?.resources || agent.resources || stats.resources;
      changes.current = adjustResources(previous, agent.current, stats.resources);
      changes.resources = stats.resources;
    }
    if (!saveChanges(changes)) {
      error.textContent = sheetError.textContent;
      error.hidden = false;
      return false;
    }
    calculated = stats;
    if (changes.nex || changes.attributes) updateTraining();
    refreshStats();
    if (changes.nex || changes.attributes || changes.inventory) renderLearnedRituals();
    return true;
  } catch {
    error.textContent = "Não foi possível calcular a alteração. Confira a conexão com o servidor e os dados da ficha.";
    error.hidden = false;
    return false;
  } finally {
    calculating = false;
    if (submit) submit.disabled = false;
  }
}

async function displayAgent() {
  try {
    agent = readAgents().find((item) => String(item.id) === sheetId);
  } catch {
    document.querySelector("h1").textContent = "Não foi possível ler a biblioteca";
    return;
  }
  if (!agent) {
    if (sheetId) {
      document.querySelector("h1").textContent = "Ficha não encontrada";
      document.querySelector(".lead").textContent = "Confira se você abriu a biblioteca no mesmo navegador e endereço.";
    }
    return;
  }
  document.title = agent.name + " — CINCO";
  document.querySelector("h1").textContent = agent.name;
  document.querySelector(".lead").textContent = [agent.className, originFor(agent)].filter(Boolean).join(" · ");
  showPortrait();
  document.querySelector("#agent-sheet").hidden = false;
  agent.inventory = restoreInventory(agent);
  selectSection(0);
  setColumn(0);
  const openInitialSetup = setupInitialChoices();
  updateTraining();
  renderLearnedRituals();
  const createdAt = document.querySelector("#created-at");
  const date = new Date(agent.createdAt ?? NaN);
  if (Number.isFinite(date.getTime())) {
    createdAt.dateTime = date.toISOString();
    createdAt.textContent = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(date);
    createdAt.parentElement.hidden = false;
  }
  const profile = document.querySelector("#profile-editor");
  for (const field of profile.querySelectorAll("textarea")) field.value = agent[field.name] || "";
  profile.onsubmit = (event) => {
    event.preventDefault();
    saveChanges(Object.fromEntries(new FormData(profile)), "Perfil salvo.");
  };
  if (agent.homebrew?.description) textNode(document.querySelector("#profile"), "p", agent.homebrew.description);
  document.querySelector("#add-item").disabled = true;
  document.querySelector("#edit-nex").disabled = true;
  document.querySelector("#equip").disabled = true;
  if (!agent.attributes) {
    document.querySelector("#record-attributes").hidden = true;
    return notifyError("Esta ficha ainda não tem atributos. Use o lápis para informá-los.");
  }
  try {
    calculated = await calculateSheet(agent, loadOf(agent.inventory, agent), "sheet");
    refreshStats();
  } catch {
    notifyError("Não foi possível recalcular a ficha. Os dados salvos foram mantidos.");
  }
  showProgressNotice();
  if (agent.initialSetupPending && !manualProgress()) openInitialSetup?.();
}

const sheetNav = document.querySelector("#sheet-nav");
const mobileColumns = document.querySelector("#mobile-columns");
const columnButtons = [...mobileColumns.children].slice(0, 3);
const phoneLayout = matchMedia("(max-width: 760px)");
const inventoryButton = document.querySelector("#mobile-inventory");
const profileButton = document.querySelector("#mobile-profile");
let activeColumn = 0;

function syncMobileNav() {
  const section = [...recordPanels.children].findIndex(panel => !panel.hidden);
  const inCombat = section >= 0 && section <= 2;
  sheetNav.toggleAttribute("data-combat", activeColumn === 2 && inCombat);
  columnButtons.forEach((button, index) => {
    button.setAttribute("aria-pressed", String(index === activeColumn && (
      index !== 2 || !phoneLayout.matches || inCombat
    )));
  });
  inventoryButton.setAttribute("aria-pressed", String(activeColumn === 2 && section === 3));
  profileButton.setAttribute("aria-pressed", String(activeColumn === 2 && section === 4));
  if (!phoneLayout.matches) positionPill(mobileColumns, true);
}

function setColumn(index) {
  const column = document.querySelectorAll(".column")[index];
  const changed = activeColumn !== index;
  activeColumn = index;
  document.querySelectorAll(".column").forEach((panel, i) => panel.classList.toggle("active-column", i === index));
  if (changed && mobileColumns.clientWidth) revealSection(column);
  syncMobileNav();
}

function openSheetArea(column, section) {
  if (section !== undefined) selectSection(section);
  setColumn(column);
  const panel = column === 2 && section !== undefined ? recordPanels.children[section] : document.querySelectorAll(".column")[column];
  panel.closest(".column").scrollTop = 0;
  if (column === 1) document.querySelector("#skill-scroll").scrollTop = 0;
  if (phoneLayout.matches) {
    // Com texto ampliado ou nomes longos, deixe o início da nova área acima da barra fixa.
    const start = panel.closest(".column").getBoundingClientRect().top + window.scrollY;
    const available = sheetNav.getBoundingClientRect().top;
    window.scrollTo(0, Math.max(0, start - Math.max(0, available - 160)));
  }
}

columnButtons.forEach((button, i) => {
  button.onclick = () => openSheetArea(i, i === 2 && phoneLayout.matches ? 0 : undefined);
});
inventoryButton.onclick = () => openSheetArea(2, 3);
profileButton.onclick = () => openSheetArea(2, 4);

function setSheetNavigationLayout() {
  if (phoneLayout.matches) sheetNav.append(recordTabs);
  else recordPanels.before(recordTabs);
  recordTabs.setAttribute("aria-label", phoneLayout.matches ? "Seções de combate" : "Seções da ficha");
  syncMobileNav();
}
phoneLayout.addEventListener("change", setSheetNavigationLayout);
setSheetNavigationLayout();
enableSegmentKeys(mobileColumns);
new ResizeObserver(() => syncMobileNav()).observe(mobileColumns);
new ResizeObserver(() => {
  document.documentElement.style.setProperty("--sheet-nav-height", sheetNav.offsetHeight + "px");
}).observe(sheetNav);

document.querySelectorAll("[data-dismiss]").forEach((button) => {
  const dialog = button.closest("dialog");
  button.onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    const error = dialog.querySelector(".save-error");
    if (error) error.hidden = true;
  });
});
displayAgent();
