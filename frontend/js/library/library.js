const state = {
  agents: loadAgents(),
  filter: "Todas",
  query: "",
  view: localStorage.getItem("cinco:view") === "list" ? "list" : "grid",
};

const agentsContainer = document.querySelector("#agents");
const emptyState = document.querySelector("#empty-state");
const search = document.querySelector("#search");
const filters = document.querySelectorAll("[data-filter]");
const viewButtons = document.querySelectorAll("[data-view]");
const mobileMenu = document.querySelector("#mobile-menu");
const toast = document.querySelector("#toast");
const sidebarToggle = document.querySelector("#sidebar-toggle");
const cardMenu = document.querySelector("#card-menu");
const deleteDialog = document.querySelector("#delete-dialog");
const shareDialog = document.querySelector("#share-dialog");
const shareSummary = document.querySelector("#share-summary");
const shareNote = document.querySelector("#share-note");
let menuTrigger = null;
let menuScrollY = 0;

function setSidebarCollapsed(collapsed) {
  document.body.classList.toggle("sidebar-collapsed", collapsed);
  sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
  sidebarToggle.title = collapsed ? "Expandir menu" : "Recolher menu";
  sidebarToggle.setAttribute("aria-label", sidebarToggle.title);
  sidebarToggle.innerHTML = icon(collapsed ? "panel-left-open" : "panel-left-close");
}

function loadAgents() {
  try {
    return readAgents();
  } catch {
    return [];
  }
}

function getVisibleAgents() {
  const query = normalized(state.query.trim());
  return state.agents.filter((agent) => {
    const matchesClass = state.filter === "Todas" || agent.className === state.filter;
    const haystack = normalized(`${agent.name} ${agent.className} ${originFor(agent)} ${agent.nex}`);
    return matchesClass && haystack.includes(query);
  }).sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
}

function createCard(agent) {
  const card = document.createElement("article");
  card.className = "agent-card";
  card.dataset.agentId = agent.id;
  if (["Sangue", "Morte", "Conhecimento", "Energia"].includes(agent.affinity)) card.dataset.affinity = agent.affinity;
  const photo = document.createElement("span");
  photo.className = "agent-photo";
  if (appendPortrait(photo, agent)) {
    card.append(photo);
  } else {
    card.classList.add("no-photo");
  }

  const info = document.createElement("a");
  info.href = `pages/${agentUrl(agent.id)}`;
  info.className = "agent-info";
  info.title = agent.name;
  info.innerHTML = `
    <span class="agent-name"></span>
    <span class="agent-class"></span>
    <span class="nex">NEX <span class="nex-value"></span></span>`;
  const date = new Date(agent.createdAt ?? NaN);
  if (Number.isFinite(date.getTime())) {
    const time = document.createElement("time");
    time.className = "agent-created";
    time.dateTime = date.toISOString();
    time.textContent = "Criada em " + new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(date);
    info.append(time);
  }
  info.querySelector(".agent-name").textContent = agent.name;
  info.querySelector(".agent-class").textContent = [agent.className, originFor(agent)].filter(Boolean).join(" · ");
  info.querySelector(".nex-value").textContent = `${agent.nex}%`;
  card.append(info);
  if (agent.pinned) {
    info.querySelector(".nex").insertAdjacentHTML("beforeend", `<span class="pin" aria-label="Fixada" role="img">${icon("pin")}</span>`);
  }
  const trigger = document.createElement("button");
  trigger.className = "icon-button card-options";
  trigger.setAttribute("aria-label", `Opções de ${agent.name}`);
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-controls", "card-menu");
  trigger.setAttribute("aria-expanded", "false");
  trigger.innerHTML = icon("ellipsis");
  trigger.addEventListener("click", () => toggleCardMenu(trigger, agent));
  card.append(trigger);
  return card;
}

function renderAgents() {
  closeCardMenu();
  const visible = getVisibleAgents();
  agentsContainer.replaceChildren(...visible.map(createCard));
  emptyState.hidden = visible.length !== 0;
  agentsContainer.hidden = visible.length === 0;
  const empty = state.agents.length === 0;
  emptyState.querySelector("h2").textContent = empty ? "Nenhuma ficha ainda" : "Nenhuma ficha encontrada";
  emptyState.querySelector("p").textContent = empty ? "Use “Nova ficha” para criar seu primeiro agente." : "Tente outro nome ou altere o filtro de classe.";
  document.querySelector("#clear-filters").hidden = empty;
}

