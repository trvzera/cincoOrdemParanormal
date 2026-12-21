// A biblioteca local e a versão compartilhada possuem identificadores e gravações independentes.
async function campaignRequest(id = "", body = null, invite = "", since = "") {
  const url = "../api/campanhas" + (id ? "/" + encodeURIComponent(id) : "") + (since ? "?since=" + since : "");
  const response = await fetch(url, {
    method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/json", ...(invite ? { "X-Convite": invite } : {}) },
    body: body ? JSON.stringify(body) : null,
  });
  if (response.status === 204) return null;
  if (response.status === 413) throw Error("Ficha muito grande. Reduza as imagens e tente de novo.");
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw Error("Campanhas exigem o servidor do CINCO. Abra o endereço Flask da mesa. No GitHub Pages, exporte sua ficha e importe no endereço da campanha.");
  }
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Não foi possível acessar a campanha.");
  return result;
}

function initiativeProfile(sheet) {
  const agi = equipmentAttributes(sheet).Agilidade;
  const penalty = testPenalty(activeConditions(sheet), "Agilidade", "Iniciativa") + protectionPenalty(sheet, "Agilidade");
  return { agi, dice: agi - penalty, bonus: skillModifiers(sheet, "Iniciativa").total };
}

async function connectSheet() {
  const params = new URLSearchParams(location.search);
  const id = params.get("campanha"), key = params.get("id");
  const campaign = await campaignRequest(id);
  const entry = campaign.agents[key];
  if (!entry?.sheet || !(entry.mine || (campaign.gm && entry.gmEdit !== false))) {
    throw Error("Esta ficha está disponível para consulta na página da campanha.");
  }
  const back = document.querySelector(".sheet-bar .exit");
  back.href = "campanhas.html?id=" + encodeURIComponent(id) + (params.has("escudo") ? "&escudo=1" : "");
  back.innerHTML = icon("arrow-left") + "Campanha";
  const status = document.createElement("p");
  status.style.cssText = "margin:0 0 16px;color:var(--secondary);font-size:.9rem";
  status.role = "status";
  document.querySelector("#record-error").before(status);
  let rev = entry.rev, version = campaign.version, queue = Promise.resolve(), pending = 0, failed = false;
  const saved = () => { status.textContent = campaign.name + " · Ficha sincronizada"; };
  function sceneStatus(data) {
    const scene = data.scenes[data.active];
    if (!scene) return saved();
    const turn = scene.units?.[scene.current]?.name;
    status.textContent = [scene.name,scene.kind,turn && "Vez de "+turn].filter(Boolean).join(" · ") + " · ";
    const link = document.createElement("a");
    link.href = back.href;
    link.textContent = scene.kind === "Interlúdio" ? "Escolher ações" : "Abrir cena";
    link.style.textDecoration = "underline";
    status.append(link);
  }
  sceneStatus(campaign);
  function warn(message) {
    status.textContent = message + " ";
    const reload = document.createElement("a");
    reload.textContent = "Recarregar ficha";
    reload.style.textDecoration = "underline";
    reload.href = location.href;
    status.append(reload);
  }
  sharedSheet = {
    sheet: entry.sheet,
    sharing: entry.mine ? { private: entry.private, gmEdit: entry.gmEdit !== false } : null,
    async saveSharing(values) {
      const data = await campaignRequest(id, { action:"sharing", id:key, ...values });
      const updated = data.agents[key];
      sharedSheet.sharing = { private: updated.private, gmEdit: updated.gmEdit };
    },
    save(next) {
      if (failed) throw Error("Ficha desatualizada");
      const sheet = structuredClone(next);
      const initiative = initiativeProfile(sheet);
      sharedSheet.sheet = sheet;
      pending++;
      status.textContent = "Salvando na campanha…";
      queue = queue.then(async () => {
        if (failed) return;
        const result = await campaignRequest(id, { action:"sheet", id:key, rev, sheet, initiative });
        rev = result.agents[key].rev;
        version = result.version;
        if (pending === 1) sceneStatus(result);
      }).catch(error => {
        failed = true;
        warn("Alteração não salva. " + error.message);
      }).finally(() => pending--);
    },
    roll(result) {
      campaignRequest(id, { action:"roll", id:key, result:result.slice(0,1000) })
        .catch(() => warn("A rolagem não chegou ao mestre."));
    },
  };
  window.addEventListener("beforeunload", e => {
    if (pending) { e.preventDefault(); e.returnValue = ""; }
  });
  setInterval(async () => {
    if (pending || failed || document.hidden) return;
    try {
      const fresh = await campaignRequest(id, null, "", version);
      if (!fresh || pending || fresh.version <= version) return;
      version = fresh.version;
      const a = fresh.agents[key];
      if (!a?.sheet || (!a.mine && a.gmEdit === false)) {
        location.assign(back.href);
        return;
      }
      if (a.mine) sharedSheet.sharing = { private: a.private, gmEdit: a.gmEdit !== false };
      if (a.rev !== rev) {
        if (document.querySelector("dialog[open], input:focus, textarea:focus, select:focus")) {
          warn("A ficha mudou na campanha.");
          version = 0;
          return;
        }
        location.reload();
        return;
      }
      sceneStatus(fresh);
    } catch { warn("Sem conexão com a mesa."); }
  }, 3000);
}
