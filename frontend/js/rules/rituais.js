// Livro básico, p. 122. Amaldiçoar Arma tem uma versão para cada elemento.
const firstCircle = {
  Conhecimento: ["Amaldiçoar Arma", "Compreensão Paranormal", "Enfeitiçar", "Perturbação", "Ouvir os Sussurros", "Tecer Ilusão", "Terceiro Olho"],
  Energia: ["Amaldiçoar Arma", "Amaldiçoar Tecnologia", "Coincidência Forçada", "Eletrocussão", "Embaralhar", "Luz", "Polarização Caótica"],
  Morte: ["Amaldiçoar Arma", "Cicatrização", "Consumir Manancial", "Decadência", "Definhar", "Espirais da Perdição", "Nuvem de Cinzas"],
  Sangue: ["Amaldiçoar Arma", "Arma Atroz", "Armadura de Sangue", "Corpo Adaptado", "Distorcer Aparência", "Fortalecimento Sensorial", "Ódio Incontrolável"],
  Medo: ["Cinerária"],
};

// Índice por círculo e elemento, pp. 122–123. A versão de Amaldiçoar
// Arma precisa de um elemento escolhido, por isso aparece em Varia e no elemento correspondente.
const ritualCatalog = [firstCircle, {
  Conhecimento: ["Aprimorar Mente", "Detecção de Ameaças", "Esconder dos Olhos", "Invadir Mente", "Localização"],
  Energia: ["Chamas do Caos", "Contenção Fantasmagórica", "Dissonância Acústica", "Sopro do Caos", "Tela de Ruído"],
  Morte: ["Desacelerar Impacto", "Eco Espiral", "Paradoxo", "Miasma Entrópico", "Velocidade Mortal"],
  Sangue: ["Aprimorar Físico", "Descarnar", "Flagelo de Sangue", "Hemofagia", "Transfusão Vital"],
  Medo: ["Proteção contra Rituais", "Rejeitar Névoa"],
}, {
  Conhecimento: ["Alterar Memória", "Contato Paranormal", "Mergulho Mental", "Vidência"],
  Energia: ["Convocação Instantânea", "Salto Fantasma", "Transfigurar Água", "Transfigurar Terra"],
  Morte: ["Âncora Temporal", "Poeira da Podridão", "Tentáculos de Lodo", "Zerar Entropia"],
  Sangue: ["Ferver Sangue", "Forma Monstruosa", "Purgatório", "Vomitar Pestes"],
  Medo: ["Dissipar Ritual"],
}, {
  Conhecimento: ["Controle Mental", "Inexistir", "Possessão"],
  Energia: ["Alterar Destino", "Deflagração de Energia", "Teletransporte"],
  Morte: ["Convocar o Algoz", "Distorção Temporal", "Fim Inevitável"],
  Sangue: ["Capturar o Coração", "Invólucro de Carne", "Vínculo de Sangue"],
  Medo: ["Canalizar o Medo", "Conhecendo o Medo", "Lâmina do Medo", "Medo Tangível", "Presença do Medo"],
}].flatMap((elements, index) => Object.entries(elements).flatMap(([element, names]) => names.map((name) => ({
  id: element + "/" + name, name, element, circle: index + 1, variable: name === "Amaldiçoar Arma",
}))));

const ritualElements = ["Sangue", "Energia", "Morte", "Conhecimento", "Medo", "Varia"];

function ritualTitle(entry) {
  return entry.variable ? entry.name + " · " + entry.element : entry.name;
}

function ritualDifficulty(agent) {
  const limit = agent.nex === 99 ? 20 : agent.nex / 5;
  return 10 + limit + (agent.attributes?.Presença ?? 0);
}
