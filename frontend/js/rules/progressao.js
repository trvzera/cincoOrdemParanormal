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
  if (entry.homebrew || !entry.category?.startsWith("Poderes de ")) return character.nex;
  const used = new Set((character.addedAbilities || [])
    .filter((item) => item.category?.startsWith("Poderes de ") && !item.homebrew)
    .map((item) => item.learnedNex));
  return [...powerLevels].reverse().find((nex) => nex <= character.nex && nex >= (abilityRequirements[entry.name]?.nex || 0) &&
    !used.has(nex) && !character.trainingPowers?.includes(nex)) || character.nex;
}
