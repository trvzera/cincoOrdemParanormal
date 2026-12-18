const settingsDialog = document.querySelector("#sheet-settings");
const settingsToggle = document.querySelector("#disable-restrictions");
const settingsButton = document.querySelector("#open-settings");
const portraitButton = document.querySelector("#portrait");
const portraitFile = document.querySelector("#portrait-file");
const removePortrait = document.querySelector("#remove-portrait");

function showPortrait() {
  portraitButton.hidden = settingsButton.hidden = false;
  portraitButton.replaceChildren();
  portraitButton.className = "";
  const hasPortrait = appendPortrait(portraitButton, agent);
  if (!hasPortrait) portraitButton.innerHTML = icon("upload");
  portraitButton.title = hasPortrait ? "Trocar retrato" : "Adicionar retrato";
  portraitButton.setAttribute("aria-label", portraitButton.title);
  removePortrait.hidden = !agent.photo;
}

portraitButton.onclick = () => portraitFile.click();
// Aguarde a miniatura local antes de sair pela navegação da ficha.
let savingPortrait;
for (const link of document.querySelectorAll(".sheet-bar a")) {
  link.addEventListener("click", async (event) => {
    if (!savingPortrait || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (await savingPortrait) location.assign(link.href);
  });
}
portraitFile.onchange = () => {
  savingPortrait = savePortrait().finally(() => { savingPortrait = null; });
};
async function savePortrait() {
  const file = portraitFile.files[0];
  portraitFile.value = "";
  if (!file) return;
  if (!/^image\/(jpeg|png|webp|avif|gif)$/i.test(file.type)) {
    return notifyError("Selecione uma imagem JPEG, PNG, WebP, AVIF ou GIF.");
  }
  portraitButton.disabled = true;
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    // Guarde só a miniatura quadrada na biblioteca local, sem os metadados do arquivo.
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(480, side);
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2,
      side, side, 0, 0, canvas.width, canvas.height);
    if (!saveChanges({ photo: canvas.toDataURL("image/jpeg", .85) }, "Retrato salvo.")) return false;
    showPortrait();
    return true;
  } catch {
    notifyError("Não foi possível abrir a imagem. Tente outro arquivo.");
  } finally {
    URL.revokeObjectURL(url);
    portraitButton.disabled = false;
  }
}
removePortrait.onclick = () => {
  if (saveChanges({ photo: null }, "Retrato removido.")) showPortrait();
  settingsDialog.close();
};

const guideToggle = document.querySelector("#disable-guidance");
const guideKey = "cinco:manual-progress";
function manualProgress() {
  return localStorage.getItem(guideKey) === "true";
}
document.querySelectorAll(".guide-settings").forEach((button) => button.onclick = openSettings);
guideToggle.onchange = () => {
  try {
    localStorage.setItem(guideKey, String(guideToggle.checked));
    refreshPreferences();
  } catch {
    guideToggle.checked = manualProgress();
    settingsDialog.querySelector(".save-error").hidden = false;
  }
};
const rollVolume = document.querySelector("#roll-volume");
const rollVolumeValue = document.querySelector("#roll-volume-value");
function showRollVolume() {
  const volume = getRollVolume();
  rollVolume.value = volume;
  rollVolumeValue.textContent = volume ? volume + "%" : "0% · Silenciado";
  applyRollVolume(volume);
}
rollVolume.oninput = () => {
  try {
    localStorage.setItem(rollVolumeKey, rollVolume.value);
    settingsDialog.querySelector(".save-error").hidden = true;
  } catch {
    settingsDialog.querySelector(".save-error").hidden = false;
  }
  showRollVolume();
};

function openSettings() {
  showRollVolume();
  guideToggle.checked = manualProgress();
  settingsToggle.checked = freeMode();
  settingsDialog.querySelector(".save-error").hidden = true;
  settingsDialog.showModal();
}
settingsButton.onclick = openSettings;
document.querySelector("#catalog-settings").onclick = openSettings;

function refreshPreferences() {
  guideToggle.checked = manualProgress();
  settingsToggle.checked = freeMode();
  updateTraining();
  if (calculated) showInventory();
  if (catalogDialog.open) refreshCatalogActions();
  showProgressNotice();
}
settingsToggle.onchange = () => {
  try {
    localStorage.setItem(freeModeKey, String(settingsToggle.checked));
  } catch {
    settingsDialog.querySelector(".save-error").hidden = false;
    settingsToggle.checked = freeMode();
    return;
  }
  refreshPreferences();
};
window.addEventListener("storage", (event) => {
  if (event.key === rollVolumeKey || event.key === null) showRollVolume();
  if (agent && (event.key === guideKey || event.key === freeModeKey || event.key === null)) refreshPreferences();
});

// O navegador pode restaurar uma ficha antiga ao voltar pelo histórico.
window.addEventListener("pageshow", (event) => {
  if (!event.persisted || !agent || savingPortrait) return;
  const saved = readAgents().find((item) => item.id === agent.id);
  if (saved && saved.photo !== agent.photo) {
    agent.photo = saved.photo;
    showPortrait();
  }
});
