// Dados de criação do livro básico e dos marca-páginas. Os efeitos dos poderes não são executados aqui.
const origins = [
  ["Acadêmico", "Ciências", "Investigação", "Saber é Poder"],
  ["Agente de Saúde", "Intuição", "Medicina", "Técnica Medicinal"],
  ["Amnésico", null, null, "Vislumbres do Passado"],
  ["Artista", "Artes", "Enganação", "Magnum Opus"],
  ["Atleta", "Acrobacia", "Atletismo", "110%"],
  ["Chef", "Fortitude", "Profissão (cozinheiro)", "Ingrediente Secreto"],
  ["Cientista Forense", "Ciências", "Investigação", "Investigação Científica"],
  ["Criminoso", "Crime", "Furtividade", "O Crime Compensa"],
  ["Cultista Arrependido", "Ocultismo", "Religião", "Traços do Outro Lado"],
  ["Desgarrado", "Fortitude", "Sobrevivência", "Calejado"],
  ["Dublê", "Pilotagem", "Reflexos", "Destemido"],
  ["Engenheiro", "Profissão", "Tecnologia", "Ferramenta Favorita"],
  ["Escritor", "Artes", "Atualidades", "Bagagem de Leitura"],
  ["Executivo", "Diplomacia", "Profissão", "Processo Otimizado"],
  ["Gaudério Abutre", "Luta", "Pilotagem", "Fraternidade Gaudéria"],
  ["Ginasta", "Acrobacia", "Reflexos", "Mobilidade Acrobática"],
  ["Investigador", "Investigação", "Percepção", "Faro para Pistas"],
  ["Lutador", "Luta", "Reflexos", "Mão Pesada"],
  ["Magnata", "Diplomacia", "Pilotagem", "Patrocinador da Ordem"],
  ["Mercenário", "Iniciativa", "Intimidação", "Posição de Combate"],
  ["Militar", "Pontaria", "Tática", "Para Bellum"],
  ["Operário", "Fortitude", "Profissão", "Ferramenta de Trabalho"],
  ["Policial", "Percepção", "Pontaria", "Patrulha"],
  ["Professor", "Ciências", "Intuição", "Aula de Campo"],
  ["Religioso", "Religião", "Vontade", "Acalentar"],
  ["Revoltado", "Furtividade", "Vontade", "Antes Só..."],
  ["Servidor Público", "Intuição", "Vontade", "Espírito Cívico"],
  ["Teórico da Conspiração", "Investigação", "Ocultismo", "Eu Já Sabia"],
  ["T.I.", "Investigação", "Tecnologia", "Motor de Busca"],
  ["Trabalhador Rural", "Adestramento", "Sobrevivência", "Desbravador"],
  ["Trambiqueiro", "Crime", "Enganação", "Impostor"],
  ["Universitário", "Atualidades", "Investigação", "Dedicação"],
  ["Vítima", "Reflexos", "Vontade", "Cicatrizes Psicológicas"],
].map(([name, first, second, ability]) => ({
  name, skills: first ? [first, second] : [], ability,
}));

const skills = [
  "Acrobacia", "Adestramento", "Artes", "Atletismo", "Atualidades", "Ciências", "Crime",
  "Diplomacia", "Enganação", "Fortitude", "Furtividade", "Iniciativa", "Intimidação",
  "Intuição", "Investigação", "Luta", "Medicina", "Ocultismo", "Percepção", "Pilotagem",
  "Pontaria", "Profissão", "Reflexos", "Religião", "Sobrevivência", "Tática", "Tecnologia", "Vontade",
];

function originBenefits(origin, chosenSkills, customAbility) {
  const entry = origins.find((item) => item.name === origin);
  const trainedSkills = entry?.skills.length ? [...entry.skills] : chosenSkills.filter(Boolean);
  const ability = entry?.ability || customAbility;
  return { trainedSkills, abilities: ability ? [ability] : [] };
}

const initialNex = 5;
const freeModeKey = "cinco:sheet-unrestricted";
function freeMode() {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(freeModeKey) === "true";
  } catch {
    return false;
  }
}

function remainingPoints(values, budget = 4) {
  return budget - Object.values(values).reduce((total, value) => total + value - 1, 0);
}

function canAdjust(values, name, change, budget = 4) {
  const score = values[name];
  if (freeMode()) return score + change >= 0 && score + change <= 99;
  if (change === 1) return score < 3 && remainingPoints(values, budget) > 0;
  if (change === -1) return score > 1 || (score === 1 && !Object.values(values).includes(0));
  return false;
}

const survivorClass = {
  name: "Sobrevivente", life: 8, effort: 2, sanity: 8, lifeGain: 2, effortGain: 1, sanityGain: 2,
  granted: [], choices: [], extra: 1, proficiencies: "Armas simples.", abilities: ["Empenho"],
};

