const obsStates = {
  normal:"Normal", machucado:"Machucado", morrendo:"Morrendo", morto:"Morto",
  enlouquecendo:"Enlouquecendo", insano:"Insano",
};
const obsThemes = {
  painel:"Painel", nevoa:"Névoa", rubra:"Rubra", ambar:"Âmbar",
  rastreador:"Rastreador", abissal:"Abissal",
};

function obsTheme(value) {
  return Object.hasOwn(obsThemes,value) ? value : "painel";
}
const obsFonts = {barlow:"Barlow Semi Condensed",rajdhani:"Rajdhani",theme:"Fonte do tema",serif:"Georgia",mono:"Monoespaçada"};
const obsAdjustments = {inset:[16,180,"px"],gap:[-220,140,"px"],textAngle:[-32,32,"°"],imageAngle:[-20,20,"°"]};
const obsResourceKeys = ["PV","SAN","PE"];
const obsAppearanceDefaults = {
  font:"barlow",inset:52,gap:-120,textAngle:24,imageAngle:12,showPV:true,showSAN:true,showPE:true,
};

const obsDefaultLayout = "scene";

function obsLayoutAppearance(config, kind) {
  const layout = config.layout || obsDefaultLayout;
  if (layout === "complete") return undefined;
  if (layout === "custom") return obsAppearance(config.appearance);
  if (layout === "life") return obsAppearance({showSAN:false,showPE:false});
  const combat = kind === "Combate";
  const investigation = kind === "Investigação";
  const rest = kind === "Interlúdio";
  return obsAppearance({...config.appearance,
    showPV:!investigation, showSAN:investigation || rest, showPE:combat || investigation || rest,
  });
}

function obsAppearance(value) {
  const appearance = {...obsAppearanceDefaults};
  if (Object.hasOwn(obsFonts,value?.font)) appearance.font = value.font;
  for (const [key,[min,max]] of Object.entries(obsAdjustments)) {
    const number = value?.[key];
    if (Number.isInteger(number)) appearance[key] = Math.max(min,Math.min(max,number));
  }
  for (const resource of obsResourceKeys) {
    const key = "show" + resource;
    if (typeof value?.[key] === "boolean") appearance[key] = value[key];
  }
  return appearance;
}
const obsPhotoLimit = 7_500_000;
const obsPhotoPattern = /^data:image\/(jpeg|png|webp|avif|gif);base64,[a-zA-Z0-9+/]+=*$/;
const obsKey = (scope,field) => "cinco:retrato:" + scope + ":" + field;

function readObs(scope,field) {
  try { return JSON.parse(localStorage.getItem(obsKey(scope,field))); }
  catch { return null; }
}

async function obsMedia(key, photo) {
  const db = await new Promise((resolve,reject) => {
    const request = indexedDB.open("cinco-retratos",1);
    request.onupgradeneeded = () => request.result.createObjectStore("imagens");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve,reject) => {
      const transaction = db.transaction("imagens",photo === undefined ? "readonly" : "readwrite");
      const store = transaction.objectStore("imagens");
      const request = photo === undefined ? store.get(key) : photo ? store.put(photo,key) : store.delete(key);
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}

function obsPortraitState(character, resources, override) {
  if (Object.hasOwn(obsStates,override)) return override;
  const life = character.current?.PV ?? resources.PV;
  const sanity = character.current?.SAN ?? resources.SAN;
  if (life === 0 && (character.rounds?.PV?.length ?? 0) >= 3) return "morto";
  if (sanity === 0 && (character.rounds?.SAN?.length ?? 0) >= 3) return "insano";
  if (life === 0) return "morrendo";
  if (sanity === 0) return "enlouquecendo";
  if (life <= resources.PV / 2) return "machucado";
  return "normal";
}
