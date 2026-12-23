// Mostre os dados locais assim que o diagrama estiver disponível, antes dos catálogos.
const sheetContent = document.querySelector("#agent-sheet");
let agent;

function textNode(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

const settingsButton = document.querySelector("#open-settings");
const portraitButton = document.querySelector("#portrait");
const removePortrait = document.querySelector("#remove-portrait");

function showPortrait() {
  portraitButton.hidden = settingsButton.hidden = false;
  portraitButton.replaceChildren();
  portraitButton.className = "";
  const hasPortrait = appendPortrait(portraitButton, agent);
  if (!hasPortrait) portraitButton.innerHTML = icon("camera");
  portraitButton.title = hasPortrait ? "Trocar retrato" : "Adicionar retrato";
  portraitButton.setAttribute("aria-label", portraitButton.title);
  removePortrait.hidden = !agent.photo;
}

function renderAttributeDiagram() {
  const scores = equipmentAttributes(agent);
  const diagram = document.querySelector("#record-attributes");
  diagram.replaceChildren();
  for (const name of attributeNames) {
    const marker = textNode(diagram, "div", "");
    marker.dataset.stat = name;
    const button = textNode(marker, "button", "");
    button.className = "stat-toggle";
    button.setAttribute("aria-label", "Rolar " + name + ", " + scores[name]);
    button.title = "Rolar " + name + (scores[name] !== agent.attributes[name] ? " · +1 de equipamento" : "");
    textNode(button, "span", scores[name]).className = "stat-value";
    button.onclick = () => rollTest(name);
  }
}

function openSavedAgent() {
  const params = new URLSearchParams(location.search);
  const sheetId = params.get("id");
  if (!sheetId) return;
  try {
    agent = readAgents().find((item) => String(item.id) === sheetId);
  } catch {
    document.querySelector("h1").textContent = "Não foi possível ler a biblioteca";
    return;
  }
  if (!agent) {
    document.querySelector("h1").textContent = "Ficha não encontrada";
    document.querySelector(".lead").textContent = "Confira se você abriu a biblioteca no mesmo navegador e endereço.";
    return;
  }
  setSheetPreferenceScope(sheetId, params.get("campanha"));
  document.title = agent.name + " — CINCO";
  document.querySelector("h1").textContent = agent.name;
  document.querySelector(".lead").textContent = [agent.className, originFor(agent)].filter(Boolean).join(" · ");
  showPortrait();
  if (agent.attributes) renderAttributeDiagram();
  else document.querySelector("#record-attributes").hidden = true;
  sheetContent.hidden = false;
  loadSheetScripts();
}

// Uma URL sem ficha local não precisa baixar os catálogos nem os controles.
// Os arquivos são baixados em paralelo e executados na ordem das dependências.
function loadSheetScripts() {
  const scripts = document.querySelector("#sheet-scripts").content;
  for (const source of scripts.querySelectorAll("script[src]")) {
    const script = document.createElement("script");
    script.async = false;
    script.src = source.getAttribute("src");
    script.onerror = () => {
      const error = document.querySelector("#record-error");
      error.textContent = "Não foi possível carregar a ficha completa. Verifique a conexão e recarregue a página.";
      error.hidden = false;
    };
    document.head.append(script);
  }
}

if (new URLSearchParams(location.search).has("campanha")) {
  connectSheet().then(openSavedAgent).catch(error => {
    document.querySelector("h1").textContent = "Ficha indisponível";
    document.querySelector(".lead").textContent = error.message;
  });
} else openSavedAgent();