const agentClasses = [
  {
    name: "Combatente",
    role: "Protege a equipe na linha de frente e domina armas e técnicas de combate.",
    description: "Do atirador ao espadachim, o combatente treina para encarar as ameaças de frente. Também pode liderar os aliados em batalha e manter o equipamento do grupo em condições de uso.",
    famous: "Senhor Veríssimo, Joui Jouki, Gal, Antônio “Balu” Pontevedra, Tristan Monteiro e Ryder Staten.",
    life: 20, effort: 2, sanity: 12, lifeGain: 4, effortGain: 2, sanityGain: 3,
    training: "Luta ou Pontaria, Fortitude ou Reflexos e mais 1 + Intelecto perícias à escolha.",
    granted: [], choices: [["Luta", "Pontaria"], ["Fortitude", "Reflexos"]], extra: 1,
    proficiencies: "Armas simples, armas táticas e proteções leves.",
    abilities: ["Ataque Especial"],
  },
  {
    name: "Especialista",
    role: "Usa conhecimento, improviso e lábia para investigar e resolver problemas.",
    description: "Cientistas, inventores e infiltrados recorrem ao raciocínio rápido para desvendar mistérios. Um especialista pode aliar a técnica ao combate ou encontrar uma saída inesperada para o grupo.",
    famous: "Aaron, Arthur Cervero, Rubens Naluti, Elizabeth Webber, Samuel Norte e Chizue Akechi.",
    life: 16, effort: 3, sanity: 16, lifeGain: 3, effortGain: 3, sanityGain: 4,
    training: "Escolha uma quantidade de perícias igual a 7 + Intelecto.",
    granted: [], choices: [], extra: 7,
    proficiencies: "Armas simples e proteções leves.",
    abilities: ["Eclético", "Perito"],
  },
  {
    name: "Ocultista",
    role: "Estuda o Outro Lado e conjura rituais para enfrentar o paranormal.",
    description: "O ocultista se conecta aos elementos paranormais e investiga como eles afetam a realidade. Seu conhecimento e seus rituais dão à equipe opções quando as armas convencionais falham.",
    famous: "Agatha Volkomenn, Dante, Arnaldo Fritz, Marc Menet e Kian.",
    life: 12, effort: 4, sanity: 20, lifeGain: 2, effortGain: 4, sanityGain: 5,
    training: "Ocultismo e Vontade, além de 3 + Intelecto perícias à escolha.",
    granted: ["Ocultismo", "Vontade"], choices: [], extra: 3,
    proficiencies: "Armas simples.",
    abilities: ["Escolhido pelo Outro Lado"],
  },
];
function classInfo(name) {
  return name === survivorClass.name ? survivorClass : agentClasses.find(entry => entry.name === name);
}

// Apenas para agentes novos, no NEX inicial. As origens do livro com bônus
// permanentes já alteram o total que aparece na ficha.
function initialResources(type, attributes, origin) {
  const exposed = type.name !== "Sobrevivente";
  return {
    PV: type.life + attributes.Vigor + Number(exposed && origin === "Desgarrado"),
    PE: type.effort + attributes.Presença + Number(origin === "Universitário"),
    SAN: origin === "Cultista Arrependido" ? type.sanity / 2 : type.sanity + Number(exposed && origin === "Vítima"),
  };
}

function trainingPlan(type, intellect, originSkills) {
  const fixed = [...new Set([...originSkills, ...type.granted])];
  // Cada perícia repetida entre classe e origem libera uma escolha.
  const replacements = originSkills.length + type.granted.length - fixed.length;
  return { fixed, choices: type.choices, free: type.extra + intellect + replacements };
}

