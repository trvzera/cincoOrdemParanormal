import { PDFDocument, PDFName, PDFTextField, StandardFonts, TextAlignment } from "../vendor/pdf-lib/pdf-lib.min.mjs";
import { appendAgentPages } from "./anexo.mjs";
import { fitPdfLine, printableText, wrapPdfText } from "./texto.mjs";

const modelFieldIds = [1, 2, ...Array.from({length:330},(_,index) => index + 11)];
const attributeFields = {Presença:11, Força:12, Agilidade:13, Intelecto:14, Vigor:15};
const profileFields = {
  appearance:[321,322,323,324,325],
  personality:[326,329,330,331,332],
  history:[327,333,334,335,336],
  objective:[328,337,338,339,340],
};
const attackFields = Array.from({length:5},(_,row) => [145,150,155,160].map(first => first + row));
const entryFields = [[166,167,169],
  ...Array.from({length:19},(_,row) => [170+row,189+row,227+row])];
const inventoryFields = [
  [256,257,258],[255,262,263],...Array.from({length:9},(_,row) => [264+row,273+row,282+row]),
  [259,260,261],...Array.from({length:10},(_,row) => [291+row,301+row,311+row]),
];

export async function openAgentTemplate(bytes) {
  const document = await PDFDocument.load(bytes);
  const form = document.getForm();
  const fields = new Map();
  for (const id of modelFieldIds) {
    const field = form.getFieldMaybe("untitled" + id);
    if (field instanceof PDFTextField && field.acroField.getWidgets().length === 1) fields.set(id,field);
  }
  if (document.getPageCount() !== 2 || fields.size !== modelFieldIds.length) {
    throw new Error("Escolha o modelo preenchível FichaDosAgentesEditavel.pdf com as duas páginas originais.");
  }
  return {document,form,fields};
}

export async function fillAgentTemplate(bytes, agent) {
  const {document,form,fields} = await openAgentTemplate(bytes);
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const clean = printableText(regular);
  const sections = [];
  const addSection = (title,entries) => { if (entries.length) sections.push({title,entries}); };

  for (const field of fields.values()) {
    if (field.getText()) field.setText("");
    field.acroField.dict.delete(PDFName.of("DV"));
  }

  function write(id, value, {size = 10, floor = 7.5, left = false, cover = false, leftInset = 0} = {}) {
    const field = fields.get(id);
    const [widget] = field.acroField.getWidgets();
    const {x,y,width,height} = widget.getRectangle();
    if (leftInset) widget.setRectangle({x:x-leftInset,y,width:width+leftInset,height});
    const text = clean(value).replace(/\s+/g," ").trim();
    if (!text) return false;
    const fit = fitPdfLine(text, width + leftInset - 5, regular, Math.min(size,height*.87), floor);
    if (cover) widget.getOrCreateAppearanceCharacteristics().setBackgroundColor([1,1,1]);
    field.setAlignment(left ? TextAlignment.Left : TextAlignment.Center);
    field.setText(fit.text);
    field.setFontSize(fit.size);
    return fit.truncated;
  }

  const clippedStats = [];
  for (const [id,value,label] of [
    [1,agent.name,"Personagem"],[2,agent.player,"Jogador"],[44,agent.profession,"Profissão"],
    [129,agent.origin,"Origem"],[130,agent.classLabel,"Classe e trilha"],
    [143,agent.protection,"Proteções"],[144,agent.resistances,"Resistências"],
  ]) {
    if (write(id,value,{left:true,size:id === 44 ? 7.5 : 12})) clippedStats.push({label,body:value});
  }
  for (const [attribute,id] of Object.entries(attributeFields)) write(id,agent.attributes[attribute],{size:16});
  for (const [id,value] of [
    [131,agent.nex],[132,agent.effortLimit],[133,agent.speed],
    [134,agent.resources.PV[1]],[135,agent.resources.PV[0]],
    [136,agent.resources.PE[1]],[137,agent.resources.PE[0]],
    [138,agent.defense],[139,agent.equipmentDefense],[140,agent.otherDefense],
    [141,agent.resources.SAN[1]],[142,agent.resources.SAN[0]],
    [165,agent.difficulty],[246,agent.prestige],[247,agent.limits.patent],
    [252,agent.limits.credit],[253,agent.capacity],[254,agent.load],
  ]) write(id,value,{size:14});
  agent.limits.limits.forEach((limit,index) =>
    write(248+index,["I","II","III","IV"][index] + " " + limit,{size:8.5,cover:true}));

  agent.skills.forEach(({dice,total,rank,extra},index) => {
    // O modelo tem abreviações impressas sob a coluna de dados.
    write(16+index,dice,{size:9,cover:true});
    // Cubra também o sinal impresso para que penalidades saiam como -5.
    write(45+index,total,{size:9,cover:true,leftInset:2.7});
    write(73+index,rank,{size:9});
    write(101+index,extra,{size:9});
  });
  if (agent.conditions) clippedStats.push({label:"Condições",body:agent.conditions});
  if (agent.affinity) clippedStats.push({label:"Afinidade",body:agent.affinity});
  if (agent.vulnerabilities) clippedStats.push({label:"Vulnerabilidades",body:agent.vulnerabilities});
  addSection("Dados complementares",clippedStats);

  function fillTable(rows, slots, title, leftColumns, sizes = []) {
    const overflow = [];
    rows.forEach(({cells,label,body,supplement},index) => {
      const ids = slots[index];
      const clipped = ids?.map((id,column) => write(id,cells[column],
        {left:leftColumns.includes(column),size:sizes[column] ?? 9}));
      if (!ids || supplement || clipped.some(Boolean)) overflow.push({label,body});
    });
    addSection(title,overflow);
  }
  fillTable(agent.attacks,attackFields,"Ataques",[0,3]);
  fillTable(agent.entries,entryFields,"Habilidades e rituais",[0,2],[9.5,9,8.5]);
  fillTable(agent.items,inventoryFields,"Inventário",[0]);

  const moreProfile = [];
  for (const {key,label,body} of agent.profile) {
    if (!body?.trim()) continue;
    const ids = profileFields[key];
    if (!ids) {
      moreProfile.push({label,body});
      continue;
    }
    const width = Math.min(...ids.map(id => fields.get(id).acroField.getWidgets()[0].getRectangle().width));
    const lines = wrapPdfText(clean(body),width-6,regular,8.5);
    ids.forEach((id,index) => write(id,lines[index],{left:true,size:8.5}));
    if (lines.length > ids.length) moreProfile.push({label,body});
  }
  addSection("Perfil e anotações",moreProfile);
  form.updateFieldAppearances(regular);
  await appendAgentPages(document,agent,sections,{regular,bold,clean});
  document.setTitle(agent.name + " — Ficha do agente");
  return document.save({updateFieldAppearances:false});
}
