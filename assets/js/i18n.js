(function () {
  "use strict";

  const DEFAULT_LANGUAGE = "en";
  const STORAGE_KEY = "echoes.language";
  let memoryLanguage = null;

  const LANGUAGES = Object.freeze({
    en: { label: "English", dir: "ltr", active: true },
    tr: { label: "Türkçe", dir: "ltr", active: true },
    ar: { label: "العربية", dir: "rtl", active: true },
    es: { label: "Español", dir: "ltr", active: true },
    fr: { label: "Français", dir: "ltr", active: true },
    de: { label: "Deutsch", dir: "ltr", active: true },
    pt: { label: "Português", dir: "ltr", active: true },
    ru: { label: "Русский", dir: "ltr", active: true },
    zh: { label: "简体中文", dir: "ltr", active: true },
    hi: { label: "हिन्दी", dir: "ltr", active: false }
  });

  const normalizeLanguage = (language) =>
    typeof language === "string" ? language.trim().toLowerCase().split("-")[0] : "";

  const isSupported = (language) =>
    Object.prototype.hasOwnProperty.call(LANGUAGES, normalizeLanguage(language));

  const isActive = (language) => {
    const code = normalizeLanguage(language);
    return isSupported(code) && LANGUAGES[code].active === true;
  };

  const getStoredLanguage = () => {
    try {
      return normalizeLanguage(window.localStorage.getItem(STORAGE_KEY));
    } catch (error) {
      return "";
    }
  };

  const getLanguage = () => {
    if (memoryLanguage) return memoryLanguage;
    const stored = getStoredLanguage();
    return isActive(stored) ? stored : DEFAULT_LANGUAGE;
  };

  const applyDocumentLanguage = (language) => {
    const code = isActive(language) ? normalizeLanguage(language) : DEFAULT_LANGUAGE;
    document.documentElement.lang = code;
    document.documentElement.dir = LANGUAGES[code].dir;
    return code;
  };

  const setLanguage = (language) => {
    const code = isActive(language) ? normalizeLanguage(language) : DEFAULT_LANGUAGE;
    memoryLanguage = code;
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
    } catch (error) {}
    applyDocumentLanguage(code);
    document.dispatchEvent(new CustomEvent("echoes:language-change", { detail: { language: code } }));
    return code;
  };

  const getTranslationValue = (source, key) => {
    if (!source || typeof source !== "object") return undefined;
    if (Object.prototype.hasOwnProperty.call(source, key)) return source[key];
    return key.split(".").reduce((value, part) => value && value[part], source);
  };

  const loadDictionary = async (language, page) => {
    const response = await fetch("locales/" + language + "/pages/" + page + ".json", { cache: "no-store" });
    if (!response.ok) throw new Error("Translation unavailable: " + language + "/" + page);
    return response.json();
  };

  const loadComponentDictionary = async (language, component) => {
    const response = await fetch("locales/" + language + "/components/" + component + ".json", { cache: "no-store" });
    if (!response.ok) return {};
    return response.json();
  };

  let translationRequestId = 0;
  const translatePage = async (language = getLanguage()) => {
    const requestId = ++translationRequestId;
    const page = document.body && document.body.dataset.page;
    if (!page) return;
    const code = isActive(language) ? normalizeLanguage(language) : DEFAULT_LANGUAGE;
    let fallback = {};
    try { fallback = await loadDictionary(DEFAULT_LANGUAGE, page); } catch (error) { return; }
    let selected = fallback;
    if (code !== DEFAULT_LANGUAGE) {
      try { selected = await loadDictionary(code, page); } catch (error) { selected = fallback; }
    }
    const [headerFallback, footerFallback] = await Promise.all([
      loadComponentDictionary(DEFAULT_LANGUAGE, "header"),
      loadComponentDictionary(DEFAULT_LANGUAGE, "footer")
    ]);
    const [headerSelected, footerSelected] = code === DEFAULT_LANGUAGE
      ? [headerFallback, footerFallback]
      : await Promise.all([
          loadComponentDictionary(code, "header"),
          loadComponentDictionary(code, "footer")
        ]);
    if (requestId !== translationRequestId || code !== getLanguage()) return;
    const fallbackSource = Object.assign({}, fallback, headerFallback, footerFallback);
    const selectedSource = Object.assign({}, selected, headerSelected, footerSelected);
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      const key = element.dataset.i18n;
      const value = getTranslationValue(selectedSource, key) || getTranslationValue(fallbackSource, key);
      if (typeof value === "string") element.textContent = value;
    });
    document.querySelectorAll("[data-i18n-content]").forEach((element) => {
      const key = element.dataset.i18nContent;
      const value = getTranslationValue(selectedSource, key) || getTranslationValue(fallbackSource, key);
      if (typeof value === "string") element.setAttribute("content", value);
    });
    document.querySelectorAll("title[data-i18n-title]").forEach((element) => {
      const key = element.dataset.i18nTitle;
      const value = getTranslationValue(selectedSource, key) || getTranslationValue(fallbackSource, key);
      if (typeof value === "string") element.textContent = value + " — Echoes of Humanity";
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
      const key = element.dataset.i18nPlaceholder;
      const value = getTranslationValue(selectedSource, key) || getTranslationValue(fallbackSource, key);
      if (typeof value === "string") element.setAttribute("placeholder", value);
    });
    document.dispatchEvent(new CustomEvent("echoes:page-translated", {detail:{page,language:code}}));
  };

  const init = () => applyDocumentLanguage(getLanguage());
  document.addEventListener("echoes:layout-ready", () => translatePage());
  document.addEventListener("echoes:language-change", (event) => translatePage(event.detail.language));
  window.EchoesI18n = Object.freeze({ defaultLanguage: DEFAULT_LANGUAGE, languages: LANGUAGES, getLanguage, setLanguage, isSupported, isActive, init, translatePage });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true }); else init();
})();
