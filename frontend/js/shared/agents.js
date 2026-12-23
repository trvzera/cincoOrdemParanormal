const attributeNames = ["Agilidade", "Força", "Intelecto", "Presença", "Vigor"];
const agentsKey = "cinco:agents";

function validItemSize(value) {
  return Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
}

function readItemSize(value) {
  return /^\d+(?:[.,]\d+)?$/.test(value) ? Number(value.replace(",", ".")) : NaN;
}

const spaceFormat = new Intl.NumberFormat("pt-BR", {useGrouping:false, maximumFractionDigits:10});

let sharedSheet;
function readAgents() {
  if (sharedSheet) return [structuredClone(sharedSheet.sheet)];
  const raw = localStorage.getItem(agentsKey);
  if (raw === null) return [];
  const saved = JSON.parse(raw);
  if (!Array.isArray(saved)) throw new Error("Biblioteca inválida");
  // A primeira versão gravava as nove demonstrações junto com a primeira ficha.
  // Preserve cópias e fichas que o jogador já personalizou.
  return saved.filter((item) => !(Number.isInteger(item.id) && item.id >= 1 && item.id <= 9 &&
    item.portrait?.startsWith("portrait-") && !item.attributes && !item.photo));
}

function writeAgents(agents, timing) {
  if (sharedSheet) return sharedSheet.save(agents[0], timing);
  const before = localStorage.getItem(agentsKey);
  const after = JSON.stringify(agents);
  if (before === after) return;
  localStorage.setItem(agentsKey, after);
  if (agentHistory.listener) agentHistory.record(before, after);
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

// Histórico só desta página. Cada gravação agrupa todos os efeitos de uma ação.
const agentHistory = {
  past: [], future: [], listener: null, busy: false,
  record(before, after) {
    this.future.length = 0;
    if (before !== this.current) this.past.length = 0;
    this.current = after;
    this.past.push(before);
    let size = after.length;
    for (let i = this.past.length - 1; i >= 0; i--) {
      size += this.past[i]?.length || 0;
      if (this.past.length - i > 30 || size > 8_000_000) {
        this.past.splice(0, i + 1);
        break;
      }
    }
  },
  async restore(redo) {
    const from = redo ? this.future : this.past;
    const to = redo ? this.past : this.future;
    const target = from.at(-1);
    if (this.busy || !this.listener || target === undefined) return;
    this.busy = true;
    try {
      if (localStorage.getItem(agentsKey) !== this.current) throw Error("A biblioteca mudou em outra aba. Recarregue a página.");
      const render = await this.listener(JSON.parse(target || "[]"));
      if (!render || from.at(-1) !== target || localStorage.getItem(agentsKey) !== this.current) return;
      if (target === null) localStorage.removeItem(agentsKey);
      else localStorage.setItem(agentsKey, target);
      to.push(this.current);
      this.current = from.pop();
      render(redo ? "Ação refeita." : "Ação desfeita.");
    } catch (error) {
      this.error(error.message || "Não foi possível restaurar os dados.");
    } finally {
      this.busy = false;
    }
  },
};
if (typeof document !== "undefined") document.addEventListener("keydown", event => {
  if (event.defaultPrevented || event.isComposing || event.altKey || !(event.metaKey || event.ctrlKey) ||
      event.key.toLowerCase() !== "z" || !agentHistory.listener || document.querySelector("dialog[open]") ||
      event.target.isContentEditable || event.target.closest("textarea,input:not([type=checkbox],[type=button],[type=radio])")) return;
  event.preventDefault();
  if (!event.repeat) agentHistory.restore(event.shiftKey);
});
