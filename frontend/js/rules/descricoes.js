// Resumos de jogo do CINCO. As fichas guardam a referência e as edições individuais.
const abilityDescriptions = {
  ...abilitySummaries,
  "Engenhosidade": "Ao usar Eclético, pague mais 2 PE para testar como veterano. A partir de NEX 75%, pode pagar mais 4 PE para testar como expert.",
  "Armamento Pesado": "Você passa a ter proficiência com armas pesadas.",
  "Artista Marcial": "Golpes desarmados são ágeis, podem ser letais e causam 1d6. O dano sobe para 1d8 em NEX 35% e 1d10 em 70%.",
  "Ataque de Oportunidade": "Quando alguém sai voluntariamente de um espaço adjacente, use uma reação e 1 PE para atacá-lo corpo a corpo.",
  "Combater com Duas Armas": "Na ação agredir, faça um ataque com cada arma empunhada. Uma delas deve ser leve. Aplique −1d20 a todos os seus testes de ataque até o próximo turno.",
  "Combate Defensivo": "Ao escolher a ação agredir, você pode trocar precisão por proteção. Até seu próximo turno, aplique −1d20 nos testes de ataque e +5 na Defesa.",
  "Golpe Demolidor": "Gaste 1 PE ao atacar um objeto ou usar a manobra quebrar para somar dois dados de dano da arma.",
  "Golpe Pesado": "Acrescente um dado do mesmo tipo ao dano da arma corpo a corpo que estiver empunhando.",
  "Incansável": "Uma vez por cena, gaste 2 PE para investigar mais uma vez, usando Força ou Agilidade como atributo do teste.",
  "Presteza Atlética": "Gaste 1 PE ao fazer um teste de facilitar a investigação para trocar o atributo-base por Agilidade ou Força. Se passar, o próximo aliado que aproveitar a ajuda recebe também +1d20.",
  "Proteção Pesada": "Você adquire proficiência com proteções pesadas.",
  "Reflexos Defensivos": "Some 2 à Defesa e aos testes de resistência.",
  "Saque Rápido": "Saque ou guarde itens como ação livre. Se a mesa contar munição, uma vez por rodada também pode recarregar uma arma de disparo assim.",
  "Segurar o Gatilho": "Após acertar com arma de fogo, repita o disparo com a mesma arma e alvo. Cada novo ataque custa 2 PE por ataque já feito no turno. Pare ao errar ou atingir o limite de PE.",
  "Sentido Tático": "Com uma ação de movimento e 2 PE, some Intelecto à Defesa e aos testes de resistência pelo restante da cena.",
  "Tanque de Guerra": "Sua proteção pesada concede mais 2 de Defesa e mais 2 de resistência a dano.",
  "Tiro Certeiro": "Some Agilidade ao dano de armas de disparo. Ignore a penalidade por atirar em quem está em combate corpo a corpo, mesmo sem mirar.",
  "Tiro de Cobertura": "Com ação padrão e 1 PE, faça Pontaria contra Vontade usando arma de fogo. Se vencer, o alvo fica no lugar e sofre −5 em ataques até seu próximo turno. É um efeito de medo.",
  "Transcender": "Troque o ganho de Sanidade deste avanço por um poder paranormal cujos requisitos você cumpra. Pode escolher novamente em outros avanços.",
  "Treinamento em Perícia": "Eleve um grau em duas perícias diferentes. Veterano fica disponível em NEX 35% e expert em 70%. O poder pode ser escolhido mais de uma vez.",
  "A Favorita": "Escolha uma arma favorita. Reduza a categoria dela em um nível.",
  "Técnica Secreta": "A redução total da categoria da arma favorita passa a ser de dois níveis. Ao atacar com ela, cada efeito escolhido custa 2 PE.\n\nAmplo: use o resultado do ataque contra um segundo alvo, adjacente ao primeiro e dentro do alcance da arma.\n\nDestruidor: some 1 ao multiplicador de crítico.",
  "Técnica Sublime": "Acrescente duas opções à Técnica Secreta.\n\nLetal: aumente a margem de ameaça em 2. Se aplicar duas vezes, o aumento total é 5.\n\nPerfurante: desconsidere até 5 pontos da resistência do alvo a qualquer tipo de dano.",
  "Máquina de Matar": "A redução total da categoria da arma favorita passa a ser de três níveis. Some 2 à margem de ameaça e acrescente um dado de dano do mesmo tipo.",
  "Inspirar Confiança": "Com uma reação e 2 PE, permita que um aliado em alcance curto repita um teste que acabou de fazer.",
  "Estrategista": "Com uma ação padrão, gaste 1 PE por aliado em alcance curto, até o seu Intelecto. Cada um recebe um movimento extra no próximo turno.",
  "Brecha na Guarda": "Uma vez por rodada, quando um aliado ferir um inimigo próximo, use reação e 2 PE para você ou outro aliado próximo atacar esse inimigo. Inspirar Confiança e Estrategista passam a alcance médio.",
  "Oficial Comandante": "Por uma ação padrão e 5 PE, cada aliado visível em alcance médio ganha outra ação padrão no próximo turno.",
  "Técnica Letal": "Seus ataques corpo a corpo têm a margem de ameaça ampliada em 2.",
  "Revidar": "Após bloquear um ataque, use reação e 2 PE para contra-atacar o agressor corpo a corpo.",
  "Força Opressora": "Após acertar corpo a corpo, gaste 1 PE para empurrar ou derrubar como ação livre. Empurrar ganha +5 a cada 10 de dano. Se derrubar, mais 1 PE permite atacar o alvo caído.",
  "Potência Máxima": "Dobre os bônus numéricos de Ataque Especial quando usar armas corpo a corpo.",
  "Iniciativa Aprimorada": "Receba +5 em Iniciativa e um movimento adicional na primeira rodada.",
  "Ataque Extra": "Uma vez por rodada, ao atacar, gaste 2 PE para realizar outro ataque.",
  "Surto de Adrenalina": "Uma vez a cada rodada, pague 5 PE para ganhar uma ação padrão ou de movimento.",
  "Sempre Alerta": "Comece cada combate com uma ação padrão adicional.",
  "Casca Grossa": "Ganhe 1 PV por nível de exposição e some Vigor à redução de dano ao bloquear.",
  "Cai Dentro": "Quando um inimigo próximo atacar um aliado, use reação e 1 PE. Se falhar em Vontade contra sua DT de Vigor, ele deve atacar você se puder. Sucesso o deixa imune até o fim da cena.",
  "Duro de Matar": "Use uma reação e 2 PE para reduzir à metade o dano não paranormal. Em NEX 85%, também vale contra dano paranormal.",
  "Inquebrável": "Se estiver machucado, aumente a Defesa em 5 e aplique resistência a dano 5. Se estiver morrendo, você ainda pode agir e não fica indefeso. As demais regras de morte continuam valendo.",
  "Balística Avançada": "Receba proficiência em armas de fogo táticas e +2 no dano de armas de fogo.",
  "Conhecimento Aplicado": "Por 2 PE, faça um teste de perícia usando Intelecto. Luta e Pontaria ficam de fora.",
  "Hacker": "Ganhe +5 em Tecnologia ao invadir sistemas e complete a tentativa em uma ação completa.",
  "Mãos Rápidas": "Pague 1 PE para realizar um teste de Crime como ação livre.",
  "Mochila de Utilidades": "Escolha um item que não seja arma. Reduza em um nível sua categoria e em um espaço sua carga.",
  "Movimento Tático": "Por 1 PE, ignore as penalidades de deslocamento por escalada e terreno difícil até terminar o turno.",
  "Na Trilha Certa": "Ao passar em procurar pistas, você pode comprar +1d20 no próximo teste por 1 PE. Sucessos em sequência aumentam o custo e o bônus juntos: 2 PE para +2d20, 3 PE para +3d20 e assim por diante.",
  "Nerd": "Uma vez por cena, gaste 2 PE e faça Atualidades contra DT 20. Um sucesso revela uma informação útil sobre a situação.",
  "Ninja Urbano": "Ganhe proficiência com armas táticas corpo a corpo e de disparo, exceto armas de fogo, e +2 no dano com armas corpo a corpo e de disparo.",
  "Pensamento Ágil": "Uma vez por rodada de investigação, use 2 PE para fazer uma busca adicional por pistas.",
  "Perito em Explosivos": "Some Intelecto à DT de seus explosivos e poupe da explosão até esse número de alvos.",
  "Primeira Impressão": "No primeiro teste da cena que envolver Diplomacia, Enganação, Intimidação ou Intuição, acrescente +2d20.",
  "Mira de Elite": "Ganhe proficiência com armas de fogo de balas longas e some Intelecto ao dano delas.",
  "Disparo Letal": "Ao mirar, pague 1 PE para aumentar em 2 a margem de ameaça do próximo ataque até o final do próximo turno.",
  "Disparo Impactante": "Por 2 PE, substitua o dano de um disparo de arma de fogo por uma manobra de derrubar, desarmar, empurrar ou quebrar.",
  "Atirar para Matar": "Em um crítico com arma de fogo, use o dano máximo sem rolar.",
  "Ataque Furtivo": "Uma vez por rodada, por 1 PE, some 1d6 de dano contra um alvo flanqueado ou desprevenido em corpo a corpo ou alcance curto. O bônus passa a 2d6, 3d6 e 4d6 em 40%, 65% e 99%.",
  "Gatuno": "Ganhe +5 em Atletismo e Crime. Você pode se esconder usando o deslocamento normal sem penalidade.",
  "Assassinar": "Com movimento e 3 PE, estude um alvo próximo. Até o fim do próximo turno, dobre os dados extras do primeiro Ataque Furtivo que o ferir. Se falhar em Fortitude contra DT de Agilidade, fica inconsciente ou morrendo.",
  "Sombra Fugaz": "Após um ataque ou outra ação chamativa, gaste 3 PE para cancelar a penalidade de −3d20 em Furtividade.",
  "Paramédico": "Com kit de medicina, ação padrão e 2 PE, cure 2d10 PV seus ou de um aliado adjacente. Em 40%, 65% e 99%, habilite mais 1d10 por marco, a 1 PE por dado extra.",
  "Equipe de Trauma": "Com kit de medicina, ação padrão e 2 PE, remova uma condição negativa de um aliado adjacente, exceto morrendo.",
  "Resgate": "Uma vez por rodada, aproxime-se de um aliado próximo machucado ou morrendo com uma ação livre dentro do deslocamento. Ao tratá-lo com o kit, ambos ganham +5 na Defesa até seu próximo turno. Carregá-lo ocupa metade dos espaços.",
  "Reanimação": "Uma vez por cena, com kit, ação completa e 10 PE, reviva quem morreu nesta cena, salvo em caso de dano massivo.",
  "Eloquência": "Com ação completa e 1 PE por pessoa próxima, oponha Diplomacia, Enganação ou Intimidação à Vontade para fascinar. Sustente com ação padrão. Hostis têm +5 e repetem o teste a cada rodada. Sucesso concede imunidade por um dia.",
  "Discurso Motivador": "Use uma ação padrão e 4 PE. Até o fim da cena, seus testes de perícia e os dos aliados em alcance curto recebem +1d20. Em NEX 65%, você pode optar por 8 PE para elevar o bônus a +2d20.",
  "Eu Conheço um Cara": "Uma vez por missão, solicite um favor à sua rede de contatos, como abrigo, equipamento ou resgate. O mestre avalia o que é possível.",
  "Truque de Mestre": "Gaste 5 PE para imitar uma habilidade que viu um aliado usar nesta cena. Ignore os pré-requisitos, pague os custos normais e use seus próprios valores.",
  "Inventário Otimizado": "Para calcular a capacidade de carga, some Intelecto à Força.",
  "Remendão": "Com ação completa e 1 PE, conserte um equipamento adjacente pela cena. Equipamento geral também tem a categoria reduzida em um nível para você.",
  "Improvisar": "Com ação completa, 2 PE e mais 2 PE por categoria, improvise um equipamento geral que dura até o fim da cena. Use carga e categoria normais.",
  "Preparado para Tudo": "Com movimento e 3 PE por categoria, encontre na bolsa um item que não seja arma. A partir daí ele segue as regras de inventário.",
  "Camuflar Ocultismo": "Oculte símbolos em objetos ou na pele com ação livre. Por mais 2 PE, conjure sem gestos ou componentes. Perceber a conjuração exige Ocultismo contra DT 25.",
  "Criar Selo": "Use uma ação de interlúdio e o custo em PE de um ritual conhecido para criar seu selo. Mantenha até sua Presença em selos.",
  "Envolto em Mistério": "Em geral, ganhe +5 em Enganação e Intimidação contra pessoas sem treino em Ocultismo. O mestre avalia a situação.",
  "Especialista em Elemento": "Aumente em 2 a DT de resistência aos seus rituais do elemento escolhido.",
  "Ferramentas Paranormais": "Reduza a categoria de um item paranormal em um nível e ative itens paranormais sem pagar PE.",
  "Fluxo de Poder": "Sustente dois efeitos de rituais com a mesma ação livre. Pague separadamente os PE de cada efeito.",
  "Guiado pelo Paranormal": "Uma vez por cena, pague 2 PE para fazer outra ação de investigação.",
  "Identificação Paranormal": "Ganhe +10 em Ocultismo ao identificar criaturas, objetos ou rituais.",
  "Improvisar Componentes": "Uma vez por cena, se o mestre permitir, gaste ação completa e faça Investigação contra DT 15. Com sucesso, obtenha componentes de um elemento.",
  "Intuição Paranormal": "Ao facilitar uma investigação, acrescente Intelecto ou Presença ao teste.",
  "Mestre em Elemento": "Os rituais do elemento em que você se especializou custam 1 PE a menos.",
  "Ritual Potente": "Some Intelecto ao dano ou à cura dos seus rituais.",
  "Ritual Predileto": "Escolha um ritual conhecido. Reduza seu custo em 1 PE, acumulando com outras reduções.",
  "Tatuagem Ritualística": "Reduza em 1 PE o custo de rituais de alcance pessoal que tenham você como alvo.",
  "Ampliar Ritual": "Por mais 2 PE, dobre a área do ritual ou avance uma faixa de alcance entre curto, médio, longo e extremo.",
  "Acelerar Ritual": "Uma vez por rodada, pague mais 4 PE para conjurar como ação livre.",
  "Anular Ritual": "Se for alvo de um ritual, pague o mesmo custo em PE e vença o conjurador em um teste oposto de Ocultismo para cancelar todos os efeitos.",
  "Poder do Flagelo": "Ao conjurar, substitua cada PE por 2 PV. Esses PV só voltam com descanso.",
  "Abraçar a Dor": "Com uma reação e 2 PE, reduza pela metade o dano não paranormal recebido.",
  "Absorver Agonia": "Se seu ritual reduzir pelo menos um inimigo a 0 PV, ganhe PE temporários iguais ao círculo usado.",
  "Saber Ampliado": "Aprenda um ritual de 1º círculo e um de cada novo círculo que liberar. Eles ficam fora do limite de rituais conhecidos.",
  "Grimório Ritualístico": "Guarde no grimório tantos rituais de 1º ou 2º círculo quanto seu Intelecto e mais um por novo círculo. Eles não ocupam vagas comuns. Empunhe o livro e consulte-o com ação completa antes de conjurar. Ocupa um espaço e pode ser refeito em dois interlúdios.",
  "Rituais Eficientes": "Aumente a DT de resistência a todos os seus rituais em 5.",
  "Mente Sã": "Você recebe resistência paranormal +5. Some esse bônus aos testes de resistência contra efeitos paranormais.",
  "Presença Poderosa": "Some Presença ao limite de PE por turno para conjurar rituais. A DT permanece igual.",
  "Inabalável": "Ganhe resistência 10 a dano mental e paranormal. Quando Vontade reduziria o dano paranormal pela metade, um sucesso evita todo o dano.",
  "Lâmina Maldita": "Aprenda Amaldiçoar Arma. Se já o conhece, pode lançá-lo com movimento por mais 1 PE. A arma amaldiçoada permite atacar com Ocultismo.",
  "Gladiador Paranormal": "Cada acerto corpo a corpo em um inimigo concede 2 PE temporários até o fim da cena, respeitando o limite de PE como teto por cena.",
  "Conjuração Marcial": "Uma vez por rodada, ao conjurar com ação padrão, gaste 2 PE para atacar corpo a corpo como ação livre.",
  "Aprender Ritual": "Aprenda um ritual de 1º círculo e, se quiser, troque um já conhecido. O limite sobe para 2º círculo em NEX 45% e 3º em 75%. Pode repetir até seu Intelecto. Conta como poder do elemento aprendido.",
  "Resistir a <Elemento>": "Receba resistência 10 ao elemento escolhido. Com afinidade, escolha o poder de novo para elevar essa resistência a 20.",
  "Expansão de Conhecimento": "Aprenda um poder de outra classe, respeitando seus requisitos. Com afinidade, aprenda mais um.",
  "Percepção Paranormal": "Ao buscar pistas, role novamente um dado abaixo de 10 e aceite o novo resultado. Com afinidade, pode repetir até dois dados.",
  "Precognição": "Ganhe +2 na Defesa e nos testes de resistência. Com afinidade, fique imune à condição desprevenido.",
  "Sensitivo": "Some +5 em Intuição, Diplomacia e Intimidação.\n\nAfinidade: em um teste oposto de uma dessas perícias, aplique −1d20 à rolagem do adversário.",
  "Visão do Oculto": "Enxergue no escuro e ganhe +5 em Percepção. Com afinidade, ignore camuflagem.",
  "Afortunado": "Uma vez por rolagem, repita um resultado 1 em um dado que não seja d20. Com afinidade, também pode repetir um 1 em d20 por teste.",
  "Campo Protetor": "Ao esquivar, gaste 1 PE para ganhar +5 na Defesa. Com afinidade, ganhe também +5 em Reflexos e evite todo o dano que um sucesso reduziria à metade até seu próximo turno.",
  "Causalidade Fortuita": "Em investigações, reduza em 5 a DT para buscar pistas até achar a primeira. Com afinidade, vale para todas as buscas.",
  "Golpe de Sorte": "Aumente em 1 sua margem de ameaça. Com afinidade, some também 1 ao multiplicador de crítico.",
  "Manipular Entropia": "Gaste 2 PE para obrigar outro ser próximo a repetir um dado de um teste de perícia. Com afinidade, escolha quantos dados quiser.",
  "Encarar a Morte": "Em cenas de ação, ganhe +1 no limite de PE, sem alterar a DT. Com afinidade, o bônus passa a +3.",
  "Escapar da Morte": "Uma vez por cena, fique com 1 PV ao receber dano que o levaria a zero, exceto dano massivo. Com afinidade, evite o dano ou fique com 1 PV até contra dano massivo.",
  "Potencial Aprimorado": "Ganhe 1 PE por nível de exposição, inclusive os anteriores. Com afinidade, ganhe 2 PE por nível.",
  "Potencial Reaproveitado": "Uma vez por rodada, ao passar em um teste de resistência, ganhe 2 PE temporários. Eles se acumulam e expiram ao fim da cena.\n\nAfinidade: aumente o ganho para 3 PE temporários.",
  "Surto Temporal": "Por 3 PE, ganhe uma ação padrão extra no seu turno uma vez por cena. Com afinidade, pode usar uma vez por turno.",
  "Anatomia Insana": "Com resultado par em 1d4, ignore o dano adicional de crítico ou ataque furtivo. Com afinidade, fique imune a ambos.",
  "Arma de Sangue": "Por um movimento e 2 PE, forme uma arma leve de 1d6 de Sangue que deixa as mãos livres pela cena. Uma vez por turno, ao agredir, 1 PE permite outro ataque com ela. Com afinidade, é permanente e causa 1d10.",
  "Sangue de Ferro": "A cada 5% de NEX, receba +2 PV. Inclua os níveis anteriores ao adquirir o poder. Em NEX 50%, por exemplo, o bônus total é de 20 PV.\n\nAfinidade: adicione +5 a Fortitude e ganhe imunidade a doenças e venenos.",
  "Sangue Fervente": "Ao ficar machucado, escolha +1 em Agilidade ou Força enquanto durar a condição. Com afinidade, o bônus sobe para +2.",
  "Sangue Vivo": "Na primeira vez que ficar machucado na cena, receba cura acelerada 2 até metade dos PV. Termina ao sair da condição ou ao fim da cena. Com afinidade, a cura sobe para 5.",
  "Canalizar o Medo": "Você pode aprender Canalizar o Medo, ritual de Medo de 4º círculo, ao alcançar NEX 99% nesta trilha.",
  "Medo Tangível": "Você pode aprender Medo Tangível, ritual de Medo de 4º círculo, ao alcançar NEX 99% nesta trilha.",
  "Conhecendo o Medo": "Você pode aprender Conhecendo o Medo, ritual de Medo de 4º círculo, ao alcançar NEX 99% nesta trilha.",
  "Presença do Medo": "Você pode aprender Presença do Medo, ritual de Medo de 4º círculo, ao alcançar NEX 99% nesta trilha.",
  "Lâmina do Medo": "Você pode aprender Lâmina do Medo, ritual de Medo de 4º círculo, ao alcançar NEX 99% nesta trilha.",
};

