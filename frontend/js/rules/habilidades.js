// Índice do livro básico, capítulos de classes e de poderes paranormais.
const abilityCatalog = Object.entries({
  Combatente: {
    "Habilidades de classe": "Ataque Especial",
    "Poderes de combatente": "Armamento Pesado|Artista Marcial|Ataque de Oportunidade|Combater com Duas Armas|Combate Defensivo|Golpe Demolidor|Golpe Pesado|Incansável|Presteza Atlética|Proteção Pesada|Reflexos Defensivos|Saque Rápido|Segurar o Gatilho|Sentido Tático|Tanque de Guerra|Tiro Certeiro|Tiro de Cobertura|Transcender|Treinamento em Perícia",
    Aniquilador: "A Favorita|Técnica Secreta|Técnica Sublime|Máquina de Matar",
    "Comandante de Campo": "Inspirar Confiança|Estrategista|Brecha na Guarda|Oficial Comandante",
    Guerreiro: "Técnica Letal|Revidar|Força Opressora|Potência Máxima",
    "Operações Especiais": "Iniciativa Aprimorada|Ataque Extra|Surto de Adrenalina|Sempre Alerta",
    "Tropa de Choque": "Casca Grossa|Cai Dentro|Duro de Matar|Inquebrável",
  },
  Especialista: {
    "Habilidades de classe": "Eclético|Perito|Engenhosidade",
    "Poderes de especialista": "Artista Marcial|Balística Avançada|Conhecimento Aplicado|Hacker|Mãos Rápidas|Mochila de Utilidades|Movimento Tático|Na Trilha Certa|Nerd|Ninja Urbano|Pensamento Ágil|Perito em Explosivos|Primeira Impressão|Transcender|Treinamento em Perícia",
    "Atirador de Elite": "Mira de Elite|Disparo Letal|Disparo Impactante|Atirar para Matar",
    Infiltrador: "Ataque Furtivo|Gatuno|Assassinar|Sombra Fugaz",
    "Médico de Campo": "Paramédico|Equipe de Trauma|Resgate|Reanimação",
    Negociador: "Eloquência|Discurso Motivador|Eu Conheço um Cara|Truque de Mestre",
    Técnico: "Inventário Otimizado|Remendão|Improvisar|Preparado para Tudo",
  },
  Ocultista: {
    "Habilidades de classe": "Escolhido pelo Outro Lado",
    "Poderes de ocultista": "Camuflar Ocultismo|Criar Selo|Envolto em Mistério|Especialista em Elemento|Ferramentas Paranormais|Fluxo de Poder|Guiado pelo Paranormal|Identificação Paranormal|Improvisar Componentes|Intuição Paranormal|Mestre em Elemento|Ritual Potente|Ritual Predileto|Tatuagem Ritualística|Transcender|Treinamento em Perícia",
    Conduíte: "Ampliar Ritual|Acelerar Ritual|Anular Ritual|Canalizar o Medo",
    Flagelador: "Poder do Flagelo|Abraçar a Dor|Absorver Agonia|Medo Tangível",
    Graduado: "Saber Ampliado|Grimório Ritualístico|Rituais Eficientes|Conhecendo o Medo",
    Intuitivo: "Mente Sã|Presença Poderosa|Inabalável|Presença do Medo",
    "Lâmina Paranormal": "Lâmina Maldita|Gladiador Paranormal|Conjuração Marcial|Lâmina do Medo",
  },
  Paranormal: {
    Sangue: "Anatomia Insana|Arma de Sangue|Sangue de Ferro|Sangue Fervente|Sangue Vivo",
    Energia: "Afortunado|Campo Protetor|Causalidade Fortuita|Golpe de Sorte|Manipular Entropia",
    Morte: "Encarar a Morte|Escapar da Morte|Potencial Aprimorado|Potencial Reaproveitado|Surto Temporal",
    Conhecimento: "Expansão de Conhecimento|Percepção Paranormal|Precognição|Sensitivo|Visão do Oculto",
    Varia: "Aprender Ritual|Resistir a <Elemento>",
  },
}).flatMap(([group, categories]) => Object.entries(categories).flatMap(([category, names]) =>
  names.split("|").map((name, index) => ({
    id: [group, category, name].join("/"), name, group, category,
    nex: group !== "Paranormal" && !/^(Poderes|Habilidades) de /.test(category) ? [10, 40, 65, 99][index] : null,
  })),
));

const abilityCatalogGroups = {
  Combatente: "Combatente",
  Especialista: "Especialista",
  Ocultista: "Ocultista",
  Paranormal: "Poderes paranormais",
};
