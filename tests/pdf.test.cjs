const assert = require("node:assert/strict");
const {test} = require("node:test");

test("gera a ficha preenchível do CINCO sem arquivo de modelo", async () => {
  const {PDFDocument} = await import("../frontend/js/vendor/pdf-lib/pdf-lib.min.mjs");
  const {createCincoPdf} = await import("../frontend/js/pdf/ficha-cinco.mjs");
  const bytes = await createCincoPdf({
    name:"Érica Sá", player:"Ana", classLabel:"Ocultista", origin:"Escritor", nex:55,
    attributes:{Agilidade:2,Força:1,Intelecto:3,Presença:2,Vigor:1},
    resources:{PV:[14,30],SAN:[8,40],PE:[2,15]}, defense:12, speed:"9 m",
    effortLimit:11, difficulty:23, load:"0,5", capacity:5,
    skills:[{name:"Investigação",dice:3,rank:5,extra:"+2",total:"+7"}],
    attacks:[], entries:[], items:[], profile:[{label:"Anotações",body:"Pista encontrada."}],
  });
  const file = await PDFDocument.load(bytes);
  assert.equal(file.getPageCount(),2);
  const form = file.getForm();
  for (const [name,value] of [["Personagem","Érica Sá"],["NEX","55%"],["PV atual","14"],
    ["PV máximo","30"],["Investigação — Total","+7"],["Carga","0,5 / 5 espaços"]]) {
    const field = form.getTextField(name);
    assert.equal(field.getText(),value);
    assert.ok(!field.isReadOnly());
    assert.ok(field.acroField.getWidgets()[0].getAppearances().normal);
  }
});

test("preenche a ficha mantendo valores e aparências editáveis com um anexo para os excedentes", async () => {
  const {PDFDocument} = await import("../frontend/js/vendor/pdf-lib/pdf-lib.min.mjs");
  const {fillAgentTemplate,openAgentTemplate} = await import("../frontend/js/pdf/ficha-ordem.mjs");
  const model = await PDFDocument.create();
  const page = model.addPage([581,779]);
  const second = model.addPage([581,779]);
  await assert.rejects(openAgentTemplate(await model.save()),/modelo preenchível/);
  const form = model.getForm();
  for (const id of [1,2,...Array.from({length:330},(_,index) => index + 11)]) {
    form.createTextField("untitled"+id).addToPage(id < 165 ? page : second,
      {x:44,y:55+(id%40)*16,width:100,height:13,borderWidth:0});
  }
  form.getTextField("untitled2").setText("Nome antigo");
  const original = await model.save();
  const agent = {
    name:"Érica Sá",classLabel:"Ocultista",origin:"Escritor",nex:55,
    attributes:{Agilidade:2,Força:1,Intelecto:3,Presença:2,Vigor:1},
    resources:{PV:[14,30],SAN:[8,40],PE:[2,15]},
    limits:{limits:[2,1,0,0]},skills:[{dice:2,total:"-5",rank:0,extra:"-5"}],
    attacks:[],entries:[],items:[{cells:["Rádio","0","0,5"],label:"Rádio",body:"Canal sete."}],
    profile:[{key:"notes",label:"Anotações",body:"Uma nota no anexo que não tem campo na ficha oficial."}],
  };
  const file = await PDFDocument.load(await fillAgentTemplate(original,agent));
  const result = file.getForm();
  assert.equal(file.getPageCount(),3);
  for (const [id,value] of [[1,"Érica Sá"],[13,"2"],[45,"-5"],[135,"14"],[256,"Rádio"]]) {
    const field = result.getTextField("untitled"+id);
    assert.equal(field.getText(),value);
    assert.ok(!field.isReadOnly());
    assert.ok(field.acroField.getWidgets()[0].getAppearances().normal);
  }
  assert.ok(!result.getTextField("untitled2").getText());
  assert.equal(model.getForm().getTextField("untitled2").getText(),"Nome antigo");
});
