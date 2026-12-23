const accountPreferencesKey = "cinco:account-preferences";
const legacyPreferenceKeys = {
  rollVolume: "cinco:roll-volume",
  manualProgress: "cinco:manual-progress",
  ignoreSupplies: "cinco:ignore-supplies",
  unrestricted: "cinco:sheet-unrestricted",
};
let sheetPreferencesKey;

function setSheetPreferenceScope(id, campaign) {
  sheetPreferencesKey = "cinco:sheet-preferences:" + JSON.stringify([campaign || "", String(id)]);
}

function storedPreferences(key) {
  if (!key) return {};
  try {
    const values = JSON.parse(localStorage.getItem(key));
    return values && typeof values === "object" && !Array.isArray(values) ? values : {};
  } catch {
    return {};
  }
}

function preference(name) {
  const value = storedPreferences(sheetPreferencesKey)[name] ?? storedPreferences(accountPreferencesKey)[name];
  let legacy;
  if (value === undefined) {
    try { legacy = localStorage.getItem(legacyPreferenceKeys[name]); } catch {}
  }
  if (name !== "rollVolume") return value === undefined ? legacy === "true" : value === true;
  const volume = value ?? (legacy != null ? Number(legacy) : 100);
  return Number.isInteger(volume) && volume >= 0 && volume <= 100 ? volume : 100;
}

function setSheetPreference(name, value) {
  const overrides = storedPreferences(sheetPreferencesKey);
  overrides[name] = value;
  localStorage.setItem(sheetPreferencesKey, JSON.stringify(overrides));
}

function preferenceStorageChanged(key) {
  return key === null || key === accountPreferencesKey || key === sheetPreferencesKey ||
    Object.values(legacyPreferenceKeys).includes(key);
}
