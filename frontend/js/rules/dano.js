// Livro básico, p. 82. Dano mental em agentes é tratado na Sanidade.
const paranormalDamageTypes = ["Conhecimento", "Energia", "Medo", "Morte", "Sangue"];
const physicalDamageTypes = ["Balístico", "Corte", "Impacto", "Perfuração"];
const receivedDamageTypes = [
  "Balístico", "Corte", "Eletricidade", "Fogo", "Frio", "Impacto",
  "Perfuração", "Químico", ...paranormalDamageTypes, "Outro",
];
const resistanceTypes = ["Qualquer dano", "Paranormal", ...receivedDamageTypes.filter(type => type !== "Outro")];
const resistanceNames = new Map(resistanceTypes.map(type => [normalized(type), type]));
resistanceNames.set("dano", "Qualquer dano");

// Fichas antigas guardavam a RD em texto. Leia apenas anotações simples com tipo e valor.
function legacyDamageResistances(text) {
  const result = [];
  for (const line of (text || "").split(/[\n;]+/)) {
    const entry = normalized(line.trim()).replace(/\.$/, "");
    const match = /^(?:resistencia\s+(?:a|contra)\s+|rd\s+)?([a-z ,]+?)\s*[:=+]?\s*(\d+)$/.exec(entry);
    const reversed = /^rd\s+(\d+)\s*(?:\(\s*)?([a-z ,]+?)\s*\)?$/.exec(entry);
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
  if (character.armor === "heavy") {
    const reduction = activePower(character, "Tanque de Guerra") ? 4 : 2;
    for (const type of physicalDamageTypes) add(type, reduction);
  }
  if (activeConditions(character, resources).has("Petrificado")) add("Qualquer dano", 10);
  for (const power of character.addedAbilities || []) {
    if (!power.homebrew && power.name === "Resistir a <Elemento>" &&
        (!power.learnedNex || power.learnedNex <= character.nex) &&
        paranormalDamageTypes.includes(power.element)) add(power.element, 10);
  }
  for (const [type, value] of legacyDamageResistances(character.resistances)) add(type, value);
  for (const [type, value] of Object.entries(character.damageResistance || {})) add(type, value);
  return resistances;
}

function previewReceivedDamage(entries, resistances) {
  let raw = 0;
  let final = 0;
  const rows = [];
  for (const { type, value } of entries) {
    if (!receivedDamageTypes.includes(type) || !Number.isSafeInteger(value) || value <= 0) return null;
    const general = resistances.get("Qualquer dano") || 0;
    const paranormal = paranormalDamageTypes.includes(type) ? resistances.get("Paranormal") || 0 : 0;
    const reduction = Math.min(value, Math.max(general, paranormal, resistances.get(type) || 0));
    const applied = value - reduction;
    raw += value;
    final += applied;
    if (!Number.isSafeInteger(raw)) return null;
    rows.push({ reduction, applied });
  }
  return { rows, raw, final };
}
