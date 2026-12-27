// Tabelas 1.2 a 1.5. A última etapa é 99%, não 100%.
const classMilestones = {
  Combatente: {
    5: "Ataque Especial (2 PE, +5)", 25: "Ataque Especial (3 PE, +10)",
    55: "Ataque Especial (4 PE, +15)", 85: "Ataque Especial (5 PE, +20)",
  },
  Especialista: {
    5: "Eclético e Perito (2 PE, +1d6)", 25: "Perito (3 PE, +1d8)",
    40: "Engenhosidade (veterano) e habilidade de trilha", 55: "Perito (4 PE, +1d10)",
    75: "Engenhosidade (expert) e poder de especialista", 85: "Perito (5 PE, +1d12)",
  },
  Ocultista: {
    5: "Escolhido pelo Outro Lado (1º círculo)", 25: "Escolhido pelo Outro Lado (2º círculo)",
    55: "Escolhido pelo Outro Lado (3º círculo)", 85: "Escolhido pelo Outro Lado (4º círculo)",
  },
};

function progression(className) {
  if (className === "Sobrevivente") return [{ nex: 0, limit: 1, feature: "Estágio 1 · Empenho" }];
  return Array.from({ length: 20 }, (_, index) => {
    const limit = index + 1;
    const nex = Math.min(99, limit * 5);
    let feature = classMilestones[className][nex];
    if (!feature && nex % 15 === 0) feature = "Poder de " + className.toLowerCase();
    if (!feature && [10, 40, 65, 99].includes(nex)) feature = "Habilidade de trilha";
    if ([35, 70].includes(nex)) feature = "Grau de treinamento";
    if ([20, 80, 95].includes(nex)) feature = "Aumento de atributo";
    if (nex === 50) feature = "Aumento de atributo e versatilidade";
    return { nex, limit, feature };
  });
}

function acquisitionLevel(entry, character) {
  if (entry.homebrew || entry.group !== character.className || !entry.category?.startsWith("Poderes de ")) return character.nex;
  const used = new Set((character.addedAbilities || [])
    .filter((item) => item.group === character.className && item.category?.startsWith("Poderes de ") && !item.homebrew)
    .map((item) => item.learnedNex));
  return [...powerLevels].reverse().find((nex) => nex <= character.nex && nex >= (abilityRequirements[entry.name]?.nex || 0) &&
    !used.has(nex) && !character.trainingPowers?.includes(nex)) || character.nex;
}

// O NEX escolhido calcula os recursos imediatamente. As escolhas pendentes são
// validadas com o NEX de cada etapa, inclusive depois de recarregar a ficha.
function pendingLevels(character, target) {
  const pending = (character.pendingNex || []).filter((level) => level <= target);
  const crossed = progression(character.className).filter(({ nex }) => character.nex < nex && nex <= target);
  return [...new Set([...pending, ...crossed.map(({ nex }) => nex)])].sort((a, b) => a - b);
}

function atLevel(character, nex) {
  const available = (item) => !item.learnedNex || item.learnedNex <= nex;
  return { ...character, nex, addedAbilities: (character.addedAbilities || []).filter(available),
    rituals: (character.rituals || []).filter(available) };
}

// Versatilidade concede só a habilidade de 10% de uma segunda trilha.
// Se uma ficha livre tiver duas trilhas indistinguíveis, deixe a decisão para o jogador.
function trackGains(character, after, target) {
  if (target <= after) return [];
  const owned = knownPowers(character).filter(a => a.group === character.className && a.nex);
  const main = owned.filter(a => a.nex > 10 || a.learnedNex === 10);
  const candidates = main.length ? main : owned.filter(a => a.learnedNex !== 50);
  const tracks = new Set(candidates.map(a => a.category));
  if (tracks.size !== 1) return [];
  const [category] = tracks;
  const gains = [];
  for (const nex of [40, 65, 99]) {
    if (nex <= after || nex > target || owned.some(a => a.nex === nex)) continue;
    const entry = abilityCatalog.find(a => a.group === character.className && a.category === category && a.nex === nex);
    if (!entry || character.abilities?.includes(entry.name)) continue;
    const current = atLevel({ ...character, addedAbilities: [...character.addedAbilities, ...gains] }, nex);
    if (abilityIssues(current, entry).length) continue;
    gains.push({ ...entry, learnedNex: nex });
  }
  return gains;
}

function levelActions(character, nex) {
  const current = atLevel(character, nex);
  const { className, addedAbilities, rituals } = current;
  const has = (name) => addedAbilities.some((entry) => !entry.homebrew && entry.name === name);
  const choices = [];
  function add(key, label, already = false) {
    const id = nex + "/" + key;
    choices.push({ key, label, id, done: already || Boolean(character.guideDone?.includes(id)) });
  }
  const fromLevel = addedAbilities.filter((entry) => entry.learnedNex === nex && !entry.homebrew);
  if ([10, 40, 65, 99].includes(nex)) {
    const learned = addedAbilities.find(a => !a.homebrew && a.group === className && a.nex === nex);
    const label = learned ? learned.custom?.name || learned.name : nex === 10 ? "Escolher trilha" : "Habilidade de trilha";
    add("track", label, Boolean(learned));
  }
  if ([20, 50, 80, 95].includes(nex)) {
    const expected = 9 + [20, 50, 80, 95].filter((n) => n <= nex).length;
    add("attribute", "Aumentar um atributo", Object.values(character.attributes).reduce((sum, value) => sum + value, 0) >= expected);
  }
  if (powerLevels.includes(nex)) {
    add("power", nex === 50 ? "Versatilidade" : "Poder de " + className.toLowerCase(),
      fromLevel.some((a) => a.group === className && (a.category?.startsWith("Poderes de ") || a.nex === 10)) ||
      current.trainingPowers?.includes(nex));
  }
  if (nex === 35 || nex === 70) add("grades", "Avançar graus de treinamento", !trainingState(current).advanceLeft);
  if (current.trainingPowers?.includes(nex)) add("training", "Treinar duas perícias", !trainingState(current).powerLeft);
  if (fromLevel.some((item) => item.name === "Transcender")) {
    add("paranormal", "Escolher poder paranormal", fromLevel.some((a) => a.group === "Paranormal"));
  }
  if (fromLevel.some((item) => item.name === "Aprender Ritual")) {
    add("learn", "Aprender ritual pelo poder", rituals.some((r) => r.learnedNex === nex && r.learnedByPower));
  }
  if (className === "Ocultista") {
    const circle = 1 + [25,55,85].filter((level) => nex >= level).length;
    add("ritual", "Aprender ritual · até " + circle + "º círculo",
      rituals.some((r) => r.learnedNex === nex && !r.learnedByPower && !r.specialGrant));
    if (has("Saber Ampliado") && [10,25,55,85].includes(nex)) add("expanded", "Saber Ampliado · ritual adicional");
    if (has("Grimório Ritualístico") && [40,55,85].includes(nex) && (nex !== 40 || current.attributes.Intelecto)) {
      add("book", "Grimório Ritualístico");
    }
    if (has("Lâmina Maldita") && nex === 10) add("curse", "Amaldiçoar Arma", rituals.some((r) => savedRitual(r)?.variable));
    if (nex === 99 && fromLevel.some((item) => item.nex === 99)) add("fear", "Ritual de Medo da trilha");
  }
  return choices;
}