function renderPinned() {
  const pinned = state.agents.filter((agent) => agent.pinned);
  document.querySelectorAll(".pinned-list").forEach((list) => {
    list.parentElement.hidden = false;
    if (!pinned.length) {
      const empty = document.createElement("p");
      empty.className = "pinned-empty";
      empty.textContent = "Nenhuma ficha fixada";
      list.replaceChildren(empty);
      return;
    }
    list.replaceChildren(...pinned.map((agent) => {
      const button = document.createElement("button");
      button.className = "nav-item";
      button.title = button.dataset.searchAgent = agent.name;
      const avatar = document.createElement("span");
      avatar.className = "mini-avatar";
      avatar.setAttribute("aria-hidden", "true");
      if (!appendPortrait(avatar, agent)) {
        avatar.textContent = agent.name.slice(0, 1).toUpperCase();
      }
      const name = document.createElement("span");
      name.textContent = agent.name;
      button.append(avatar, name);
      button.addEventListener("click", () => {
        if (mobileMenu.open) mobileMenu.close();
        resetFilters(agent.name);
        focusCard(agent.id, ".agent-info");
      });
      return button;
    }));
  });
}

function focusCard(id, selector = ".card-options") {
  const card = [...agentsContainer.children].find((item) => item.dataset.agentId === String(id));
  const target = card?.querySelector(selector) || (state.agents.length ? search : document.querySelector("#new-agent"));
  target.focus();
}

function saveAgents(agents) {
  writeAgents(agents);
  state.agents = agents;
  renderPinned();
}

function updateLibrary(agents, focusId, message) {
  try {
    saveAgents(agents);
  } catch {
    showToast("Não foi possível salvar a alteração. Verifique o espaço disponível no navegador.");
    return;
  }
  renderAgents();
  focusCard(focusId);
  showToast(message);
}

function duplicateAgent(agent) {
  const names = new Set(state.agents.map((item) => item.name));
  let name = `${agent.name} (cópia)`;
  for (let i = 2; names.has(name); i++) name = `${agent.name} (cópia ${i})`;
  const copy = {
    ...agent, id: newAgentId(), createdAt: new Date().toISOString(), name, pinned: false,
    origin: originFor(agent),
  };
  const agents = [...state.agents];
  agents.splice(agents.indexOf(agent) + 1, 0, copy);
  updateLibrary(agents, copy.id, "Ficha duplicada");
}

function confirmDelete(agent) {
  document.querySelector("#delete-message").textContent =
    `A ficha de ${agent.name} será removida deste navegador. Essa ação não pode ser desfeita.`;
  document.querySelector("#confirm-delete").onclick = () => {
    deleteDialog.close();
    const visible = getVisibleAgents();
    const index = visible.indexOf(agent);
    const next = visible[index + 1] ?? visible[index - 1];
    updateLibrary(state.agents.filter((item) => item !== agent), next?.id, "Ficha excluída");
  };
  deleteDialog.showModal();
}

function openShare(agent) {
  const details = [agent.className, originFor(agent)].filter(Boolean).join(" · ");
  shareSummary.textContent = `${agent.name}\n${details}\nNEX ${agent.nex}%`;
  shareNote.textContent = agent.photo ? "O arquivo JSON inclui o retrato. O resumo contém apenas texto." : "";
  const nativeShare = document.querySelector("#native-share");
  nativeShare.hidden = typeof navigator.share !== "function";
  nativeShare.onclick = async () => {
    try {
      await navigator.share({ title: `Ficha de ${agent.name}`, text: shareSummary.textContent });
      shareDialog.close();
    } catch (error) {
      if (error.name !== "AbortError") shareNote.textContent = "Não foi possível compartilhar. Tente copiar o resumo.";
    }
  };
  document.querySelector("#download-agent").onclick = () => exportAgent(agent);
  shareDialog.showModal();
}

