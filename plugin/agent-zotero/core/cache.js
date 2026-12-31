/* CLI Companion Reader — Persistent Local Cache (IOUtils / PathUtils) */

(function (global) {
  "use strict";

  function getRootDir() {
    return global.PathUtils.join(global.Zotero.Profile.dir, "agent-zotero-cache");
  }

  function sanitizeKey(key) {
    return String(key || "unknown").replace(/[^a-zA-Z0-9_-]/g, "_");
  }

  function getItemDir(itemKey) {
    return global.PathUtils.join(getRootDir(), sanitizeKey(itemKey));
  }

  function getFiguresDir(itemKey) {
    return global.PathUtils.join(getItemDir(itemKey), "figures");
  }

  function getMineruImagesDir(itemKey) {
    return global.PathUtils.join(getItemDir(itemKey), "mineru", "images");
  }

  function safeDecodeURIComponent(s) {
    try {
      return decodeURIComponent(s);
    } catch (e) {
      return s;
    }
  }

  function isSafeImageBasename(name) {
    const s = String(name || "").trim();
    if (!s || s === "." || s === "..") return false;
    if (s.includes("/") || s.includes("\\") || s.includes("\0") || s.includes("..")) return false;
    return true;
  }

  function extractLocalImageRef(rawUrl) {
    const url = String(rawUrl || "").trim();
    if (!url) return null;
    if (/^(?:https?:|data:|chrome:|#)/i.test(url)) return null;
    // Strip optional query string or hash fragment
    const cleanUrl = url.split(/[?#]/)[0];
    // Canonical relative forms: images/<name> or figures/<name>
    const relMatch = cleanUrl.match(/^(images|figures)[\\/]+([^\\/]+)$/i);
    if (relMatch) {
      const subdir = relMatch[1].toLowerCase();
      const filename = safeDecodeURIComponent(relMatch[2]);
      if (!isSafeImageBasename(filename)) return null;
      return { subdir, filename, relPath: `${subdir}/${filename}` };
    }
    // Legacy absolute file:// URI forms pointing into mineru/images/<name>, images/<name>, or figures/<name>
    if (/^file:/i.test(cleanUrl)) {
      const absMatch = cleanUrl.match(/[\\/](?:mineru[\\/]+)?(images|figures)[\\/]+([^\\/]+)$/i);
      if (absMatch) {
        const subdir = absMatch[1].toLowerCase();
        const filename = safeDecodeURIComponent(absMatch[2]);
        if (!isSafeImageBasename(filename)) return null;
        return { subdir, filename, relPath: `${subdir}/${filename}` };
      }
    }
    return null;
  }

  function formatRelImageUrl(ref) {
    if (!ref || !ref.subdir || !ref.filename) return "";
    return `${ref.subdir}/${encodeURIComponent(ref.filename).replace(/%2E/g, ".")}`;
  }

  function getLocalImagePath(itemKey, refOrRelPath) {
    const ref = typeof refOrRelPath === "string" ? extractLocalImageRef(refOrRelPath) : refOrRelPath;
    if (!ref || !ref.subdir || !ref.filename || !isSafeImageBasename(ref.filename)) return "";
    const dir = ref.subdir === "figures" ? getFiguresDir(itemKey) : getMineruImagesDir(itemKey);
    return global.PathUtils.join(dir, ref.filename);
  }

  function rewriteMarkdownImageUrls(text, replacer) {
    const src = String(text || "");
    if (!src || (!src.includes("![") && !/<img\b/i.test(src))) return src;
    let out = src.replace(/(!\[[^\]]*\]\()(file:\/\/[^)"\r\n]+|[^)\s]+)(\s*(?:"[^"]*")?\s*\))/gi, (full, pre, url, post) => {
      const next = replacer(url);
      return next && next !== url ? `${pre}${next}${post}` : full;
    });
    out = out.replace(/(<img\b[^>]*\bsrc=["'])([^"']+)(["'])/gi, (full, pre, url, post) => {
      const next = replacer(url);
      return next && next !== url ? `${pre}${next}${post}` : full;
    });
    return out;
  }

  function normalizeDocImagesToRelative(doc) {
    if (!doc || typeof doc !== "object") return doc;
    let anyChanged = false;
    const normUrl = (url) => {
      const ref = extractLocalImageRef(url);
      if (!ref) return url;
      // Preserve exact canonical relative form without forcing unnecessary encoding churn
      const rawTail = String(url || "").split(/[?#]/)[0];
      if (/^(?:images|figures)\/[^\\/]+$/.test(rawTail) && !/[?#]/.test(String(url || ""))) {
        return rawTail;
      }
      return formatRelImageUrl(ref);
    };
    const nextBlocks = Array.isArray(doc.blocks)
      ? doc.blocks.map((b) => {
          if (!b || typeof b !== "object") return b;
          let blockChanged = false;
          let nextMd = b.md;
          if (typeof b.md === "string") {
            const rewritten = rewriteMarkdownImageUrls(b.md, normUrl);
            if (rewritten !== b.md) {
              nextMd = rewritten;
              blockChanged = true;
            }
          }
          let nextImagePath = b.imagePath;
          if (typeof b.imagePath === "string" && b.imagePath) {
            const ref = extractLocalImageRef(b.imagePath);
            if (ref && b.imagePath !== ref.relPath) {
              nextImagePath = ref.relPath;
              blockChanged = true;
            }
          }
          let nextImageFile = b.imageFile;
          if (typeof b.imageFile === "string" && /[\\/]/.test(b.imageFile)) {
            const base = b.imageFile.split(/[\\/]/).pop();
            if (isSafeImageBasename(base)) {
              nextImageFile = base;
              blockChanged = true;
            }
          }
          if (!blockChanged) return b;
          anyChanged = true;
          const copy = Object.assign({}, b);
          if (nextMd !== b.md) copy.md = nextMd;
          if (nextImagePath !== b.imagePath) copy.imagePath = nextImagePath;
          if (nextImageFile !== b.imageFile) copy.imageFile = nextImageFile;
          return copy;
        })
      : doc.blocks;

    let nextMarkdown = doc.markdown;
    if (typeof doc.markdown === "string" && doc.markdown) {
      const rewrittenMd = rewriteMarkdownImageUrls(doc.markdown, normUrl);
      if (rewrittenMd !== doc.markdown) {
        nextMarkdown = rewrittenMd;
        anyChanged = true;
      }
    }
    if (!anyChanged) return doc;
    const out = Object.assign({}, doc, { blocks: nextBlocks });
    if (nextMarkdown !== doc.markdown) out.markdown = nextMarkdown;
    return out;
  }

  function collectDocImageRefs(doc) {
    const out = [];
    const seen = new Set();
    const addRef = (ref, meta = {}) => {
      if (!ref || !ref.relPath || seen.has(ref.relPath)) return;
      seen.add(ref.relPath);
      const entry = {
        subdir: ref.subdir,
        filename: ref.filename,
        relPath: ref.relPath,
        page: Number(meta.page) || 1,
        blockId: String(meta.blockId || ""),
      };
      if (
        Array.isArray(meta.bbox) &&
        meta.bbox.length === 4 &&
        meta.bbox.every((n) => Number.isFinite(Number(n)))
      ) {
        entry.bbox = meta.bbox.map(Number);
        entry.bboxScale = Number(meta.bboxScale) > 0 ? Number(meta.bboxScale) : 1000;
      }
      out.push(entry);
    };

    const blocks = doc && Array.isArray(doc.blocks) ? doc.blocks : [];
    for (const b of blocks) {
      if (!b || typeof b !== "object") continue;
      if (typeof b.imageFile === "string" && isSafeImageBasename(b.imageFile)) {
        addRef(
          { subdir: "images", filename: b.imageFile, relPath: `images/${b.imageFile}` },
          { page: b.page, blockId: b.id, bbox: b.bbox, bboxScale: b.bboxScale },
        );
      }
      if (typeof b.imagePath === "string" && b.imagePath) {
        addRef(extractLocalImageRef(b.imagePath), { page: b.page, blockId: b.id, bbox: b.bbox, bboxScale: b.bboxScale });
      }
      if (typeof b.md === "string" && (b.md.includes("![") || /<img\b/i.test(b.md))) {
        rewriteMarkdownImageUrls(b.md, (url) => {
          addRef(extractLocalImageRef(url), { page: b.page, blockId: b.id, bbox: b.bbox, bboxScale: b.bboxScale });
          return url;
        });
      }
    }
    if (!out.length && doc && typeof doc.markdown === "string") {
      rewriteMarkdownImageUrls(doc.markdown, (url) => {
        addRef(extractLocalImageRef(url), { page: 1, blockId: "" });
        return url;
      });
    }
    return out;
  }

  function toSafeFileURI(filePath) {
    if (_Platform && typeof _Platform.safeFileURI === "function") {
      return _Platform.safeFileURI(filePath);
    }
    try {
      if (global.Services?.io && global.Zotero?.File) {
        return global.Services.io.newFileURI(global.Zotero.File.pathToFile(filePath)).spec;
      }
    } catch (e) {}
    const norm = String(filePath || "").replace(/\\/g, "/");
    if (/^[A-Za-z]:\//.test(norm)) {
      return "file:///" + norm.split("/").map((seg, i) => (i === 0 ? seg : encodeURIComponent(seg))).join("/");
    }
    return "file://" + norm.split("/").map((seg) => encodeURIComponent(seg)).join("/");
  }

  function resolveDocImagesForDisplay(doc, itemKey, { bustToken = "" } = {}) {
    if (!doc || typeof doc !== "object" || !itemKey) return doc;
    const suffix = bustToken ? `?v=${encodeURIComponent(String(bustToken))}` : "";
    const resolveUrl = (url) => {
      const ref = extractLocalImageRef(url);
      if (!ref) return url;
      const localPath = getLocalImagePath(itemKey, ref);
      if (!localPath) return url;
      return toSafeFileURI(localPath) + suffix;
    };
    let anyChanged = false;
    const nextBlocks = Array.isArray(doc.blocks)
      ? doc.blocks.map((b) => {
          if (!b || typeof b !== "object" || typeof b.md !== "string") return b;
          const rewritten = rewriteMarkdownImageUrls(b.md, resolveUrl);
          if (rewritten === b.md) return b;
          anyChanged = true;
          return Object.assign({}, b, { md: rewritten });
        })
      : doc.blocks;
    if (!anyChanged) return doc;
    return Object.assign({}, doc, { blocks: nextBlocks });
  }

  async function ensureDir(path) {
    await global.IOUtils.makeDirectory(path, { ignoreExisting: true, createAncestors: true });
    return path;
  }

  async function readJSON(itemKey, filename, fallback = null) {
    try {
      const path = global.PathUtils.join(getItemDir(itemKey), filename);
      const exists = await global.IOUtils.exists(path);
      if (!exists) return fallback;
      const raw = await global.IOUtils.readUTF8(path);
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  const _Platform = global.ZoteroAgentPlatform || null;
  const _writeQueues = new Map();
  const _keyedQueue = _Platform && typeof _Platform.createKeyedQueue === "function"
    ? _Platform.createKeyedQueue()
    : null;

  function enqueueWrite(key, fn) {
    if (_keyedQueue) return _keyedQueue(key, fn);
    const k = String(key || "__global__");
    const prev = _writeQueues.get(k) || Promise.resolve();
    const next = prev.then(() => fn(), () => fn());
    _writeQueues.set(
      k,
      next.finally(() => {
        if (_writeQueues.get(k) === next) _writeQueues.delete(k);
      })
    );
    return next;
  }

  async function writeJSON(itemKey, filename, data) {
    const queueKey = `${sanitizeKey(itemKey)}::${filename}`;
    return enqueueWrite(queueKey, async () => {
      const dir = await ensureDir(getItemDir(itemKey));
      const path = global.PathUtils.join(dir, filename);
      const text = JSON.stringify(data);
      if (_Platform && typeof _Platform.atomicWriteUTF8 === "function") {
        return await _Platform.atomicWriteUTF8(path, text);
      }
      const tmp = `${path}.tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        await global.IOUtils.writeUTF8(path, text, { tmpPath: tmp });
      } catch (e) {
        try {
          await global.IOUtils.writeUTF8(tmp, text);
          await global.IOUtils.move(tmp, path);
        } catch (e2) {
          await global.IOUtils.remove(tmp, { ignoreAbsent: true }).catch(() => {});
          throw e2;
        }
      }
      return path;
    });
  }

  async function clearItem(itemKey) {
    const dir = getItemDir(itemKey);
    try {
      if (await global.IOUtils.exists(dir)) {
        await global.IOUtils.remove(dir, { recursive: true });
      }
    } catch (e) {
      global.Zotero.logError(e);
    }
  }

  // Preserve non-item runtime/config entries (mineru-token, _bin, _repair-history.jsonl, _tmp, _exports)
  function isReservedCacheEntry(name) {
    return !name || name.startsWith("_") || name === "mineru-token";
  }

  async function clearAll() {
    const dir = getRootDir();
    try {
      if (await global.IOUtils.exists(dir)) {
        const children = await global.IOUtils.getChildren(dir);
        for (const child of children) {
          const base = String(child || "").split(/[\\/]/).pop();
          if (isReservedCacheEntry(base)) continue;
          await global.IOUtils.remove(child, { recursive: true, ignoreAbsent: true });
        }
      }
      await ensureDir(dir);
    } catch (e) {
      global.Zotero.logError(e);
    }
  }

  async function getStats() {
    const dir = getRootDir();
    try {
      if (!(await global.IOUtils.exists(dir))) {
        return { items: 0, dir };
      }
      const children = await global.IOUtils.getChildren(dir);
      const itemDirs = children.filter((p) => {
        const base = String(p || "").split(/[\\/]/).pop();
        return !isReservedCacheEntry(base);
      });
      return { items: itemDirs.length, dir };
    } catch (e) {
      return { items: 0, dir };
    }
  }

  const TR_TRAIL_FN_RE = /(?:\s*(?:<sup\b[^>]*>[\s\S]*?<\/sup>|\$\^\{[^}]+\}\$|[⁰¹²³⁴⁵⁶⁷⁸⁹①-⑳]+))+\s*$/i;
  const TR_TRAIL_ASCII_FN_RE = /([。！？；：.!?;:…）)」』”"'\])])\s*\d{1,3}\s*$/;
  const TR_TERM_PUNCT_RE = /[。！？；：.!?;:…）)」』”"'\]]$/;
  const TR_SENTENCE_END_RE = /[。！？；：.!?;:…]$/;
  const TR_EMPTY_PAREN_RE = /[（(]\s*[，,、；;：:]?\s*[）)]/g;
  const TR_DANGLING_PAREN_RE = /[（(][^）)]{0,120}[,;；、]\s*$/;
  const TR_META_NOTE_RE = /（注：本段译文已并入上文|此处保留原块结构/;

  function stripTrailingFootnoteMarker(s) {
    let out = String(s || "").trim();
    out = out.replace(TR_TRAIL_FN_RE, "").trim();
    out = out.replace(TR_TRAIL_ASCII_FN_RE, "$1").trim();
    return out;
  }

  function inspectTranslationHealth(doc, translations) {
    const blocks = doc && Array.isArray(doc.blocks) ? doc.blocks : [];
    const byId = new Map(blocks.map((b) => [b.id, b]));
    const entries =
      translations && typeof translations === "object" && !Array.isArray(translations)
        ? Object.entries(translations)
        : [];
    let orphans = 0;
    let truncated = 0;
    let emptyParens = 0;
    let yearLoss = 0;
    let metaNotes = 0;
    let drift = 0;
    const badIdSet = new Set();
    const orphanIds = [];

    for (const [id, val] of entries) {
      if (typeof id === "string" && id.startsWith("_")) continue;
      const trText = (
        typeof val === "string"
          ? val
          : String((val && (val.text || val.translation)) || "")
      ).trim();
      const src = byId.get(id);
      if (!src) {
        orphans++;
        orphanIds.push(id);
        continue;
      }
      if (!trText || src.type === "figure" || src.type === "code") continue;
      const srcText = String(src.text || src.md || "").trim();
      if (!srcText) continue;

      if (TR_META_NOTE_RE.test(trText)) {
        metaNotes++;
        badIdSet.add(id);
      }

      const srcEmpty = (srcText.match(TR_EMPTY_PAREN_RE) || []).length;
      const trEmpty = (trText.match(TR_EMPTY_PAREN_RE) || []).length;
      if (trEmpty > srcEmpty) {
        emptyParens += trEmpty - srcEmpty;
        badIdSet.add(id);
      }

      const hasSrcMathBlock = /^\$\$[\s\S]+\$\$$/.test(srcText);
      const hasTrMathBlock = /^\$\$[\s\S]+\$\$$/.test(trText);
      if (
        (hasTrMathBlock && !/\$\$/.test(srcText) && srcText.length > 30) ||
        (hasSrcMathBlock && !/\$/.test(trText) && trText.length > 20)
      ) {
        drift++;
        badIdSet.add(id);
        continue;
      }

      const srcStrip = stripTrailingFootnoteMarker(srcText);
      const trStrip = stripTrailingFootnoteMarker(trText);
      const srcCleanEnds = TR_SENTENCE_END_RE.test(srcStrip);
      const trCleanEnds = TR_TERM_PUNCT_RE.test(trStrip);
      const isShort =
        srcText.length >= 250 &&
        !hasSrcMathBlock &&
        (trText.length < srcText.length * 0.14 ||
          (srcCleanEnds && !trCleanEnds && trText.length < srcText.length * 0.28));
      const isDangling = srcText.length >= 120 && TR_DANGLING_PAREN_RE.test(trStrip);
      if (isShort || isDangling) {
        truncated++;
        badIdSet.add(id);
      }

      const srcYears = [...new Set(srcText.match(/(?<!\d)(?:18|19|20)\d{2}(?!\d|s\b)/g) || [])];
      if (srcYears.length >= 2) {
        const missing = srcYears.filter((y) => !trText.includes(y));
        if (missing.length >= 2) {
          yearLoss++;
          badIdSet.add(id);
        }
      }
    }

    const severeDrift = drift >= 3 || orphans >= 15;
    const corrupted =
      emptyParens >= 2 ||
      truncated >= 1 ||
      yearLoss >= 2 ||
      metaNotes >= 1 ||
      drift >= 1 ||
      orphans >= 15;

    return {
      corrupted,
      severeDrift,
      orphans,
      truncated,
      emptyParens,
      yearLoss,
      metaNotes,
      drift,
      badIds: [...badIdSet],
      orphanIds,
    };
  }

  async function scanTranslationHealth() {
    const root = getRootDir();
    const result = { scanned: 0, corrupted: 0, scannedAt: Date.now() };
    try {
      if (!(await global.IOUtils.exists(root))) return result;
      const children = await global.IOUtils.getChildren(root);
      for (const dir of children) {
        const base = String(dir || "").split(/[\\/]/).pop();
        if (!base || base.startsWith("_")) continue;
        const docPath = global.PathUtils.join(dir, "doc.json");
        if (!(await global.IOUtils.exists(docPath))) continue;
        let files = [];
        try {
          files = await global.IOUtils.getChildren(dir);
        } catch (e) {
          continue;
        }
        const trPaths = files.filter((p) => {
          const name = String(p || "").split(/[\\/]/).pop();
          return /^translations(?:\.[^.]+)?\.json$/.test(name);
        });
        if (!trPaths.length) continue;
        let doc = null;
        try {
          doc = JSON.parse(await global.IOUtils.readUTF8(docPath));
        } catch (e) {
          continue;
        }
        let itemCorrupted = false;
        let itemScanned = false;
        for (const trPath of trPaths) {
          try {
            const tr = JSON.parse(await global.IOUtils.readUTF8(trPath));
            itemScanned = true;
            if (inspectTranslationHealth(doc, tr).corrupted) {
              itemCorrupted = true;
              break;
            }
          } catch (e) {
            itemScanned = true;
            itemCorrupted = true;
            break;
          }
        }
        if (itemScanned) {
          result.scanned++;
          if (itemCorrupted) result.corrupted++;
        }
      }
    } catch (e) {
      global.Zotero.logError(e);
    }
    return result;
  }

  const exported = {
    getRootDir,
    getItemDir,
    getFiguresDir,
    getMineruImagesDir,
    isSafeImageBasename,
    extractLocalImageRef,
    getLocalImagePath,
    normalizeDocImagesToRelative,
    collectDocImageRefs,
    resolveDocImagesForDisplay,
    ensureDir,
    readJSON,
    writeJSON,
    clearItem,
    clearAll,
    getStats,
    inspectTranslationHealth,
    scanTranslationHealth,
  };
  global.CLICompanionCache = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof _globalThis !== "undefined" ? _globalThis : globalThis);
