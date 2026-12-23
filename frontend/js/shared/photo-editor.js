// As fotos são recortadas e reduzidas no navegador antes de serem salvas.
const photoSettings = {
  portrait: { ratio: 1, maxSize: 480, title: "Enquadrar retrato", quality: .85 },
  item: { maxSize: 384, title: "Enquadrar foto do item", quality: .8 },
  cover: { ratio: 16 / 7, maxSize: 1600, title: "Enquadrar capa", quality: .82, limit: 1500000 },
  threat: { maxSize: 600, title: "Enquadrar imagem da ameaça", quality: .84, limit: 180000, transparent: true },
};

function photoCrop(width, height, ratio, zoom, horizontal, vertical) {
  const w = Math.min(width, height * ratio) / zoom;
  const h = w / ratio;
  return { x: (width - w) * horizontal, y: (height - h) * vertical, w, h };
}

async function editPhoto(source, purpose) {
  const settings = photoSettings[purpose];
  const formats = purpose === "threat" || purpose === "cover" ? "jpeg|png|webp" : "jpeg|png|webp|avif|gif";
  const isFile = source instanceof Blob;
  const type = isFile ? source.type : /^data:(image\/[^;]+);base64,/i.exec(source)?.[1];
  if (!new RegExp(`^image/(?:${formats})$`, "i").test(type || "")) {
    throw new Error("Escolha uma imagem de um dos formatos aceitos pelo campo.");
  }
  if (purpose === "threat" && isFile && source.size > 12 * 1024 * 1024) {
    throw new Error("Escolha uma imagem de até 12 MB.");
  }

  const src = isFile ? URL.createObjectURL(source) : source;
  const image = new Image();
  try {
    image.src = src;
    try {
      await image.decode();
    } catch {
      throw new Error("Não foi possível abrir a imagem. Tente outro arquivo.");
    }
    return await showPhotoEditor(image, settings);
  } finally {
    if (isFile) URL.revokeObjectURL(src);
  }
}

function showPhotoEditor(image, settings) {
  const dialog = document.createElement("dialog");
  dialog.className = "photo-editor";
  dialog.setAttribute("aria-labelledby", "photo-editor-title");
  dialog.setAttribute("aria-describedby", "photo-editor-help");
  dialog.innerHTML = `
    <form method="dialog">
      <header class="modal-heading"><h2 id="photo-editor-title"></h2></header>
      <p id="photo-editor-help">Arraste a foto ou use os controles para ajustar o recorte.</p>
      <div class="photo-frame">
        <canvas role="img" aria-label="Prévia do recorte"></canvas>
      </div>
      <div class="photo-controls">
        <label class="photo-format">Formato
          <select name="format">
            <option value="">Original</option>
            <option value="1">Quadrado</option>
            <option value="${4 / 3}">Horizontal</option>
            <option value=".75">Vertical</option>
          </select>
        </label>
        <label class="photo-zoom"><span>Zoom <output>100%</output></span>
          <input type="range" name="zoom" aria-label="Zoom" autofocus min="100" max="400" value="100">
        </label>
        <label>Posição horizontal<input type="range" name="horizontal" min="0" max="100" step=".1" value="50"></label>
        <label>Posição vertical<input type="range" name="vertical" min="0" max="100" step=".1" value="50"></label>
      </div>
      <p class="photo-editor-error" role="alert" hidden></p>
      <div class="modal-actions">
        <button type="reset" class="secondary-button">Redefinir</button>
        <button type="button" class="secondary-button" data-photo-cancel>Cancelar</button>
        <button type="submit" class="primary-button">Usar recorte</button>
      </div>
    </form>`;
  dialog.querySelector("h2").textContent = settings.title;
  dialog.querySelector(".photo-format").hidden = settings.ratio != null;
  const canvas = dialog.querySelector("canvas");
  const form = dialog.querySelector("form");
  const { format, zoom, horizontal, vertical } = form.elements;
  const { naturalWidth: width, naturalHeight: height } = image;
  const previewContext = canvas.getContext("2d");
  let area, result, drag;

  function draw(ctx, dstWidth, dstHeight, transparent = true) {
    ctx.clearRect(0, 0, dstWidth, dstHeight);
    if (!transparent) {
      ctx.fillStyle = "#1c1c1e";
      ctx.fillRect(0, 0, dstWidth, dstHeight);
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, area.x, area.y, area.w, area.h, 0, 0, dstWidth, dstHeight);
  }

  function render() {
    const ratio = settings.ratio || Number(format.value) || width / height;
    area = photoCrop(width, height, ratio, zoom.valueAsNumber / 100,
      horizontal.valueAsNumber / 100, vertical.valueAsNumber / 100);
    const scale = 780 / Math.max(area.w, area.h);
    canvas.width = Math.max(1, Math.round(area.w * scale));
    canvas.height = Math.max(1, Math.round(area.h * scale));
    draw(previewContext, canvas.width, canvas.height);
    horizontal.disabled = width - area.w < .01;
    vertical.disabled = height - area.h < .01;
    dialog.querySelector("output").value = zoom.value + "%";
  }

  function encode() {
    const output = document.createElement("canvas");
    const context = output.getContext("2d");
    let scale = Math.min(1, settings.maxSize / Math.max(area.w, area.h));
    for (let attempt = 0; attempt < 5; attempt++) {
      output.width = Math.max(1, Math.round(area.w * scale));
      output.height = Math.max(1, Math.round(area.h * scale));
      draw(context, output.width, output.height, settings.transparent === true);
      const photo = output.toDataURL(settings.transparent ? "image/webp" : "image/jpeg", settings.quality);
      if (!settings.limit || photo.length <= settings.limit) return photo;
      scale *= .7;
    }
    throw new Error("Não foi possível reduzir o tamanho da imagem. Tente outro arquivo.");
  }

  form.oninput = render;
  form.onreset = () => queueMicrotask(render);
  canvas.onpointerdown = event => {
    if (event.button !== 0 || !event.isPrimary) return;
    const rect = canvas.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: area.x, top: area.y,
      scaleX: area.w / rect.width, scaleY: area.h / rect.height };
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add("dragging");
  };
  canvas.onpointermove = event => {
    if (drag?.id !== event.pointerId) return;
    const limit = value => Math.max(0, Math.min(100, value));
    if (!horizontal.disabled) horizontal.value = limit(100 * (drag.left - (event.clientX - drag.x) * drag.scaleX) / (width - area.w));
    if (!vertical.disabled) vertical.value = limit(100 * (drag.top - (event.clientY - drag.y) * drag.scaleY) / (height - area.h));
    render();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
    canvas.classList.remove("dragging");
  };

  form.querySelector("[data-photo-cancel]").onclick = () => dialog.close();
  form.onsubmit = event => {
    event.preventDefault();
    try {
      result = encode();
      dialog.close();
    } catch (err) {
      const error = dialog.querySelector(".photo-editor-error");
      error.textContent = err.message;
      error.hidden = false;
    }
  };
  return new Promise(resolve => {
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(result ?? null);
    }, { once: true });
    document.body.append(dialog);
    render();
    dialog.showModal();
  });
}
