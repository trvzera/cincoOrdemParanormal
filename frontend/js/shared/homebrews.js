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

const homebrewOutcomes = ["Efeito", "Bônus", "Condição", "Dano", "Cura", "PV temporários"];
const rolledHomebrewOutcomes = ["Dano", "Cura", "PV temporários"];

function buildHomebrewEffectFields(parent, ritual, entry = {}, structuredOnly = false) {
  parent.replaceChildren();
  const values = {...entry,...entry.custom};
  const fields = {};
  function field(name, title, options) {
    const label = document.createElement("label");
    label.className = "field";
    label.textContent = title;
    const input = document.createElement(options ? "select" : name === "discente" || name === "verdadeiro" ? "textarea" : "input");
    input.name = name;
    if (options) for (const value of options) input.add(new Option(value || "Selecione", value));
    if (input.tagName === "TEXTAREA") input.rows = 3;
    input.value = values[name] ?? options?.[0] ?? "";
    label.append(input);
    parent.append(label);
    return fields[name] = input;
  }
  if (!structuredOnly) {
    const cost = field("cost", "Custo em PE");
    cost.inputMode = "numeric";
    cost.placeholder = ritual ? "Padrão do círculo" : "0";
    cost.pattern = "[0-9]+";
    for (const [name,title] of [["execution","Execução"],["range","Alcance"],["duration","Duração"]]) field(name,title);
    field("targetLabel", "Tipo de alvo", ["Alvo","Área","Efeito","Alvo ou área"]);
    field("target", "Alvo, área ou efeito");
    field("resistance", "Resistência");
  }
  field("outcome", "Resultado", homebrewOutcomes);
  field("bonusSkill", "Perícia beneficiada (opcional)", ["", ...Object.keys(skillData)]);
  field("damageType", "Tipo de dano", receivedDamageTypes);
  field("condition", "Condição aplicada");
  field("formula", "Dados do efeito").placeholder = "Ex. 3d8+3";
  if (ritual) {
    for (const [name,title] of [["discente","Discente"],["verdadeiro","Verdadeiro"]]) {
      if (!structuredOnly) field(name,title).placeholder = "Descreva o que muda nesta versão";
      const cost = field(name + "PE", "PE adicionais · " + title);
      cost.inputMode = "numeric";
      cost.pattern = "[0-9]+";
      field(name + "Circle","Círculo mínimo · " + title,["","1","2","3","4"]);
      field(name + "Affinity","Exige afinidade · " + title,["","Sim"]);
      field(name + "Duration","Nova duração · " + title);
      field(name + "Formula", "Dados · " + title).placeholder = "Ex. 5d8+5";
    }
  }
  function refresh() {
    const roll = rolledHomebrewOutcomes.includes(fields.outcome.value);
    for (const [name,visible] of [["formula",roll],["damageType",fields.outcome.value === "Dano"],
      ["bonusSkill",fields.outcome.value === "Bônus"],
      ["condition",fields.outcome.value === "Condição"],["discenteFormula",roll && (structuredOnly || fields.discente?.value.trim())],
      ["verdadeiroFormula",roll && (structuredOnly || fields.verdadeiro?.value.trim())]]) {
      if (!fields[name]) continue;
      fields[name].disabled = fields[name].parentElement.hidden = !visible;
    }
    for (const version of ["discente","verdadeiro"]) {
      const visible = structuredOnly || fields[version]?.value.trim();
      for (const suffix of ["PE","Circle","Affinity","Duration"]) {
        const input = fields[version + suffix];
        if (input) input.disabled = input.parentElement.hidden = !visible;
      }
    }
  }
  for (const name of ["outcome","discente","verdadeiro"]) if (fields[name]) fields[name].oninput = refresh;
  refresh();
}

function readHomebrewEffect(data) {
  const values = {};
  for (const name of ["cost","execution","range","duration","targetLabel","target","resistance",
    "outcome","bonusSkill","damageType","condition","formula","discente","discenteFormula","discentePE","discenteCircle",
    "discenteAffinity","discenteDuration","verdadeiro","verdadeiroFormula","verdadeiroPE","verdadeiroCircle","verdadeiroAffinity","verdadeiroDuration"]) {
    const value = data.get(name)?.trim();
    if (!value) continue;
    if (/formula/i.test(name) && !ritualFormulaParts(value)) throw new Error("Use uma fórmula de dados como 3d8+3.");
    if (["discente","verdadeiro"].includes(name) && !/^\d+$/.test(data.get(name + "PE")?.trim() ?? "") &&
        !/\+\s*\d+\s*PE/i.test(value.split("·")[0])) {
      throw new Error("Informe os PE adicionais de " + name + ".");
    }
    values[name] = value;
  }
  return values;
}

function buildCustomUpgrades(parent, upgrades = [], refresh = () => {}) {
  const make = (container, tag, content) => {
    const node = document.createElement(tag);
    if (content) node.textContent = content;
    container.append(node);
    return node;
  };
  parent.replaceChildren();
  const group = make(parent,"fieldset");
  make(group,"legend","Melhorias personalizadas");
  const rows = make(group,"div");
  rows.className = "homebrew-upgrade-groups";
  const add = make(group,"button","Adicionar melhoria personalizada");
  add.type = "button";
  add.className = "secondary-button";
  function addRow(mod = {}) {
    const row = make(rows,"div");
    row.className = "custom-upgrade";
    const title = make(row,"label","Nome da melhoria");
    title.className = "field";
    const name = make(title,"input");
    name.name = "customUpgradeName";
    name.required = true;
    name.maxLength = 100;
    name.value = mod.name || "";
    const label = make(row,"label","Efeito definido pela mesa");
    label.className = "field";
    const effect = make(label,"textarea");
    effect.name = "customUpgradeEffect";
    effect.required = true;
    effect.rows = 3;
    effect.value = mod.effect || "";
    const remove = make(row,"button","Remover melhoria");
    remove.type = "button";
    remove.className = "secondary-button";
    remove.onclick = () => {
      row.remove();
      refresh();
      add.focus();
    };
    return name;
  }
  for (const mod of upgrades) addRow(mod);
  add.onclick = () => addRow().focus();
}

function readCustomUpgrades(data) {
  const effects = data.getAll("customUpgradeEffect");
  return data.getAll("customUpgradeName").map((name,index) => ({
    name:name.trim(), effect:effects[index].trim(),
  }));
}
