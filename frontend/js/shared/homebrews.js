const homebrewStorage = {
  threat: "cinco:homebrew-threats",
  ability: "cinco:homebrew-abilities",
  ritual: "cinco:homebrew-rituals",
  item: "cinco:homebrew-items",
  origin: "cinco:origins",
};

const homebrewCurseElements = ["Conhecimento", "Energia", "Morte", "Sangue"];
const homebrewItemTypes = {
  equipment: {label:"Equipamento", kind:"item", group:"Operacionais"},
  weapon: {label:"Arma", kind:"weapon"},
  ammo: {label:"Munição", kind:"item", group:"Munições"},
  accessory: {label:"Acessório", kind:"item", group:"Acessórios"},
  explosive: {label:"Explosivo", kind:"item", group:"Explosivos"},
  light: {label:"Proteção leve", kind:"light"},
  heavy: {label:"Proteção pesada", kind:"heavy"},
  shield: {label:"Escudo", kind:"shield"},
  paranormal: {label:"Item paranormal", kind:"item", group:"Paranormais"},
  cursed: {label:"Item amaldiçoado", kind:"item", group:"Paranormais"},
};

function homebrewItemType(item) {
  if (Object.hasOwn(homebrewItemTypes, item?.itemType)) return item.itemType;
  if (item?.kind !== "item" && Object.hasOwn(homebrewItemTypes, item?.kind)) return item.kind;
  if (item?.specialCurse) return "cursed";
  return Object.keys(homebrewItemTypes).find(key => homebrewItemTypes[key].group === item?.group &&
    homebrewItemTypes[key].group) || "equipment";
}

function setHomebrewItemCurse(item, element, effect) {
  if (homebrewCurseElements.includes(element)) {
    Object.assign(item, {specialCurse:true, paranormalElement:element, curseEffect:effect.trim()});
    if (!item.group && item.kind === "item" && !item.itemType) item.group = "Paranormais";
  } else if (item.specialCurse) {
    delete item.specialCurse;
    delete item.paranormalElement;
    delete item.curseEffect;
    if (item.group === "Paranormais" && !item.itemType) delete item.group;
  }
}

function homebrewAmmoNames(inventory = []) {
  let library = [];
  try { library = loadHomebrews("item"); } catch { /* A ficha ainda pode editar seus itens. */ }
  return [...new Set([...munitionModels(), ...[...library, ...inventory]
    .filter(item => item.group === "Munições" && !item.ammoModel).map(item => item.name)])];
}

function loadHomebrews(type) {
  const entries = JSON.parse(localStorage.getItem(homebrewStorage[type]) ?? "[]");
  if (!Array.isArray(entries) || entries.some(entry => typeof entry?.name !== "string")) {
    throw new Error("Acervo de homebrews inválido.");
  }
  return entries;
}

function isThreatPhoto(value) {
  return typeof value === "string" && value.length <= 180000 &&
    /^data:image\/(webp|png|jpeg);base64,[a-z0-9+/]+=*$/i.test(value);
}