document.querySelector("#copy-summary").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(shareSummary.textContent);
    shareDialog.close();
    showToast("Resumo copiado");
  } catch {
    window.getSelection().selectAllChildren(shareSummary);
    shareNote.textContent = "O navegador bloqueou a cópia automática. Copie o texto selecionado.";
  }
});

function closeCardMenu(restoreFocus = false) {
  if (!menuTrigger) return;
  const trigger = menuTrigger;
  menuTrigger = null;
  cardMenu.hidden = true;
  trigger.setAttribute("aria-expanded", "false");
  if (restoreFocus) trigger.focus({ preventScroll: true });
}

function toggleCardMenu(trigger, agent) {
  if (menuTrigger === trigger) return closeCardMenu(true);
  closeCardMenu();
  menuTrigger = trigger;
  menuScrollY = window.scrollY;
  trigger.setAttribute("aria-expanded", "true");
  cardMenu.setAttribute("aria-label", `Opções de ${agent.name}`);
  cardMenu.querySelector('[data-action="pin"]').innerHTML = agent.pinned
    ? `${icon("pin-off")}Desafixar` : `${icon("pin")}Fixar`;
  cardMenu.hidden = false;
  const rect = trigger.getBoundingClientRect();
  const bottom = innerHeight - document.querySelector(".bottom-nav").offsetHeight - 8;
  const height = cardMenu.offsetHeight;
  const top = rect.bottom + height <= bottom ? rect.bottom : rect.top - height;
  cardMenu.style.top = `${Math.max(8, Math.min(top, bottom - height))}px`;
  cardMenu.style.left = `${Math.max(8, Math.min(rect.right, innerWidth - 8) - cardMenu.offsetWidth)}px`;
  cardMenu.querySelector("button").focus({ preventScroll: true });
  cardMenu.onclick = (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (!action) return;
    closeCardMenu(true);
    if (action === "export") exportAgent(agent);
    if (action === "share") openShare(agent);
    if (action === "duplicate") duplicateAgent(agent);
    if (action === "delete") confirmDelete(agent);
    if (action === "pin") {
      const agents = state.agents.map((item) => item === agent ? { ...item, pinned: !agent.pinned } : item);
      updateLibrary(agents, agent.id, agent.pinned ? "Ficha desafixada" : "Ficha fixada");
    }
  };
}

cardMenu.addEventListener("keydown", (event) => {
  if (event.key === "Escape" || event.key === "Tab") return closeCardMenu(true);
  const items = [...cardMenu.querySelectorAll("button")];
  const index = items.indexOf(document.activeElement);
  const next = { ArrowDown: (index + 1) % items.length, ArrowUp: (index + items.length - 1) % items.length,
    Home: 0, End: items.length - 1 }[event.key];
  if (next !== undefined) {
    event.preventDefault();
    items[next].focus();
  }
});

function dismissOutsideMenu(event) {
  if (menuTrigger && !cardMenu.contains(event.target) && !menuTrigger.contains(event.target)) closeCardMenu();
}
document.addEventListener("pointerdown", dismissOutsideMenu);
document.addEventListener("focusin", dismissOutsideMenu);
window.addEventListener("resize", () => closeCardMenu());
window.addEventListener("scroll", () => {
  // O navegador pode entregar o último evento de rolagem depois do toque no card.
  if (menuTrigger && window.scrollY !== menuScrollY) closeCardMenu();
}, { passive: true });

function selectSegment(buttons, key, value) {
  const group = buttons[0].parentElement;
  const animate = group.querySelector('[aria-pressed="true"]') !== null;
  buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset[key] === value)));
  positionPill(group, animate);
}

function setFilter(value) {
  const changed = state.filter !== value;
  state.filter = value;
  selectSegment(filters, "filter", value);
  renderAgents();
  if (changed) revealSection(agentsContainer.hidden ? emptyState : agentsContainer);
}

function setView(value) {
  closeCardMenu();
  if (state.view !== value) revealSection(agentsContainer);
  state.view = value;
  agentsContainer.classList.toggle("is-list", value === "list");
  selectSegment(viewButtons, "view", value);
}

