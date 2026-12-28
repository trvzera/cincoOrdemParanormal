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

function ritualEditorElement(parent, tag, text = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function renderRitualEffects(parent, prefix, entries, allowTotal = false, onChange = () => {}) {
  parent.replaceChildren();
  const list = ritualEditorElement(parent, "div");
  list.className = "ritual-effect-list";
  const add = ritualEditorElement(parent, "button", "Adicionar efeito");
  add.className = "secondary-button";
  add.type = "button";
  function addEffect(effect = {}) {
    const row = ritualEditorElement(list, "fieldset");
    row.className = "ritual-effect";
    ritualEditorElement(row, "legend");
    function field(name, label, value, choices) {
      const wrapper = ritualEditorElement(row, "label", label);
      wrapper.className = "field";
      const input = ritualEditorElement(wrapper, choices ? "select" : "input");
      input.name = prefix + name;
      input.dataset.ritualEffect = "";
      if (choices) for (const option of choices) input.add(new Option(option || "Nenhuma", option));
      else input.maxLength = name === "formula" ? 22 : 160;
      input.value = value || choices?.[0] || "";
      return input;
    }
    const outcome = field("outcome","Tipo de efeito",effect.outcome,homebrewOutcomes);
    const damage = field("damageType","Tipo de dano",effect.damageType,receivedDamageTypes);
    const formula = field("formula",allowTotal ? "Dados ou total" : "Dados",effect.formula);
    formula.placeholder = allowTotal ? "Ex. 3d8+3 ou 12" : "Ex. 3d8+3";
    const skill = field("bonusSkill","Perícia beneficiada",effect.bonusSkill,["",...Object.keys(skillData)]);
    const note = field("note","Descrição do efeito",effect.note);
    function refresh() {
      damage.parentElement.hidden = outcome.value !== "Dano";
      formula.parentElement.hidden = !rolledHomebrewOutcomes.includes(outcome.value);
      skill.parentElement.hidden = outcome.value !== "Bônus";
      note.parentElement.hidden = rolledHomebrewOutcomes.includes(outcome.value);
    }
    outcome.addEventListener("input", refresh);
    const remove = ritualEditorElement(row, "button", "Remover efeito");
    remove.type = "button";
    remove.className = "secondary-button";
    remove.onclick = () => {
      const next = row.nextElementSibling?.querySelector("select") || add;
      row.remove();
      renumber();
      next.focus();
      onChange();
    };
    refresh();
    remove.classList.add("remove-ritual-effect");
    return outcome;
  }
  function renumber() {
    for (const [index,row] of Array.from(list.children).entries()) {
      row.querySelector("legend").textContent = "Efeito " + (index + 1);
      row.querySelector(".remove-ritual-effect").setAttribute("aria-label","Remover efeito " + (index + 1));
    }
    add.disabled = list.children.length >= 12;
  }
  for (const effect of entries.slice(0,12)) addEffect(effect);
  renumber();
  add.onclick = () => {
    const first = addEffect();
    renumber();
    first.focus();
    onChange();
  };
}

function readRitualEffects(data, prefix, allowTotal = false) {
  const field = name => data.getAll(prefix + name);
  const formulas = field("formula"), types = field("damageType"), skills = field("bonusSkill"), notes = field("note");
  return field("outcome").map((outcome,index) => {
    const effect = {outcome};
    if (rolledHomebrewOutcomes.includes(outcome)) {
      const raw = formulas[index]?.trim() || "";
      const formula = ritualFormulaParts(raw)?.expression;
      if (raw && !formula && !(allowTotal && /^\d{1,6}$/.test(raw))) {
        throw new Error("Confira os dados do efeito " + (index + 1) + ". Use uma fórmula como 3d8+3" +
          (allowTotal ? " ou um total entre 0 e 999999." : "."));
      }
      if (raw) effect.formula = formula || raw;
      if (outcome === "Dano") effect.damageType = types[index];
    } else {
      if (notes[index]?.trim()) effect.note = notes[index].trim();
      if (outcome === "Bônus" && skills[index]) effect.bonusSkill = skills[index];
    }
    return effect;
  });
}

function buildHomebrewEffectFields(parent, ritual, entry = {}, structuredOnly = false, ritualRow) {
  parent.replaceChildren();
  const values = {...entry,...entry.custom};
  const fields = {};
  let group = parent;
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
    group.append(label);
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
  if (ritual) {
    for (const [tier,version] of castingVersions.entries()) {
      const title = ["Normal","Discente","Verdadeiro"][tier];
      group = ritualEditorElement(parent,"fieldset");
      group.className = "ritual-version";
      ritualEditorElement(group,"legend",title);
      if (tier) {
        field(version, "Descrição de " + title).placeholder = "Descreva o que muda nesta versão";
        const cost = field(version + "PE", "PE adicionais");
        cost.inputMode = "numeric";
        cost.pattern = "[0-9]+";
        field(version + "Circle","Círculo mínimo",["","1","2","3","4"]);
        field(version + "Affinity","Exige afinidade",["","Sim"]);
        field(version + "Duration","Nova duração");
      }
      const key = version + "Effects";
      const mode = field(version + "EffectMode", "Efeitos desta versão",
        [tier ? "Padrão da versão ou do ritual" : "Padrão do ritual", "Personalizar"]);
      const list = ritualEditorElement(group,"div");
      const defaults = ritualEffectsFor(ritualRow || {entry:{homebrew:true},data:values},tier);
      if (Array.isArray(values[key]) || (!tier && values.outcome) || values[version+"Formula"]) mode.value = "Personalizar";
      renderRitualEffects(list,version,defaults);
      const refreshMode = () => {
        list.hidden = mode.value !== "Personalizar";
      };
      mode.onchange = refreshMode;
      refreshMode();
    }
    return;
  }
  field("outcome", "Resultado", homebrewOutcomes);
  field("bonusSkill", "Perícia beneficiada (opcional)", ["", ...Object.keys(skillData)]);
  field("damageType", "Tipo de dano", receivedDamageTypes);
  field("condition", "Condição aplicada");
  field("formula", "Dados do efeito").placeholder = "Ex. 3d8+3";
  function refresh() {
    const roll = rolledHomebrewOutcomes.includes(fields.outcome.value);
    for (const [name,visible] of [["formula",roll],["damageType",fields.outcome.value === "Dano"],
      ["bonusSkill",fields.outcome.value === "Bônus"],
      ["condition",fields.outcome.value === "Condição"]]) {
      fields[name].disabled = fields[name].parentElement.hidden = !visible;
    }
  }
  fields.outcome.oninput = refresh;
  refresh();
}

function readHomebrewEffect(data) {
  const ritual = data.has("normalEffectMode");
  const values = {};
  for (const name of ["cost","execution","range","duration","targetLabel","target","resistance",
    "outcome","bonusSkill","damageType","condition","formula","discente","discentePE","discenteCircle",
    "discenteAffinity","discenteDuration","verdadeiro","verdadeiroPE","verdadeiroCircle","verdadeiroAffinity","verdadeiroDuration"]) {
    const value = data.get(name)?.trim();
    if (!value) continue;
    if (/formula/i.test(name) && !ritualFormulaParts(value)) throw new Error("Use uma fórmula de dados como 3d8+3.");
    if (["discente","verdadeiro"].includes(name) && !/^\d+$/.test(data.get(name + "PE")?.trim() ?? "") &&
        !/\+\s*\d+\s*PE/i.test(value.split("·")[0])) {
      throw new Error("Informe os PE adicionais de " + name + ".");
    }
    values[name] = value;
  }
  if (ritual) {
    for (const version of castingVersions) {
      const personalized = data.get(version + "EffectMode") === "Personalizar";
      if (version !== "normal" && !values[version] && (personalized || values[version+"PE"])) {
        const title = version === "discente" ? "Discente" : "Verdadeiro";
        throw new Error("Preencha a descrição de " + title + " para usar essa versão.");
      }
      if (personalized) {
        values[version + "Effects"] = readRitualEffects(data,version);
      }
    }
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
