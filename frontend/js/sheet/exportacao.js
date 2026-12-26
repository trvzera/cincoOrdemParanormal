const printAgent = document.querySelector("#print-agent");

document.querySelector("#export-pdf").onclick = async () => {
  if (!agent || !calculated) return;
  printAgent.replaceChildren();
  textNode(printAgent,"h1",agent.name);
  appendPortrait(printAgent,agent);
  textNode(printAgent,"p",[agent.className,originFor(agent),"NEX " + agent.nex + "%"].filter(Boolean).join(" · "));
  textNode(printAgent,"p",Object.entries(calculated.resources).map(([name,max]) => name + " " + (agent.current?.[name] ?? max) + "/" + max).join(" · "));
  textNode(printAgent,"p",`Defesa ${calculated.defense} · Deslocamento ${calculated.speed} m · Limite de PE ${calculated.effortLimit}`);
  function section(title, lines) {
    if (!lines.length) return;
    textNode(printAgent,"h2",title);
    const list = textNode(printAgent,"ul","");
    for (const line of lines) textNode(list,"li",line);
  }
  section("Atributos", Object.entries(equipmentAttributes(agent)).map(([name,value]) => name + " " + value));
  section("Perícias", skills.map(name => name + " " + signed(skillModifiers(agent,name,calculated.overloaded).total)));
  section("Habilidades", ownedEntries(agent,false).map(({data}) => (data.trackNex ? data.trackNex + "% · " : "") + data.name));
  section("Rituais", ownedEntries(agent,true).map(({data}) => [data.name,data.element,data.circle + "º círculo"].join(" · ")));
  section("Inventário", agent.inventory.map(item => item.name + " · Cat. " + (categories[effectiveCategory(agent,item)] ?? effectiveCategory(agent,item))));
  section("Condições", [...activeConditions(agent,calculated.resources)]);
  for (const [key,title] of [["notes","Anotações"],["appearance","Aparência"],["personality","Personalidade"],
    ["history","História"],["objective","Objetivo"]]) {
    if (!agent[key]) continue;
    textNode(printAgent,"h2",title);
    textNode(printAgent,"p",agent[key]);
  }
  printAgent.hidden = false;
  await printAgent.querySelector("img")?.decode().catch(() => {});
  window.print();
};

window.addEventListener("afterprint", () => { printAgent.hidden = true; });

document.querySelector("#export-obs").onclick = () => {
  if (!agent) return;
  const overlay = document.implementation.createHTMLDocument(agent.name);
  overlay.documentElement.lang = "pt-BR";
  const meta = overlay.createElement("meta");
  meta.charset = "utf-8";
  overlay.head.prepend(meta);
  const style = overlay.createElement("style");
  style.textContent = "body{margin:0;background:transparent;color:white;font:600 32px system-ui;text-align:center}main{width:min(360px,100vw);margin:auto}img{display:block;width:100%;aspect-ratio:1;object-fit:cover;border-radius:20px}h1{margin:8px 0;font:inherit;text-shadow:0 2px 7px #000}";
  overlay.head.append(style);
  const frame = overlay.createElement("main");
  overlay.body.append(frame);
  if (/^data:image\/(webp|png|jpeg|avif|gif);base64,[A-Za-z0-9+/]+=*$/.test(agent.photo ?? "")) {
    const image = overlay.createElement("img");
    image.alt = "";
    image.src = agent.photo;
    frame.append(image);
  }
  const name = overlay.createElement("h1");
  name.textContent = agent.name;
  frame.append(name);
  const url = URL.createObjectURL(new Blob(["<!doctype html>",overlay.documentElement.outerHTML],{type:"text/html;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "retrato-cinco-" + (normalized(agent.name).replace(/[^a-z0-9]+/g,"-") || "agente") + ".html";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),30000);
};
