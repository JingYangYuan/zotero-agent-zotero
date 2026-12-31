/* CLI Companion Reader — MinerU-Only PDF -> Structured Markdown Parser
 * Local PyMuPDF / pdftotext / Zotero-fulltext fallbacks have been removed.
 * Only MinerU v4 cloud parsing is allowed; missing token, >200-page limit, or
 * MinerU failure throws a typed error so the UI shows a centered modal and
 * returns to the native PDF tab.
 */

(function (global) {
  "use strict";

  const Cache =
    global.CLICompanionCache ||
    (typeof require !== "undefined" ? require("./cache.js") : null);

  function splitPlainTextIntoBlocks(rawText, engineName = "plaintext") {
    const src = String(rawText || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const pages = src.split("\f");
    const blocks = [];
    let idx = 0;

    for (let pi = 0; pi < pages.length; pi++) {
      const pnum = pi + 1;
      const chunks = pages[pi]
        .split(/\n{2,}/)
        .map((c) => c.replace(/-\n(?=[a-z])/g, "").replace(/\n+/g, " ").replace(/[ \t]{2,}/g, " ").trim())
        .filter((c) => c.length > 0);

      for (const ch of chunks) {
        idx++;
        const isHeading =
          ch.length <= 90 &&
          !/[。！？.!?]$/.test(ch) &&
          /^(?:\d+(?:\.\d+){0,2}\.?\s|[IVX]+\.\s|[一二三四五六七八九十]+、|Abstract|Introduction|Conclusion|References|Discussion|Method|Results)/i.test(ch);
        blocks.push({
          id: `b${String(idx).padStart(4, "0")}`,
          page: pnum,
          type: isHeading ? "heading" : "paragraph",
          level: isHeading ? 2 : undefined,
          text: ch,
          md: isHeading ? `## ${ch}` : ch,
        });
      }
    }

    return {
      engine: engineName,
      pages: Math.max(1, pages.filter((p) => p.trim()).length),
      totalPages: Math.max(1, pages.filter((p) => p.trim()).length),
      hasTables: false,
      figureCount: 0,
      titleGuess: "",
      blocks,
      markdown: blocks.map((b) => `<!-- p.${b.page} -->\n${b.md}`).join("\n\n"),
    };
  }

  const PAGE_LIMIT_ERR_MSG = "超过 200 页，MinerU 无法解析（请拆分 PDF 后再试）";
  const NOT_CONFIGURED_ERR_MSG = "未配置 MinerU API Key，请前往「设置 → Agent-Zotero」填写后再使用双语全文阅读。";

  function isPageLimitMessage(msg) {
    return /number of pages exceeds limit|exceeds.*200\s*pages|too many pages|超过\s*200\s*页/i.test(
      String(msg || ""),
    );
  }

  function createTypedError(code, message, extra = {}) {
    const err = new Error(message);
    err.code = code;
    Object.assign(err, extra);
    return err;
  }

  function createPageLimitError(rawReason = "") {
    return createTypedError("MINERU_PAGE_LIMIT", PAGE_LIMIT_ERR_MSG, rawReason ? { mineruSkipReason: rawReason } : {});
  }

  function isPermanentMineruSkip(cached) {
    if (!cached) return false;
    if (cached.mineruSkipReason) return true;
    const pages = Number(cached.totalPages || cached.pages || 0);
    if (pages > 200) return true;
    const warnings = Array.isArray(cached.warnings) ? cached.warnings : [];
    return warnings.some((w) =>
      /number of pages exceeds limit|exceeds.*200\s*pages|file size exceeds|exceeds.*200\s*mb|too many pages/i.test(
        String(w || ""),
      ),
    );
  }

  function isCacheCompatible(cached, _mode, hasMineruKey) {
    if (!cached || !Array.isArray(cached.blocks) || !cached.blocks.length) return false;
    if (cached.restoredFromCacheAttachment && String(cached.engine || "") === "mineru") return true;
    if (cached.restoredFromNote && String(cached.engine || "") === "mineru") return true;
    const eng = String(cached.engine || "");
    // Strictly reject legacy PyMuPDF / pdftotext / Zotero-fulltext caches
    if (eng !== "mineru") return false;
    if (!hasMineruKey) return true;
    const MinerU = global.AgentZoteroMinerU;
    if (
      MinerU &&
      typeof MinerU.isDocTextCorrupted === "function" &&
      cached.isOcr !== true &&
      MinerU.isDocTextCorrupted(cached)
    ) {
      return false;
    }
    return true;
  }

  async function parseAttachment(attachmentItem, parentKey, prefs = {}, options = {}) {
    const force = Boolean(options.force);
    const cacheKey = parentKey || attachmentItem.key;
    const hasMineruKey = Boolean(String(prefs.mineruApiToken || "").trim());

    if (!force) {
      const cached = await Cache.readJSON(cacheKey, "doc.json", null);
      if (isCacheCompatible(cached, "mineru", hasMineruKey)) {
        return cached;
      }
      if (cached && Number(cached.totalPages || cached.pages || 0) > 200) {
        throw createPageLimitError(`PDF 共 ${Number(cached.totalPages || cached.pages)} 页，超过 200 页上限`);
      }
    }

    if (!hasMineruKey) {
      throw createTypedError("MINERU_NOT_CONFIGURED", NOT_CONFIGURED_ERR_MSG);
    }

    if (force) {
      const cached = await Cache.readJSON(cacheKey, "doc.json", null);
      if (cached && Number(cached.totalPages || cached.pages || 0) > 200) {
        throw createPageLimitError(`PDF 共 ${Number(cached.totalPages || cached.pages)} 页，超过 200 页上限`);
      }
    }

    const pdfPath = attachmentItem ? await attachmentItem.getFilePathAsync() : "";
    if (!pdfPath) {
      throw createTypedError("MINERU_NO_FILE", "未找到本地 PDF 文件，无法提交 MinerU 解析。");
    }

    const MinerU = global.AgentZoteroMinerU;
    if (!MinerU || typeof MinerU.parseWithMinerU !== "function") {
      throw createTypedError("MINERU_UNAVAILABLE", "MinerU 解析模块不可用。");
    }

    const onStatus = options.onStatus || null;
    let doc = null;
    try {
      doc = await MinerU.parseWithMinerU(attachmentItem, pdfPath, cacheKey, prefs, {
        force,
        onStatus,
        signal: options.signal || null,
        publicationTitle: options.publicationTitle || "",
      });
    } catch (e) {
      if (e && e.name === "AbortError") throw e;
      const msg = e && e.message ? e.message : String(e);
      if (isPageLimitMessage(msg)) {
        throw createPageLimitError(msg);
      }
      throw createTypedError("MINERU_FAILED", `MinerU 解析失败：${msg}`);
    }

    if (!doc || !doc.blocks || !doc.blocks.length) {
      throw createTypedError("MINERU_EMPTY", "MinerU 未返回有效正文内容。");
    }

    doc.attachmentKey = attachmentItem.key;
    doc.pdfPath = pdfPath;
    doc.parsedAt = new Date().toISOString();
    doc.warnings = [];
    await Cache.writeJSON(cacheKey, "doc.json", doc);
    return doc;
  }

  const exported = {
    splitPlainTextIntoBlocks,
    isPageLimitMessage,
    isPermanentMineruSkip,
    isCacheCompatible,
    parseAttachment,
  };
  global.CLICompanionPdfParser = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof _globalThis !== "undefined" ? _globalThis : globalThis);
