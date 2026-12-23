// Valores mecânicos das tabelas 3.3, 3.4, 3.8 e 3.10. O modelo é independente do nome editável.
const equipmentModels = new Map();
function registerWeapon(name, proficiency, type, grip, category, damage, damageType, threat = 20, multiplier = 2, options = {}) {
  equipmentModels.set(name, {
    name, kind: "weapon", group: "Armas " + proficiency, proficiency, type, grip,
    category, size: grip === "Duas mãos" ? 2 : 1, damage, damageType, threat, multiplier,
    range: "Corpo a corpo", ...options,
  });
}
const melee = "Corpo a corpo";
const shot = "Disparo";
const gun = "Fogo";
const lightGrip = "Leve";
const singleGrip = "Uma mão";
const doubleGrip = "Duas mãos";
const shortRange = "Curto · 9 m";
const mediumRange = "Médio · 18 m";
const arrows = { range: mediumRange, ammo: "Flechas" };
const shortAmmo = { range: shortRange, ammo: "Balas curtas" };
const longAmmo = { range: mediumRange, ammo: "Balas longas" };
const throwable = { range: shortRange, throwable: true };

registerWeapon("Faca", "simples", melee, lightGrip, 0, "1d4", "Corte", 19, 2, { agile: true, ...throwable });
registerWeapon("Martelo", "simples", melee, lightGrip, 0, "1d6", "Impacto");
registerWeapon("Punhal", "simples", melee, lightGrip, 0, "1d4", "Perfuração", 20, 3, { agile: true });
registerWeapon("Bastão", "simples", melee, singleGrip, 0, "1d6", "Impacto", 20, 2, { twoHandDamage: "1d8" });
registerWeapon("Machete", "simples", melee, singleGrip, 0, "1d6", "Corte", 19);
registerWeapon("Lança", "simples", melee, singleGrip, 0, "1d6", "Perfuração", 20, 2, throwable);
registerWeapon("Cajado", "simples", melee, doubleGrip, 0, "1d6", "Impacto", 20, 2, { agile: true, note: "Cada ponta causa 1d6. Resolva os ataques separadamente." });
registerWeapon("Arco", "simples", shot, doubleGrip, 0, "1d6", "Perfuração", 20, 3, arrows);
registerWeapon("Besta", "simples", shot, doubleGrip, 0, "1d8", "Perfuração", 19, 2, arrows);
registerWeapon("Pistola", "simples", gun, lightGrip, 1, "1d12", "Balístico", 18, 2, shortAmmo);
registerWeapon("Revólver", "simples", gun, lightGrip, 1, "2d6", "Balístico", 19, 3, shortAmmo);
registerWeapon("Fuzil de caça", "simples", gun, doubleGrip, 1, "2d8", "Balístico", 19, 3, longAmmo);

