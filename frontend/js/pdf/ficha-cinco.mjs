import { PDFDocument, StandardFonts, TextAlignment, rgb } from "../vendor/pdf-lib/pdf-lib.min.mjs";
import { appendAgentPages } from "./anexo.mjs";
import { fitPdfLine, printableText } from "./texto.mjs";

const colors = {
  paper:rgb(.974,.965,.945), ink:rgb(.13,.11,.17), soft:rgb(.36,.33,.39),
  header:rgb(.14,.12,.18), white:rgb(1,1,1), rule:rgb(.78,.74,.8),
  lavender:rgb(.9,.87,.94), red:rgb(.94,.86,.87), blue:rgb(.85,.9,.95), gold:rgb(.94,.88,.76),
};

export async function createCincoPdf(agent) {
  const document = await PDFDocument.create();
  const page = document.addPage([595.28,841.89]);
  const {width,height} = page.getSize();
  const form = document.getForm();
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const clean = printableText(regular);
  const margin = 35;
  const content = width - 2 * margin;
  const metadata = [];

  function text(value,x,y,size = 10,font = regular,color = colors.ink) {
    page.drawText(clean(value),{x,y,font,size,color});
  }

  function block(x,y,w,h,color) {
    page.drawRectangle({x,y,width:w,height:h,color});
  }

  function input(name,value,x,y,w,h,{size = 11, backgroundColor = colors.paper, textColor = colors.ink,
    font = regular, center = false, preserve} = {}) {
    const control = form.createTextField(name);
    control.setAlignment(center ? TextAlignment.Center : TextAlignment.Left);
    const normalized = clean(value).replace(/\s+/g," ").trim();
    const display = fitPdfLine(normalized,w-6,font,size,Math.min(7,size));
    control.addToPage(page,{x,y,width:w,height:h,font,textColor,backgroundColor,borderWidth:0});
    control.setText(display.text);
    control.setFontSize(display.size);
    control.updateAppearances(font);
    if (display.truncated && preserve) metadata.push({label:preserve,body:value});
  }

  function heading(title,y) {
    text(title,margin,y,10,bold,colors.soft);
    page.drawLine({start:{x:margin,y:y-8},end:{x:width-margin,y:y-8},thickness:.8,color:colors.rule});
  }

  block(0,0,width,height,colors.paper);
  block(0,724,width,height-724,colors.header);
  text("CINCO",margin,807,18,bold,colors.white);
  text("FICHA DO AGENTE",137,807,9,bold,colors.lavender);
  input("Personagem",agent.name,margin-2,754,content-130,41,
    {size:33,backgroundColor:colors.header,textColor:colors.white,font:bold,preserve:"Personagem"});
  text("JOGADOR",width-margin-121,797,8,bold,colors.lavender);
  input("Jogador",agent.player,width-margin-123,775,123,19,
    {backgroundColor:colors.header,textColor:colors.white,preserve:"Jogador"});
  const info = [agent.classLabel,agent.origin].filter(Boolean).join(" / ");
  input("Classe e origem",info,margin-2,728,content-105,22,
    {size:12,backgroundColor:colors.header,textColor:colors.white,preserve:"Classe e origem"});
  input("NEX",agent.nex+"%",width-margin-78,733,78,31,
    {size:22,backgroundColor:colors.lavender,font:bold,center:true});

  heading("ATRIBUTOS",695);
  const attrNames = [["Agilidade","AGI"],["Força","FOR"],["Intelecto","INT"],["Presença","PRE"],["Vigor","VIG"]];
  const column = (content-4*9)/5;
  attrNames.forEach(([key,code],index) => {
    const x = margin + index*(column+9);
    block(x,621,column,54,colors.lavender);
    text(code,x+11,656,9,bold,colors.soft);
    input(key,agent.attributes[key],x+4,624,column-8,30,{size:23,backgroundColor:colors.lavender,font:bold,center:true});
  });

  const pool = [["PV","Vida",colors.red],["SAN","Sanidade",colors.blue],["PE","Esforço",colors.gold]];
  const poolWidth = (content-20)/3;
  pool.forEach(([key,label,tint],index) => {
    const x = margin+index*(poolWidth+10);
    const [current,max] = agent.resources[key];
    block(x,548,poolWidth,59,tint);
    text(label.toUpperCase(),x+11,589,9,bold,colors.soft);
    const half = (poolWidth-30)/2;
    input(key+" atual",current,x+7,552,half,30,{size:22,backgroundColor:tint,font:bold,center:true});
    text("/",x+half+11,562,18,regular,colors.soft);
    input(key+" máximo",max,x+half+22,552,half,30,{size:22,backgroundColor:tint,font:bold,center:true});
  });

  const secondary = [["Defesa",agent.defense],["Deslocamento",agent.speed],["Limite PE",agent.effortLimit],["DT de rituais",agent.difficulty]];
  const statWidth = content / 4;
  secondary.forEach(([label,value],index) => {
    const x = margin + index*statWidth;
    text(label.toUpperCase(),x,520,8,bold,colors.soft);
    input(label,value,x-2,486,statWidth-10,28,{size:19,font:bold});
  });

  heading("PERÍCIAS",463);
  const skills = agent.skills;
  const half = Math.ceil(skills.length/2);
  const gridWidth = (content-13)/2;
  const measures = [["Dados","dice",105,29],["Treino","rank",137,35],["Extra","extra",175,33],["Total","total",211,39]];
  for (let side=0;side<2;side++) {
    const left = margin+side*(gridWidth+13);
    text("PERÍCIA",left+7,437,8,bold,colors.soft);
    for (const [label,,offset] of measures) text(label,left+offset+4,437,8,bold,colors.soft);
    skills.slice(side*half,(side+1)*half).forEach((skill,index) => {
      const y = 414-index*22;
      const tint = index%2 ? colors.paper : colors.white;
      block(left,y,gridWidth,20,tint);
      const label = skill.name || "Perícia " + (side*half+index+1);
      text(label,left+7,y+6,8.5,bold);
      for (const [labelOfValue,key,offset,w] of measures) {
        input(label+" — "+labelOfValue,skill[key],left+offset,y+1,w,18,
          {size:8.5,font:key === "total" ? bold : regular, backgroundColor:tint,center:true});
      }
    });
  }
  heading("EQUIPAMENTO E CARGA",99);
  const protection = [agent.protection,agent.resistances].filter(Boolean).join(" / ");
  input("Proteções e resistências",protection,margin-2,52,content-149,28,{preserve:"Proteções e resistências"});
  input("Carga",agent.load+" / "+agent.capacity+" espaços",width-margin-139,52,139,28,{size:10,center:true});
  text("CINCO / FICHA EDITÁVEL",margin,27,8,bold,colors.soft);
  text("1",width-margin-10,27,9,regular,colors.soft);

  for (const [label,body] of [["Afinidade",agent.affinity],["Condições",agent.conditions],
    ["Vulnerabilidades",agent.vulnerabilities],["Profissão",agent.profession],
    ["Prestígio",agent.prestige === undefined ? "" : agent.prestige+" PP / "+[agent.limits.patent,agent.limits.credit].filter(Boolean).join(" / ")]]) {
    if (body) metadata.push({label,body});
  }
  const sections = [
    {title:"Dados complementares",entries:metadata},
    {title:"Ataques",entries:agent.attacks},
    {title:"Habilidades e rituais",entries:agent.entries},
    {title:"Inventário",entries:agent.items},
    {title:"Perfil e anotações",entries:agent.profile.filter(entry => entry.body?.trim())},
  ].filter(section => section.entries.length);
  await appendAgentPages(document,agent,sections,{regular,bold,clean});
  document.setTitle(agent.name+" — Ficha CINCO");
  return document.save({updateFieldAppearances:false});
}
