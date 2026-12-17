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
const classSelect = document.querySelector("#class-select");
const viewButtons = document.querySelectorAll("[data-view]");
const modal = document.querySelector("#agent-modal");
const form = document.querySelector("#agent-form");
const fileLabel = document.querySelector("#file-label");
const formError = document.querySelector("#form-error");
const mobileMenu = document.querySelector("#mobile-menu");
const toast = document.querySelector("#toast");
const sidebarToggle = document.querySelector("#sidebar-toggle");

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
    return Array.isArray(saved) && saved.length ? saved : defaultAgents;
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
  const card = document.createElement("button");
  card.className = "agent-card";
  card.dataset.agentId = agent.id;
  card.title = agent.name;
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

  const info = document.createElement("span");
  info.className = "agent-info";
  info.innerHTML = `
    <span class="agent-name"></span>
    <span class="agent-class"></span>
    <span class="nex">NEX <span class="nex-value"></span></span>`;
  info.querySelector(".agent-name").textContent = agent.name;
  info.querySelector(".agent-class").textContent = [agent.className, originFor(agent)].filter(Boolean).join(" · ");
  info.querySelector(".nex-value").textContent = `${agent.nex}%`;
  card.append(info);
  if (agent.pinned) {
    card.insertAdjacentHTML("beforeend", `<span class="pin" aria-label="Fixada" role="img">${icon("pin")}</span>`);
  }
  card.addEventListener("click", () => showToast(`Ficha de ${agent.name} selecionada`));
  return card;
}

function renderAgents() {
  const visible = getVisibleAgents();
  agentsContainer.replaceChildren(...visible.map(createCard));
  emptyState.hidden = visible.length !== 0;
  agentsContainer.hidden = visible.length === 0;
}

function setFilter(value) {
  state.filter = value;
  filters.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.filter === value)));
  classSelect.value = value;
  renderAgents();
}

function setView(value) {
  state.view = value;
  agentsContainer.classList.toggle("is-list", value === "list");
  viewButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.view === value)));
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
classSelect.addEventListener("change", () => setFilter(classSelect.value));
viewButtons.forEach((button) => button.addEventListener("click", () => {
  setView(button.dataset.view);
  localStorage.setItem("cinco:view", state.view);
}));
sidebarToggle.addEventListener("click", () => {
  const collapsed = !document.body.classList.contains("sidebar-collapsed");
  setSidebarCollapsed(collapsed);
  localStorage.setItem("cinco:sidebar-collapsed", String(collapsed));
});
document.querySelectorAll("[data-search-agent]").forEach((button) => {
  button.addEventListener("click", () => resetFilters(button.dataset.searchAgent));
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
    const agents = [agent, ...state.agents];
    localStorage.setItem("cinco:agents", JSON.stringify(agents));
    state.agents = agents;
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
renderAgents();
