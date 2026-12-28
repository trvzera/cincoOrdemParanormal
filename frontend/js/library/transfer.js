// A ficha individual mantém o formato antigo. Só a cópia completa tem um envelope.
function exportedAgent(agent) {
  return { ...agent, origin: originFor(agent), cincoVersion: 1 };
}

function downloadJSON(data, filename) {
  const file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = filename + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function exportAgent(agent) {
  const slug = normalized(agent.name).replace(/[^a-z0-9]+/g, "-").slice(0, 80);
  downloadJSON(exportedAgent(agent), "cinco-" + slug);
}

function importJSON(text) {
  const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const string = value => typeof value === "string";
  const named = value => string(value) && value.trim().length > 0;
  const natural = value => Number.isSafeInteger(value) && value >= 0;
  const validNex = n => n === 99 || (natural(n) && n >= 5 && n <= 95 && n % 5 === 0);
  const array = (value, test) => Array.isArray(value) && value.every(test);
  const map = (value, test) => record(value) && Object.values(value).every(test);
  const ritualEffects = value => Array.isArray(value) && value.length <= 12 && value.every(effect =>
    record(effect) && ["Dano", "Cura", "PV temporários", "Bônus", "Condição", "Efeito"].includes(effect.outcome) &&
    Object.entries(effect).every(([key,value]) =>
      ["outcome","formula","damageType","bonusSkill","note"].includes(key) && string(value) && value.length <= 160));
  const custom = x => record(x) && Object.entries(x).every(([k,v]) => string(v) || (k === "circle" && natural(v)) ||
    (["normalEffects","discenteEffects","verdadeiroEffects"].includes(k) && ritualEffects(v))) &&
    (x.name == null || named(x.name));
  const entry = x => record(x) && named(x.name) && (x.description == null || string(x.description)) &&
    (x.custom == null || custom(x.custom)) && (x.id == null || string(x.id) || natural(x.id));
  const dice = formula => string(formula) && /^[1-9]\d?d[1-9]\d{0,2}$/.test(formula);
  const photo = v => string(v) && /^data:image\/(jpeg|png|webp|avif|gif);base64,[a-z0-9+/]+=*$/i.test(v);
  const equipment = item => record(item) && named(item.name) && validItemSize(item.size) &&
    (item.photo == null || photo(item.photo)) &&
    (item.category == null || natural(item.category)) &&
    (item.storedRule == null || string(item.storedRule)) &&
    (item.storedFormula == null || string(item.storedFormula)) &&
    (item.storedEffects == null || ritualEffects(item.storedEffects)) &&
    (item.conjurationRitual == null || (entry(item.conjurationRitual) && item.conjurationRitual.homebrew && item.conjurationRitual.circle === 1)) &&
    (item.storedTier == null || [0,1,2].includes(item.storedTier)) &&
    (item.atroz == null || [1,2,3].includes(item.atroz) || (record(item.atroz) &&
      [1,2,3].includes(item.atroz.tier) && Number.isInteger(item.atroz.bonus) && Math.abs(item.atroz.bonus) <= 99)) &&
    (item.weaponRitual == null || (record(item.weaponRitual) && natural(item.weaponRitual.count) && item.weaponRitual.count <= 20 &&
      ["Sangue","Morte","Conhecimento","Energia"].includes(item.weaponRitual.element))) &&
    (item.mods == null || map(item.mods, v => string(v) || typeof v === "boolean")) &&
    (item.customUpgrades == null || array(item.customUpgrades, mod => record(mod) && named(mod.name) && named(mod.effect))) &&
    [item.baseDamageBonus,item.twoHandBonus].every(n => n == null || (Number.isInteger(n) && Math.abs(n) <= 9999)) &&
    (item.kind !== "weapon" || (dice(item.damage) && (!item.twoHandDamage || dice(item.twoHandDamage)) &&
      natural(item.multiplier) && item.multiplier <= 10 && natural(item.threat) && named(item.type)));

  function validate(a) {
    if (!record(a) || !named(a.name) || !["Combatente","Especialista","Ocultista","Sobrevivente"].includes(a.className) ||
        (a.className === "Sobrevivente" ? a.nex !== 0 : !validNex(a.nex)) || !string(a.origin) || !record(a.attributes) ||
        !attributeNames.every(key => natural(a.attributes[key]) && a.attributes[key] <= 99) ||
        Object.keys(a.attributes).length !== attributeNames.length) {
      throw new Error("Escolha um JSON de ficha exportado pelo CINCO, com nome, classe, origem, NEX e atributos.");
    }
    if (a.cincoVersion !== undefined && a.cincoVersion !== 1) throw new Error("Versão de ficha incompatível.");
    const check = (key, ok) => {
      if (a[key] != null && !ok(a[key])) throw new Error("Campo inválido na ficha " + a.name + " (" + key + ").");
    };
    for (const key of ["abilities","originSkills","trainedSkills","expertise","conditions","extraProficiencies","guideDone"]) {
      check(key, v => array(v, string));
    }
    for (const key of ["trainingPowers","pendingNex"]) check(key, v => array(v, validNex));
    for (const key of ["resources","current","damageResistance"]) check(key, v => map(v, natural));
    check("damageVulnerabilities", v => array(v, string));
    for (const key of ["appearance","personality","description","objective","history","notes","resistances","proficiencies"]) check(key, string);
    check("affinity", v => ["Sangue","Morte","Energia","Conhecimento"].includes(v));
    check("armor", v => ["none","light","heavy"].includes(v));
    check("pendingBargains", natural);
    for (const key of ["readingSkill","taughtAttribute","originUse","favoriteRitual"]) check(key,string);
    for (const key of ["solo","visionUsed"]) check(key,v => typeof v === "boolean");
    check("resourceAdjustments", v => map(v, Number.isSafeInteger));
    check("bonuses", v => map(v, Number.isSafeInteger));
    check("ranks", v => map(v, rank => [0,5,10,15].includes(rank)));
    check("training", v => record(v) && array(v.chosen, string) && array(v.optional, string));
    check("rounds", v => map(v, marks => array(marks, natural)));
    check("extraCategorySlots", v => array(v, Number.isSafeInteger));
    check("createdAt", v => string(v) && Number.isFinite(Date.parse(v)));
    check("inventory", v => array(v, equipment));
    check("addedAbilities", v => array(v, entry));
    check("initialEdits", v => array(v, edit => edit === null || custom(edit)));
    check("rituals", v => array(v, item => named(item) || entry(item)));
    check("homebrew", v => record(v) && named(v.ability) && string(v.effect));
    check("photo", photo);
    return a;
  }

  const data = JSON.parse(text, (key, value) => {
    if (["__proto__", "prototype", "constructor"].includes(key)) throw new Error("Campo incompatível no arquivo.");
    return value;
  });
  if (data?.format === "cinco-library") {
    if (data.version !== 1 || !Array.isArray(data.agents) || !data.agents.length) throw new Error("Cópia da biblioteca vazia ou incompatível.");
    return data.agents.map(validate);
  }
  return [validate(data)];
}

function importCopies(incoming, existing) {
  const ids = new Set(existing.map(item => String(item.id)));
  return incoming.map(agent => {
    const { cincoVersion, ...copy } = agent;
    let id = newAgentId();
    for (let suffix = 1; ids.has(String(id)); suffix++) id = String(id) + "-" + suffix;
    ids.add(String(id));
    return { ...copy, id, createdAt: copy.createdAt || new Date().toISOString() };
  });
}
