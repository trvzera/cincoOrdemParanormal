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

function campaignNotices(campaignId) {
  let dialog, current, latestVersion = -1;
  function show(state) {
    if (state.version < latestVersion) return;
    latestVersion = state.version;
    const notice = state.notices?.[0];
    if (!notice) {
      if (dialog?.open) dialog.close();
      current = undefined;
      return;
    }
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "campaign-notice";
      dialog.setAttribute("aria-labelledby", "campaign-notice-title");
      dialog.setAttribute("aria-describedby", "campaign-notice-text");
      dialog.innerHTML = '<h2 id="campaign-notice-title">Mensagem do mestre</h2>' +
        '<p id="campaign-notice-text"></p><p role="status" class="notice-status"></p>' +
        '<div class="modal-actions"><button type="button" class="primary-button">Entendi</button></div>';
      const button = dialog.querySelector("button");
      const status = dialog.querySelector("[role=status]");
      button.onclick = async () => {
        if (button.disabled) return;
        button.disabled = true;
        status.textContent = "";
        try {
          show(await campaignRequest(campaignId, {action:"read-notice", notice:current}));
        } catch (error) {
          status.textContent = error.message;
        } finally {
          button.disabled = false;
          if (dialog.open) button.focus({preventScroll:true});
        }
      };
      dialog.addEventListener("cancel", event => {
        event.preventDefault();
        button.click();
      });
      document.body.append(dialog);
    }
    if (current === notice.id) return;
    current = notice.id;
    dialog.querySelector("#campaign-notice-text").textContent = notice.text;
    dialog.querySelector("[role=status]").textContent = "";
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  return show;
}

function initiativeProfile(sheet) {
  const agi = equipmentAttributes(sheet).Agilidade;
  const penalty = testPenalty(activeConditions(sheet), "Agilidade", "Iniciativa") + protectionPenalty(sheet, "Agilidade");
  return { agi, dice: agi - penalty, bonus: skillModifiers(sheet, "Iniciativa").total };
}

function campaignEffectDuration(effect) {
  switch (effect.kind) {
    case "scene": return "Até o fim da cena";
    case "round-end": return "Até o fim da rodada atual";
    case "sustain": return effect.due ? "Sustentação pendente neste turno" : "Sustentado";
    case "rounds": return effect.remaining + (effect.remaining === 1 ? " rodada restante" : " rodadas restantes");
    case "turn-end": return "Até o fim do turno";
    case "next-end": return effect.remaining > 0 ? "Até o fim do próximo turno" : "Até o fim deste turno";
    default: return "Encerramento manual";
  }
}

function trackCampaignDuration(duration) {
  const scene = sharedSheet?.scene;
  if (!duration || !scene || scene.kind === "Interlúdio") return undefined;
  const combat = scene.kind === "Combate" && sharedSheet.clock;
  const timed = ["rounds", "sustain", "turn-end", "next-end"].includes(duration.kind);
  const manual = (timed && !combat) || (duration.kind === "round-end" && (!scene.round || scene.roundMode === "manual"));
  return {...duration, kind:manual ? "manual" : duration.kind};
}

function timedAction(cost, minimum, effect, ritual = false) {
  const clock = sharedSheet?.clock;
  if (!sharedSheet?.scene || (!effect && (!clock || !cost))) return undefined;
  return {
    scene: sharedSheet.scene.id,
    spend: clock && cost ? { ...clock, cost, minimum, free: freeMode(), ...(ritual && {ritual}) } : undefined,
    effect,
  };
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
  const showNotices = campaignNotices(id);
  const effectPanel = document.createElement("div");
  effectPanel.className = "sheet-campaign-effects";
  status.after(effectPanel);
  const saved = () => { status.textContent = campaign.name + " · Ficha sincronizada"; };
  function sceneStatus(data, remoteSheet) {
    showNotices(data);
    const scene = data.scenes[data.active];
    const sceneChanged = sharedSheet.scene?.kind !== scene?.kind;
    sharedSheet.scene = scene;
    sharedSheet.remoteSheet = remoteSheet;
    if (sceneChanged || remoteSheet) window.publishObsState?.();
    sharedSheet.clock = data.agents[key]?.clock;
    sharedSheet.effects = (data.effects || []).filter(effect => effect.unit === key);
    effectPanel.replaceChildren();
    for (const effect of sharedSheet.effects) {
      const row = document.createElement("div");
      const description = document.createElement("span");
      description.textContent = [effect.name, campaignEffectDuration(effect)].join(" · ");
      row.append(description);
      const controls = document.createElement("div");
      const canSustain = effect.due && scene?.current === key && !scene.paused;
      for (const [label, action] of [
        ...(canSustain ? [["Sustentar · 1 PE", "effect-sustain"]] : []),
        ["Encerrar efeito", "effect-end"],
      ]) {
        const button = document.createElement("button");
        button.className = "secondary-button";
        button.textContent = label;
        button.onclick = async () => {
          if (pending) return;
          button.disabled = true;
          try {
            await campaignRequest(id, {action,effect:effect.id});
            location.reload();
          } catch (error) {
            warn(error.message);
            button.disabled = false;
          }
        };
        controls.append(button);
      }
      row.append(controls);
      effectPanel.append(row);
    }
    effectPanel.hidden = !effectPanel.children.length;
    if (!scene) return saved();
    const turn = scene.units?.[scene.current]?.name;
    const clock = sharedSheet.clock;
    status.textContent = [scene.name, scene.round && "Rodada " + scene.round,
      scene.paused ? "Em pausa" : turn && "Vez de " + turn,
      clock && clock.spent + " PE gastos no turno"].filter(Boolean).join(" · ") + " · ";
    const link = document.createElement("a");
    link.href = back.href;
    link.textContent = scene.kind === "Interlúdio" ? "Escolher ações" : "Abrir cena";
    link.style.textDecoration = "underline";
    status.append(link);
  }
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
    save(next, timing) {
      if (failed) throw Error("Ficha desatualizada");
      const sheet = structuredClone(next);
      const initiative = initiativeProfile(sheet);
      sharedSheet.sheet = sheet;
      const price = timing?.spend;
      if (price && sharedSheet.clock?.frame === price.frame) {
        sharedSheet.clock = {...sharedSheet.clock,
          spent: sharedSheet.clock.spent + (price.undo ? -price.cost : price.cost)};
      }
      pending++;
      status.textContent = "Salvando na campanha…";
      queue = queue.then(async () => {
        if (failed) return;
        const result = await campaignRequest(id, { action:"sheet", id:key, rev, sheet, initiative, timing });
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
  sceneStatus(campaign);
  window.addEventListener("beforeunload", e => {
    if (pending) { e.preventDefault(); e.returnValue = ""; }
  });
  setInterval(async () => {
    if (pending || failed || (document.hidden && !window.obsWatchingCampaign?.())) return;
    try {
      const fresh = await campaignRequest(id, null, "", version);
      if (!fresh || pending || fresh.version <= version) return;
      version = fresh.version;
      showNotices(fresh);
      const a = fresh.agents[key];
      if (!a?.sheet || (!a.mine && a.gmEdit === false)) {
        location.assign(back.href);
        return;
      }
      if (a.mine) sharedSheet.sharing = { private: a.private, gmEdit: a.gmEdit !== false };
      if (a.rev !== rev) {
        sceneStatus(fresh, a.sheet);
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
