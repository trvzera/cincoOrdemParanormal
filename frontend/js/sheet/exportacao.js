const pdfDialog = document.querySelector("#pdf-dialog");
const pdfForm = document.querySelector("#pdf-export-form");
const pdfFile = pdfForm.elements.template;
const pdfDownload = document.querySelector("#pdf-download");
const pdfForget = document.querySelector("#pdf-forget");
const pdfStatus = document.querySelector("#pdf-status");
let pdfTemplate;
let pdfBusy = false;

function localPdfTemplate(action, template) {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open("cinco-exportacao-pdf",1);
    request.onupgradeneeded = () => request.result.createObjectStore("modelos");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction("modelos", action === "get" ? "readonly" : "readwrite");
      const store = transaction.objectStore("modelos");
      const result = action === "put" ? store.put(template,"agentes") : store[action]("agentes");
      transaction.oncomplete = () => { database.close(); resolve(result.result); };
      transaction.onabort = () => { database.close(); reject(transaction.error); };
    };
  });
}

function refreshPdfControls() {
  pdfStatus.textContent = pdfTemplate ? "Modelo selecionado · " + pdfTemplate.name : "Selecione seu PDF para preencher a ficha.";
  pdfDownload.disabled = pdfForget.disabled = !pdfTemplate;
}

function downloadAgentPdf(bytes, agentName) {
  const url = URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "ficha-" + (normalized(agentName).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80) || "agente") + ".pdf";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url),30000);
}

document.querySelector("#export-pdf").onclick = async () => {
  if (!agent || !calculated || pdfDialog.open) return;
  pdfDialog.showModal();
  pdfStatus.textContent = "Procurando modelo salvo…";
  pdfFile.disabled = pdfDownload.disabled = pdfForget.disabled = true;
  try { pdfTemplate ??= await localPdfTemplate("get"); } catch { /* O arquivo ainda pode ser escolhido nesta sessão. */ }
  pdfFile.disabled = false;
  refreshPdfControls();
};

pdfFile.onchange = async () => {
  const file = pdfFile.files[0];
  if (!file) return;
  if (file.size > 20_000_000) {
    pdfStatus.textContent = "O modelo deve ter até 20 MB.";
    pdfFile.value = "";
    return;
  }
  pdfFile.disabled = pdfDownload.disabled = pdfForget.disabled = true;
  pdfStatus.textContent = "Conferindo o modelo…";
  try {
    const bytes = await file.arrayBuffer();
    const {openAgentTemplate} = await import("../pdf/ficha-ordem.mjs");
    await openAgentTemplate(bytes);
    pdfTemplate = {name:file.name,bytes};
    refreshPdfControls();
    try { await localPdfTemplate("put",pdfTemplate); }
    catch { pdfStatus.textContent += " · disponível nesta guia"; }
  } catch (error) {
    refreshPdfControls();
    pdfStatus.textContent = error.message || "Não foi possível ler o modelo.";
  } finally {
    pdfFile.value = "";
    pdfFile.disabled = false;
  }
};

pdfForget.onclick = async () => {
  if (pdfBusy) return;
  try {
    await localPdfTemplate("delete");
    pdfTemplate = undefined;
    refreshPdfControls();
  } catch {
    pdfStatus.textContent = "Não foi possível remover o modelo salvo.";
  }
};

pdfForm.onsubmit = async event => {
  event.preventDefault();
  if (!pdfTemplate || pdfBusy) return;
  pdfBusy = true;
  pdfFile.disabled = pdfForget.disabled = pdfDownload.disabled = true;
  pdfStatus.textContent = "Preenchendo o PDF…";
  try {
    const snapshot = pdfAgentData(agent,calculated,pdfForm.elements.player.value.trim());
    const {fillAgentTemplate} = await import("../pdf/ficha-ordem.mjs");
    snapshot.portrait = await pdfPortrait(agent.photo);
    downloadAgentPdf(await fillAgentTemplate(pdfTemplate.bytes,snapshot),snapshot.name);
    refreshPdfControls();
    pdfStatus.textContent = "PDF preenchido e baixado.";
  } catch {
    refreshPdfControls();
    pdfStatus.textContent = "Não foi possível preencher o PDF. Confira se o modelo selecionado é a ficha editável.";
  } finally {
    pdfBusy = false;
    pdfFile.disabled = false;
  }
};