function abilityDescription(entry) {
  if (entry.name === "Empenho") return "Gaste 1 PE para somar +2 a um teste de perícia.";
  return abilityDescriptions[entry.name] || entry.description;
}

const ritualDescriptions = {
  "Alterar Destino": {
    details: ["reação", "pessoal", "você", "instantânea"],
    effect: "Ganhe +15 na Defesa contra um ataque ou em um teste de resistência.",
    upgrades: [
      "Verdadeiro (+5 PE) · Aplique o bônus a um aliado à sua escolha em alcance curto.",
    ],
  },
  "Alterar Memória": {
    details: ["padrão", "toque", "1 pessoa", "instantânea", "Vontade anula"],
    effect: "Apague ou mude detalhes da última hora na memória da pessoa. As lembranças voltam em 1d4 dias.",
    upgrades: [
      "Verdadeiro (+4 PE, 4º) · Alcance lembranças das últimas 24 horas.",
    ],
  },
  "Amaldiçoar Arma": {
    details: ["padrão", "toque", "1 arma corpo a corpo ou pacote de munição", "cena"],
    effect: "A arma ou munição causa mais 1d6 de dano do elemento escolhido ao aprender o ritual.",
    upgrades: [
      "Discente (+2 PE, 2º) · +2d6.",
      "Verdadeiro (+5 PE, 3º e afinidade) · +4d6.",
    ],
  },
  "Amaldiçoar Tecnologia": {
    details: ["padrão", "toque", "1 acessório ou arma de fogo", "cena"],
    effect: "Conceda uma modificação à arma de fogo ou ao acessório.",
    upgrades: [
      "Discente (+2 PE, 2º) · Duas modificações.",
      "Verdadeiro (+5 PE, 3º e afinidade) · Três modificações.",
    ],
  },
  "Âncora Temporal": {
    details: ["padrão", "curto", "1 ser", "cena", "Vontade parcial"],
    effect: "No início de cada turno, o alvo testa Vontade. Uma falha impede seu deslocamento naquele turno. Dois sucessos seguidos desfazem a âncora.",
    upgrades: [
      "Verdadeiro (+4 PE, 4º) · Afete os seres que escolher.",
    ],
  },
  "Aprimorar Físico": {
    details: ["padrão", "toque", "1 ser", "cena"],
    effect: "O alvo escolhe receber +1 em Agilidade ou Força.",
    upgrades: [
      "Discente (+3 PE, 3º) · +2.",
      "Verdadeiro (+7 PE, 4º e afinidade) · +3.",
    ],
  },
  "Aprimorar Mente": {
    details: ["padrão", "toque", "1 ser", "cena"],
    effect: "O alvo escolhe receber +1 em Intelecto ou Presença.",
    upgrades: [
      "Discente (+3 PE, 3º) · +2.",
      "Verdadeiro (+7 PE, 4º e afinidade) · +3.",
    ],
  },
  "Arma Atroz": {
    details: ["padrão", "toque", "1 arma corpo a corpo", "sustentada"],
    effect: "A arma ganha +2 nos ataques e +1 na margem de ameaça.",
    upgrades: [
      "Discente (+2 PE, 2º) · +5 nos ataques.",
      "Verdadeiro (+5 PE, 3º e afinidade) · +5 nos ataques, +2 na margem e no multiplicador de crítico.",
    ],
  },
  "Armadura de Sangue": {
    details: ["padrão", "pessoal", "você", "cena"],
    effect: "Ganhe +5 de Defesa. Acumula com outros rituais, mas equipamentos não somam ao bônus.",
    upgrades: [
      "Discente (+5 PE, 3º) · +10 de Defesa e resistência 5 a balístico, corte, impacto e perfuração.",
      "Verdadeiro (+9 PE, 4º e afinidade) · +15 de Defesa e resistência 10 aos mesmos danos.",
    ],
  },
  "Canalizar o Medo": {
    details: ["padrão", "toque", "1 pessoa", "permanente até ser descarregada"],
    effect: "Transfira um ritual conhecido de até 3º círculo. A pessoa pode lançar a versão básica uma vez sem custo e pagar melhorias com os próprios PE. Até o uso, seus PE máximos diminuem pelo custo básico.",
  },
  "Capturar o Coração": {
    details: ["padrão", "curto", "1 pessoa", "cena", "Vontade parcial"],
    effect: "Cada falha em Vontade no começo do turno obriga a pessoa a ajudá-lo da melhor forma possível. Dois sucessos seguidos encerram o efeito.",
  },
  "Chamas do Caos": {
    details: ["padrão", "curto", "arma, objeto ou chama", "cena"],
    effect: "Escolha como manipular o fogo ao conjurar.\n\nChamejar: a arma corpo a corpo causa +1d6 de fogo.\nEsquentar: o objeto e quem o usa sofrem 1d6 de fogo por rodada. Uma ação completa para resfriá-lo encerra o efeito.\nExtinguir: apague uma chama Grande ou menor. A fumaça concede camuflagem leve num raio de 3 m.\nModelar: desloque chamas até 9 m por rodada para causar 3d6 de fogo.",
    upgrades: [
      "Discente (+3 PE) · A duração passa a ser sustentada. Uma vez por rodada, use uma ação de movimento para atingir um alvo em alcance curto com uma labareda de 4d6 de Energia. Reflexos reduz o dano à metade.",
      "Verdadeiro (+7 PE, 3º) · A labareda passa a 8d6.",
    ],
  },
  "Barganha Insana": {
    details: ["completa", "pessoal", "você", "instantânea"],
    effect: "Recupere todos os PV e PE e encerre as condições negativas que afetam você. Ao fim da cena, perca 1d4 de SAN permanentemente.",
    upgrades: [],
  },
  "Cicatrização": {
    details: ["padrão", "toque", "1 ser", "instantânea"],
    effect: "Recupere 3d8+3 PV do alvo. Ele envelhece um ano.",
    upgrades: [
      "Discente (+2 PE, 2º) · Recupere 5d8+5 PV.",
      "Verdadeiro (+9 PE, 4º e afinidade) · Cada ser escolhido em alcance curto recupera 7d8+7 PV.",
    ],
  },
  "Cinerária": {
    details: ["padrão", "curto", "nuvem de 6 m de raio", "cena"],
    effect: "A névoa aumenta em 5 a DT de rituais lançados em seu interior.",
    upgrades: [
      "Discente (+2 PE) · Reduza também o custo em 2 PE.",
      "Verdadeiro (+5 PE) · Além do efeito básico, maximize o dano dos rituais conjurados dentro da névoa.",
    ],
  },
  "Coincidência Forçada": {
    details: ["padrão", "curto", "1 ser", "cena"],
    effect: "O alvo ganha +2 em testes de perícia.",
    upgrades: [
      "Discente (+2 PE, 2º) · Afete aliados escolhidos.",
      "Verdadeiro (+5 PE, 3º e afinidade) · Aliados escolhidos ganham +5.",
    ],
  },
  "Compreensão Paranormal": {
    details: ["padrão", "toque", "1 ser ou objeto", "cena", "Vontade anula"],
    effect: "Entenda idiomas humanos em registros, comunique-se com uma pessoa ou perceba emoções simples de um animal. Um alvo involuntário pode resistir com Vontade.",
    upgrades: [
      "Discente (+2 PE, 2º) · Vários alvos em alcance curto.",
      "Verdadeiro (+5 PE, 3º) · Com alcance pessoal, você passa a falar, compreender e escrever qualquer idioma humano.",
    ],
  },
  "Conhecendo o Medo": {
    details: ["padrão", "toque", "1 pessoa", "instantânea", "Vontade parcial"],
    effect: "Se o alvo falhar na resistência, sua Sanidade cai para 0 e ele fica enlouquecendo. Se passar, fica apavorado por 1 rodada e sofre 10d6 de dano mental. O mestre decide em qual criatura se transforma quem ficar insano por esse efeito.",
  },
  "Consumir Manancial": {
    details: ["padrão", "pessoal", "você", "instantânea"],
    effect: "Ganhe 3d6 PV temporários até o fim da cena.",
    upgrades: [
      "Discente (+2 PE, 2º) · Ganhe 6d6.",
      "Verdadeiro (+5 PE, 3º e afinidade) · Cause 3d6 de Morte em seres vivos a até 6 m e receba o total causado em PV temporários. Fortitude reduz o dano à metade.",
    ],
  },
  "Contato Paranormal": {
    details: ["completa", "pessoal", "você", "1 dia"],
    effect: "Reserve seis d6 e gaste um por teste de perícia para somar o resultado. Cada 6 custa 2 SAN. O vínculo acaba sem dados ou Sanidade.",
    upgrades: [
      "Discente (+4 PE, 4º) · Use d8 e perca 3 SAN em cada 8.",
      "Verdadeiro (+9 PE, 4º e afinidade) · Use d12 e perca 5 SAN em cada 12.",
    ],
  },
  "Contenção Fantasmagórica": {
    details: ["padrão", "médio", "1 ser", "cena", "Reflexos anula"],
    effect: "O alvo fica agarrado por três laços, mesmo se for incorpóreo. Cada um tem Defesa 10, 10 PV, RD 5 e imunidade a Energia. Ação padrão e Atletismo contra a DT rompem um laço, mais um por 5 acima da DT.",
    upgrades: [
      "Discente (+3 PE, 3º) · Distribua seis laços, ao menos dois por alvo.",
      "Verdadeiro (+5 PE, 3º e afinidade) · Cada laço rompido também causa 2d6+2 de Energia.",
    ],
  },
  "Controle Mental": {
    details: ["padrão", "médio", "1 pessoa ou animal", "sustentada", "Vontade parcial"],
    effect: "Imponha comandos que não sejam suicidas. O alvo repete Vontade ao fim de cada turno. Um sucesso deixa-o pasmo por uma rodada, uma vez na cena.",
    upgrades: [
      "Discente (+5 PE) · Até cinco alvos.",
      "Verdadeiro (+10 PE e afinidade) · Até dez.",
    ],
  },
  "Convocação Instantânea": {
    details: ["padrão", "ilimitado", "1 objeto de até 2 espaços", "instantânea", "Vontade anula"],
    effect: "Traga à mão um item marcado. O portador pode impedir a convocação com Vontade. Nesse caso, você descobre onde está o item e quem o carrega. Por uma hora, um movimento pode devolvê-lo.",
    upgrades: [
      "Discente (+4 PE) · Até 10 espaços.",
      "Verdadeiro (+9 PE) · Sacrifique 1 PE permanente para guardar um recipiente Médio com até 10 espaços em itens no Outro Lado e convocá-lo com uma miniatura e ação padrão.",
    ],
  },
  "Convocar o Algoz": {
    details: ["padrão", "1,5 m", "1 pessoa", "sustentada", "Vontade parcial, Fortitude parcial"],
    effect: "O algoz surge ao seu lado e percorre 12 m na direção do alvo ao fim de cada turno seu. Em alcance curto, uma falha em Vontade deixa o alvo abalado. Se estiver adjacente, o alvo testa Fortitude. Em caso de falha, o alvo fica com 0 PV. Sucesso causa 6d6 de Morte sem reduzir a menos de 1 PV.\n\nO algoz é incorpóreo e imune a dano. Continua a perseguição fora do alcance e desaparece quando o alvo fica morrendo ou o ritual é dissipado.",
  },
  "Corpo Adaptado": {
    details: ["padrão", "toque", "1 pessoa ou animal", "cena"],
    effect: "Proteja o alvo de temperaturas extremas e sufocamento por fumaça. Ele pode respirar tanto no ar quanto na água.",
    upgrades: [
      "Discente (+2 PE) · A duração passa a 1 dia.",
      "Verdadeiro (+5 PE) · Pessoas ou animais escolhidos em alcance curto.",
    ],
  },
  "Decadência": {
    details: ["padrão", "toque", "1 ser", "instantânea", "Fortitude reduz à metade"],
    effect: "Cause 2d8+2 de Morte pelo toque.",
    upgrades: [
      "Discente (+2 PE) · Ataque corpo a corpo na conjuração. Se acertar, some 3d8+3 ao dano da arma, sem resistência.",
      "Verdadeiro (+5 PE, 3º) · O alcance passa a pessoal. A explosão de 6 m de raio causa 8d8+8 de Morte.",
    ],
  },
  "Definhar": {
    details: ["padrão", "curto", "1 ser", "cena", "Fortitude parcial"],
    effect: "Deixe o alvo fatigado. Um sucesso o deixa apenas vulnerável.",
    upgrades: [
      "Discente (+2 PE, 2º) · Exausto em falha ou fatigado em sucesso.",
      "Verdadeiro (+5 PE, 3º e afinidade) · Aplique a versão Discente a até cinco seres.",
    ],
  },
  "Deflagração de Energia": {
    details: ["completa", "pessoal", "explosão de 15 m de raio", "instantânea", "Fortitude parcial"],
    effect: "Cause 3d10 × 10 de Energia e quebre itens tecnológicos na área, sem atingir você. Quem passar em Fortitude sofre metade do dano e recupera o uso dos itens após 1d4 rodadas.",
    upgrades: [
      "Verdadeiro (+5 PE) · Escolha quem será atingido.",
    ],
  },
  "Desacelerar Impacto": {
    details: ["reação", "curto", "1 ser ou objetos somando até 10 espaços", "até chegar ao solo ou cena, o que vier primeiro"],
    effect: "Reduza uma queda para 18 m por rodada e evite o dano, ou reduza à metade o dano de um projétil em voo.",
    upgrades: [
      "Verdadeiro (+3 PE) · Afete seres ou objetos somando até 100 espaços.",
    ],
  },
  "Descarnar": {
    details: ["padrão", "toque", "1 ser", "instantânea", "Fortitude parcial"],
    effect: "Cause 6d8 divididos entre corte e Sangue. A hemorragia causa mais 2d8 de Sangue por falha em Fortitude no início do turno e cessa após dois sucessos seguidos. Sucesso inicial reduz à metade e evita hemorragia.",
    upgrades: [
      "Discente (+3 PE, 3º) · 10d8 e hemorragia de 4d8.",
      "Verdadeiro (+7 PE, 3º e afinidade) · O alvo passa a ser você e a duração, sustentada. Seus golpes corpo a corpo causam mais 4d8 de Sangue e provocam hemorragia automaticamente. O alvo ainda testa Fortitude no início de cada turno.",
    ],
  },
  "Detecção de Ameaças": {
    details: ["padrão", "pessoal", "esfera de 18 m de raio", "cena"],
    effect: "Sinta a presença de armadilhas e seres hostis. Com movimento e Percepção contra DT 20, descubra distância e direção.",
    upgrades: [
      "Discente (+3 PE, 3º) · Evite ficar desprevenido contra perigos detectados e ganhe +5 para resistir a armadilhas.",
      "Verdadeiro (+5 PE, 4º) · Os benefícios de Discente duram 1 dia.",
    ],
  },
  "Dissipar Ritual": {
    details: ["padrão", "médio", "1 ser ou objeto, ou esfera com 3 m de raio", "instantânea"],
    effect: "Faça Ocultismo para encerrar rituais ativos de DT até o resultado do teste. Também pode suprimir uma maldição de item por um dia. O portador pode resistir com Vontade.",
  },
  "Dissonância Acústica": {
    details: ["padrão", "médio", "esfera com 6 m de raio", "sustentada"],
    effect: "Os seres dentro da área ficam surdos e não podem conjurar.",
    upgrades: [
      "Discente (+1 PE) · Um objeto irradia silêncio por 3 m. O portador pode resistir com Vontade.",
      "Verdadeiro (+3 PE, 3º) · Pela cena, o som não sai da área. Dentro dela, fala, audição e conjuração funcionam.",
    ],
  },
  "Distorção Temporal": {
    details: ["padrão", "pessoal", "você", "3 rodadas"],
    effect: "Aja por três rodadas isolado do tempo externo. Não pode sair do lugar nem interagir com seres ou objetos. Efeitos contínuos ficam suspensos para você até voltar.",
  },
  "Distorcer Aparência": {
    details: ["padrão", "pessoal", "você", "cena", "Vontade desacredita"],
    effect: "Mude seus traços físicos e sua voz para imitar outra pessoa. Receba +10 em Enganação para disfarces, mantendo suas estatísticas.",
    upgrades: [
      "Discente (+2 PE) · Altere 1 ser em alcance curto. Se não quiser a mudança, ele pode anulá-la com Vontade.",
      "Verdadeiro (+5 PE, 3º) · Aplique o efeito de Discente aos seres escolhidos em alcance curto.",
    ],
  },
  "Eco Espiral": {
    details: ["padrão", "curto", "1 ser", "2 rodadas", "Fortitude reduz à metade"],
    effect: "No próximo turno use uma ação padrão para concentrar-se. No seguinte, use outra para causar dano de Morte igual ao dano sofrido pelo alvo na rodada de concentração. Fortitude reduz o dano à metade. Interromper a concentração desfaz o ritual.",
    upgrades: [
      "Discente (+3 PE) · Até cinco seres.",
      "Verdadeiro (+7 PE, 4º e afinidade) · O efeito dura até 3 rodadas. Concentre-se por até duas e descarregue na terceira.",
    ],
  },
  "Eletrocussão": {
    details: ["padrão", "curto", "1 ser ou objeto", "instantânea", "Fortitude parcial"],
    effect: "Cause 3d6 de eletricidade e deixe o alvo vulnerável por 1 rodada. Sucesso reduz à metade e evita a condição. Eletrônicos recebem dano dobrado sem resistência.",
    upgrades: [
      "Discente (+2 PE, 2º) · Linha de 30 m com 6d6 de Energia.",
      "Verdadeiro (+5 PE, 3º) · 8d6 de Energia em alvos escolhidos.",
    ],
  },
  "Embaralhar": {
    details: ["padrão", "pessoal", "você", "cena"],
    effect: "Três cópias visíveis dão +6 de Defesa. Cada ataque que erra desfaz uma cópia e reduz o bônus em 2.",
    upgrades: [
      "Discente (+2 PE, 2º) · Cinco cópias e +10.",
      "Verdadeiro (+5 PE, 3º) · Oito cópias concedem +16 na Defesa. Quem destruir uma fica ofuscado por 1 rodada.",
    ],
  },
  "Enfeitiçar": {
    details: ["padrão", "curto", "1 pessoa", "cena", "Vontade anula"],
    effect: "A pessoa se torna prestativa e você ganha +10 em Diplomacia com ela. Hostis ou combatentes têm +5 para resistir. Hostilidade contra ela desfaz o encanto.",
    upgrades: [
      "Discente (+2 PE, 2º) · Sugira uma ação aceitável, com condição opcional.",
      "Verdadeiro (+5 PE, 3º) · Afete todos ao alcance.",
    ],
  },
  "Esconder dos Olhos": {
    details: ["livre", "pessoal", "você", "1 rodada"],
    effect: "Você e seus equipamentos ficam invisíveis. Ganhe camuflagem total e +15 em Furtividade até atacar ou agir de forma hostil.",
    upgrades: [
      "Discente (+3 PE, 3º) · Com duração sustentada, a invisibilidade se estende aos aliados até 3 m de você. Quem sair dessa esfera móvel ou realizar uma ação hostil volta a ficar visível.",
      "Verdadeiro (+7 PE, 4º e afinidade) · Use uma ação padrão para tocar 1 ser. A duração é sustentada e atacar não encerra a invisibilidade.",
    ],
  },
  "Espirais da Perdição": {
    details: ["padrão", "curto", "1 ser", "cena"],
    effect: "O alvo sofre uma penalidade de −1d20 em seus testes de ataque.",
    upgrades: [
      "Discente (+2 PE, 2º) · A penalidade passa a −2d20.",
      "Verdadeiro (+8 PE, 3º) · Aplique −2d20 aos testes de ataque de todos os seres escolhidos.",
    ],
  },
  "Ferver Sangue": {
    details: ["padrão", "curto", "1 ser", "sustentada", "Fortitude parcial"],
    effect: "Na conjuração e em cada início de turno, cause 4d8 de Sangue e deixe o alvo fraco. Um sucesso em Fortitude reduz o dano à metade e evita a condição naquela rodada. Dois sucessos seguidos encerram o efeito.",
    upgrades: [
      "Verdadeiro (+4 PE, 4º e afinidade) · Afete os seres escolhidos.",
    ],
  },
  "Fim Inevitável": {
    details: ["completa", "extremo", "buraco negro com 1,5 m de diâmetro", "4 rodadas", "Fortitude parcial"],
    effect: "Por rodada, falhar em Fortitude a até 90 m derruba e puxa 30 m. Segurar-se com movimento dá +5 no teste. Começar o turno tocando o vácuo causa 100 de Morte.",
    upgrades: [
      "Discente (+5 PE e afinidade) · Dura 5 rodadas e não afeta você.",
      "Verdadeiro (+10 PE e afinidade) · Dura 6 rodadas e poupa os seres escolhidos no alcance.",
    ],
  },
  "Flagelo de Sangue": {
    details: ["padrão", "toque", "1 pessoa", "cena", "Fortitude parcial"],
    effect: "Marque a pessoa com uma ordem. Desobedecer causa 10d6 de Sangue e deixa o alvo enjoado nessa rodada. Passar em Fortitude evita a condição e reduz o dano à metade. Dois sucessos seguidos apagam a marca.",
    upgrades: [
      "Discente (+3 PE, 3º) · Qualquer ser, exceto criatura de Sangue.",
      "Verdadeiro (+7 PE, 4º e afinidade) · Aplique os efeitos de Discente por 1 dia.",
    ],
  },
  "Forma Monstruosa": {
    details: ["padrão", "pessoal", "você", "cena"],
    effect: "Torne-se Grande, ganhe +5 no ataque e dano corpo a corpo e 30 PV temporários. Não pode falar, conjurar nem acessar itens. Ataque o ser mais próximo. Vontade permite poupar um aliado.",
    upgrades: [
      "Discente (+3 PE) · Imunidade a atordoamento, fadiga, sangramento, sono e veneno.",
      "Verdadeiro (+9 PE, 4º e afinidade) · +10 e 50 PV temporários.",
    ],
  },
  "Fortalecimento Sensorial": {
    details: ["padrão", "pessoal", "você", "cena"],
    effect: "Acrescente +1d20 aos testes de Pontaria, Percepção, Luta e Investigação.",
    upgrades: [
      "Discente (+2 PE, 2º) · Além dos benefícios básicos, os inimigos sofrem −1d20 para atacar você.",
      "Verdadeiro (+5 PE, 4º e afinidade) · +10 em Defesa e Reflexos e imunidade a surpreendido e desprevenido.",
    ],
  },
  "Hemofagia": {
    details: ["padrão", "toque", "1 ser", "instantânea", "Fortitude reduz à metade"],
    effect: "Cause 6d6 de Sangue e recupere PV iguais à metade do dano causado.",
    upgrades: [
      "Discente (+3 PE) · Some o dano a um acerto corpo a corpo sem resistência e cure metade do total.",
      "Verdadeiro (+7 PE, 4º) · O alcance passa a pessoal. Até o fim da cena, use uma ação padrão por rodada para drenar 4d6 por toque e recuperar metade do dano em PV.",
    ],
  },
  "Inexistir": {
    details: ["padrão", "toque", "1 ser", "instantânea", "Vontade parcial"],
    effect: "Cause 10d12+10 de Conhecimento. Sucesso causa 2d12 e deixa o alvo debilitado por uma rodada. Chegar a zero PV apaga o alvo da existência.",
    upgrades: [
      "Discente (+5 PE) · 15d12+15 ou 3d12.",
      "Verdadeiro (+10 PE e afinidade) · 20d12+20 ou 4d12.",
    ],
  },
  "Invadir Mente": {
    details: ["padrão", "médio ou toque", "1 ser ou 2 pessoas voluntárias", "instantânea ou 1 dia", "Vontade parcial ou nenhuma"],
    effect: "Rajada Mental: cause 6d6 de Conhecimento. O alvo fica atordoado por 1 rodada, no máximo uma vez por cena. Se passar em Vontade, ele evita a condição e sofre metade do dano.\n\nLigação Telepática: por 1 dia, duas pessoas conversam mentalmente a qualquer distância. Você pode ser uma delas.",
    upgrades: [
      "Discente (+3 PE, 3º) · A rajada causa 10d6. Na ligação, use uma ação de movimento para ver e ouvir pelos sentidos do alvo. Se não consentir, ele pode suprimir o efeito por 1 hora com um sucesso em Vontade.",
      "Verdadeiro (+7 PE, 4º) · 10d6 em seres escolhidos ou vínculo entre até cinco pessoas.",
    ],
  },
  "Invólucro de Carne": {
    details: ["padrão", "curto", "1 clone seu", "cena"],
    effect: "Crie uma cópia sua com equipamento mundano e sem vontade própria. Use movimento para dar uma ordem ou assuma o controle em transe. Percepção identifica o clone, que se desfaz ao sair do alcance ou chegar a 0 PV.",
  },
  "Lâmina do Medo": {
    details: ["padrão", "toque", "1 ser", "instantânea", "Fortitude parcial"],
    effect: "Golpeie um alvo adjacente. Se falhar em Fortitude, ele fica morrendo, com 0 PV. Se passar, fica apavorado por 1 rodada e sofre 10d8 de dano de Medo, ignorando resistências. Quem sobreviver depois de ficar morrendo carrega uma ferida dolorosa que nunca cicatriza.",
  },
  "Localização": {
    details: ["padrão", "pessoal", "círculo com 90 m de raio", "cena"],
    effect: "Descubra direção e distância da pessoa ou objeto mais próximo que corresponda à busca. Alvos específicos exigem uma imagem mental precisa. Chumbo bloqueia a busca.",
    upgrades: [
      "Discente (+3 PE) · Toque 1 pessoa. Por 1 hora, ela saberá o caminho mais direto para entrar ou sair de um lugar.",
      "Verdadeiro (+7 PE, 4º) · Raio de 1 km.",
    ],
  },
  "Luz": {
    details: ["padrão", "curto", "1 objeto", "cena", "Vontade anula"],
    effect: "Um objeto ilumina 9 m ao redor sem gerar calor. Cobri-lo interrompe a luz. Um portador involuntário pode resistir.",
    upgrades: [
      "Discente (+2 PE, 2º) · Crie quatro esferas móveis em alcance longo. Cada uma ilumina 6 m. A luz pode deixar o alvo ofuscado e revela sua silhueta, anulando camuflagem por escuridão ou invisibilidade.",
      "Verdadeiro (+5 PE, 3º) · Na área iluminada, aliados recebem +1d20 em Vontade e inimigos ficam ofuscados.",
    ],
  },
  "Medo Tangível": {
    details: ["padrão", "pessoal", "você", "cena"],
    effect: "Dano balístico, de corte, de impacto ou de perfuração deixa você com pelo menos 1 PV. Ignore o dano adicional de acertos críticos e ataques furtivos. Você fica imune a doenças, venenos e às condições atordoado, cego, debilitado, enjoado, envenenado, exausto, fatigado, fraco, lento, ofuscado e paralisado.",
  },
  "Mergulho Mental": {
    details: ["padrão", "toque", "1 pessoa", "sustentada", "Vontade parcial"],
    effect: "Você fica desprevenido. A cada turno em contato, uma falha em Vontade obriga o alvo a responder honestamente uma pergunta de sim ou não.",
    upgrades: [
      "Verdadeiro (+4 PE, 4º) · A execução leva 1 dia e o alcance é ilimitado. Use uma máscara de categoria II, uma cuba de ouro com água, uma informação sobre o alvo e um objeto pessoal dele ou uma foto.",
    ],
  },
  "Miasma Entrópico": {
    details: ["padrão", "médio", "nuvem com 6 m de raio", "instantânea", "Fortitude parcial"],
    effect: "Cada ser na área sofre 4d8 de dano químico e fica enjoado por 1 rodada. Passar em Fortitude reduz o dano à metade e evita a condição.",
    upgrades: [
      "Discente (+3 PE) · 6d8 de Morte.",
      "Verdadeiro (+7 PE, 3º) · A nuvem Discente dura 3 rodadas e repete o dano para quem iniciar o turno dentro dela.",
    ],
  },
  "Nuvem de Cinzas": {
    details: ["padrão", "curto", "nuvem com 6 m de raio e 6 m de altura", "cena"],
    effect: "Conceda camuflagem leve até 1,5 m e total a partir de 3 m. Vento forte dispersa as cinzas em 4 rodadas. Um vendaval faz isso em 1 rodada. Não funciona debaixo d’água.",
    upgrades: [
      "Discente (+2 PE, 2º) · Seres escolhidos enxergam através das cinzas.",
      "Verdadeiro (+5 PE, 3º) · Dentro da nuvem, deslocamento de 3 m e −2 nos ataques.",
    ],
  },
  "Ódio Incontrolável": {
    details: ["padrão", "toque", "1 pessoa", "cena"],
    effect: "O alvo ganha +2 no ataque e dano corpo a corpo e resistência 5 a balístico, corte, impacto e perfuração. Precisa atacar a cada rodada, mesmo que só haja um aliado ao alcance. Não pode realizar ações que exijam calma e concentração, como conjurar rituais.",
    upgrades: [
      "Discente (+2 PE) · Ao agredir, pode repetir um ataque corpo a corpo contra o mesmo alvo.",
      "Verdadeiro (+5 PE, 3º e afinidade) · Bônus de +5 e metade do dano dos tipos indicados.",
    ],
  },
  "Ouvir os Sussurros": {
    details: ["completa", "pessoal", "você", "instantânea"],
    effect: "Pergunte sobre uma ação iminente na cena. O mestre rola 1d6 oculto. Em 1 a resposta é negativa, mesmo quando incorreta. Repetir a pergunta mantém o resultado.",
    upgrades: [
      "Discente (+2 PE, 2º) · Em um minuto, obtenha uma pista sobre até um dia no futuro.",
      "Verdadeiro (+5 PE, 3º) · Após 10 minutos de execução, faça uma pergunta por rodada durante 5 rodadas. As respostas possíveis são “sim”, “não” e “ninguém sabe”. O mestre rola 1d6 para cada pergunta e responde “ninguém sabe” em caso de falha.",
    ],
  },
  "Paradoxo": {
    details: ["padrão", "médio", "esfera com 6 m de raio", "instantânea", "Fortitude reduz à metade"],
    effect: "Uma implosão temporal causa 6d6 de Morte a todos na área.",
    upgrades: [
      "Discente (+3 PE) · Pela cena, mova uma esfera de 1,5 m até 9 m com movimento. Contato causa 4d6 uma vez por rodada.",
      "Verdadeiro (+7 PE, 4º) · 13d6. A 0 PV, falhar em Fortitude resulta em morte imediata.",
    ],
  },
  "Perturbação": {
    details: ["padrão", "curto", "1 pessoa", "1 rodada", "Vontade anula"],
    effect: "Se o alvo ouvir e falhar em Vontade, dê uma ordem para o turno dele. Você pode fazê-lo se aproximar, fugir, soltar o que segura, sentar ou parar. Com a ordem Pare, fica pasmo e só pode usar reações.",
    upgrades: [
      "Discente (+2 PE) · O alvo passa a ser 1 ser. A nova ordem Sofra causa 3d8 de Conhecimento e deixa o alvo abalado por 1 rodada.",
      "Verdadeiro (+5 PE, 3º e afinidade) · Escolha até 5 seres ou ganhe o comando Ataque, que obriga o alvo a usar a ação agredir com todas as suas capacidades contra outro alvo à sua escolha em alcance médio.",
    ],
  },
  "Poeira da Podridão": {
    details: ["padrão", "médio", "nuvem com 6 m de raio", "sustentada", "Fortitude parcial"],
    effect: "Na conjuração e no começo de cada turno seu, cause 4d8 de Morte a seres e objetos na nuvem. Fortitude reduz à metade. Falhar impede recuperar PV por uma rodada.",
    upgrades: [
      "Verdadeiro (+4 PE) · O dano sobe para 4d8+16.",
    ],
  },
  "Polarização Caótica": {
    details: ["padrão", "curto", "você", "sustentada", "Vontade anula"],
    effect: "Puxe objetos metálicos de até dois espaços com movimento ou repila projéteis e objetos desse porte, recebendo resistência 5 a balístico, corte, impacto e perfuração.",
    upgrades: [
      "Discente (+2 PE) · O efeito é instantâneo. Lance até 10 objetos que somem no máximo 10 espaços e estejam a até 3 m uns dos outros. Conforme o material, cada espaço causa de 1 a 1d6 de dano de impacto. Reflexos reduz à metade. Vontade evita que um ser ou seus pertences sejam lançados. Em colisão, cada ser envolvido sofre 1d6 de impacto por 3 m percorridos.",
      "Verdadeiro (+5 PE) · Em alcance médio, use uma ação de movimento para deslocar até 9 m um ser ou objeto de até 10 espaços. Vontade anula para o ser e seus pertences. Ao sair do alcance ou terminar o efeito instantâneo, o alvo cai.",
    ],
  },
  "Possessão": {
    details: ["padrão", "longo", "1 pessoa viva ou morta", "1 dia", "Vontade anula"],
    effect: "Assuma o corpo do alvo, usando seus atributos físicos e deslocamento. Seu corpo fica inerte. Volte com ação livre. Se um dos envolvidos morrer, o sobrevivente fica preso no novo corpo até outra conjuração. Resistir concede imunidade por um dia.",
  },
  "Presença do Medo": {
    details: ["padrão", "pessoal", "emanação de 9 m de raio", "sustentada"],
    effect: "Ao conjurar e no início de cada turno seu, cause 5d8 de dano mental e 5d8 de Medo na área. Vontade reduz ambos à metade. Falha também atordoa por uma rodada, uma vez por cena.",
  },
  "Proteção contra Rituais": {
    details: ["padrão", "toque", "1 ser", "cena"],
    effect: "Conceda resistência 5 a dano paranormal e +5 para resistir a rituais e habilidades de criaturas paranormais.",
    upgrades: [
      "Discente (+3 PE, 3º) · Até cinco seres tocados.",
      "Verdadeiro (+6 PE, 4º) · Até cinco seres, resistência 10 e bônus de +10.",
    ],
  },
  "Purgatório": {
    details: ["padrão", "curto", "área de 6 m de raio", "sustentada", "Fortitude parcial"],
    effect: "Os inimigos na área ficam vulneráveis a balístico, corte, impacto e perfuração. Tentar sair causa 6d6 de Sangue. Falhar em Fortitude impede a saída e consome o movimento.",
  },
  "Rejeitar Névoa": {
    details: ["padrão", "curto", "nuvem de 6 m de raio", "cena"],
    effect: "Dentro da névoa, rituais custam mais 2 PE por círculo e demoram um passo a mais. Anula Cinerária, salvo se o outro conjurador usar uma ação completa por rodada para neutralizar ambos.",
    upgrades: [
      "Discente (+2 PE) · Reduza também a DT dos rituais em 5.",
      "Verdadeiro (+5 PE) · Além de Discente, minimize o dano dos rituais na névoa.",
    ],
  },
  "Salto Fantasma": {
    details: ["padrão", "médio", "você", "instantânea"],
    effect: "Teleporte-se para um ponto que já tenha visto, mesmo por imagem. Apareça no espaço livre mais próximo e encerre seu turno.",
    upgrades: [
      "Discente (+2 PE) · Reaja saltando 1,5 m e ganhe +10 na Defesa e em Reflexos contra o efeito iminente.",
      "Verdadeiro (+4 PE) · Alcance longo com até dois voluntários tocados.",
    ],
  },
  "Sopro do Caos": {
    details: ["padrão", "médio", "varia", "sustentada"],
    effect: "Eleve um alvo Médio até 6 m por rodada, limitado a 30 m de altura, empurre em cone de 4,5 m com Ocultismo ou altere a força do vento. Um ser levitando fica vulnerável. Alvos involuntários podem encerrar a levitação com Fortitude.",
    upgrades: [
      "Discente (+3 PE) · Inclui alvos Grandes.",
      "Verdadeiro (+9 PE) · Inclui alvos Enormes.",
    ],
  },
  "Tecer Ilusão": {
    details: ["padrão", "médio", "ilusão que se estende a até 4 cubos de 1,5 m", "cena", "Vontade desacredita"],
    effect: "Crie uma imagem ou som simples e intangível. O efeito termina se você sair do alcance.",
    upgrades: [
      "Discente (+2 PE, 2º) · Com duração sustentada, use até 8 cubos de 1,5 m de lado, combinando imagem, sons complexos, odores, temperatura, toque e movimento.",
      "Verdadeiro (+5 PE, 3º) · Simule perigo mortal. Falhas em Vontade causam 6d6 de Conhecimento. Dois sucessos seguidos libertam o alvo.",
    ],
  },
  "Tela de Ruído": {
    details: ["padrão", "pessoal", "você", "cena"],
    effect: "Ganhe 30 PV temporários contra balístico, corte, impacto e perfuração. Como alternativa, reaja ao sofrer dano e ganhe resistência 15 contra aquele dano.",
    upgrades: [
      "Discente (+3 PE) · 60 PV temporários ou resistência 30.",
      "Verdadeiro (+7 PE, 4º) · Em alcance curto, envolva um ser ou objeto de tamanho Enorme ou menor em uma esfera imóvel. Reflexos evita a prisão. A esfera permite respirar, mas impede a passagem de seres, objetos e efeitos de dano.",
    ],
  },
  "Teletransporte": {
    details: ["padrão", "toque", "até 5 seres voluntários", "instantânea"],
    effect: "Transporte o grupo e seu equipamento por até 1.000 km. Faça um teste de Ocultismo conforme o destino.\n\nDT 25 — local frequentado regularmente.\nDT 30 — local já visitado.\nDT 35 — local descrito por alguém que esteve lá. Sem essa descrição, não é possível alcançar um lugar desconhecido.\n\nSe falhar, o grupo aparece em um local semelhante ou a até 1d10 × 10 km do destino. Uma falha por 5 ou mais consome os PE sem transportar ninguém e deixa você atordoado por 1d4 rodadas.",
    upgrades: [
      "Verdadeiro (+5 PE) · Qualquer destino na Terra.",
    ],
  },
  "Tentáculos de Lodo": {
    details: ["padrão", "médio", "círculo com 6 m de raio", "cena"],
    effect: "Crie terreno difícil e tente agarrar cada alvo com Ocultismo ao conjurar e no começo dos seus turnos. Vencer contra quem já está agarrado causa 4d6 divididos entre impacto e Morte.",
    upgrades: [
      "Verdadeiro (+5 PE) · Raio de 9 m e dano de 6d6.",
    ],
  },
  "Terceiro Olho": {
    details: ["padrão", "pessoal", "você", "cena"],
    effect: "Em alcance longo, reconheça o elemento e a intensidade das auras. A aura é fraca para rituais de 1º círculo ou criaturas de VD até 80, moderada para 2º e 3º círculos ou VD 81 a 280 e poderosa para 4º círculo ou VD a partir de 281. Com movimento, identifique poderes e elementos de conjuração de um ser visível em alcance médio.",
    upgrades: [
      "Discente (+2 PE) · A duração passa a 1 dia.",
      "Verdadeiro (+5 PE) · Veja também seres e objetos invisíveis.",
    ],
  },
  "Transfigurar Água": {
    details: ["padrão", "longo", "esfera com 30 m de raio", "cena"],
    effect: "Congele, derreta, eleve ou abaixe a água em até 4,5 m. Pode acelerar uma embarcação em 6 m ou evaporar a água causando 5d8 de Energia, com Fortitude para reduzir à metade.",
    upgrades: [
      "Verdadeiro (+5 PE) · Aceleração de 12 m e dano de 10d8.",
    ],
  },
  "Transfigurar Terra": {
    details: ["padrão", "longo", "9 cubos com 1,5 m de lado", "instantânea"],
    effect: "Amoleça o terreno, provoque desabamento de 10d6 de impacto, molde estruturas simples ou solidifique lama e areia para prender quem estiver sobre elas. Reflexos reduz o dano à metade e Atletismo permite escapar. Paredes moldadas oferecem cobertura total, com RD 8 e 50 PV a cada 3 m.",
    upgrades: [
      "Discente (+3 PE) · A área aumenta para 15 cubos de 1,5 m de lado.",
      "Verdadeiro (+7 PE, 4º) · Afete também minerais e metais.",
    ],
  },
  "Transfusão Vital": {
    details: ["padrão", "toque", "1 ser", "instantânea"],
    effect: "Doe até 30 dos seus PV para curar outro ser na mesma quantidade. Preserve pelo menos 1 PV.",
    upgrades: [
      "Discente (+3 PE, 3º) · Até 50 PV.",
      "Verdadeiro (+7 PE, 4º) · Até 100 PV.",
    ],
  },
  "Velocidade Mortal": {
    details: ["padrão", "curto", "1 ser", "sustentada"],
    effect: "O alvo ganha um movimento adicional por turno. A ação extra não permite conjuração.",
    upgrades: [
      "Discente (+3 PE) · Conceda uma ação padrão adicional por turno.",
      "Verdadeiro (+7 PE, 4º e afinidade) · Afete alvos escolhidos.",
    ],
  },
  "Vidência": {
    details: ["completa", "ilimitado", "1 ser", "5 rodadas", "Vontade anula"],
    effect: "Com uma superfície refletora e uma informação sobre o alvo, veja e ouça o que acontece a até 6 m dele. No início de cada turno dele, um sucesso em Vontade bloqueia a visão naquele turno. Dois sucessos consecutivos encerram o ritual e dão imunidade por uma semana.\n\nModificadores de Vontade do alvo\n+10 com informações mínimas.\n+5 com alguns dados ou se já o viu pessoalmente.\n+0 se o conhece bem.\n−5 com uma peça de roupa ou pertence.\n−10 com uma parte do corpo, como cabelo ou unha.",
  },
  "Vínculo de Sangue": {
    details: ["padrão", "curto", "1 ser", "cena", "Fortitude anula"],
    effect: "Quando sofrer dano, transfira metade ao alvo se ele falhar em Fortitude. Pode inverter o vínculo e receber metade do dano dele. Voluntários dispensam o teste.",
  },
  "Vomitar Pestes": {
    details: ["padrão", "médio", "1 enxame Grande (quadrado de 3 m)", "sustentada", "Reflexos reduz à metade"],
    effect: "Crie um enxame adjacente. Ao fim do seu turno, ele causa 5d12 de Sangue a quem ocupa seu espaço. Mova-o até 12 m com ação de movimento.",
    upgrades: [
      "Discente (+2 PE) · Quem falhar em Reflexos também fica agarrado e precisa de Acrobacia ou Atletismo para escapar.",
      "Verdadeiro (+5 PE) · Enxame de 6 m de lado com voo de 18 m.",
    ],
  },
  "Zerar Entropia": {
    details: ["padrão", "curto", "1 pessoa", "cena", "Vontade parcial"],
    effect: "O alvo fica paralisado. Um sucesso deixa-o lento. No início de cada turno, ele pode usar uma ação completa para repetir Vontade e encerrar o efeito.",
    upgrades: [
      "Discente (+4 PE, 4º) · Um ser.",
      "Verdadeiro (+11 PE, 4º e afinidade) · Seres escolhidos.",
    ],
  },
};

function ritualDescription(entry) {
  const ritual = ritualDescriptions[entry.name];
  if (!ritual) return entry.description || "";
  const [action, range, target, duration, resistance] = ritual.details;
  const execution = action === "reação" ? "Reação" : "Ação " + action;
  const header = [execution, "alcance " + range, target, "duração " + duration, resistance].filter(Boolean).join(" · ");
  return [header, ritual.effect, ritual.upgrades?.join("\n")].filter(Boolean).join("\n\n");
}
