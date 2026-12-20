// Frases de abertura e entidades do Livro de Regras, pp. 100–107.
const elementLore = {
  Sangue: ["O fluxo que banha o Outro Lado", "O Sangue é a entidade dos sentimentos. Da fome à obsessão, toda emoção levada ao extremo o alimenta. Tudo começa pelo Sangue."],
  Morte: ["Todas as coisas precisam de um fim", "A Morte distorce a percepção do tempo em uma espiral. Nada que foi tocado pela Morte pode voltar ao que era antes."],
  Conhecimento: ["Saber tudo é perder tudo", "O Conhecimento é a entidade da consciência. Cada segredo desvendado e cada sigilo decifrado aproxima a mente humana do Outro Lado."],
  Energia: ["O caos é inevitável", "A Energia se manifesta naquilo que escapa ao controle. Do frio ao calor, toda mudança inesperada alimenta a entidade do caos."],
};
const affinityButton = document.querySelector("#affinity");
const elementsDialog = document.querySelector("#elements");
const elementStage = elementsDialog.querySelector(".element-stage");
const bindElement = document.querySelector("#bind-element");
let selectedElement;

function currentAffinity() {
  return agent.nex >= 50 && Object.hasOwn(elementLore, agent.affinity) ? agent.affinity : "";
}

function loadElementFont(name) {
  if (name === "Morte" && !document.querySelector("#death-font")) {
    const link = document.createElement("link");
    link.id = "death-font";
    link.rel = "stylesheet";
    link.href = "../frontend/css/morte.css";
    document.head.append(link);
  }
}

function showAffinity() {
  const name = currentAffinity();
  loadElementFont(name);
  document.body.dataset.affinity = name;
  affinityButton.hidden = !(agent.nex >= 50);
  affinityButton.textContent = name ? "Afinidade · " + name : "Escolher afinidade";
  affinityButton.insertAdjacentHTML("beforeend", icon(name ? "pencil" : "plus"));
}

function previewElement(name) {
  loadElementFont(name);
  elementsDialog.dataset.affinity = name;
  elementsDialog.querySelector("h2").textContent = name || "Escolha seu elemento";
  const motto = document.querySelector("#element-motto");
  motto.textContent = elementLore[name]?.[0] || "";
  motto.hidden = !name;
  elementsDialog.querySelector("p").textContent = elementLore[name]?.[1] || "Selecione um dos quatro símbolos para descobrir sua conexão com o Outro Lado.";
}

function chooseAffinity() {
  loadElementFont("Morte");
  selectedElement = currentAffinity();
  for (const button of elementStage.querySelectorAll(".sigil")) {
    button.setAttribute("aria-pressed", String(selectedElement === button.dataset.affinity));
  }
  previewElement(selectedElement);
  bindElement.disabled = true;
  bindElement.textContent = "Confirmar afinidade";
  elementsDialog.showModal();
  elementsDialog.querySelector("h2").focus({preventScroll:true});
  elementsDialog.scrollTop = 0;
}

affinityButton.onclick = chooseAffinity;
for (const name of Object.keys(elementLore)) {
  const button = textNode(elementStage, "button", "");
  button.className = "sigil";
  button.dataset.affinity = name;
  const image = new Image();
  image.alt = "";
  image.loading = "lazy";
  image.src = "../frontend/assets/elementos/" + name.toLowerCase() + ".webp";
  button.append(image);
  textNode(button, "span", name);
  button.onfocus = button.onpointerenter = () => previewElement(name);
  button.onpointermove = event => {
    if (event.pointerType !== "mouse") return;
    const rect = button.getBoundingClientRect();
    button.style.setProperty("--x", (event.clientX - rect.left - rect.width / 2) * .12 + "px");
    button.style.setProperty("--y", (event.clientY - rect.top - rect.height / 2) * .12 + "px");
  };
  button.onblur = button.onpointerleave = () => {
    button.style.removeProperty("--x");
    button.style.removeProperty("--y");
    previewElement(selectedElement);
  };
  button.onclick = () => {
    selectedElement = name;
    for (const option of elementStage.querySelectorAll(".sigil")) option.setAttribute("aria-pressed", String(option === button));
    previewElement(name);
    bindElement.textContent = "Confirmar " + name;
    bindElement.disabled = name === currentAffinity();
    bindElement.focus({ preventScroll: true });
  };
}
bindElement.onclick = () => {
  if (!selectedElement || agent.nex < 50 || !saveChanges({ affinity: selectedElement }, "Afinidade salva.")) return;
  elementsDialog.close();
  showAffinity();
  showRitualSupplies();
  if (guideDialog.open) openProgress();
};