function resetFilters(query = "") {
  search.value = state.query = query;
  setFilter("Todas");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

search.addEventListener("input", () => {
  state.query = search.value;
  renderAgents();
});
filters.forEach((button) => button.addEventListener("click", () => setFilter(button.dataset.filter)));
viewButtons.forEach((button) => button.addEventListener("click", () => {
  setView(button.dataset.view);
  localStorage.setItem("cinco:view", state.view);
}));
sidebarToggle.addEventListener("click", () => {
  const collapsed = !document.body.classList.contains("sidebar-collapsed");
  setSidebarCollapsed(collapsed);
  localStorage.setItem("cinco:sidebar-collapsed", String(collapsed));
});
document.querySelector("#clear-filters").addEventListener("click", () => {
  resetFilters();
  search.focus();
});

const openMenu = document.querySelector("#open-menu");
openMenu.setAttribute("aria-expanded", "false");
openMenu.onclick = () => {
  mobileMenu.showModal();
  openMenu.setAttribute("aria-expanded", "true");
};
mobileMenu.addEventListener("close", () => openMenu.setAttribute("aria-expanded", "false"));
document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});
document.querySelectorAll("[data-preview]").forEach((button) => {
  button.addEventListener("click", () => {
    if (mobileMenu.open) mobileMenu.close();
    showToast(`${button.title === "Giovanni" ? "Perfil" : button.textContent.trim()} em breve`);
  });
});

const accountSettings = document.querySelector("#account-settings");
const accountForm = accountSettings.querySelector("form");
const accountVolume = accountForm.elements.rollVolume;
const accountSettingsError = accountForm.querySelector(".save-error");
accountVolume.oninput = () => { accountForm.querySelector("output").value = accountVolume.value + "%"; };
for (const button of document.querySelectorAll("[data-account-settings]")) {
  button.onclick = () => {
    if (mobileMenu.open) mobileMenu.close();
    accountVolume.value = preference("rollVolume");
    accountVolume.oninput();
    for (const input of accountForm.querySelectorAll('input[type="checkbox"]')) input.checked = preference(input.name);
    accountSettingsError.hidden = true;
    accountSettings.showModal();
  };
}
accountForm.onsubmit = event => {
  event.preventDefault();
  const settings = {rollVolume:accountVolume.valueAsNumber};
  for (const input of accountForm.querySelectorAll('input[type="checkbox"]')) settings[input.name] = input.checked;
  try {
    localStorage.setItem(accountPreferencesKey, JSON.stringify(settings));
    accountSettings.close();
    showToast("Preferências da conta salvas.");
  } catch {
    accountSettingsError.hidden = false;
  }
};

if (!/Mac|iPhone|iPad/.test(navigator.platform)) document.querySelector("kbd").textContent = "Ctrl K";
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && !document.querySelector("dialog[open]")) {
    event.preventDefault();
    search.focus();
  }
});

setSidebarCollapsed(localStorage.getItem("cinco:sidebar-collapsed") === "true");
setView(state.view);
document.querySelectorAll(".segments").forEach((group) => {
  const buttons = [...group.querySelectorAll("button")];
  const observer = new ResizeObserver(() => positionPill(group));
  buttons.forEach((button) => observer.observe(button));
  positionPill(group);
  group.addEventListener("keydown", (event) => {
    const index = buttons.indexOf(event.target);
    if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    const next = {
      ArrowLeft: (index + buttons.length - 1) % buttons.length,
      ArrowRight: (index + 1) % buttons.length,
      Home: 0,
      End: buttons.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    buttons[next].focus({ preventScroll: true });
    buttons[next].click();
  });
});
renderPinned();
renderAgents();

function refreshLibrary() {
  const agents = loadAgents();
  if (JSON.stringify(agents) === JSON.stringify(state.agents)) return;
  closeCardMenu();
  state.agents = agents;
  renderPinned();
  renderAgents();
}

window.addEventListener("pageshow", refreshLibrary);
window.addEventListener("focus", refreshLibrary);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshLibrary();
});
window.addEventListener("storage", (event) => {
  if (event.key === agentsKey) {
    deleteDialog.close();
    shareDialog.close();
    refreshLibrary();
  }
});

