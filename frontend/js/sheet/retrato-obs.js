const portrait = document.querySelector("#retrato");
const statusText = document.querySelector("#obs-message");
const photo = document.querySelector("#imagem");
const hash = new URLSearchParams(location.hash.slice(1));
const localScope = hash.get("ficha");
const relayToken = hash.get("obs");
let photoVersion;
let latestRevision = "";

function showObsPortrait(state) {
  document.title = state.name + " · Retrato OBS";
  portrait.dataset.element = state.element;
  portrait.dataset.state = state.state;
  document.querySelector("#nome").textContent = state.name;
  const subtitle = document.querySelector("#subtitle");
  subtitle.textContent = state.subtitle || "";
  subtitle.hidden = !state.subtitle;
  document.querySelector("#esforco").textContent = state.PE[0];
  const badge = document.querySelector("#condition");
  badge.textContent = obsStates[state.state] || "";
  badge.hidden = state.state === "normal";
  document.querySelector("#initials").textContent = state.name.trim().split(/\s+/).slice(0,2).map(name => name[0]).join("").toUpperCase();
  for (const [key,text,bar] of [["PV","#vida","#pv-bar"],["SAN","#sanidade","#san-bar"]]) {
    const [value,max] = state[key];
    document.querySelector(text).textContent = value + " / " + max;
    const progress = document.querySelector(bar);
    progress.max = Math.max(1,max);
    progress.value = value;
  }
  statusText.hidden = true;
  portrait.hidden = false;
}

function showObsPhoto(url) {
  photo.hidden = !url;
  document.querySelector("#initials").hidden = Boolean(url);
  if (url) photo.src = url;
  else photo.removeAttribute("src");
}
photo.onerror = () => showObsPhoto("");

async function localPortrait() {
  const state = readObs(localScope,"state");
  if (!state) return;
  showObsPortrait(state);
  if (photoVersion === state.media) return;
  photoVersion = state.media;
  try {
    const image = await obsMedia(obsKey(localScope,state.mediaState));
    if (photoVersion === state.media) showObsPhoto(obsPhotoPattern.test(image ?? "") ? image : "");
  } catch { if (photoVersion === state.media) showObsPhoto(""); }
}

async function readRelayPortrait() {
  const path = "../api/obs/" + encodeURIComponent(relayToken);
  try {
    const response = await fetch(path + "?since=" + latestRevision,{cache:"no-store",signal:AbortSignal.timeout(5000)});
    if (response.status === 404) {
      portrait.hidden = true;
      statusText.hidden = false;
      statusText.textContent = "Este link de retrato está desativado ou indisponível.";
      return;
    }
    if (response.ok && response.status !== 204) {
      const state = await response.json();
      latestRevision = state.revision;
      showObsPortrait(state);
      if (photoVersion !== state.imageRevision) {
        photoVersion = state.imageRevision;
        showObsPhoto(state.hasPhoto ? path + "/foto?v=" + photoVersion : "");
      }
    }
  } catch { /* Mantenha o último retrato durante uma interrupção curta. */ }
  setTimeout(readRelayPortrait,1000);
}

if (relayToken && /^[A-Za-z0-9_-]{32}$/.test(relayToken)) readRelayPortrait();
else if (localScope) {
  localPortrait();
  window.addEventListener("storage", event => {
    if (event.key === obsKey(localScope,"state")) localPortrait();
  });
} else statusText.textContent = "Abra o retrato pelo perfil do agente no CINCO.";
