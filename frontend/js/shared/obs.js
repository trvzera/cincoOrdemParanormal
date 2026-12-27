const obsStates = {
  normal:"Normal", machucado:"Machucado", morrendo:"Morrendo", morto:"Morto",
  enlouquecendo:"Enlouquecendo", insano:"Insano",
};
const obsPhotoLimit = 7_500_000;
const obsPhotoPattern = /^data:image\/(jpeg|png|webp|avif|gif);base64,[a-zA-Z0-9+/]+=*$/;
const obsKey = (scope,field) => "cinco:retrato:" + scope + ":" + field;

function readObs(scope,field) {
  try { return JSON.parse(localStorage.getItem(obsKey(scope,field))); }
  catch { return null; }
}

async function obsMedia(key, photo) {
  const db = await new Promise((resolve,reject) => {
    const request = indexedDB.open("cinco-retratos",1);
    request.onupgradeneeded = () => request.result.createObjectStore("imagens");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve,reject) => {
      const transaction = db.transaction("imagens",photo === undefined ? "readonly" : "readwrite");
      const store = transaction.objectStore("imagens");
      const request = photo === undefined ? store.get(key) : photo ? store.put(photo,key) : store.delete(key);
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}

function obsPortraitState(character, resources, override) {
  if (Object.hasOwn(obsStates,override)) return override;
  const life = character.current?.PV ?? resources.PV;
  const sanity = character.current?.SAN ?? resources.SAN;
  if (life === 0 && (character.rounds?.PV?.length ?? 0) >= 3) return "morto";
  if (sanity === 0 && (character.rounds?.SAN?.length ?? 0) >= 3) return "insano";
  if (life === 0) return "morrendo";
  if (sanity === 0) return "enlouquecendo";
  if (life <= resources.PV / 2) return "machucado";
  return "normal";
}
