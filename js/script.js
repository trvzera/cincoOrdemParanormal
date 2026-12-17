const defaultAgents = [
  { id: 1, name: "Lia Costa", className: "Especialista", origin: "Artista", nex: 35, portrait: "portrait-lia", pinned: true },
  { id: 2, name: "Dante Reis", className: "Combatente", origin: "Militar", nex: 60, portrait: "portrait-dante", pinned: true },
  { id: 3, name: "Íris Lima", className: "Ocultista", origin: "Vítima", nex: 45, portrait: "portrait-iris" },
  { id: 4, name: "Noah Cruz", className: "Especialista", origin: "T.I.", nex: 70, portrait: "portrait-noah" },
  { id: 5, name: "Caio Dias", className: "Ocultista", origin: "Acadêmico", nex: 40, portrait: "portrait-caio" },
  { id: 6, name: "Eva Melo", className: "Combatente", origin: "Policial", nex: 55, portrait: "portrait-eva" },
  { id: 7, name: "Ana Rosa", className: "Combatente", origin: "Atleta", nex: 50, portrait: "portrait-ana" },
  { id: 8, name: "Ravi Luz", className: "Especialista", origin: "Chef", nex: 65, portrait: "portrait-ravi" },
  { id: 9, name: "Maya Vaz", className: "Ocultista", origin: "Religiosa", nex: 40, portrait: "portrait-maya" },
];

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
const modal = document.querySelector("#agent-modal");
const form = document.querySelector("#agent-form");
const fileLabel = document.querySelector("#file-label");
const formError = document.querySelector("#form-error");
const mobileMenu = document.querySelector("#mobile-menu");
const toast = document.querySelector("#toast");
const sidebarToggle = document.querySelector("#sidebar-toggle");
const cardMenu = document.querySelector("#card-menu");
const deleteDialog = document.querySelector("#delete-dialog");
const shareDialog = document.querySelector("#share-dialog");
const shareSummary = document.querySelector("#share-summary");
const shareNote = document.querySelector("#share-note");
let menuTrigger = null;

function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
}

document.querySelectorAll("[data-icon]").forEach((element) => {
  element.outerHTML = icon(element.dataset.icon);
});

function setSidebarCollapsed(collapsed) {
  document.body.classList.toggle("sidebar-collapsed", collapsed);
  sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
  sidebarToggle.title = collapsed ? "Expandir menu" : "Recolher menu";
  sidebarToggle.setAttribute("aria-label", sidebarToggle.title);
  sidebarToggle.innerHTML = icon(collapsed ? "panel-left-open" : "panel-left-close");
}

function loadAgents() {
  try {
    const saved = JSON.parse(localStorage.getItem("cinco:agents"));
    return Array.isArray(saved) ? saved : defaultAgents;
  } catch {
    return defaultAgents;
  }
}

