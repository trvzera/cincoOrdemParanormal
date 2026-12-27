// Livro básico, p. 82. Dano mental em agentes é tratado na Sanidade.
const paranormalDamageTypes = ["Conhecimento", "Energia", "Medo", "Morte", "Sangue"];
const physicalDamageTypes = ["Balístico", "Corte", "Impacto", "Perfuração"];
const receivedDamageTypes = [
  "Balístico", "Corte", "Eletricidade", "Fogo", "Frio", "Impacto",
  "Perfuração", "Químico", ...paranormalDamageTypes, "Outro",
];
const resistanceTypes = ["Qualquer dano", "Paranormal", ...receivedDamageTypes];
const resistanceNames = new Map(resistanceTypes.map(type => [normalized(type), type]));
resistanceNames.set("dano", "Qualquer dano");

// Fichas antigas guardavam a RD em texto. Leia apenas anotações simples com tipo e valor.
function legacyDamageResistances(text) {
  const result = [];
  for (const line of (text || "").split(/[\n;]+/)) {
    const entry = normalized(line.trim()).replace(/\.$/, "");
    const match = /^(?:resistencia\s+(?:a|contra)\s+|rd\s+)?([a-z ,]+?)\s*[:=+]?\s*(\d+)$/.exec(entry);
    const reversed = /^(?:rd|resistencia)\s*[:=]?\s*(\d+)\s*(?:\(\s*|(?:a|contra|de)\s+)?([a-z ,]+?)\s*\)?$/.exec(entry);
    const names = (match?.[1] || reversed?.[2] || "").split(/,|\s+e\s+/).map(name => resistanceNames.get(name.trim()));
    if (names.every(Boolean)) {
      for (const name of names) result.push([name, Number(match?.[2] || reversed[1])]);
    } else if (/^rd\s+\d+$/.test(entry)) {
      result.push(["Qualquer dano", Number(entry.slice(3))]);
    }
  }
  return result;
}

function damageResistances(character, resources) {
  const resistances = new Map();
  function add(type, value) {
    if (!resistanceTypes.includes(type) || !Number.isSafeInteger(value) || value <= 0) return;
    resistances.set(type, Math.max(value, resistances.get(type) || 0));
  }
  const worn = (character.inventory || []).filter(item => item.equipped);
  if (character.armor === "heavy" && !worn.some(i => i.kind === "heavy")) worn.push({kind:"heavy"});
  for (const item of worn) {
    const m = item.mods || {};
    if (["heavy", "light", "shield"].includes(item.kind)) {
      const { physical, general } = armorProfile(item, character);
      for (const type of physicalDamageTypes) add(type, physical);
      add("Qualquer dano", general);
    }
    if (item.model === "Traje hazmat") add("Químico",10);
    if (m.Profética) add("Conhecimento", 10);
    if (m.Voltaica) add("Energia", 10);
    if (m.Repulsiva) add("Morte", 10);
    if (m.Regenerativa) add("Sangue", 10);
    add(m["Proteção Elemental"], 10);
  }
  // pp. 312–313. Itens usam o maior bônus aplicável. Poder e condição são fontes distintas.
  const general = resistances.get("Qualquer dano") || 0;
  const powers = new Map();
  for (const power of character.addedAbilities || []) {
    if (!power.homebrew && power.name === "Resistir a <Elemento>" &&
        (!power.learnedNex || power.learnedNex <= character.nex) &&
        paranormalDamageTypes.includes(power.element)) {
      powers.set(power.element,(powers.get(power.element) || 0) + 1);
    }
  }
  for (const [type,count] of powers) {
    const improved = count >= 2 && affinityOf(character) === type;
    add(type, Math.max(general, resistances.get(type) || 0) + (improved ? 20 : 10));
  }
  const active = activeConditions(character,resources);
  if (activePower(character,"Inabalável")) add("Paranormal",10);
  if (activePower(character,"Inquebrável") && active.has("Machucado")) add("Qualquer dano",5);
  if (active.has("Petrificado")) {
    for (const [type, value] of resistances) add(type, value + 10);
    add("Qualquer dano", general + 10);
  }
  for (const [type, value] of legacyDamageResistances(character.resistances)) add(type, value);
  for (const [type, value] of Object.entries(character.damageResistance || {})) add(type, value);
  return resistances;
}

function previewReceivedDamage(entries, resistances, vulnerabilities = []) {
  let raw = 0;
  let extra = 0;
  let final = 0;
  const rows = [];
  for (const { type, value } of entries) {
    if (!receivedDamageTypes.includes(type) || !Number.isSafeInteger(value) || value <= 0) return null;
    const isParanormal = paranormalDamageTypes.includes(type);
    const vulnerable = vulnerabilities.includes("Qualquer dano") || vulnerabilities.includes(type) ||
      (isParanormal && vulnerabilities.includes("Paranormal"));
    const incoming = vulnerable ? 2 * value : value;
    const general = resistances.get("Qualquer dano") || 0;
    const paranormal = isParanormal ? resistances.get("Paranormal") || 0 : 0;
    const reduction = Math.min(incoming, Math.max(general, paranormal, resistances.get(type) || 0));
    const applied = incoming - reduction;
    raw += value;
    extra += incoming - value;
    final += applied;
    if (!Number.isSafeInteger(raw + extra)) return null;
    rows.push({ reduction, applied, vulnerable });
  }
  return { rows, raw, extra, final };
}
