export function printableText(font) {
  const supported = new Set(font.getCharacterSet());
  return value => Array.from(String(value ?? "").normalize("NFC")
    .replace(/[−–—]/g,"-").replace(/\r\n?/g,"\n").replace(/\t/g,"    "))
    .map(char => char === "\n" || supported.has(char.codePointAt(0)) ? char : "?").join("");
}

export function wrapPdfText(text, width, font, size) {
  const fits = line => font.widthOfTextAtSize(line, size) <= width;
  return text.split("\n").flatMap(paragraph => {
    const lines = [];
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const joined = line ? line + " " + word : word;
      if (fits(joined)) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const char of word) {
        if (line && !fits(line + char)) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line);
    return lines;
  });
}

export function fitPdfLine(text, width, font, preferred, minimum) {
  const measured = font.widthOfTextAtSize(text, 1);
  const size = Math.min(preferred, Math.max(minimum, width / (measured || 1)));
  if (measured * size <= width) return {text,size};
  let preview = text;
  while (preview && font.widthOfTextAtSize(preview + "…", size) > width) preview = preview.slice(0,-1);
  return {text:preview.trimEnd() + "…",size,truncated:true};
}
