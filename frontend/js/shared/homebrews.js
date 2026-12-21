const homebrewStorage = {
  threat: "cinco:homebrew-threats",
  ability: "cinco:homebrew-abilities",
  ritual: "cinco:homebrew-rituals",
  item: "cinco:homebrew-items",
  origin: "cinco:origins",
};

function loadHomebrews(type) {
  const entries = JSON.parse(localStorage.getItem(homebrewStorage[type]) ?? "[]");
  if (!Array.isArray(entries) || entries.some(entry => typeof entry?.name !== "string")) {
    throw new Error("Acervo de homebrews inválido.");
  }
  return entries;
}

function isThreatPhoto(value) {
  return typeof value === "string" && value.length <= 180000 &&
    /^data:image\/(webp|png|jpeg);base64,[a-z0-9+/]+=*$/i.test(value);
}

async function encodeThreatPhoto(file) {
  if (!["image/webp", "image/png", "image/jpeg"].includes(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error("Escolha uma imagem PNG, WebP ou JPEG de até 12 MB.");
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Não foi possível abrir esta imagem.");
  });
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    for (const size of [600, 420, 300, 200]) {
      const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const photo = canvas.toDataURL("image/webp", .84);
      if (isThreatPhoto(photo)) return photo;
    }
    throw new Error("A imagem precisa ocupar menos espaço. Tente outro arquivo.");
  } finally {
    bitmap.close();
  }
}
