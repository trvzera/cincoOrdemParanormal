const homebrewStorage = {
  threat: "cinco:homebrew-threats",
  ability: "cinco:homebrew-abilities",
  ritual: "cinco:homebrew-rituals",
  item: "cinco:homebrew-items",
  origin: "cinco:origins",
};

const homebrewCurseElements = ["Conhecimento", "Energia", "Morte", "Sangue"];

function setHomebrewItemCurse(item, element, effect) {
  if (homebrewCurseElements.includes(element)) {
    Object.assign(item, {specialCurse:true, paranormalElement:element, group:"Paranormais", curseEffect:effect.trim()});
  } else if (item.specialCurse) {
    delete item.specialCurse;
    delete item.paranormalElement;
    delete item.curseEffect;
    if (item.group === "Paranormais") delete item.group;
  }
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
