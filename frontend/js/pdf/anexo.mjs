import { rgb } from "../vendor/pdf-lib/pdf-lib.min.mjs";
import { fitPdfLine, wrapPdfText } from "./texto.mjs";

const ink = rgb(.12,.13,.14);
const secondary = rgb(.37,.39,.41);
const rule = rgb(.79,.80,.81);

export async function appendAgentPages(document, agent, sections, {regular,bold,clean}) {
  if (!sections.length && !agent.portrait) return;
  const {width,height} = document.getPage(0).getSize();
  const margin = 44;
  const content = width - margin * 2;
  const bottom = 55;
  let page, y;
  const appendPage = () => {
    page = document.addPage([width,height]);
    page.drawText("CINCO  /  COMPLEMENTO DA FICHA", {x:margin,y:height-48,font:bold,size:10,color:secondary});
    const title = fitPdfLine(clean(agent.name),content, bold, 27, 14);
    page.drawText(title.text,{x:margin,y:height-83,font:bold,size:title.size,color:ink});
    page.drawLine({start:{x:margin,y:height-103},end:{x:width-margin,y:height-103},color:rule,thickness:1});
    page.drawText(String(document.getPageCount()),{x:width-margin-12,y:29,font:regular,size:9,color:secondary});
    y = height - 132;
  };
  const need = space => { if (y - space < bottom) appendPage(); };
  appendPage();
  if (agent.portrait) {
    const image = await document.embedJpg(agent.portrait);
    const display = image.scaleToFit(126,126);
    page.drawImage(image,{x:margin,y:y-display.height,...display});
    y -= display.height + 22;
  }
  for (const section of sections) {
    need(53);
    page.drawText(clean(section.title),{x:margin,y,font:bold,size:13,color:ink});
    y -= 21;
    for (const {label,body} of section.entries) {
      if (label) {
        const lines = wrapPdfText(clean(label),content,bold,11);
        need(Math.min(lines.length,2)*15 + 13);
        for (const line of lines) {
          need(15);
          page.drawText(line,{x:margin,y,font:bold,size:11,color:ink});
          y -= 15;
        }
      }
      for (const line of wrapPdfText(clean(body),content,regular,10)) {
        need(14);
        if (line) page.drawText(line,{x:margin,y,font:regular,size:10,color:secondary});
        y -= 14;
      }
      y -= 9;
    }
    y -= 8;
  }
}
