// A identificação original continua sendo usada pelos cálculos e pré-requisitos.
const compareNames = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true }).compare;
const circleCost = [0, 1, 3, 6, 10];
const abilityCosts = {
  Improvisar: "2 PE + 2 PE por categoria", Estrategista: "1 PE por aliado",
  "Criar Selo": "PE do ritual", "Anular Ritual": "PE do ritual",
  "Ataque Especial": "2 a 5", Perito: "2 a 5", "Engenhosidade": "+2 ou +4",
  "Técnica Secreta": "2 PE por efeito", "Na Trilha Certa": "1 PE por sucesso",
  "Discurso Motivador": "4 ou 8", "Segurar o Gatilho": "2 PE por ataque já feito",
  "Ampliar Ritual": "+2", "Acelerar Ritual": "+4", "Arma de Sangue": "2 PE para criar, 1 PE para atacar",
  "Preparado para Tudo": "3 PE por categoria", "Força Opressora": "1 PE por manobra",
};
const fixedCosts = {
  0: "Investigação Científica|Destemido",
  1: "Empenho|Fraternidade Gaudéria|Faro para Pistas|Espírito Cívico|Ataque de Oportunidade|Golpe Demolidor|Presteza Atlética|Tiro de Cobertura|Cai Dentro|Mãos Rápidas|Movimento Tático|Disparo Letal|Ataque Furtivo|Eloquência|Remendão|Campo Protetor",
  2: "Aula de Campo|Bagagem de Leitura|Eclético|Saber é Poder|110%|Processo Otimizado|Posição de Combate|Motor de Busca|Desbravador|Impostor|Incansável|Sentido Tático|Inspirar Confiança|Brecha na Guarda|Revidar|Ataque Extra|Duro de Matar|Conhecimento Aplicado|Nerd|Pensamento Ágil|Disparo Impactante|Paramédico|Equipe de Trauma|Camuflar Ocultismo|Guiado pelo Paranormal|Abraçar a Dor|Gladiador Paranormal|Conjuração Marcial|Manipular Entropia",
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

const contextualBonuses = new Map(Object.entries({
  "Antes Só...": "+1 na Defesa, nas perícias e no limite de PE quando estiver sozinho",
  "Reflexos Defensivos": "+2 na Defesa e nos testes de resistência",
  "Técnica Medicinal": "Intelecto na cura",
  "Ritual Potente": "Intelecto no dano ou na cura do ritual",
  "Mira de Elite": "Intelecto no dano com balas longas",
  "Tiro Certeiro": "Agilidade no dano com armas de disparo",
  "Golpe Pesado": "+1 dado de dano corpo a corpo",
  "Tanque de Guerra": "+2 de Defesa e RD na proteção pesada",
  "Bagagem de Leitura": "Treinado na perícia escolhida até o fim da cena",
  "Potência Máxima": "Dobra Ataque Especial com armas corpo a corpo",
  "Ataque Furtivo": "+1d6 / +2d6 / +3d6 / +4d6 de dano conforme o NEX",
}));

function cardData(entry, ritual) {
  const book = ritual && !entry.homebrew && ritualDescriptions[entry.name];
  const [action, range, target, duration, resistance] = book?.details || [];
  const circle = ritual ? Number(entry.custom?.circle ?? entry.circle) || undefined : entry.circle;
  const base = {
    name: entry.name, element: entry.element || "", circle,
    cost: ritual ? String(circleCost[circle] ?? "") : entry.homebrew ? "" : abilityCosts[entry.name] || "",
    execution: action && (action === "reação" ? "Reação" : "Ação " + action),
    range, target, targetLabel: ritualTarget(entry.name, target), duration, resistance,
    intro: entry.homebrew ? "" : (ritual ? ritualIntros : abilityIntros)[entry.name],
    description: book ? book.effect : entry.homebrew || ritual ? entry.description : abilityDescription(entry),
  };
  if (!ritual && entry.group === "Paranormal" && !entry.element && (entry.category !== "Varia" || entry.name === "Aprender Ritual")) {
    base.element = entry.category;
  }
  for (const version of book?.upgrades || []) {
    const key = version.startsWith("Discente") ? "discente" : "verdadeiro";
    base[key] = version.replace(/^(Discente|Verdadeiro) /, "").replace(/(\d)º(?=[ )])/, "$1º círculo");
  }
  const modifiers = (base.description || "").match(/\+\d+(?:d\d+)?\b(?!\s*PE\b)/gi) || [];
  base.bonus = entry.bonus ?? (!entry.homebrew ?
    defaultEntryBonus(entry.name) ?? contextualBonuses.get(entry.name) ?? [...new Set(modifiers)].join(" / ") : "");
  base.bonusLabel = !entry.homebrew ? automatedBonuses.get(entry.name)?.label : "";
  const trackNex = !ritual && !entry.homebrew ? entry.nex : null;
  return { ...base, ...entry.custom, circle, trackNex };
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
        bonus: homebrew ? origin.bonus : undefined, custom: character.initialEdits?.[index] };
    } else if (ritual) {
      entry = savedRitual(saved) || { name: String(saved), homebrew: true };
    }
    const data = cardData(entry, ritual);
    const group = ritual ? data.element || "Outros" : abilityGroup(entry, initial, character);
    return { field, index, entry, data, group, ritual };
  }));
  return rows.sort((a, b) => compareNames(a.group, b.group) ||
    (a.data.trackNex || 0) - (b.data.trackNex || 0) || compareNames(a.data.name, b.data.name));
}

