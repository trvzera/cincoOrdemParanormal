function pdfEntryRow(character, row) {
  const {data,ritual} = row;
  const name = [data.trackNex && data.trackNex + "%",data.name].filter(Boolean).join(" · ");
  const kind = ritual ? [data.element,data.circle && data.circle + "º círculo"].filter(Boolean).join(" · ") : "";
  const source = entrySource(character,row);
  const text = [kind,data.description].filter(Boolean).join(" · ");
  return {
    cells:[name,data.cost,text],
    label:name,
    supplement:Boolean(source || data.discente || data.verdadeiro),
    body:[kind, data.cost && "Custo: " + data.cost,
      source && "Adquirido por " + source, data.execution && "Execução: " + data.execution,
      data.range && "Alcance: " + data.range, data.target && "Alvo: " + data.target,
      data.duration && "Duração: " + data.duration,
      data.resistance && "Resistência: " + data.resistance, data.description,
      data.discente && "Discente: " + data.discente, data.verdadeiro && "Verdadeiro: " + data.verdadeiro,
    ].filter(Boolean).join("\n"),
  };
}

function pdfAttackRows(character, stats) {
  return [...character.inventory].sort((a,b) => Number(Boolean(b.equipped)) - Number(Boolean(a.equipped)))
    .filter(item => !item.broken && (item.kind === "weapon" || item.model === "Soqueira"))
    .flatMap(item => {
      const modes = weaponModes(combatWeapon(character,item));
      return modes.map(mode => {
        const profile = attackProfile(character,{...item,mode},stats.overloaded);
        const title = modes.length > 1 ? item.name + " · " + mode : item.name;
        const dice = profile.score > 0 ? profile.score + "d20" : (2 - profile.score) + "d20 (menor)";
        const test = dice + signed(profile.bonus);
        const damage = damageFormula(profile,false);
        const notes = [profile.damageType,profile.threat + "/×" + profile.multiplier,profile.range].filter(Boolean).join(" · ");
        return {cells:[title,test,damage,notes],label:title,body:[test,damage,notes].join(" · ")};
      });
    });
}

function pdfAgentData(character, stats, player) {
  const attributes = equipmentAttributes(character);
  const conditions = activeConditions(character,stats.resources);
  const {defense,speed} = conditionStats(conditions,stats.defense + powerDefense(character,stats.resources),stats.speed);
  const armor = character.inventory.filter(item => item.equipped && gear[item.kind]);
  const equipmentDefense = equipmentEffects(character).defense + armor.reduce((total,item) => total + armorProfile(item,character).base,0);
  const track = character.addedAbilities?.find(power => !power.homebrew && power.group === character.className &&
    power.nex && power.learnedNex !== 50 && power.acquiredFrom !== "Versatilidade" && (!power.learnedNex || power.learnedNex <= character.nex));
  const resources = Object.fromEntries(Object.entries(stats.resources)
    .map(([name,maximum]) => [name,[character.current?.[name] ?? maximum,maximum]]));
  return {
    name:character.name, player, origin:originFor(character), nex:character.nex,
    classLabel:[character.className,track?.category].filter(Boolean).join(" · "),
    attributes, resources, defense, speed:spaceFormat.format(speed) + " m", effortLimit:stats.effortLimit,
    equipmentDefense, otherDefense:defense - 10 - attributes.Agilidade - equipmentDefense,
    protection:armor.map(item => item.name).join(" · "),
    resistances:[...damageResistances(character,stats.resources)].map(([type,value]) => type + " " + value).join(" · "),
    vulnerabilities:character.damageVulnerabilities?.join(" · "), conditions:[...conditions].join(" · "),
    affinity:affinityOf(character), difficulty:ritualDifficulty(character),
    profession:character.trainedSkills?.find(name => name.startsWith("Profissão ("))?.slice(11,-1),
    skills:skills.map(name => {
      const {rank,total} = skillModifiers(character,name,stats.overloaded);
      const atr = attributeCodes[skillData[name][0]];
      return {name,dice:attributes[atr], total:signed(total), rank, extra:signed(total-rank)};
    }),
    attacks:pdfAttackRows(character,stats),
    entries:[...ownedEntries(character,false),...ownedEntries(character,true)].map(row => pdfEntryRow(character,row)),
    items:character.inventory.map(item => {
      const category = effectiveCategory(character,item);
      const cells = [item.name,categories[category] ?? category,spaceFormat.format(itemSize(item,character))];
      const note = [item.note,item.notes].filter(Boolean).join("\n");
      return {cells,label:item.name,supplement:Boolean(note),
        body:["Categoria " + cells[1] + " · " + cells[2] + " espaço(s)",note].filter(Boolean).join("\n")};
    }),
    prestige:character.prestige ?? 0, limits:inventoryLimits(character,skillModifiers(character,"Profissão").rank),
    capacity:stats.capacity, load:spaceFormat.format(totalLoad(loadOf(character.inventory,character),character)),
    profile:[["appearance","Aparência"],["personality","Personalidade"],["history","Histórico"],
      ["objective","Objetivo"],["notes","Anotações"]].map(([key,label]) => ({key,label,body:character[key]})),
  };
}

async function pdfPortrait(photo) {
  if (!/^data:image\/(jpeg|png|webp|avif|gif);base64,[a-zA-Z0-9+/]+=*$/.test(photo ?? "")) return;
  const image = new Image();
  await new Promise((resolve,reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = photo;
  }).catch(() => {});
  if (!image.naturalWidth) return;
  const scale = Math.min(1,540 / Math.max(image.naturalWidth,image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1,Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1,Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas.toDataURL("image/jpeg",.9);
}
