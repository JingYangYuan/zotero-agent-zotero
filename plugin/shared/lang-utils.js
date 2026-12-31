/* Zotero-Agent-Zotero — Shared Language & Cache Filename Utilities */

(function (global) {
  "use strict";

  const UI_LANG_TO_TARGET_LANG = {
    "zh-CN": "简体中文",
    "zh-TW": "繁體中文",
    en: "English",
    ja: "日本語",
  };

  function uiLangToTargetLang(uiLang) {
    return UI_LANG_TO_TARGET_LANG[String(uiLang || "").trim()] || "";
  }

  function isTargetTraditionalChinese(targetLang) {
    return /繁體|繁体|zh-tw|zh-hk|hant/i.test(String(targetLang || "").trim());
  }

  function isTargetChineseLang(targetLang) {
    const t = String(targetLang || "简体中文").trim().toLowerCase();
    return !t || /中文|汉语|汉文|zh|chinese|简体|繁體|繁体/.test(t);
  }

  function isTargetEnglishLang(targetLang) {
    const t = String(targetLang || "").trim().toLowerCase();
    return /^(?:en|eng|english|英文|英语)$/.test(t) || /\benglish\b/.test(t);
  }

  function normalizeTargetLangKey(targetLang) {
    if (isTargetChineseLang(targetLang)) return "zh";
    if (isTargetEnglishLang(targetLang)) return "en";
    const s = String(targetLang || "").trim();
    if (/日本|日语|日文|japanese|\bja\b|\bjp\b/i.test(s)) return "ja";
    if (/韩语|韩文|한국어|korean|\bko\b/i.test(s)) return "ko";
    if (/法语|法文|fran[cç]ais|french|\bfr\b/i.test(s)) return "fr";
    if (/德语|德文|deutsch|german|\bde\b/i.test(s)) return "de";
    if (/西班牙|espa[nñ]ol|spanish|\bes\b/i.test(s)) return "es";
    if (/俄语|俄文|русский|russian|\bru\b/i.test(s)) return "ru";
    return s.toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]+/g, "_").replace(/^_|_$/g, "") || "other";
  }

  function getTranslationsFilename(targetLang) {
    const k = normalizeTargetLangKey(targetLang);
    return k === "zh" ? "translations.json" : `translations.${k}.json`;
  }

  function getGlossaryFilename(targetLang) {
    const k = normalizeTargetLangKey(targetLang);
    return k === "zh" ? "glossary.json" : `glossary.${k}.json`;
  }

  function isChineseText(text, minCjk = 20, minRatio = 0.45) {
    const s = String(text || "");
    if (!s) return false;
    const cjk = (s.match(/[\u3400-\u9fff]/g) || []).length;
    const alpha = (s.match(/[A-Za-z]/g) || []).length;
    const total = cjk + alpha;
    if (cjk < minCjk || total === 0) return false;
    return cjk / total >= minRatio;
  }

  function isMetaKey(k) {
    return typeof k === "string" && k.startsWith("_");
  }

  function getTranslationText(val) {
    if (val === undefined || val === null) return "";
    if (typeof val === "string") return val.trim();
    if (typeof val === "object") return String(val.text || val.translation || "").trim();
    return "";
  }

  const exported = {
    UI_LANG_TO_TARGET_LANG,
    uiLangToTargetLang,
    isTargetTraditionalChinese,
    isTargetChineseLang,
    isTargetEnglishLang,
    normalizeTargetLangKey,
    getTranslationsFilename,
    getGlossaryFilename,
    isChineseText,
    isMetaKey,
    getTranslationText,
  };

  global.ZoteroAgentLangUtils = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof _globalThis !== "undefined" ? _globalThis : globalThis);
