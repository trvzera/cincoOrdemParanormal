// Cada ritual aparece uma única vez. O elemento de Varia é escolhido ao aprender.
const firstCircle = {
  Varia: ["Amaldiçoar Arma"],
  Conhecimento: ["Compreensão Paranormal", "Enfeitiçar", "Perturbação", "Ouvir os Sussurros", "Tecer Ilusão", "Terceiro Olho"],
  Energia: ["Amaldiçoar Tecnologia", "Coincidência Forçada", "Eletrocussão", "Embaralhar", "Luz", "Polarização Caótica"],
  Morte: ["Cicatrização", "Consumir Manancial", "Decadência", "Definhar", "Espirais da Perdição", "Nuvem de Cinzas"],
  Sangue: ["Arma Atroz", "Armadura de Sangue", "Corpo Adaptado", "Distorcer Aparência", "Fortalecimento Sensorial", "Ódio Incontrolável"],
  Medo: ["Cinerária"],
};

// Índice por círculo e elemento, pp. 122–123.
const ritualCatalog = [firstCircle, {
  Conhecimento: ["Aprimorar Mente", "Detecção de Ameaças", "Esconder dos Olhos", "Invadir Mente", "Localização"],
  Energia: ["Chamas do Caos", "Contenção Fantasmagórica", "Dissonância Acústica", "Sopro do Caos", "Tela de Ruído"],
  Morte: ["Desacelerar Impacto", "Eco Espiral", "Paradoxo", "Miasma Entrópico", "Velocidade Mortal"],
  Sangue: ["Aprimorar Físico", "Descarnar", "Flagelo de Sangue", "Hemofagia", "Transfusão Vital"],
  Medo: ["Proteção contra Rituais", "Rejeitar Névoa"],
}, {
  Conhecimento: ["Alterar Memória", "Contato Paranormal", "Mergulho Mental", "Vidência"],
  Energia: ["Convocação Instantânea", "Salto Fantasma", "Transfigurar Água", "Transfigurar Terra"],
  Morte: ["Âncora Temporal", "Barganha Insana", "Poeira da Podridão", "Tentáculos de Lodo", "Zerar Entropia"],
  Sangue: ["Ferver Sangue", "Forma Monstruosa", "Purgatório", "Vomitar Pestes"],
  Medo: ["Dissipar Ritual"],
}, {
  Conhecimento: ["Controle Mental", "Inexistir", "Possessão"],
  Energia: ["Alterar Destino", "Deflagração de Energia", "Teletransporte"],
  Morte: ["Convocar o Algoz", "Distorção Temporal", "Fim Inevitável"],
  Sangue: ["Capturar o Coração", "Invólucro de Carne", "Vínculo de Sangue"],
  Medo: ["Canalizar o Medo", "Conhecendo o Medo", "Lâmina do Medo", "Medo Tangível", "Presença do Medo"],
}].flatMap((elements, index) => Object.entries(elements).flatMap(([element, names]) => names.map((name) => ({
  id: element + "/" + name, name, element, circle: index + 1, variable: element === "Varia",
}))));

const ritualElements = ["Sangue", "Energia", "Morte", "Conhecimento", "Medo", "Varia"];

const variableElements = ["Conhecimento", "Energia", "Morte", "Sangue"];

function resolveRitual(entry, element) {
  if (entry.element !== "Varia") return entry;
  if (!variableElements.includes(element)) return null;
  // Mantenha os IDs usados pelas fichas que já conheciam uma versão elemental.
  const id = entry.homebrew ? entry.id : element + "/" + entry.name;
  return { ...entry, id, variable: true, element };
}

function savedRitual(saved) {
  if (saved && typeof saved === "object") {
    const homebrew = saved.homebrew ?? !ritualCatalog.some(ritual => ritual.name === saved.name);
    const circle = Number(saved.circle ?? saved.custom?.circle);
    return { ...saved, homebrew, ...(Number.isInteger(circle) && {circle}) };
  }
  if (typeof saved !== "string") return saved;
  const found = ritualCatalog.find((ritual) => ritual.id === saved || ritual.name === saved);
  if (found) return found;
  for (const entry of ritualCatalog.filter((item) => item.variable)) {
    const element = variableElements.find((name) =>
      saved === name + "/" + entry.name || saved === entry.name + " · " + name);
    if (element) return resolveRitual(entry, element);
  }
}

function ritualIdentity(entry) {
  return String(entry.id ?? entry.name);
}

function accessoryRitualKey(entry) {
  return "ficha:" + ritualIdentity(entry);
}

function elementalPower(character, name, element) {
  return character.addedAbilities?.some(power => !power.homebrew && power.name === name &&
    power.element === element && (power.learnedNex || 0) <= character.nex) || false;
}

function ritualDifficulty(agent, element) {
  const limit = agent.nex === 99 ? 20 : agent.nex / 5;
  return 10 + limit + (equipmentAttributes(agent).Presença ?? 0) + Number(equippedWith(agent, "Potência")) +
    (activePower(agent,"Rituais Eficientes") ? 5 : 0) +
    (element && elementalPower(agent,"Especialista em Elemento",element) ? 2 : 0);
}
