const obsDialog = document.querySelector("#obs-dialog");
const obsStatus = document.querySelector("#obs-status");
const obsServer = document.querySelector('meta[name="cinco-api"]')?.content === "/api/calcular";
let obsQueue = Promise.resolve();
let obsRelayState = "", obsRelayPhoto, obsRelayToken;
let obsBasePhoto, obsBaseVersion;
let obsPreviewOpened = false;

function obsScope() {
  const campaign = new URLSearchParams(location.search).get("campanha");
  return JSON.stringify([campaign || "",String(agent.id)]);
}

function obsURL(field,value) {
  const url = new URL("retrato-obs.html",location.href);
  url.hash = new URLSearchParams({[field]:value}).toString();
  return url.href;
}

function obsRelayActive() {
  return obsServer && agent && Boolean(readObs(obsScope(),"relay"));
}

function obsWatchingCampaign() {
  return obsPreviewOpened || obsRelayActive();
}

function publishObsState(character = agent, resources = calculated?.resources) {
  // Enquanto o jogador edita um campo, o recarregamento da ficha pode ficar pendente.
  if (sharedSheet?.remoteSheet) {
    character = sharedSheet.remoteSheet;
    resources = character.resources ?? resources;
  }
  if (!character || !resources) return Promise.resolve();
  const scope = obsScope();
  const config = readObs(scope,"settings") ?? {images:{}};
  const state = obsPortraitState(character,resources,config.override);
  const mediaState = config.images?.[state] ? state : config.images?.normal ? "normal" : "base";
  const base = obsPhotoPattern.test(character.photo ?? "") ? character.photo : "";
  const appearance = obsLayoutAppearance(config,sharedSheet?.scene?.kind);
  const snapshot = {name:(character.name || "Agente").slice(0,150),
    element:affinityOf(character) || "",state,theme:obsTheme(config.theme),appearance};
  if (!appearance) snapshot.subtitle = (config.subtitle || "").slice(0,100);
  for (const key of obsResourceKeys) {
    if (appearance?.["show" + key] !== false) snapshot[key] = [character.current?.[key] ?? resources[key],resources[key]];
  }
  obsQueue = obsQueue.catch(() => {}).then(async () => {
    if (obsBasePhoto !== base || !obsBaseVersion) {
      obsBaseVersion = Date.now();
      try { await obsMedia(obsKey(scope,"base"),base); }
      catch { if (base) throw new Error("Não foi possível preparar o retrato. Confira o espaço disponível."); }
      obsBasePhoto = base;
    }
    const media = mediaState + "/" + (mediaState === "base" ? obsBaseVersion : config.images[mediaState]);
    const local = JSON.stringify({...snapshot, media, mediaState});
    if (localStorage.getItem(obsKey(scope,"state")) !== local) localStorage.setItem(obsKey(scope,"state"),local);
    const relay = obsServer && readObs(scope,"relay");
    if (!relay) return;
    const content = JSON.stringify(snapshot);
    const changed = relay.token !== obsRelayToken || media !== obsRelayPhoto;
    if (content === obsRelayState && !changed) return;
    const photo = changed ? (await obsMedia(obsKey(scope,mediaState))) || "" : undefined;
    const response = await fetch("../api/obs/" + encodeURIComponent(relay.token), {
      method:"PUT", headers:{"Content-Type":"application/json","X-Retrato-Chave":relay.writer},
      body:JSON.stringify({...snapshot,photo}),signal:AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error("Não foi possível sincronizar o retrato com o OBS.");
    obsRelayState = content;
    obsRelayPhoto = media;
    obsRelayToken = relay.token;
  }).catch(error => {
    if (obsDialog.open) obsStatus.textContent = error.message;
  });
  return obsQueue;
}

function readObsUpload(file) {
  if (!file || file.size > obsPhotoLimit || !/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type)) {
    throw new Error("Escolha uma imagem PNG, JPEG, WebP, AVIF ou GIF de até 7,5 MB.");
  }
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.onload = () => {
      const image = new Image();
      image.onload = () => resolve(reader.result);
      image.onerror = () => reject(new Error("A imagem selecionada é inválida."));
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function openObsPreview() {
  if (!agent || !calculated) return;
  obsPreviewOpened = true;
  window.open(obsURL("ficha",obsScope()),"_blank","noopener");
  publishObsState();
}

document.querySelector("#export-obs").onclick = openObsPreview;
document.querySelector("#obs-preview").onclick = openObsPreview;

function configureObsAppearance(form,config,save) {
  const fields = form.elements;
  const panel = document.querySelector("#obs-appearance");
  const appearance = obsAppearance(config.appearance);
  const saveAppearance = (key,value) => {
    appearance[key] = value;
    save({appearance:{...appearance}});
  };
  fields.subtitle.value = config.subtitle || "";
  fields.subtitle.onchange = () => save({subtitle:fields.subtitle.value.trim()});
  fields.layout.value = config.layout || obsDefaultLayout;
  function showLayoutControls() {
    const automatic = fields.layout.value === "scene";
    panel.hidden = !automatic && fields.layout.value !== "custom";
    panel.querySelector(".obs-resources").hidden = automatic;
    document.querySelector("#obs-scene-hint").hidden = !automatic;
    fields.subtitle.closest("label").hidden = fields.layout.value !== "complete";
    fields.theme.closest("label").hidden = fields.layout.value === "complete";
  }
  showLayoutControls();
  fields.layout.onchange = () => {
    showLayoutControls();
    save({layout:fields.layout.value});
  };
  fields.font.replaceChildren(...Object.entries(obsFonts).map(([value,label]) => new Option(label,value)));
  fields.font.value = appearance.font;
  fields.font.onchange = () => saveAppearance("font",fields.font.value);
  for (const [key,[min,max,unit]] of Object.entries(obsAdjustments)) {
    const input = fields[key];
    const output = panel.querySelector('output[for="' + input.id + '"]');
    input.min = min;
    input.max = max;
    input.value = appearance[key];
    const showValue = () => { output.value = input.value + unit; };
    input.oninput = showValue;
    input.onchange = () => saveAppearance(key,input.valueAsNumber);
    showValue();
  }
  for (const resource of obsResourceKeys) {
    const key = "show" + resource;
    fields[key].checked = appearance[key];
    fields[key].onchange = () => saveAppearance(key,fields[key].checked);
  }
}

document.querySelector("#obs-settings").onclick = () => {
  const scope = obsScope();
  let config = readObs(scope,"settings") ?? {images:{}};
  const save = changes => {
    config = {...config,...changes};
    localStorage.setItem(obsKey(scope,"settings"),JSON.stringify(config));
    publishObsState();
  };
  obsStatus.textContent = "";
  const form = document.querySelector("#obs-config");
  const fields = form.elements;
  fields.theme.replaceChildren(...Object.entries(obsThemes).map(([value,label]) => new Option(label,value)));
  fields.theme.value = obsTheme(config.theme);
  fields.theme.onchange = () => save({theme:fields.theme.value});
  configureObsAppearance(form,config,save);
  fields.override.replaceChildren(new Option("Automático",""),...Object.entries(obsStates).map(([value,label]) => new Option(label,value)));
  fields.override.value = config.override || "";
  fields.override.onchange = () => save({override:fields.override.value});
  form.onsubmit = event => event.preventDefault();
  const gallery = document.querySelector("#obs-images");
  gallery.replaceChildren();
  for (const [state,name] of Object.entries(obsStates)) {
    const row = textNode(gallery,"div","");
    row.className = "obs-media-row";
    const label = textNode(row,"label","");
    textNode(label,"span",name);
    const upload = textNode(label,"span",config.images[state] ? "Trocar" : "Enviar");
    upload.className = "secondary-button";
    const input = document.createElement("input");
    input.type = "file";
    input.className = "sr-only";
    input.accept = "image/jpeg,image/png,image/webp,image/avif,image/gif";
    label.append(input);
    const remove = textNode(row,"button","");
    remove.innerHTML = icon("trash-2");
    remove.type = "button";
    remove.className = "icon-button";
    remove.setAttribute("aria-label","Remover imagem · " + name);
    remove.hidden = !config.images[state];
    async function setPhoto(photo) {
      await obsMedia(obsKey(scope,state),photo);
      save({images:{...config.images,[state]:photo ? Date.now() : 0}});
      remove.hidden = !photo;
      upload.textContent = photo ? "Trocar" : "Enviar";
      obsStatus.textContent = photo ? "Imagem de " + name + " salva." : "Imagem de " + name + " removida.";
    }
    input.onchange = async () => {
      if (!input.files.length) return;
      input.disabled = true;
      try { await setPhoto(await readObsUpload(input.files[0])); }
      catch (error) { obsStatus.textContent = error.message; }
      finally { input.value = ""; input.disabled = false; }
    };
    remove.onclick = async () => {
      try {
        await setPhoto("");
        input.focus();
      } catch (error) { obsStatus.textContent = error.message; }
    };
  }
  const create = document.querySelector("#obs-create-link");
  const revoke = document.querySelector("#obs-revoke-link");
  const copy = document.querySelector("#obs-copy-link");
  const link = document.querySelector("#obs-link");
  const relayArea = document.querySelector("#obs-relay");
  relayArea.hidden = !obsServer;
  document.querySelector("#obs-static-hint").hidden = obsServer;
  function showLink() {
    const relay = readObs(scope,"relay");
    create.hidden = Boolean(relay);
    link.parentElement.hidden = copy.hidden = revoke.hidden = !relay;
    link.value = relay ? obsURL("obs",relay.token) : "";
  }
  showLink();
  create.onclick = async () => {
    create.disabled = true;
    try {
      await publishObsState();
      const snapshot = readObs(scope,"state");
      if (!snapshot) throw new Error("Abra a ficha completa antes de criar o link.");
      const photo = (await obsMedia(obsKey(scope,snapshot.mediaState))) || "";
      const response = await fetch("../api/obs",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...snapshot,photo}),signal:AbortSignal.timeout(6000)});
      if (!response.ok) throw new Error("Não foi possível criar o link de transmissão.");
      localStorage.setItem(obsKey(scope,"relay"),JSON.stringify(await response.json()));
      showLink();
      obsStatus.textContent = "Link criado.";
      publishObsState();
    } catch (error) { obsStatus.textContent = error.message; }
    finally { create.disabled = false; }
  };
  copy.onclick = async () => {
    link.select();
    try { await navigator.clipboard.writeText(link.value); obsStatus.textContent = "Link copiado."; }
    catch { obsStatus.textContent = "Copie o endereço selecionado."; }
  };
  revoke.onclick = async () => {
    const relay = readObs(scope,"relay");
    if (!relay || !window.confirm("Desativar o link atual do OBS?")) return;
    revoke.disabled = true;
    try {
      const response = await fetch("../api/obs/" + encodeURIComponent(relay.token), {
        method:"DELETE",headers:{"X-Retrato-Chave":relay.writer},signal:AbortSignal.timeout(6000),
      });
      if (!response.ok && response.status !== 404) throw new Error("Não foi possível desativar o link.");
      localStorage.removeItem(obsKey(scope,"relay"));
      showLink();
      obsStatus.textContent = "Link desativado.";
    } catch (error) { obsStatus.textContent = error.message; }
    finally { revoke.disabled = false; }
  };
  obsDialog.showModal();
};

setInterval(() => {
  if (obsRelayActive() && calculated) publishObsState();
}, 5000);