function conjurationHomebrews(character) {
  return ownedEntries(character,true).filter(({entry,data}) =>
    entry.homebrew && data.circle === 1 && data.element !== "Varia");
}

function combatEntryKey({field,entry}) {
  return [field,entry.id ?? entry.name,entry.learnedNex ?? ""].join("/");
}

function entrySource(character, {entry,ritual}) {
  if (entry.acquiredFrom) return entry.acquiredFrom;
  if (ritual && entry.learnedByPower) return "Aprender Ritual";
  if (ritual && entry.specialGrant) {
    if (entry.name === "Amaldiçoar Arma" && entry.learnedNex === 10 && activePower(character,"Lâmina Maldita")) return "Lâmina Maldita";
    if (entry.learnedNex === 99 && entry.element === "Medo") return entry.name;
    const sources = [["book","Grimório Ritualístico"],["expanded","Saber Ampliado"]]
      .filter(([key]) => character.guideDone?.includes(entry.learnedNex + "/" + key));
    if (sources.length === 1) return sources[0][1];
  }
  if (entry.homebrew || ritual) return "";
  if (entry.group === "Paranormal") {
    if (entry.learnedNex && character.addedAbilities?.some(power =>
      !power.homebrew && power.name === "Transcender" && power.learnedNex === entry.learnedNex)) return "Transcender";
    if (character.origin === "Cultista Arrependido" && !character.homebrew &&
        !character.addedAbilities?.some(power => !power.homebrew && power.name === "Transcender")) return "Cultista Arrependido";
  }
  if (entry.group && entry.group !== character.className && entry.category?.startsWith("Poderes de ") &&
      activePower(character,"Expansão de Conhecimento")) return "Expansão de Conhecimento";
  if (entry.nex === 10 && entry.learnedNex === 50) return "Versatilidade";
  return "";
}

