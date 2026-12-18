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

const attributeNames = ["Agilidade", "Força", "Intelecto", "Presença", "Vigor"];
const agentsKey = "cinco:agents";

function readAgents() {
  const raw = localStorage.getItem(agentsKey);
  if (raw === null) return defaultAgents;
  const saved = JSON.parse(raw);
  if (!Array.isArray(saved)) throw new Error("Biblioteca inválida");
  return saved;
}

function writeAgents(agents) {
  localStorage.setItem(agentsKey, JSON.stringify(agents));
}

function newAgentId() {
  return crypto.randomUUID?.() ?? Date.now();
}

function agentUrl(id) {
  return `ficha.html?id=${encodeURIComponent(id)}`;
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

// A foto enviada tem prioridade sobre o retrato de exemplo em todas as visualizações.
function appendPortrait(container, agent) {
  if (agent.photo) {
    const image = new Image();
    image.alt = "";
    image.src = agent.photo;
    container.append(image);
    return true;
  }
  const sample = agent.portrait || sampleFor(agent)?.portrait;
  if (!sample) return false;
  container.classList.add(sample);
  return true;
}
