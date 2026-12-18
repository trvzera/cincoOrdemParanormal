// A identificação original continua sendo usada pelos cálculos e pré-requisitos.
const compareNames = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true }).compare;
const circleCost = [0, 1, 3, 6, 10];
const abilityCosts = {
  Improvisar: "2 PE + 2 PE por categoria",
  "Ataque Especial": "2 a 5", Perito: "2 a 5", "Engenhosidade": "+2 ou +4",
  "Técnica Secreta": "2 PE por efeito", "Na Trilha Certa": "1 PE por sucesso",
  "Discurso Motivador": "4 ou 8", "Segurar o Gatilho": "2 PE por ataque já feito",
  "Ampliar Ritual": "+2", "Acelerar Ritual": "+4", "Arma de Sangue": "2 PE para criar, 1 PE para atacar",
  "Preparado para Tudo": "3 PE por categoria", "Força Opressora": "1 PE por manobra",
};
const fixedCosts = {
  1: "Faro para Pistas|Espírito Cívico|Ataque de Oportunidade|Golpe Demolidor|Presteza Atlética|Tiro de Cobertura|Estrategista|Cai Dentro|Mãos Rápidas|Movimento Tático|Disparo Letal|Ataque Furtivo|Eloquência|Remendão|Campo Protetor",
  2: "Eclético|Saber é Poder|110%|Processo Otimizado|Posição de Combate|Motor de Busca|Desbravador|Impostor|Incansável|Sentido Tático|Inspirar Confiança|Brecha na Guarda|Revidar|Ataque Extra|Duro de Matar|Conhecimento Aplicado|Nerd|Pensamento Ágil|Disparo Impactante|Paramédico|Equipe de Trauma|Camuflar Ocultismo|Guiado pelo Paranormal|Abraçar a Dor|Gladiador Paranormal|Conjuração Marcial|Manipular Entropia",
  3: "Assassinar|Sombra Fugaz|Surto Temporal",
  5: "Oficial Comandante|Surto de Adrenalina|Truque de Mestre",
  10: "Reanimação",
};
for (const [cost, names] of Object.entries(fixedCosts)) {
  for (const name of names.split("|")) abilityCosts[name] = cost;
}

function abilityGroup(entry, initial, character) {
  if (initial) {
    const origin = character.homebrew?.ability || origins.find((item) => item.name === character.origin)?.ability;
    return entry.name === origin ? "Origem" : "Classe";
  }
  if (entry.homebrew) return "Homebrews";
  if (entry.group === "Paranormal") return "Poderes paranormais";
  if (entry.nex) return "Trilha · " + entry.category;
  return entry.category === "Habilidades de classe" ? "Classe" : "Poderes de classe";
}

function ritualTarget(name, target) {
  if (name === "Dissipar Ritual") return "Alvo ou área";
  if (/^(nuvem|explosão|esfera|círculo|emanação|área|\d+ cubos|varia)/i.test(target)) return "Área";
  if (/^(ilusão|buraco negro|1 enxame)/i.test(target)) return "Efeito";
  return "Alvo";
}

function cardData(entry, ritual) {
  const book = ritual && !entry.homebrew && ritualDescriptions[entry.name];
  const [action, range, target, duration, resistance] = book?.details || [];
  const base = {
    name: entry.name, element: entry.element || "", circle: entry.circle,
    cost: ritual ? String(circleCost[entry.circle] ?? "") : entry.homebrew ? "" : abilityCosts[entry.name] || "",
    execution: action && (action === "reação" ? "Reação" : "Ação " + action),
    range, target, targetLabel: ritualTarget(entry.name, target), duration, resistance,
    description: book ? book.effect : entry.homebrew || ritual ? entry.description : abilityDescription(entry),
  };
  if (!ritual && entry.group === "Paranormal" && !entry.element && entry.category !== "Varia") {
    base.element = entry.category;
  }
  for (const version of book?.upgrades || []) {
    const key = version.startsWith("Discente") ? "discente" : "verdadeiro";
    base[key] = version.replace(/^(Discente|Verdadeiro) /, "").replace(/(\d)º(?=[ )])/, "$1º círculo");
  }
  return { ...base, ...entry.custom };
}

function ownedEntries(character, ritual) {
  const fields = ritual ? ["rituals"] : ["abilities", "addedAbilities"];
  const rows = fields.flatMap((field) => (character[field] || []).map((saved, index) => {
    const initial = field === "abilities";
    let entry = saved;
    if (initial) {
      const origin = character.homebrew;
      const homebrew = Boolean(origin && origin.ability === saved && index === character.abilities.length - 1);
      entry = { name: saved, homebrew, description: homebrew ? origin.effect : undefined,
        custom: character.initialEdits?.[index] };
    } else if (ritual) {
      entry = savedRitual(saved) || { name: String(saved), homebrew: true };
    }
    const data = cardData(entry, ritual);
    const group = ritual ? data.element || "Outros" : abilityGroup(entry, initial, character);
    return { field, index, entry, data, group, ritual };
  }));
  return rows.sort((a, b) => compareNames(a.group, b.group) || compareNames(a.data.name, b.data.name));
}