const integratedAbilityEffects = {
  "Ataque Especial":"Distribuição de bônus e rolagens de ataque e dano",
  "Potência Máxima":"Dobra os bônus de Ataque Especial em corpo a corpo",
  "Perito":"Custo, dado de bônus e rolagem na especialidade escolhida",
  "Eclético":"Grau de treinamento no teste escolhido",
  "Engenhosidade":"Grau de treinamento no teste escolhido",
  "Empenho":"Bônus na perícia escolhida",
  "Destemido":"Bônus na perícia escolhida quando o mestre confirma a condição",
  "Desbravador":"Bônus de Adestramento ou Sobrevivência ao usar",
  "Faro para Pistas":"Bônus e rolagem ao procurar pistas",
  "Processo Otimizado":"Bônus na rolagem selecionada",
  "Saber é Poder":"Bônus na rolagem de Intelecto",
  "110%":"Bônus na rolagem de Força ou Agilidade",
  "Investigação Científica":"Busca por pistas com Ciências",
  "Bagagem de Leitura":"Treinamento temporário na perícia escolhida",
  "Aula de Campo":"Registro do bônus e da duração para aplicar no aliado",
  "Fraternidade Gaudéria":"Bônus no ataque marcado contra o agressor",
  "Antes Só...":"Controle de isolamento e cálculo de perícias, Defesa e PE",
  "A Favorita":"Redução da categoria da arma escolhida",
  "Técnica Secreta":"Progressão da redução na categoria da arma favorita",
  "Máquina de Matar":"Categoria, dados de dano e ameaça da arma favorita",
  "Mão Pesada":"Bônus nos danos corpo a corpo",
  "Para Bellum":"Bônus nos danos de armas de fogo",
  "Ferramenta de Trabalho":"Proficiência, ataque, dano e ameaça da arma escolhida",
  "Ferramenta Favorita":"Redução da categoria do equipamento escolhido",
  "Mochila de Utilidades":"Redução da categoria e da carga do item escolhido",
  "Remendão":"Redução da categoria de equipamentos gerais",
  "Ferramentas Paranormais":"Redução da categoria do item paranormal escolhido",
  "Inventário Otimizado":"Inclui Intelecto no cálculo da carga",
  "Armamento Pesado":"Proficiência com armas pesadas",
  "Proteção Pesada":"Proficiência com proteção pesada e escudo",
  "Tanque de Guerra":"Defesa e resistência ao dano com proteção pesada",
  "Ninja Urbano":"Proficiência e bônus de dano com armas elegíveis",
  "Balística Avançada":"Proficiência e bônus de dano com armas de fogo",
  "Mira de Elite":"Proficiência e dano com armas de balas longas",
  "Artista Marcial":"Perfil de ataque desarmado",
  "Golpe de Sorte":"Margem de ameaça das armas",
  "Golpe Pesado":"Dado adicional de dano corpo a corpo",
  "Tiro Certeiro":"Agilidade no dano de armas de disparo",
  "Fluxo de Poder":"Limite de rituais sustentados na campanha",
  "Tatuagem Ritualística":"Redução de PE em rituais pessoais sobre você",
  "Ritual Potente":"Intelecto nas rolagens de dano e cura de rituais",
  "Ritual Predileto":"Redução de PE no ritual conhecido escolhido na ficha",
  "Mestre em Elemento":"Reduz em 1 PE o custo dos rituais do elemento escolhido",
  "Especialista em Elemento":"Aumenta em 2 a DT de resistência dos rituais do elemento escolhido",
  "Rituais Eficientes":"Aumenta em 5 a DT de resistência dos seus rituais",
  "Expansão de Conhecimento":"Escolha de poder de outra classe e segunda escolha com afinidade",
  "Reflexos Defensivos":"Defesa e rolagens opcionais de resistência",
  "Precognição":"Defesa, rolagens de resistência e imunidade a Desprevenido com afinidade",
  "Mente Sã":"Rolagem de resistência contra efeitos paranormais",
  "Potencial Aprimorado":"PE máximos e ajuste por afinidade",
  "Casca Grossa":"PV máximos e Vigor na resistência do bloqueio",
  "Inquebrável":"Defesa e RD ao ficar machucado, com ações disponíveis enquanto morrendo",
  "Presença Poderosa":"Soma Presença ao limite de PE ao conjurar rituais",
  "Escolhido pelo Outro Lado":"Acesso a círculos e escolhas de rituais",
  "Saber Ampliado":"Vagas adicionais para aprender rituais",
  "Grimório Ritualístico":"Vagas de ritual por Intelecto",
  "Transcender":"Escolha de poder paranormal e ajuste da Sanidade do avanço",
  "Aprender Ritual":"Escolha e vagas adicionais de rituais",
  "Treinamento em Perícia":"Graus adicionais de treinamento",
  "Resistir a <Elemento>":"Resistência considerada ao receber dano elemental",
};

const partialAbilityEffects = {
  "Iniciativa Aprimorada":"+5 em Iniciativa. Use a ação adicional na mesa.",
  Sensitivo:"+5 nas três perícias. Aplique a penalidade em testes opostos na mesa.",
  "Sangue de Ferro":"PV máximos e Fortitude com afinidade. Confira as imunidades na mesa.",
  "Inabalável":"RD paranormal. Resolva o dano mental e a reação ao teste de Vontade na mesa.",
  Gatuno:"+5 em Atletismo e Crime. Use o deslocamento ao se esconder na mesa.",
  "Visão do Oculto":"+5 em Percepção. Resolva visão no escuro e camuflagem na mesa.",
  Hacker:"+5 em Tecnologia ao invadir um sistema da cena. Aplique o tempo da ação na mesa.",
  "Identificação Paranormal":"+10 ao rolar Ocultismo para identificar criatura, objeto ou ritual.",
};

