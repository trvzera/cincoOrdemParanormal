const attributeNames = ["Agilidade", "Força", "Intelecto", "Presença", "Vigor"];
const agentsKey = "cinco:agents";

function readAgents() {
  const raw = localStorage.getItem(agentsKey);
  if (raw === null) return [];
  const saved = JSON.parse(raw);
  if (!Array.isArray(saved)) throw new Error("Biblioteca inválida");
  // A primeira versão gravava as nove demonstrações junto com a primeira ficha.
  // Preserve cópias e fichas que o jogador já personalizou.
  return saved.filter((item) => !(Number.isInteger(item.id) && item.id >= 1 && item.id <= 9 &&
    item.portrait?.startsWith("portrait-") && !item.attributes && !item.photo));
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

function originFor(agent) {
  return agent.origin ?? "";
}

function appendPortrait(container, agent) {
  if (!agent.photo) return false;
  const image = new Image();
  image.alt = "";
  image.src = agent.photo;
  container.append(image);
  return true;
}