// Resumos de consulta para o NEX inicial. Não executam custos ou efeitos.
const abilitySummaries = {
  "Ataque Especial": "Ao atacar, invista 2 PE para obter +5. Distribua os bônus em parcelas de +5 entre o teste de ataque e a rolagem de dano. O limite aumenta com o NEX: 25% permite 3 PE por +10, 55% permite 4 PE por +15 e 85% permite 5 PE por +20.",
  "Eclético": "Para um único teste, pague 2 PE e trate a perícia escolhida como treinada.",
  "Perito": "Designe duas perícias treinadas, excluindo Luta e Pontaria. Ao testar uma delas, some +1d6 por 2 PE. A partir de NEX 25%, pode escolher +1d8 por 3 PE. Em 55%, libera +1d10 por 4 PE e em 85%, +1d12 por 5 PE.",
  "Escolhido pelo Outro Lado": "Aprenda três rituais de 1º círculo e mais um por avanço de NEX, fora do limite de Intelecto. Os círculos 2, 3 e 4 abrem em 25%, 55% e 85%.",
  "Saber é Poder": "Gaste 2 PE para somar 5 a um teste de Intelecto.",
  "Técnica Medicinal": "Suas curas recuperam PV adicionais iguais ao seu Intelecto.",
  "Vislumbres do Passado": "Uma vez por sessão, tente reconhecer alguém ou um lugar do passado com Intelecto (DT 10). Um sucesso concede 1d4 PE temporários e pode revelar uma pista do mestre.",
  "Magnum Opus": "Uma vez por missão, alguém reconhece seu trabalho em uma interação. Você recebe +5 nos testes ligados à Presença contra essa pessoa.",
  "110%": "Por 2 PE, ganhe +5 numa perícia de Agilidade ou Força, exceto Luta e Pontaria.",
  "Ingrediente Secreto": "Ao cozinhar no interlúdio, quem escolheu se alimentar aproveita dois benefícios de prato, que podem se repetir.",
  "Investigação Científica": "Uma vez por cena de investigação, use uma ação livre para procurar uma pista com Ciências em lugar da perícia habitual.",
  "Destemido": "Receba +5 no teste de perícia se falhar causar diretamente dano ou uma condição negativa.",
  "Bagagem de Leitura": "Uma vez por cena, gaste 2 PE e escolha uma perícia. Você fica treinado nela até a cena terminar.",
  "Fraternidade Gaudéria": "Uma vez por rodada, quando um ataque ou efeito visar um aliado adjacente, gaste 1 PE para trocar de lugar com ele e assumir o efeito ou ataque. No seu próximo turno, ganhe +2 nos testes de ataque contra o agressor.",
  "Mobilidade Acrobática": "Sua Defesa aumenta em 2 e seu deslocamento aumenta em 3 m.",
  "Aula de Campo": "Uma vez por cena, gaste uma ação padrão e 2 PE para conceder +1 em um atributo de outro personagem em alcance curto até o fim da cena.",
  "Antes Só...": "Sem aliados em alcance curto, receba +1 na Defesa, nos testes de perícia e no limite de PE por turno.",
  "O Crime Compensa": "Guarde um achado da missão. Na próxima, ele não ocupa a cota de itens da sua patente.",
  "Traços do Outro Lado": "Escolha um poder paranormal. Sua Sanidade inicial cai à metade do valor da classe.",
  "Calejado": "Cada 5% de NEX aumenta seus PV em 1.",
  "Ferramenta Favorita": "Escolha um item que não seja arma. Para você, a categoria dele diminui em um nível.",
  "Processo Otimizado": "Gaste 2 PE para somar 5 a uma etapa de teste estendido ou a um teste de revisão de documentos.",
  "Faro para Pistas": "Uma vez por cena, invista 1 PE para ganhar +5 na busca por pistas.",
  "Mão Pesada": "Seus golpes corpo a corpo causam 2 pontos extras de dano.",
  "Patrocinador da Ordem": "Use o limite de crédito da categoria imediatamente superior à sua.",
  "Posição de Combate": "No seu primeiro turno da cena de ação, 2 PE dão direito a mais uma ação de movimento.",
  "Para Bellum": "Seus disparos com armas de fogo causam 2 pontos extras de dano.",
  "Ferramenta de Trabalho": "Com aval do mestre, escolha uma arma simples ou tática da sua profissão. Você ganha proficiência e +1 no ataque, no dano e na margem de ameaça com ela.",
  "Patrulha": "Aumente sua Defesa em 2.",
  "Acalentar": "Receba +5 em Religião ao acalmar alguém. Em caso de sucesso, a pessoa recupera 1d6 mais sua Presença em Sanidade.",
  "Espírito Cívico": "Quando ajudar alguém, pague 1 PE para elevar o bônus de ajuda em 2.",
  "Eu Já Sabia": "Reduza o dano mental recebido em um valor igual ao seu Intelecto.",
  "Motor de Busca": "Com internet e autorização do mestre, troque um teste de perícia por Tecnologia ao custo de 2 PE.",
  "Desbravador": "Terreno difícil não reduz seu deslocamento. Por 2 PE, some 5 a um teste de Adestramento ou Sobrevivência.",
  "Impostor": "Uma vez por cena, substitua um teste de perícia por Enganação pagando 2 PE.",
  "Dedicação": "Ganhe 1 PE inicial e mais 1 em 15%, 25% e assim por diante. O limite de PE por turno sobe em 1, sem alterar a DT.",
  "Cicatrizes Psicológicas": "Cada 5% de NEX aumenta sua Sanidade em 1.",
};

