const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const source = ["../shared/preferences", "regras-criacao", "pericias", "treinamento", "habilidades", "rituais", "descricoes", "modificacoes", "requisitos"]
  .map((name) => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"), "utf8"))
  .join("\n");
function rules(unrestricted = false) {
  return runInNewContext(source + `\n({ abilityCatalog, ritualCatalog, abilityIssues, ritualIssues, abilityDescriptions,
    abilityDescription, ritualDescription, rankChanges, trainingState, canAdjust })`, {
    localStorage: { getItem: (key) => key === "cinco:sheet-unrestricted" ? String(unrestricted) : null },
  });
}
const { abilityCatalog, ritualCatalog, abilityDescriptions, ritualDescription, abilityIssues, ritualIssues } = rules();
const ability = (name, group) => abilityCatalog.find((p) => p.name === name && (!group || p.group === group));
const ritual = (name) => ritualCatalog.find((r) => r.name === name);
const base = {
  className: "Combatente", attributes: { Agilidade: 3, Intelecto: 2, Força: 1 }, nex: 30,
  trainedSkills: ["Pontaria", "Percepção"], bonuses: { Luta: 10 },
};

test("todas as habilidades e rituais têm efeitos, inclusive as versões de Medo", () => {
  for (const item of abilityCatalog) assert.ok(abilityDescriptions[item.name]?.length > 25, item.name);
  for (const item of ritualCatalog) {
    const text = ritualDescription(item);
    assert.match(text, /alcance .+duração .+\n\n.{20}/, item.name);
    assert.doesNotMatch(text, /undefined|veja texto/);
  }
  assert.match(ritualDescription(ritual("Cicatrização")), /3d8\+3.*\n\nDiscente.*5d8\+5.*\nVerdadeiro.*7d8\+7/);
});

test("descrições preservam opções, progressões e tabelas do livro", () => {
  const { abilityDescription } = rules();
  assert.match(abilityDescription(ability("Artista Marcial", "Especialista")), /ágeis.*1d6.*1d8.*1d10/);
  assert.match(abilityDescription(ability("Artista Marcial", "Combatente")), /ágeis.*1d6.*1d8.*1d10/);
  assert.match(abilityDescriptions["Técnica Secreta"], /Amplo[\s\S]+Destruidor/);
  assert.match(abilityDescriptions["Sangue de Ferro"], /20 PV[\s\S]+Afinidade:.*Fortitude/);
  assert.match(abilityDescriptions["Escolhido pelo Outro Lado"], /25%.*55%.*85%/);
  assert.match(ritualDescription(ritual("Teletransporte")), /DT 25[\s\S]+DT 30[\s\S]+DT 35/);
  assert.match(ritualDescription(ritual("Vidência")), /\+10[\s\S]+−10/);
});

test("atributos e graus ativos são obrigatórios e bônus não substituem treinamento", () => {
  assert.equal(abilityIssues(base, ability("Combater com Duas Armas")).length, 0);
  assert.deepEqual([...abilityIssues(base, ability("Golpe Demolidor"))], ["Força 2", "Treinamento em Luta"]);
  assert.deepEqual([...abilityIssues(base, ability("Sentido Tático"))], ["Treinamento em Tática"]);
  assert.match(abilityIssues(base, ability("Hacker")).join(), /Especialista.*Tecnologia/);
  assert.match(abilityIssues(base, ability("Segurar o Gatilho")).join(), /60%/);
});

test("poderes anteriores, trilhas, elemento e treinamento de Medicina", () => {
  const check = (name, data) => abilityIssues({ ...base, ...data }, ability(name));
  assert.match(check("Tanque de Guerra").join(), /Proteção Pesada/);
  assert.equal(check("Tanque de Guerra", { addedAbilities: [ability("Proteção Pesada")] }).length, 0);
  assert.match(check("Paramédico", { className: "Especialista" }).join(), /Medicina/);
  assert.match(check("Técnica Secreta", { nex: 40 }).join(), /A Favorita/);
  assert.equal(check("Técnica Secreta", { nex: 40, addedAbilities: [ability("A Favorita")] }).length, 0);
  const specialist = { ...ability("Especialista em Elemento"), element: "Morte" };
  const caster = { ...base, className: "Ocultista", nex: 45, addedAbilities: [specialist] };
  const master = ability("Mestre em Elemento");
  assert.match(abilityIssues(caster, { ...master, element: "Sangue" }).join(), /Sangue/);
  assert.equal(abilityIssues(caster, { ...master, element: "Morte" }).length, 0);
});

test("poderes paranormais consomem escolhas e conferem o elemento", () => {
  const grant = ability("Transcender");
  const power = ability("Surto Temporal");
  const caster = { ...base, nex: 60, addedAbilities: [grant, grant, grant, ability("Encarar a Morte")] };
  assert.match(abilityIssues(caster, power).join(), /Morte 2/);
  caster.addedAbilities.push(ability("Potencial Aprimorado"));
  assert.equal(abilityIssues(caster, power).length, 0);
  caster.addedAbilities.push(power);
  assert.match(abilityIssues(caster, ability("Afortunado")).join(), /Transcender/);
});

test("círculos, limite de Intelecto, progressão de ocultista e poder de Medo", () => {
  const spell = ritual("Paradoxo");
  assert.match(ritualIssues(base, spell).join(), /45%/);
  assert.match(ritualIssues(base, ritual("Luz")).join(), /Aprender Ritual/);
  const learner = { ...base, nex: 45, addedAbilities: [ability("Aprender Ritual")] };
  assert.equal(ritualIssues(learner, spell).length, 0);
  assert.match(ritualIssues({ ...learner, rituals: ["Luz"] }, spell).join(), /Sem vagas/);
  const caster = { ...base, className: "Ocultista", nex: 25 };
  assert.equal(ritualIssues(caster, spell).length, 0);
  assert.match(ritualIssues({ ...caster, rituals: [ritual("Descarnar")] }, spell).join(), /Sem vagas/);
  const fear = ritual("Lâmina do Medo");
  assert.match(ritualIssues({ ...caster, nex: 99 }, fear).join(), /trilha/);
  assert.equal(ritualIssues({ ...caster, nex: 99, addedAbilities: [ability(fear.name)] }, fear).length, 0);
});

test("preferência livre permite editar graus e pontos fora do orçamento sem apagar escolhas", () => {
  const loose = rules(true);
  const state = loose.trainingState(base);
  const changes = loose.rankChanges(base, state, "Medicina", 15);
  const sheet = { ...base, ...changes };
  assert.equal(loose.trainingState(sheet).active.Medicina, 15);
  assert.notEqual(rules().trainingState(sheet).active.Medicina, 15);
  assert.equal(sheet.ranks.Medicina, 15);
  assert.ok(loose.canAdjust(base.attributes, "Agilidade", 1));
});
