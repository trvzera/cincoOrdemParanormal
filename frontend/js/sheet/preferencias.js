const settingsDialog = document.querySelector("#sheet-settings");
const settingsToggle = document.querySelector("#disable-restrictions");
const portraitFile = document.querySelector("#portrait-file");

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
// O retrato preenche um quadrado. Objetos mantêm a proporção para não cortar a foto.
async function photoThumbnail(file, portrait) {
  if (!/^image\/(jpeg|png|webp|avif|gif)$/i.test(file.type)) {
    throw new TypeError("Selecione uma imagem JPEG, PNG, WebP, AVIF ou GIF.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth:w, naturalHeight:h } = image;
    const width = portrait ? Math.min(w,h) : w;
    const height = portrait ? width : h;
    const ratio = Math.min(1, (portrait ? 480 : 384) / Math.max(width,height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1,Math.round(width * ratio));
    canvas.height = Math.max(1,Math.round(height * ratio));
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.fillStyle = "#1c1c1e";
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image, (w-width)/2, (h-height)/2, width, height, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", portrait ? .85 : .8);
  } catch {
    throw new Error("Não foi possível abrir a imagem. Tente outro arquivo.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function savePortrait() {
  const file = portraitFile.files[0];
  portraitFile.value = "";
  if (!file) return;
  portraitButton.disabled = true;
  try {
    const photo = await photoThumbnail(file, true);
    if (!saveChanges({ photo }, "Retrato salvo.")) return false;
    showPortrait();
    return true;
  } catch (error) {
    notifyError(error.message);
  } finally {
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

const sharing = document.querySelector("#sheet-sharing");
const privateSheet = document.querySelector("#private-sheet");
const gmEdit = document.querySelector("#gm-edit");
const sharingStatus = document.querySelector("#sharing-status");

function refreshSharing() {
  const values = sharedSheet?.sharing;
  sharing.hidden = !values;
  if (!values) return;
  privateSheet.checked = values.private;
  gmEdit.checked = values.gmEdit;
}

sharing.onchange = async () => {
  privateSheet.disabled = gmEdit.disabled = true;
  try {
    await sharedSheet.saveSharing({ private:privateSheet.checked, gmEdit:gmEdit.checked });
    sharingStatus.textContent = "Compartilhamento atualizado.";
  } catch (err) {
    sharingStatus.textContent = err.message;
  } finally {
    refreshSharing();
    privateSheet.disabled = gmEdit.disabled = false;
  }
};

function openSettings() {
  refreshSharing();
  sharingStatus.textContent = "";
  showRollVolume();
  supplyToggle.checked = localStorage.getItem(supplyKey) === "true";
  guideToggle.checked = manualProgress();
  settingsToggle.checked = freeMode();
  settingsDialog.querySelector(".save-error").hidden = true;
  settingsDialog.showModal();
}
settingsButton.onclick = openSettings;
document.querySelector("#catalog-settings").onclick = openSettings;

function refreshPreferences() {
  supplyToggle.checked = localStorage.getItem(supplyKey) === "true";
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
  if (agent && (event.key === supplyKey || event.key === guideKey || event.key === freeModeKey || event.key === null)) refreshPreferences();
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

const supplyToggle = document.querySelector("#ignore-supplies");
const supplyKey = "cinco:ignore-supplies";
function suppliesOptional() {
  return freeMode() || localStorage.getItem(supplyKey) === "true";
}
supplyToggle.onchange = () => {
  try {
    localStorage.setItem(supplyKey, String(supplyToggle.checked));
    refreshPreferences();
  } catch {
    supplyToggle.checked = !supplyToggle.checked;
    settingsDialog.querySelector(".save-error").hidden = false;
  }
};
