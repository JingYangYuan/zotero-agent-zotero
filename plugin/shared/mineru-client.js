/* Zotero-Agent-Zotero — Shared MinerU v4 Cloud API Client
 * Unified HTTP/OSS/ZIP implementation used by both Zotero-Agent & Agent-Zotero:
 *  - Safe TypedArray slicing on upload (fixes bytes.buffer leak when byteOffset > 0)
 *  - AbortSignal wired into batch submit, polling, and download
 *  - Safe zip image basename extraction (handles both / and \, avoids collisions)
 *  - Respects OSS empty Content-Type presigned PUT signature via multipart/form-data hack
 */

(function (global) {
  "use strict";

  const Platform =
    global.ZoteroAgentPlatform ||
    (typeof require !== "undefined" ? require("./platform.js") : null);
  const MineruStore =
    global.ZoteroAgentMineruStore ||
    (typeof require !== "undefined" ? require("./mineru-store.js") : null);

  const MINERU_MAX_BYTES = 200 * 1024 * 1024;
  const MINERU_DEADLINE_MS = 600 * 1000;

  function makeAbortError() {
    const err = new Error("MinerU task aborted");
    err.name = "AbortError";
    return err;
  }

  function throwIfAborted(signal) {
    if (signal && signal.aborted) throw makeAbortError();
  }

  function sleepWithAbort(ms, signal) {
    if (signal && signal.aborted) return Promise.reject(makeAbortError());
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (signal && typeof signal.removeEventListener === "function") {
          signal.removeEventListener("abort", onAbort);
        }
        resolve();
      }, ms);
      const onAbort = () => {
        clearTimeout(timer);
        reject(makeAbortError());
      };
      if (signal && typeof signal.addEventListener === "function") {
        signal.addEventListener("abort", onAbort, { once: true });
      }
    });
  }

  async function fingerprint(filePath) {
    const stat = await global.IOUtils.stat(filePath);
    return `${stat.size}-${Math.round(stat.lastModified || 0)}`;
  }

  function sliceExactArrayBuffer(bytes) {
    if (!bytes) return new ArrayBuffer(0);
    if (bytes instanceof ArrayBuffer) return bytes;
    if (ArrayBuffer.isView(bytes)) {
      if (bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength) {
        return bytes.buffer;
      }
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    }
    return bytes;
  }

  function parseResponseError(res, fallbackPrefix = "MinerU") {
    let data = null;
    try {
      data = JSON.parse(res.responseText);
    } catch (e) {}
    const status = res && res.status ? res.status : 0;
    if (status === 401 || status === 403) {
      const err = new Error(`${fallbackPrefix} API Key 无效或无权限（HTTP ${status}）`);
      err.code = "ocr_auth_failed";
      err.status = 502;
      return err;
    }
    if (data && data.code === -60005) {
      const err = new Error(`${fallbackPrefix} 文件超过大小限制`);
      err.code = "ocr_too_large";
      err.status = 413;
      return err;
    }
    if (data && data.code === -60006) {
      const err = new Error(`${fallbackPrefix} 超过页数限制（最多 200 页）`);
      err.code = "ocr_page_limit";
      err.status = 422;
      return err;
    }
    const err = new Error(
      data ? `${fallbackPrefix} 错误：${data.msg || "code " + data.code}` : `${fallbackPrefix} 返回异常 HTTP ${status}`
    );
    err.code = "ocr_failed";
    err.status = 502;
    return err;
  }

  async function requestJSON(method, url, { token, body, timeout = 30000, signal } = {}) {
    throwIfAborted(signal);
    const headers = { Authorization: `Bearer ${token}` };
    const opts = { headers, timeout, successCodes: false, errorDelayMax: 0 };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      opts.body = typeof body === "string" ? body : JSON.stringify(body);
    }
    const res = await global.Zotero.HTTP.request(method, url, opts);
    throwIfAborted(signal);
    let data = null;
    try {
      data = JSON.parse(res.responseText);
    } catch (e) {}
    if (res.status === 200 && data && data.code === 0) return data.data || {};
    throw parseResponseError(res);
  }

  async function submitBatch({ filePath, filename, dataId, token, apiUrl, modelVersion = "vlm", language = "ch", isOcr = true, enableTable = true, enableFormula = true, signal } = {}) {
    throwIfAborted(signal);
    const base = String(apiUrl || MineruStore.getApiUrl()).replace(/\/+$/, "");
    const tok = String(token || MineruStore.getToken()).trim();
    if (!tok) {
      const err = new Error("未配置 MinerU API Key");
      err.code = "ocr_auth_failed";
      err.status = 400;
      throw err;
    }
    const stat = await global.IOUtils.stat(filePath);
    if (stat.size > MINERU_MAX_BYTES) {
      const err = new Error(`PDF 超过 MinerU 大小限制（${Math.round(stat.size / 1048576)}MB > 200MB）`);
      err.code = "ocr_too_large";
      err.status = 413;
      throw err;
    }
    const safeName = String(filename || "document.pdf").replace(/[\\/:*?"<>|]/g, "_");
    const initData = await requestJSON("POST", `${base}/file-urls/batch`, {
      token: tok,
      body: {
        files: [
          {
            name: safeName,
            ...(dataId ? { data_id: dataId } : {}),
            is_ocr: isOcr !== false,
            language: language || "ch",
            enable_table: !!enableTable,
            enable_formula: !!enableFormula,
          },
        ],
        model_version: modelVersion || "vlm",
      },
      signal,
    });
    const batchId = initData.batch_id;
    const uploadUrl = initData.file_urls && initData.file_urls[0];
    if (!batchId || !uploadUrl) {
      const err = new Error("MinerU 未返回 batch_id 或上传地址");
      err.code = "ocr_network";
      err.status = 502;
      throw err;
    }
    const bytes = await global.IOUtils.read(filePath);
    throwIfAborted(signal);
    const bodyBuf = sliceExactArrayBuffer(bytes);
    // Zotero.HTTP strips explicit "multipart/form-data" header so OSS empty-Content-Type signature matches
    const putRes = await global.Zotero.HTTP.request("PUT", uploadUrl, {
      headers: { "Content-Type": "multipart/form-data" },
      body: bodyBuf,
      timeout: 120000,
      successCodes: false,
      errorDelayMax: 0,
    });
    throwIfAborted(signal);
    if (putRes.status < 200 || putRes.status >= 300) {
      const codeMatch = String(putRes.responseText || "").match(/<Code>([^<]+)<\/Code>/);
      const err = new Error(
        `MinerU 上传失败（HTTP ${putRes.status}${codeMatch ? " " + codeMatch[1] : ""}）`
      );
      err.code = "ocr_network";
      err.status = 502;
      throw err;
    }
    return { batchId };
  }

  async function pollBatch({ batchId, dataId, fileName, token, apiUrl, signal } = {}) {
    const base = String(apiUrl || MineruStore.getApiUrl()).replace(/\/+$/, "");
    const tok = String(token || MineruStore.getToken()).trim();
    const data = await requestJSON("GET", `${base}/extract-results/batch/${encodeURIComponent(batchId)}`, {
      token: tok,
      signal,
    });
    const list = data && Array.isArray(data.extract_result) ? data.extract_result : [];
    const item =
      (dataId && list.find((x) => x && x.data_id === dataId)) ||
      (fileName && list.find((x) => x && x.file_name === fileName)) ||
      list[0] ||
      null;
    if (!item) {
      return { state: "pending", progress: null, fullZipUrl: "", errMsg: "" };
    }
    if (item.state === "failed") {
      const msg = String(item.err_msg || "MinerU 解析失败");
      const err = new Error(msg);
      if (/page|页/i.test(msg)) {
        err.code = "ocr_page_limit";
        err.status = 422;
      } else {
        err.code = "ocr_failed";
        err.status = 502;
      }
      throw err;
    }
    return {
      state: item.state || "pending",
      progress: item.extract_progress || null,
      fullZipUrl: item.full_zip_url || "",
      errMsg: item.err_msg || "",
    };
  }

  async function extractZipMarkdown(zipPath, destDir, tmpRoot) {
    const tmpDir = Platform.joinPath(tmpRoot, `mz_${Date.now()}_${Platform.randomString(6)}`);
    await global.IOUtils.makeDirectory(tmpDir, { ignoreExisting: true, createAncestors: true });
    const reader = global.Cc["@mozilla.org/libjar/zip-reader;1"].createInstance(
      global.Ci.nsIZipReader
    );
    try {
      reader.open(global.Zotero.File.pathToFile(zipPath));
      let chosen = null;
      let contentListEntry = null;
      const images = [];
      const entries = reader.findEntries("*");
      while (entries.hasMore()) {
        const name = entries.getNext();
        if (name.includes("__MACOSX")) continue;
        if (name === "full.md" || name.endsWith("/full.md") || name.endsWith("\\full.md")) {
          chosen = name;
          continue;
        }
        if (!contentListEntry && /_content_list\.json$/i.test(name)) {
          contentListEntry = name;
          continue;
        }
        if (!chosen && /\.md$/i.test(name)) chosen = name;
        if (/\.(png|jpe?g|webp|gif|bmp|svg|tiff?)$/i.test(name)) images.push(name);
      }
      if (!chosen && !contentListEntry) {
        throw new Error("MinerU 返回的压缩包中未找到 Markdown 或 content_list.json");
      }

      let md = "";
      if (chosen) {
        const outMd = Platform.joinPath(tmpDir, "full.md");
        reader.extract(chosen, global.Zotero.File.pathToFile(outMd));
        md = await global.IOUtils.readUTF8(outMd);
      }

      let contentList = null;
      if (contentListEntry) {
        try {
          const outCl = Platform.joinPath(tmpDir, "content_list.json");
          reader.extract(contentListEntry, global.Zotero.File.pathToFile(outCl));
          const parsed = JSON.parse(await global.IOUtils.readUTF8(outCl));
          if (Array.isArray(parsed)) contentList = parsed;
        } catch (e) {
          contentList = null;
        }
      }

      const imageUriMap = {};
      const usedNames = new Set();
      let figCount = 0;
      if (destDir && images.length) {
        const imgDir = Platform.joinPath(destDir, "images");
        await global.IOUtils.makeDirectory(imgDir, { ignoreExisting: true, createAncestors: true });
        for (const name of images) {
          const rawBase = String(name).split(/[\\/]/).pop();
          if (!rawBase) continue;
          let targetName = rawBase;
          let seq = 1;
          while (usedNames.has(targetName.toLowerCase())) {
            const dot = rawBase.lastIndexOf(".");
            targetName = dot > 0
              ? `${rawBase.slice(0, dot)}_${seq}${rawBase.slice(dot)}`
              : `${rawBase}_${seq}`;
            seq++;
          }
          usedNames.add(targetName.toLowerCase());
          const target = Platform.joinPath(imgDir, targetName);
          try {
            reader.extract(name, global.Zotero.File.pathToFile(target));
            const uri = Platform.safeFileURI(target);
            imageUriMap[rawBase] = uri;
            imageUriMap[name] = uri;
            const esc = rawBase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            md = md
              .replace(new RegExp(`!\\[([^\\]]*)\\]\\((?:images[\\\\/])?${esc}\\)`, "g"), `![$1](${uri})`)
              .replace(new RegExp(`(<img\\b[^>]*\\bsrc=["'])(?:images[\\\\/])?${esc}(["'])`, "gi"), `$1${uri}$2`);
            figCount++;
          } catch (e) {}
        }
      }
      return { markdown: md, contentList, imageUriMap, figureCount: figCount };
    } finally {
      try {
        reader.close();
      } catch (e) {}
      await global.IOUtils.remove(tmpDir, { recursive: true, ignoreAbsent: true }).catch(() => {});
    }
  }

  async function downloadZip({ url, destDir, tmpRoot, signal } = {}) {
    throwIfAborted(signal);
    await global.IOUtils.makeDirectory(tmpRoot, { ignoreExisting: true, createAncestors: true });
    const zipPath = Platform.joinPath(tmpRoot, `mineru_${Date.now()}_${Platform.randomString(6)}.zip`);
    try {
      const res = await global.Zotero.HTTP.request("GET", url, {
        responseType: "arraybuffer",
        timeout: 120000,
        successCodes: false,
        errorDelayMax: 0,
      });
      throwIfAborted(signal);
      if (res.status < 200 || res.status >= 300 || !res.response) {
        const err = new Error(`MinerU 结果下载失败（HTTP ${res.status}）`);
        err.code = "ocr_network";
        err.status = 502;
        throw err;
      }
      await global.IOUtils.write(zipPath, new Uint8Array(res.response));
      return await extractZipMarkdown(zipPath, destDir, tmpRoot);
    } finally {
      await global.IOUtils.remove(zipPath, { ignoreAbsent: true }).catch(() => {});
    }
  }

  async function testToken(token, apiUrl) {
    const tok = String(token !== undefined ? token : MineruStore.getToken()).trim();
    if (!tok) throw new Error("请先输入 MinerU API Key");
    const base = String(apiUrl || MineruStore.getApiUrl()).replace(/\/+$/, "");
    const res = await global.Zotero.HTTP.request("GET", `${base}/extract-results/batch/zam-connectivity-check`, {
      headers: { Authorization: `Bearer ${tok}` },
      timeout: 15000,
      successCodes: false,
      errorDelayMax: 0,
    });
    if (res.status === 401 || res.status === 403) {
      throw new Error(`MinerU API Key 无效或无权限（HTTP ${res.status}）`);
    }
    let data = null;
    try {
      data = JSON.parse(res.responseText);
    } catch (e) {}
    if (res.status === 200 && data && (data.code === 0 || data.code === -60012)) {
      return { ok: true, status: res.status, message: "MinerU API Key 有效，网络连通正常" };
    }
    throw new Error(`MinerU 校验异常（HTTP ${res.status}${data && data.msg ? "：" + data.msg : ""}）`);
  }

  const exported = {
    MINERU_MAX_BYTES,
    MINERU_DEADLINE_MS,
    makeAbortError,
    throwIfAborted,
    sleepWithAbort,
    fingerprint,
    sliceExactArrayBuffer,
    parseResponseError,
    requestJSON,
    submitBatch,
    pollBatch,
    extractZipMarkdown,
    downloadZip,
    testToken,
  };

  global.ZoteroAgentMineruClient = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof _globalThis !== "undefined" ? _globalThis : globalThis);
