const pdfDialog = document.querySelector("#pdf-dialog");
const pdfForm = document.querySelector("#pdf-export-form");
const pdfFile = pdfForm.elements.template;
const pdfPersonal = pdfForm.elements.personal;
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

function refreshPdfControls(message) {
  pdfFile.disabled = pdfDownload.disabled = pdfBusy;
  pdfPersonal.disabled = pdfForget.disabled = pdfBusy || !pdfTemplate;
  if (!pdfTemplate) pdfPersonal.checked = false;
  pdfStatus.textContent = typeof message === "string" ? message :
    pdfPersonal.checked ? "Modelo selecionado · " + pdfTemplate.name : "Modelo CINCO";
}
pdfPersonal.onchange = () => refreshPdfControls();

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
  refreshPdfControls();
  try {
    const saved = pdfTemplate ?? await localPdfTemplate("get");
    pdfTemplate ??= saved;
  } catch { /* O arquivo ainda pode ser escolhido nesta sessão. */ }
  if (!pdfBusy) refreshPdfControls();
};

pdfFile.onchange = async () => {
  const file = pdfFile.files[0];
  if (!file) return;
  if (file.size > 20_000_000) {
    pdfStatus.textContent = "O modelo deve ter até 20 MB.";
    pdfFile.value = "";
    return;
  }
  pdfBusy = true;
  refreshPdfControls("Conferindo o modelo…");
  let message;
  try {
    const bytes = await file.arrayBuffer();
    const {openAgentTemplate} = await import("../pdf/ficha-ordem.mjs");
    await openAgentTemplate(bytes);
    pdfTemplate = {name:file.name,bytes};
    pdfPersonal.checked = true;
    try { await localPdfTemplate("put",pdfTemplate); }
    catch { message = "Modelo selecionado · " + pdfTemplate.name + " · disponível nesta guia"; }
  } catch (error) {
    message = error.message || "Não foi possível ler o modelo.";
  } finally {
    pdfFile.value = "";
    pdfBusy = false;
    refreshPdfControls(message);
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
  if (pdfBusy) return;
  const template = pdfPersonal.checked && pdfTemplate;
  pdfBusy = true;
  refreshPdfControls("Preenchendo o PDF…");
  let message;
  try {
    const snapshot = pdfAgentData(agent,calculated,pdfForm.elements.player.value.trim());
    snapshot.portrait = await pdfPortrait(agent.photo);
    const bytes = template
      ? await (await import("../pdf/ficha-ordem.mjs")).fillAgentTemplate(template.bytes,snapshot)
      : await (await import("../pdf/ficha-cinco.mjs")).createCincoPdf(snapshot);
    downloadAgentPdf(bytes,snapshot.name);
    message = "PDF preenchido e baixado.";
  } catch {
    message = "Não foi possível gerar o PDF.";
  } finally {
    pdfBusy = false;
    refreshPdfControls(message);
  }
};
