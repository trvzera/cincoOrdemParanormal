// Níveis com escolha de poder de classe. Em 50%, a escolha usa Versatilidade.
const powerLevels = [15, 30, 45, 50, 60, 75, 90];
const advancesPerClass = { Combatente: 2, Especialista: 5, Ocultista: 3 };

function trainingState(character) {
  const type = agentClasses.find((entry) => entry.name === character.className);
  const intellect = character.attributes?.Intelecto ?? 0;
  const plan = trainingPlan(type, intellect, (character.originSkills || []).map(baseSkill));
  const fixed = new Set(plan.fixed);
  const desired = Object.fromEntries((character.trainedSkills || []).map((name) => [baseSkill(name), 5]));
  Object.assign(desired, character.ranks);
  for (const name of fixed) desired[name] = Math.max(desired[name] || 0, 5);

  // Uma perícia já marcada na lista também preenche a escolha obrigatória de classe.
  const chosen = plan.choices.map((options, i) => {
    const previous = character.training?.chosen[i];
    if (options.includes(previous) && desired[previous]) return previous;
    return options.find((name) => desired[name] && !fixed.has(name)) || options.find((name) => fixed.has(name)) || "";
  });
  const optional = Object.keys(desired).filter((name) => desired[name] && !fixed.has(name) && !chosen.includes(name));
  const active = Object.fromEntries([...fixed, ...chosen.filter(Boolean)].map((name) => [name, 5]));
  const free = plan.free + chosen.filter((name) => fixed.has(name)).length;
  const powers = powerLevels.filter((nex) => nex <= character.nex && character.trainingPowers?.includes(nex))
    .map((nex) => ({ nex, left: 2 }));
  const advances = [35, 70].filter((nex) => nex <= character.nex)
    .map((nex) => ({ nex, left: advancesPerClass[type.name] + intellect }));

  // Um novo grau precisa de um marco posterior ao que concedeu o grau anterior.
  const lastGrant = {};
  function spend(pool, name, minimum) {
    const slot = pool.find((entry) => entry.nex >= minimum && entry.left && entry.nex > (lastGrant[name] || 0));
    if (!slot) return false;
    lastGrant[name] = slot.nex;
    slot.left--;
    return true;
  }
  const byGrade = (a, b) => desired[b] - desired[a];
  [...optional].sort(byGrade).forEach((name, i) => {
    if (i < free || spend(powers, name, 0)) active[name] = 5;
  });
  // Priorize quem precisa dos dois avanços e respeite um grau por perícia em cada marco.
  const upgraded = Object.keys(desired).filter((name) => desired[name] > 5).sort(byGrade);
  for (const [grade, minimum] of [[10, 35], [15, 70]]) {
    for (const name of upgraded) {
      if (desired[name] < grade || active[name] !== grade - 5) continue;
      if (spend(advances, name, minimum) || spend(powers, name, minimum)) active[name] = grade;
    }
  }
  const sumLeft = (pool) => pool.reduce((sum, grant) => sum + grant.left, 0);
  if (freeMode()) Object.assign(active, desired, character.ranks);
  const suspended = Object.keys(desired).filter((name) => desired[name] > (active[name] || 0));
  return {
    fixed, chosen, optional, desired, active, suspended,
    baseLeft: Math.max(0, free - optional.length),
    advanceLeft: sumLeft(advances), powerLeft: sumLeft(powers),
    maxGrade: character.nex >= 70 ? 15 : character.nex >= 35 ? 10 : 5,
  };
}

// O grau solicitado fica salvo se o NEX ou o Intelecto baixarem. Só o grau ativo entra nos testes.
function rankChanges(character, state, name, rank) {
  if (![0, 5, 10, 15].includes(rank)) return null;
  const changes = { ranks: { ...character.ranks, [name]: rank } };
  if (freeMode()) return changes;
  if (rank > state.maxGrade || (!rank && state.fixed.has(name))) return null;
  const next = trainingState({ ...character, ...changes });
  if ((next.active[name] || 0) !== rank) return null;
  if (Object.keys(state.active).some((other) => other !== name && state.active[other] > (next.active[other] || 0))) return null;
  return changes;
}