const transferDialog = document.querySelector("#transfer-dialog");
const importFile = document.querySelector("#import-file");
const importPreview = document.querySelector("#import-preview");
const confirmImport = document.querySelector("#confirm-import");
const exportAll = document.querySelector("#export-all");
let pendingImport = [];

document.querySelector("#transfer").onclick = () => {
  pendingImport = [];
  importFile.value = "";
  importPreview.textContent = "";
  confirmImport.disabled = true;
  exportAll.hidden = !state.agents.length;
  transferDialog.showModal();
};

exportAll.onclick = () => {
  try {
    const agents = readAgents().map(exportedAgent);
    if (!agents.length) throw new Error();
    downloadJSON({format:"cinco-library", version:1, agents}, "cinco-fichas-" + new Date().toISOString().slice(0,10));
  } catch {
    importPreview.textContent = "Não foi possível ler as fichas neste navegador.";
  }
};

importFile.onchange = async () => {
  const file = importFile.files[0];
  pendingImport = [];
  confirmImport.disabled = true;
  importPreview.textContent = "";
  if (!file) return;
  try {
    if (file.size > 15 * 1024 * 1024) throw new Error("Arquivo maior que 15 MB. Importe as fichas separadamente.");
    const agents = importJSON(await file.text());
    if (importFile.files[0] !== file) return;
    pendingImport = agents;
    const first = agents[0];
    importPreview.textContent = agents.length === 1
      ? first.name + " · " + first.className + " · NEX " + first.nex + "%"
      : agents.length + " fichas · " + agents.map(a => a.name).join(", ");
    confirmImport.disabled = false;
  } catch (error) {
    if (importFile.files[0] !== file) return;
    importPreview.textContent = error instanceof SyntaxError ? "JSON inválido. Confira se o arquivo está completo." : error.message;
  }
};

confirmImport.onclick = () => {
  if (!pendingImport.length || !transferDialog.open) return;
  confirmImport.disabled = true;
  try {
    const existing = readAgents();
    const copies = importCopies(pendingImport, existing);
    saveAgents([...copies, ...existing]);
    pendingImport = [];
    transferDialog.close();
    resetFilters();
    focusCard(copies[0].id, ".agent-info");
    showToast(copies.length === 1 ? "Ficha importada" : copies.length + " fichas importadas");
  } catch {
    importPreview.textContent = "Não foi possível importar. Confira o espaço e o acesso ao armazenamento do navegador.";
    confirmImport.disabled = false;
  }
};

agentHistory.error = showToast;
agentHistory.listener = () => message => {
  refreshLibrary();
  showToast(message);
};

const welcome = document.querySelector("#welcome");
const enteredKey = "cinco:entered";
function syncWelcome() {
  welcome.hidden = location.hash !== "#inicio" &&
    (state.agents.length > 0 || !!location.hash || localStorage.getItem(enteredKey) === "true");
  window.dispatchEvent(new Event("resize"));
}
syncWelcome();
window.addEventListener("hashchange", syncWelcome);
function enterLibrary() {
  localStorage.setItem(enteredKey, "true");
  if (location.hash !== "#fichas") history.pushState(null, "", "#fichas");
  welcome.hidden = true;
  document.querySelector("#fichas").focus();
  window.dispatchEvent(new Event("resize"));
}
document.querySelector("#enter-library").onclick = enterLibrary;
welcome.querySelector("a").onclick = () => localStorage.setItem(enteredKey, "true");
for (const control of document.querySelectorAll("[data-import]")) {
  control.onclick = () => {
    if (mobileMenu.open) mobileMenu.close();
    if (!welcome.hidden) enterLibrary();
    document.querySelector("#transfer").click();
  };
}
function openLibraryShortcut() {
  const actions = {
    "#importar": "#transfer",
    "#ajustes": ".sidebar [data-account-settings]",
    "#perfil": ".sidebar .profile",
  };
  const target = actions[location.hash];
  if (!target) return;
  history.replaceState(null, "", "#fichas");
  syncWelcome();
  document.querySelector(target).click();
}
window.addEventListener("pageshow", () => {
  syncWelcome();
  openLibraryShortcut();
});
window.addEventListener("hashchange", openLibraryShortcut);
