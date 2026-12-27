// Apenas requisitos de aquisição. Custos de uso, kits e componentes são conferidos na cena.
const abilityRequirements = {
  "Armamento Pesado": { Força: 2 },
  "Combater com Duas Armas": { Agilidade: 3, skills: [["Luta", "Pontaria"]] },
  "Combate Defensivo": { Intelecto: 2 },
  "Golpe Demolidor": { Força: 2, skills: [["Luta"]] },
  "Proteção Pesada": { nex: 30 },
  "Reflexos Defensivos": { Agilidade: 2 },
  "Saque Rápido": { skills: [["Iniciativa"]] },
  "Segurar o Gatilho": { nex: 60 },
  "Sentido Tático": { Intelecto: 2, skills: [["Percepção"], ["Tática"]] },
  "Tanque de Guerra": { ability: "Proteção Pesada" },
  "Tiro Certeiro": { skills: [["Pontaria"]] },
  "Conhecimento Aplicado": { Intelecto: 2 },
  Hacker: { skills: [["Tecnologia"]] },
  "Mãos Rápidas": { Agilidade: 3, skills: [["Crime"]] },
  "Movimento Tático": { skills: [["Atletismo"]] },
  Engenhosidade: { nex: 40, ability: "Eclético" },
  "Fluxo de Poder": { nex: 60 },
  "Mestre em Elemento": { nex: 45, ability: "Especialista em Elemento" },
  "Ritual Potente": { Intelecto: 2 },
  "Expansão de Conhecimento": { powers: 1 },
  Precognição: { powers: 1 },
  "Campo Protetor": { powers: 1 },
  "Golpe de Sorte": { powers: 1 },
  "Manipular Entropia": { powers: 1 },
  "Escapar da Morte": { powers: 1 },
  "Surto Temporal": { powers: 2 },
  "Anatomia Insana": { powers: 2 },
  "Sangue Fervente": { powers: 2 },
  "Sangue Vivo": { powers: 1 },
};
const elementalChoices = ["Especialista em Elemento", "Mestre em Elemento", "Resistir a <Elemento>"];
const repeatablePowers = ["Transcender", "Aprender Ritual", "Treinamento em Perícia"];

function knownPowers(character) {
  return (character.addedAbilities || []).filter((power) => !power.homebrew);
}

function expansionSlots(character) {
  const powers = knownPowers(character);
  const grants = powers.filter(power => power.name === "Expansão de Conhecimento" &&
    (power.learnedNex || 0) <= character.nex).length;
  const borrowed = powers.filter(power => power.group !== character.className && power.category?.startsWith("Poderes de ")).length;
  return Math.max(0, grants * (affinityOf(character) === "Conhecimento" ? 2 : 1) - borrowed);
}

function abilityIssues(character, entry, active = trainingState(character).active) {
  if (entry.homebrew) return [];
  const { name, group, category, element } = entry;
  const rules = abilityRequirements[name] || {};
  const owned = knownPowers(character);
  const count = (title) => owned.filter((power) => power.name === title).length;
  const has = (title) => count(title) || character.abilities?.includes(title);
  const isPower = category.startsWith("Poderes de ");
  const otherClass = group !== character.className;
  const problems = [];
  const minimum = Math.max(entry.nex || 0, rules.nex || 0, isPower && !otherClass ? 15 : 0);
  if (group === "Paranormal") {
    const grants = count("Transcender") + Number(!character.homebrew && character.origin === "Cultista Arrependido");
    const paranormal = owned.filter((power) => power.group === "Paranormal");
    if (paranormal.length >= grants) problems.push("Uma escolha disponível de Transcender ou da origem Cultista Arrependido");
    if (rules.powers) {
      const learned = (character.rituals || []).map(savedRitual)
        .filter((item) => item?.learnedByPower && item.element === category).length;
      const total = paranormal.filter((power) => (power.element || power.category) === category).length + learned;
      if (total < rules.powers) problems.push(`${category} ${rules.powers} (você tem ${total})`);
    }
    if (name === "Aprender Ritual" && count(name) >= (character.attributes?.Intelecto ?? 0)) {
      problems.push("Limite de rituais por Intelecto atingido");
    }
  } else if (otherClass) {
    if (!isPower || !expansionSlots(character)) {
      problems.push(isPower
        ? "Este poder é de " + group + ". Para aprendê-lo com outra classe, você precisa de uma escolha livre de Expansão de Conhecimento"
        : "Esta habilidade exige a classe " + group);
    }
  }
  if (character.nex < minimum) problems.push("NEX " + minimum + "%");
  for (const attr of ["Agilidade", "Força", "Intelecto"]) {
    if ((character.attributes?.[attr] ?? 0) < rules[attr]) problems.push(attr + " " + rules[attr]);
  }
  const skillsNeeded = category === "Médico de Campo" ? [["Medicina"]] : rules.skills || [];
  for (const options of skillsNeeded) {
    if (!options.some((skill) => active[skill] >= 5)) problems.push("Treinamento em " + options.join(" ou "));
  }
  if (rules.ability && !has(rules.ability)) problems.push(rules.ability);
  if (name === "Mestre em Elemento" && has(rules.ability) && element &&
      !owned.some((power) => power.name === rules.ability && (!power.element || power.element === element))) {
    problems.push("Especialista em Elemento de " + element);
  }
  if (name === "Ritual Predileto" && !character.rituals?.length) problems.push("Conhecer um ritual");
  if (entry.nex) {
    const tracks = owned.filter((power) => power.group === group && power.nex);
    const prior = abilityCatalog.find((power) => power.group === group && power.category === category &&
      power.nex === ({ 40: 10, 65: 40, 99: 65 })[entry.nex]);
    if (prior && !has(prior.name)) problems.push(prior.name);
    const others = new Set(tracks.filter((power) => power.category !== category).map((power) => power.category));
    if (entry.nex === 10 && others.size) {
      if (others.size > 1) problems.push("Versatilidade já utilizada");
      else if (character.nex < 50) problems.push("Versatilidade em NEX 50%");
    }
    if (entry.nex > 10 && tracks.some((power) => power.category !== category && power.nex > 10)) {
      problems.push("Somente a trilha principal pode avançar além de 10%");
    }
  }
  if (isPower && !otherClass && character.nex >= 15) {
    const available = powerLevels.filter((level) => level <= character.nex).length;
    const classPowers = owned.filter((power) => power.group === group && power.category === category);
    const training = (character.trainingPowers || []).filter((level) => level <= character.nex).length;
    const extraTraining = Math.max(0, training - count("Treinamento em Perícia"));
    const versatility = Number(owned.filter((power) => power.group === group && power.nex === 10).length > 1);
    if (classPowers.length + extraTraining + versatility >= available) {
      problems.push("Todas as escolhas de poder de classe deste NEX estão em uso");
    }
  }
  return problems;
}