registerWeapon("Machadinha", "táticas", melee, lightGrip, 0, "1d6", "Corte", 20, 3, throwable);
registerWeapon("Nunchaku", "táticas", melee, lightGrip, 0, "1d8", "Impacto", 20, 2, { agile: true });
registerWeapon("Corrente", "táticas", melee, singleGrip, 0, "1d8", "Impacto", 20, 2, { note: "+2 para desarmar ou derrubar." });
registerWeapon("Espada", "táticas", melee, singleGrip, 1, "1d8", "Corte", 19, 2, { twoHandDamage: "1d10" });
registerWeapon("Florete", "táticas", melee, singleGrip, 1, "1d6", "Corte", 18, 2, { agile: true });
registerWeapon("Machado", "táticas", melee, singleGrip, 1, "1d8", "Corte", 20, 3);
registerWeapon("Maça", "táticas", melee, singleGrip, 1, "2d4", "Impacto");
registerWeapon("Acha", "táticas", melee, doubleGrip, 1, "1d12", "Corte", 20, 3);
registerWeapon("Gadanho", "táticas", melee, doubleGrip, 1, "2d4", "Corte", 20, 4);
registerWeapon("Katana", "táticas", melee, doubleGrip, 1, "1d10", "Corte", 19, 2, { agile: true, veteranGrip: true });
registerWeapon("Marreta", "táticas", melee, doubleGrip, 1, "3d4", "Impacto");
registerWeapon("Montante", "táticas", melee, doubleGrip, 1, "2d6", "Corte", 19);
registerWeapon("Motosserra", "táticas", melee, doubleGrip, 1, "3d6", "Corte", 20, 2, { chainsaw: true, note: "−1d20 no ataque. Cada 6 gera outro dado de dano." });
registerWeapon("Arco composto", "táticas", shot, doubleGrip, 1, "1d10", "Perfuração", 20, 3, { ...arrows, strength: true });
registerWeapon("Balestra", "táticas", shot, doubleGrip, 1, "1d12", "Perfuração", 19, 2, arrows);
registerWeapon("Submetralhadora", "táticas", gun, singleGrip, 1, "2d6", "Balístico", 19, 3, { ...shortAmmo, automatic: true });
registerWeapon("Espingarda", "táticas", gun, doubleGrip, 1, "4d6", "Balístico", 20, 3, { range: shortRange, ammo: "Cartuchos", note: "A partir de alcance médio, aplique metade do dano." });
registerWeapon("Fuzil de assalto", "táticas", gun, doubleGrip, 2, "2d10", "Balístico", 19, 3, { ...longAmmo, automatic: true });
registerWeapon("Fuzil de precisão", "táticas", gun, doubleGrip, 3, "2d10", "Balístico", 19, 3, { ...longAmmo, range: "Longo · 36 m", sniper: true });
registerWeapon("Bazuca", "pesadas", gun, doubleGrip, 3, "10d8", "Impacto", 20, 2, { range: mediumRange, ammo: "Foguete", note: "Explosão em raio de 3 m. Alvos indiretos podem reduzir o dano à metade com Reflexos (DT Agi)." });
registerWeapon("Lança-chamas", "pesadas", gun, doubleGrip, 3, "6d6", "Fogo", 20, 2, { range: shortRange, ammo: "Combustível", note: "Compare o mesmo teste com a Defesa de cada alvo na linha de 1,5 m de largura. Os atingidos ficam em chamas." });
registerWeapon("Metralhadora", "pesadas", gun, doubleGrip, 2, "2d12", "Balístico", 19, 3, { ...longAmmo, automatic: true, tripod: true });

function equipment(group, category, names, extra = {}) {
  for (const name of names) equipmentModels.set(name, { name, kind: "item", group, category, size: 1, ...extra });
}
equipment("Munições", 0, ["Balas curtas", "Flechas"]);
equipment("Munições", 1, ["Balas longas", "Cartuchos", "Combustível", "Foguete"]);
equipment("Acessórios", 0, ["Kit de perícia"]);
equipment("Acessórios", 1, ["Utensílio", "Vestimenta"]);
equipment("Explosivos", 0, ["Granada de atordoamento", "Granada de fumaça"]);
equipment("Explosivos", 1, ["Granada de fragmentação"], { damage: "8d6", damageType: "Perfuração", range: mediumRange });
equipment("Explosivos", 1, ["Granada incendiária"], { damage: "6d6", damageType: "Fogo", range: mediumRange });
equipment("Explosivos", 1, ["Mina antipessoal"], { damage: "12d6", damageType: "Perfuração" });
equipment("Operacionais", 0, ["Algemas", "Arpéu", "Binóculos", "Corda", "Máscara de gás", "Pé de cabra", "Soqueira"]);
equipment("Operacionais", 0, ["Equipamento de sobrevivência"], { size: 2 });
equipment("Operacionais", 1, ["Bandoleira", "Bloqueador de sinal", "Cicatrizante", "Lanterna tática", "Óculos de visão térmica", "Pistola de dardos", "Spray de pimenta"]);
equipment("Operacionais", 1, ["Taser"], { damage: "1d6", damageType: "Eletricidade" });
equipment("Operacionais", 0, ["Pistola sinalizadora"], { damage: "2d6", damageType: "Fogo", range: shortRange });
equipment("Operacionais", 1, ["Traje hazmat"], { size: 2, note:"Resistência a químico 10 e +5 ao resistir a efeitos ambientais." });
equipment("Operacionais", 1, ["Mochila militar"], { size: 0, note: "+2 espaços de capacidade. Não acumula." });
const componentModels = new Map(["Sangue", "Morte", "Conhecimento", "Energia"].map(element =>
  [element, "Componentes ritualísticos de " + element]));
