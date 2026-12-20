const elementLore = {
  Sangue: "O coração dispara. Dor, paixão e instinto tomam o lugar da razão. Tudo o que você sente pede mais.",
  Morte: "O tempo se dobra em espiral. Cada instante vivido deixa para trás inúmeras vidas que nunca aconteceram.",
  Conhecimento: "Há uma linguagem por trás da realidade. Cada segredo decifrado apaga um pouco de quem você era.",
  Energia: "O impossível dura um segundo. Entre o clarão e o trovão, o caos muda todas as certezas.",
};
const affinityButton = document.querySelector("#affinity");
const elementsDialog = document.querySelector("#elements");
const elementStage = elementsDialog.querySelector(".element-stage");
const bindElement = document.querySelector("#bind-element");
let selectedElement;

function currentAffinity() {
  return agent.nex >= 50 && Object.hasOwn(elementLore, agent.affinity) ? agent.affinity : "";
}

function showAffinity() {
  const name = currentAffinity();
  document.body.dataset.affinity = name;
  affinityButton.hidden = !(agent.nex >= 50);
  affinityButton.textContent = name ? "Afinidade · " + name : "Escolher afinidade";
  affinityButton.insertAdjacentHTML("beforeend", icon(name ? "pencil" : "plus"));
}

function previewElement(name) {
  elementsDialog.dataset.affinity = name;
  elementsDialog.querySelector("h2").textContent = name || "Escolha seu elemento";
  elementsDialog.querySelector("p").textContent = elementLore[name] || "Selecione um dos quatro símbolos para descobrir sua conexão com o Outro Lado.";
}

function chooseAffinity() {
  selectedElement = currentAffinity();
  for (const button of elementStage.querySelectorAll(".sigil")) {
    button.setAttribute("aria-pressed", String(selectedElement === button.dataset.affinity));
  }
  previewElement(selectedElement);
  bindElement.disabled = true;
  bindElement.textContent = "Confirmar afinidade";
  elementsDialog.showModal();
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

// As fontes de uso pessoal ficam fora da distribuição pública.
if (["localhost","127.0.0.1","[::1]"].includes(location.hostname)) {
  for (const name of ["Sangue","Morte"]) {
    document.fonts.add(new FontFace("CINCO " + name,
      "url(../frontend/assets/fonts/local/" + name.toLowerCase() + ".ttf)", {display:"swap"}));
  }
}
