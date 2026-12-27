// Livro básico, apêndice de condições, pp. 310–311. Recalcule sempre sobre os valores base.
const conditions = {
  Abalado: ["−1d20 em testes. Outra ocorrência causa Apavorado."],
  Agarrado: ["Desprevenido e imóvel. −1d20 para atacar. Só pode usar armas leves.", "Desprevenido", "Imóvel"],
  Alquebrado: ["Habilidades e rituais custam mais 1 PE."],
  Apavorado: ["−2d20 em perícias. Afaste-se da fonte de medo até perdê-la de vista ou sair do alcance médio."],
  Asfixiado: ["Prenda a respiração por Vigor rodadas. Depois, teste Fortitude a cada rodada, começando em DT 5 e somando 5 por teste. Falhar causa inconsciência e perda de 1d6 PV por rodada."],
  Atordoado: ["Desprevenido. Você não pode realizar ações.", "Desprevenido"],
  Caído: ["Deslocamento de 1,5 m e −2d20 em ataques corpo a corpo. A Defesa varia conforme o ataque."],
  Cego: ["Desprevenido e lento. −2d20 nas perícias de Agilidade ou Força. Não pode observar. Seus alvos têm camuflagem total.", "Desprevenido", "Lento"],
  Confuso: ["Role 1d6 no turno. Em 1, ande ao acaso. Em 2 ou 3, perca as ações. Em 4 ou 5, ataque o mais próximo ou a si mesmo se estiver só. Em 6, encerre a condição."],
  Debilitado: ["−2d20 em Agilidade, Força e Vigor. Nova ocorrência causa inconsciência."],
  Desprevenido: ["−5 na Defesa e −1d20 em Reflexos."],
  Doente: ["Consulte os efeitos da doença e marque as condições correspondentes."],
  "Em chamas": ["Sofra 1d6 de fogo por turno. Apague com uma ação padrão ou mergulhando em água."],
  Enjoado: ["Escolha entre uma ação padrão ou de movimento por rodada."],
  Enredado: ["Lento e vulnerável. −1d20 para atacar.", "Lento", "Vulnerável"],
  Envenenado: ["Aplique as condições ou o dano de cada dose conforme o veneno."],
  Esmorecido: ["−2d20 em Intelecto e Presença."],
  Exausto: ["Debilitado, lento e vulnerável. Outra ocorrência causa inconsciência.", "Debilitado", "Lento", "Vulnerável"],
  Fascinado: ["−2d20 em Percepção. Só pode observar o que o fascinou. Uma ação hostil encerra o efeito."],
  Fatigado: ["Fraco e vulnerável. Outra ocorrência causa Exausto.", "Fraco", "Vulnerável"],
  Fraco: ["−1d20 em Agilidade, Força e Vigor. Outra ocorrência causa Debilitado."],
  Frustrado: ["−1d20 em Intelecto e Presença. Outra ocorrência causa Esmorecido."],
  Imóvel: ["Deslocamento reduzido a zero."],
  Inconsciente: ["Indefeso. Não pode agir nem reagir.", "Indefeso"],
  Indefeso: ["−10 na Defesa e falha automática em Reflexos. Vulnerável a golpes de misericórdia.", "Desprevenido"],
  Lento: ["Metade do deslocamento, arredondada para baixo em passos de 1,5 m. Sem corrida ou investida."],
  Ofuscado: ["−1d20 em ataques e Percepção."],
  Paralisado: ["Imóvel e indefeso. Apenas ações mentais.", "Imóvel", "Indefeso"],
  Pasmo: ["Sem ações."],
  Petrificado: ["Inconsciente, com resistência a dano 10.", "Inconsciente"],
  Sangrando: ["No início do turno, faça um teste de Vigor DT 20. Sucesso estabiliza. Falha custa 1d6 PV. Medicina DT 20 também pode estabilizar."],
  Surdo: ["−2d20 em Iniciativa. Não pode ouvir e conjura em condição ruim."],
  Surpreendido: ["Desprevenido e sem ações.", "Desprevenido"],
  Vulnerável: ["−2 na Defesa."],
};

function activeConditions(character, resources = character.resources) {
  const active = new Set(character.conditions || []);
  for (const [key, low, zero] of [["PV", "Machucado", "Morrendo"], ["SAN", "Perturbado", "Enlouquecendo"]]) {
    const value = character.current?.[key] ?? resources?.[key];
    if (value <= resources?.[key] / 2) active.add(low);
    if (value === 0) active.add(zero);
  }
  if (active.has("Morrendo") && !activePower(character,"Inquebrável")) active.add("Inconsciente");
  for (const name of active) for (const effect of conditions[name]?.slice(1) || []) active.add(effect);
  if (active.has("Desprevenido") && activePower(character,"Precognição") && affinityOf(character) === "Conhecimento") {
    active.delete("Desprevenido");
  }
  return active;
}

function conditionStats(active, defense, speed) {
  const penalty = active.has("Indefeso") ? 10 : active.has("Desprevenido") ? 5 : active.has("Vulnerável") ? 2 : 0;
  if (active.has("Lento")) speed = Math.floor(speed / 3) * 1.5;
  if (active.has("Caído")) speed = Math.min(speed, 1.5);
  return { defense: defense - penalty, speed: active.has("Imóvel") ? 0 : speed };
}

function testPenalty(active, attribute, skill, weaponAttack = false) {
  const physical = ["Agilidade", "Força", "Vigor"].includes(attribute);
  const attack = weaponAttack || skill === "Luta" || skill === "Pontaria";
  const has = (key) => active.has(key);
  // Penalidades de condições sobre o mesmo teste usam a mais severa.
  if ((skill && has("Apavorado")) || (physical ? has("Debilitado") : has("Esmorecido")) ||
      (skill && has("Cego") && ["Agilidade", "Força"].includes(attribute)) ||
      (skill === "Luta" && has("Caído")) || (skill === "Iniciativa" && has("Surdo")) ||
      (skill === "Percepção" && has("Fascinado"))) return 2;
  if (has("Abalado") || (physical ? has("Fraco") : has("Frustrado")) ||
      (skill === "Reflexos" && has("Desprevenido")) || (attack && (has("Agarrado") || has("Enredado"))) ||
      ((attack || skill === "Percepção") && has("Ofuscado"))) return 1;
  return 0;
}

function toggleRound(character, key, number) {
  const marks = new Set(character.rounds?.[key] || []);
  if (marks.has(number)) marks.delete(number);
  else marks.add(number);
  return { rounds: { ...character.rounds, [key]: [...marks] } };
}