// Cada avanço abre uma vaga de até certo círculo. Preencha as menores primeiro
// para que apagar, substituir ou cadastrar rituais fora de ordem seja seguro.
function ritualIssues(character, entry, allowPower = true) {
  const { nex, attributes } = character;
  const powers = knownPowers(character);
  const has = (name) => powers.some((power) => power.name === name);
  const known = (character.rituals || []).map(savedRitual).filter(Boolean);
  const isFearPower = (ritual) => !ritual.homebrew && ritual.element === "Medo" && ritual.circle === 4;
  if (isFearPower(entry)) {
    return nex >= 99 && has(entry.name) ? [] : ["Poder de trilha " + entry.name + " em NEX 99%"];
  }
  const occultist = character.className === "Ocultista" || has("Escolhido pelo Outro Lado");
  const minimums = occultist ? [5, 25, 55, 85] : [5, 45, 75];
  const minimum = minimums[entry.circle - 1];
  if (!minimum) return ["O 4º círculo exige Escolhido pelo Outro Lado"];
  if (nex < minimum) return ["NEX " + minimum + "% para o " + entry.circle + "º círculo"];
  const slots = [];
  if (occultist) {
    slots.push(1, 1, 1);
    for (let level = 2; level <= (nex === 99 ? 20 : nex / 5); level++) {
      slots.push(minimums.filter((threshold) => threshold <= level * 5).length);
    }
    if (has("Saber Ampliado")) minimums.forEach((level, i) => { if (nex >= level) slots.push(i + 1); });
    if (nex >= 40 && has("Grimório Ritualístico")) {
      for (let i = 0; i < attributes.Intelecto; i++) slots.push(2);
      if (nex >= 55) slots.push(3);
      if (nex >= 85) slots.push(4);
    }
  }
  const powerLimit = Math.min(attributes?.Intelecto ?? 0, powers.filter((power) => power.name === "Aprender Ritual").length);
  if (!occultist && !powerLimit) return ["Aprender Ritual e Intelecto 1 ou mais"];
  const maxByPower = nex >= 75 ? 3 : nex >= 45 ? 2 : 1;
  if (allowPower) for (let i = 0; i < powerLimit; i++) slots.push(maxByPower);
  slots.sort((a, b) => a - b);
  // Reservas adquiridas com Aprender Ritual não consomem as vagas de ocultista.
  const spells = known.filter((ritual) => !isFearPower(ritual) && (allowPower || !ritual.learnedByPower));
  spells.push(entry);
  if (has("Lâmina Maldita")) {
    const curse = spells.findIndex((ritual) => ritual.variable);
    if (curse !== -1) spells.splice(curse, 1);
  }
  for (const spell of spells.sort((a, b) => b.circle - a.circle)) {
    const index = slots.findIndex((circle) => circle >= spell.circle);
    if (index === -1) return ["Sem vagas para este círculo. Avance o NEX ou adquira Aprender Ritual, se possível"];
    slots.splice(index, 1);
  }
  return [];
}