function normalized(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function sampleFor(agent) {
  return defaultAgents.find((item) => item.id === agent.id && item.name === agent.name);
}

function originFor(agent) {
  return agent.origin ?? sampleFor(agent)?.origin ?? "";
}

function getVisibleAgents() {
  const query = normalized(state.query.trim());
  return state.agents.filter((agent) => {
    const matchesClass = state.filter === "Todas" || agent.className === state.filter;
    const haystack = normalized(`${agent.name} ${agent.className} ${originFor(agent)} ${agent.nex}`);
    return matchesClass && haystack.includes(query);
  });
}

function createCard(agent) {
  const card = document.createElement("article");
  card.className = "agent-card";
  card.dataset.agentId = agent.id;
  // As fichas de exemplo antigas podem não ter o campo portrait.
  const portrait = agent.portrait || sampleFor(agent)?.portrait;
  if (agent.photo || portrait) {
    const photo = document.createElement("span");
    photo.className = "agent-photo";
    if (agent.photo) {
      const image = document.createElement("img");
      image.alt = "";
      image.src = agent.photo;
      photo.append(image);
    } else {
      photo.classList.add(portrait);
    }
    card.append(photo);
  } else {
    card.classList.add("no-photo");
  }

  const info = document.createElement("button");
  info.className = "agent-info";
  info.title = agent.name;
  info.innerHTML = `
    <span class="agent-name"></span>
    <span class="agent-class"></span>
    <span class="nex">NEX <span class="nex-value"></span></span>`;
  info.querySelector(".agent-name").textContent = agent.name;
  info.querySelector(".agent-class").textContent = [agent.className, originFor(agent)].filter(Boolean).join(" · ");
  info.querySelector(".nex-value").textContent = `${agent.nex}%`;
  card.append(info);
  if (agent.pinned) {
    info.querySelector(".nex").insertAdjacentHTML("beforeend", `<span class="pin" aria-label="Fixada" role="img">${icon("pin")}</span>`);
  }
  info.addEventListener("click", () => showToast(`Ficha de ${agent.name} selecionada`));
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
    list.parentElement.hidden = !pinned.length;
    list.replaceChildren(...pinned.map((agent) => {
      const button = document.createElement("button");
      button.className = "nav-item";
      button.title = button.dataset.searchAgent = agent.name;
      const avatar = document.createElement("span");
      avatar.className = "mini-avatar";
      avatar.setAttribute("aria-hidden", "true");
      const portrait = agent.portrait || sampleFor(agent)?.portrait;
      if (agent.photo) {
        const image = new Image();
        image.alt = "";
        image.src = agent.photo;
        avatar.append(image);
      } else if (portrait) {
        avatar.classList.add(portrait);
      } else {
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
  localStorage.setItem("cinco:agents", JSON.stringify(agents));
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
    ...agent, id: crypto.randomUUID?.() ?? Date.now(), name, pinned: false,
    origin: originFor(agent), portrait: agent.portrait || sampleFor(agent)?.portrait,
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
  document.querySelector("#download-agent").onclick = () => {
    const data = { ...agent, origin: originFor(agent), portrait: agent.portrait || sampleFor(agent)?.portrait };
    const file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = `cinco-${normalized(agent.name).replace(/[^a-z0-9]+/g, "-")}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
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
window.addEventListener("scroll", () => closeCardMenu(), { passive: true });

// Mede a opção no próprio seletor. Só a troca de seleção deve deslizar.
function positionPill(group, animate = false) {
  const active = group.querySelector('[aria-pressed="true"]');
  if (!active) return;
  const rect = active.getBoundingClientRect();
  const x = rect.left - group.getBoundingClientRect().left + group.scrollLeft;
  group.classList.toggle("glide", animate);
  group.style.setProperty("--pill-x", `${x}px`);
  group.style.setProperty("--pill-width", `${rect.width}px`);
  if (x < group.scrollLeft || x + rect.width > group.scrollLeft + group.clientWidth) {
    group.scrollLeft = x - (group.clientWidth - rect.width) / 2;
  }
}

function selectSegment(buttons, key, value) {
  const group = buttons[0].parentElement;
  const animate = group.querySelector('[aria-pressed="true"]') !== null;
  buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset[key] === value)));
  positionPill(group, animate);
}

function setFilter(value) {
  state.filter = value;
  selectSegment(filters, "filter", value);
  renderAgents();
}

function setView(value) {
  closeCardMenu();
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

document.querySelector("#new-agent").addEventListener("click", () => modal.showModal());
document.querySelector("#open-menu").addEventListener("click", () => mobileMenu.showModal());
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

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file?.size) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

form.elements.photo.addEventListener("change", () => {
  fileLabel.textContent = form.elements.photo.files[0]?.name || "Escolher imagem";
});
modal.addEventListener("close", () => {
  form.reset();
  fileLabel.textContent = "Escolher imagem";
  formError.hidden = true;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const agent = {
      id: Date.now(),
      name: data.get("name").trim(),
      className: data.get("class"),
      origin: data.get("origin").trim(),
      nex: Number(data.get("nex")),
      photo: await fileToDataUrl(data.get("photo")),
    };
    if (!modal.open) return;
    saveAgents([agent, ...state.agents]);
    resetFilters();
    modal.close();
    showToast(`Ficha de ${agent.name} criada`);
  } catch {
    formError.textContent = "Não foi possível salvar a ficha. Verifique o espaço disponível ou use uma imagem menor.";
    formError.hidden = false;
  } finally {
    submit.disabled = false;
  }
});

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