equipment("Paranormais", 0, [...componentModels.values()]);
const sightBands = "Faixas da Vidência";
equipment("Paranormais", 2, [sightBands], {
  paranormalElement:"Morte", specialCurse:true,
  note:"Item amaldiçoado de Morte. Você fica cego para alvos além do alcance médio. Contra efeitos até esse alcance, ignore Desprevenido, ganhe +10 em testes de resistência e +10 na Defesa ao esquivar. Uma vez por cena de investigação, gaste 2 PE para observar o passado e somar +5 ao teste de procurar pistas.",
});
equipment("Paranormais", 2, ["Amarras"], { chooseElement:true, note:"Afetam criaturas vulneráveis ao elemento. Prepare uma armadilha de 3 × 3 m por 2 PE e uma ação completa (Reflexos, DT Int) ou lace um alvo em alcance curto por 1 PE e uma ação padrão (Vontade, DT Agi). Sustentar o laço custa 1 PE por rodada." });
equipment("Paranormais", 2, ["Câmera de aura paranormal"], { note:"Com uma ação padrão e 1 PE, fotografe pessoas ou objetos para revelar as cores de suas auras." });
equipment("Paranormais", 2, ["Emissor de pulsos paranormais"], { note:"Escolha o elemento ao ativar. Por 1 PE e uma ação completa, atraia criaturas do mesmo elemento e afaste as do oposto. Vontade (DT Pre) evita o efeito." });
equipment("Paranormais", 2, ["Escuta de ruídos paranormais"], { note:"Gaste 2 PE e uma ação completa para gravar por até 24 horas. Ouvir a gravação concede +5 em Ocultismo para identificar criatura." });
equipment("Paranormais", 2, ["Medidor de estabilidade da Membrana"], { note:"Quem tem treinamento em Ocultismo pode avaliar a Membrana local. Oscilações nas leituras sugerem risco de manifestação." });
equipment("Paranormais", 2, ["Scanner de manifestação paranormal"], { chooseElement:true, note:"Ative com uma ação padrão. Por 1 PE por rodada, localize a direção das manifestações ativas do elemento em alcance longo, inclusive quando for um elemento complementar." });

function hasSupply(inventory, model) {
  return inventory.some(item => !item.broken && (item.model === model ||
    (item.group === "Munições" && item.ammoModel === model) || (!item.model && item.kind === "item" &&
    normalized(item.name.trim()) === normalized(model))));
}

function munitionModels() {
  return [...equipmentModels.values()].filter(item => item.group === "Munições").map(item => item.name);
}

const weaponProficiencies = ["simples", "táticas", "pesadas"];
const weaponTypes = [melee, shot, gun];
const weaponGrips = [lightGrip, singleGrip, doubleGrip];
const weaponRanges = [melee, shortRange, mediumRange, "Longo · 36 m", "Extremo · 90 m"];

function parseWeaponDamage(raw) {
  const parts = /^([1-9]\d?d[1-9]\d{0,2})([+-]\d{1,4})?$/.exec(raw.replaceAll(" ","").replace("−","-").toLowerCase());
  return parts ? {dice:parts[1], bonus:Number(parts[2] || 0)} : null;
}