// Conceitos das origens do livro básico, pp. 16–21.
const originDescriptions = {
  "Acadêmico": "Sua pesquisa na universidade esbarrou em fenômenos que a ciência ainda não explica. Foi assim que a Ordem encontrou você.",
  "Agente de Saúde": "Você cuidava de pessoas em situações de emergência. Um atendimento incomum revelou a existência do paranormal.",
  "Amnésico": "Quase todo o seu passado desapareceu. Hoje, a Ordem é sua família, e cada missão pode revelar uma lembrança.",
  "Artista": "Seu trabalho traduz experiências que o público atribui à imaginação. A Ordem reconheceu nas obras vestígios do Outro Lado.",
  "Atleta": "O treino e as competições prepararam seu corpo. Talvez um resultado inexplicável tenha sido seu primeiro encontro com o paranormal.",
  "Chef": "Você aprendeu a reunir pessoas em torno da mesa. Agora, seus pratos também ajudam a equipe a se recuperar entre cenas.",
  "Cientista Forense": "Você analisava vestígios de crimes para a polícia ou para clientes particulares. Na Ordem, aprendeu a reconhecer o que o Outro Lado deixa para trás.",
  "Criminoso": "Um trabalho fora da lei cruzou o caminho da Ordem. Seus talentos abriram as portas para uma nova ocupação.",
  "Cultista Arrependido": "Você abandonou um culto para combater aquilo que antes venerava. Ainda carrega marcas desse contato e precisa conquistar a confiança da equipe.",
  "Desgarrado": "Você aprendeu a sobreviver sem uma rotina segura ou os confortos de um lar. A experiência tornou seu corpo mais resistente.",
  "Dublê": "Você fez carreira entre perseguições, quedas e manobras arriscadas. Na Ordem, descobriu como é enfrentar o Medo sem uma equipe de filmagem por perto.",
  "Engenheiro": "Você constrói e adapta ferramentas. Uma de suas invenções pode ter chamado a atenção da Ordem.",
  "Escritor": "Você escrevia ficção até perceber que suas histórias tinham uma ligação com o Outro Lado. Agora tenta dar um final feliz a quem ainda pode salvar.",
  "Executivo": "Você dominava a rotina de escritórios e negociações até descobrir algo estranho nos bastidores da empresa.",
  "Gaudério Abutre": "Mesmo depois de sair do motoclube Gaudérios Abutres, você continua disposto a dar a vida por quem ama.",
  "Ginasta": "Desde cedo, você treinou acrobacias até dominar cada movimento. Agora usa a técnica e a disciplina para enfrentar criaturas do Outro Lado.",
  "Investigador": "Como detetive ou perito, você aprendeu a reconstruir acontecimentos a partir de pistas. Um caso fora do comum levou você à Ordem.",
  "Lutador": "Nos ringues ou nas ruas, você aprendeu a lutar de perto. A Ordem encontrou uma aplicação para esse treinamento.",
  "Magnata": "Você dispõe de uma fortuna e decidiu usar seus recursos para apoiar o combate ao paranormal.",
  "Mercenário": "Você trabalhava em operações armadas por contrato. Uma missão colocou você diante de uma ameaça sobrenatural.",
  "Militar": "Nas Forças Armadas, você aprendeu a agir em equipe e a usar armas de fogo. Agora enfrenta outro tipo de inimigo.",
  "Operário": "Seu ofício exigia trabalho manual e domínio das ferramentas. Um acontecimento paranormal interrompeu essa rotina.",
  "Policial": "Você integrava uma força de segurança pública. Durante uma ocorrência, encontrou algo que os procedimentos comuns não explicavam.",
  "Professor": "Lecionando na escola ou na universidade, você conheceu muita gente e acabou esbarrando no paranormal. Agora leva suas lições para as missões da Ordem.",
  "Religioso": "Ao acolher pessoas em busca de orientação espiritual, você entrou em contato com o paranormal e chamou a atenção da Ordem.",
  "Revoltado": "Uma perda ou ausência na juventude ensinou você a se virar sozinho. Na Ordem, você busca vingança ou tenta evitar que outros passem pelo mesmo.",
  "Servidor Público": "Trabalhando em um órgão público, você descobriu que alguns dos responsáveis por proteger a população escondiam atividades paranormais.",
  "Teórico da Conspiração": "Você investigava conspirações e seguiu uma pista que levava ao Outro Lado. A Ordem decidiu aproveitar sua persistência.",
  "T.I.": "Você entende de sistemas, redes e computadores. Sua curiosidade digital acabou atraindo a atenção da Ordem.",
  "Trabalhador Rural": "A vida no campo ensinou você a lidar com animais e a se orientar na natureza. Algumas lendas locais se mostraram verdadeiras.",
  "Trambiqueiro": "Você vivia de blefes e pequenos golpes até escolher o alvo errado. Hoje usa sua lábia nas missões da Ordem.",
  "Universitário": "Entre aulas e provas, uma descoberta no campus levou você a estudar um assunto muito mais perigoso.",
  "Vítima": "Você sobreviveu a um incidente paranormal e decidiu agir para que outras pessoas não passem pela mesma experiência.",
};
