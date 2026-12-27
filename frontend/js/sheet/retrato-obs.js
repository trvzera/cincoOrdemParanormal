const portrait = document.querySelector("#retrato");
const statusText = document.querySelector("#obs-message");
const photo = document.querySelector("#imagem");
const identity = document.querySelector(".identity");
const initials = document.querySelector("#initials");
const subtitle = document.querySelector("#subtitle");
const badge = document.querySelector("#condition");
const hash = new URLSearchParams(location.hash.slice(1));
const localScope = hash.get("ficha");
const relayToken = hash.get("obs");
let photoVersion;
let latestRevision = "";

function showObsPortrait(state) {
  document.title = state.name + " · Retrato OBS";
  portrait.dataset.element = state.element;
  portrait.dataset.theme = obsTheme(state.theme);
  const appearance = state.appearance && obsAppearance(state.appearance);
  portrait.dataset.layout = appearance ? "overlay" : "complete";
  const holder = document.querySelector(appearance ? ".readout" : ".caption");
  if (identity.parentElement !== holder) holder.prepend(identity);
  if (appearance) {
    portrait.dataset.font = appearance.font;
    for (const [key,[,,unit]] of Object.entries(obsAdjustments)) {
      portrait.style.setProperty("--obs-" + key,appearance[key] + (unit === "°" ? "deg" : unit));
    }
  }
  document.querySelector("#nome").textContent = state.name;
  subtitle.textContent = state.subtitle || "";
  subtitle.hidden = Boolean(appearance) || !state.subtitle;
  badge.textContent = obsStates[state.state] || "";
  badge.hidden = Boolean(appearance) || state.state === "normal";
  initials.textContent = state.name.trim().split(/\s+/).slice(0,2).map(name => name[0]).join("").toUpperCase();
  const effort = document.querySelector("#esforco");
  effort.parentElement.hidden = appearance?.showPE === false;
  effort.textContent = state.PE?.[0] ?? "";
  for (const [key,id] of [["PV","vida"],["SAN","sanidade"]]) {
    const value = document.getElementById(id);
    const resource = value.closest(".resource");
    resource.hidden = appearance?.["show" + key] === false;
    value.textContent = state[key]?.join(appearance ? "/" : " / ") ?? "";
    const progress = resource.querySelector("progress");
    progress.max = Math.max(1,state[key]?.[1] ?? 1);
    progress.value = state[key]?.[0] ?? 0;
  }
  document.querySelector(".resources").hidden = appearance?.showPV === false && appearance.showSAN === false;
  statusText.hidden = true;
  portrait.hidden = false;
}

function showObsPhoto(url) {
  photo.hidden = !url;
  initials.hidden = Boolean(url);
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