function appliedAbilityEffect(character, { entry, group, ritual }) {
  if (ritual || entry.homebrew || entry.learnedNex > character.nex) return "";
  if (group === "Origem") {
    if (origins.find(item => item.name === character.origin)?.ability !== entry.name || character.homebrew) return "";
    const level = character.nex === 99 ? 20 : character.nex / 5;
    switch (entry.name) {
      case "Calejado": return level ? "+" + level + " PV máximos" : "";
      case "Cicatrizes Psicológicas": return level ? "+" + level + " SAN máxima" : "";
      case "Dedicação": return "+" + Math.max(1, Math.ceil(level / 2)) + " PE máximos" +
        (level ? " e +1 no limite de PE por turno" : "");
      case "Patrulha":
      case "Mobilidade Acrobática": {
        const [defense, speed] = parseEntryBonus(entry.name, entry.custom?.bonus) || parseEntryBonus(entry.name);
        return [defense && "+" + defense + " na Defesa", speed && "+" + speed + " m de deslocamento"].filter(Boolean).join(" e ");
      }
      case "Antes Só...": return character.solo ? "+1 na Defesa, nas perícias e no limite de PE por turno" : "";
    }
  }
  if (entry.name === "Inventário Otimizado") return "Intelecto incluído no cálculo da carga";
  if (entry.name === "Tanque de Guerra" && character.inventory?.some(item => item.kind === "heavy" && item.equipped)) {
    return "+2 na Defesa e na resistência a dano da proteção pesada";
  }
  return "";
}

// Só a ficha recebe as diferenças. O nome e o ID de regra continuam disponíveis
// para reconhecimento de poderes, mesmo quando o jogador troca o título.
function ownedChanges(character, row, values) {
  const { field, index, entry, ritual } = row;
  const items = [...character[field]];
  const changes = { [field]: items };
  if (field === "abilities") {
    changes.initialEdits = items.map((_, i) => character.initialEdits?.[i] ?? null);
  }
  if (!values) {
    items.splice(index, 1);
    changes.initialEdits?.splice(index, 1);
    const key = combatEntryKey(row);
    if (character.combatEntries?.includes(key) && !items.some(item =>
      combatEntryKey({field,entry:ritual ? savedRitual(item) || {name:item} :
        typeof item === "string" ? {name:item} : item}) === key)) {
      changes.combatEntries = character.combatEntries.filter(value => value !== key);
    }
    if (ritual && character.favoriteRitual === ritualIdentity(entry)) changes.favoriteRitual = "";
    if (field === "addedAbilities" && entry.name === "Treinamento em Perícia" && !entry.homebrew &&
        !items.some((item) => !item.homebrew && item.name === entry.name)) changes.trainingPowers = [];
    return changes;
  }

  const updated = { ...entry };
  delete updated.custom;
  if (field === "addedAbilities" && values.element !== row.data.element) updated.element = values.element;
  if (ritual) {
    updated.circle = Number(values.circle);
    updated.element = values.element;
    if (entry.variable && !entry.homebrew) updated.id = values.element + "/" + entry.name;
    if (character.favoriteRitual === ritualIdentity(entry) && ritualIdentity(updated) !== ritualIdentity(entry)) {
      changes.favoriteRitual = ritualIdentity(updated);
    }
    const key = combatEntryKey(row);
    if (character.combatEntries?.includes(key) && ritualIdentity(updated) !== ritualIdentity(entry)) {
      changes.combatEntries = [...new Set(character.combatEntries.map(value =>
        value === key ? combatEntryKey({field,entry:updated}) : value))];
    }
  }
  const base = cardData(updated, ritual);
  const custom = Object.fromEntries(Object.entries(values).filter(([key, value]) =>
    !(key === "bonus" && !value && !entry.homebrew && automatedBonuses.has(entry.name)) &&
    (Array.isArray(value) || String(base[key] ?? "") !== String(value))));
  if (field === "abilities") changes.initialEdits[index] = custom;
  else items[index] = { ...updated, custom };
  return changes;
}
