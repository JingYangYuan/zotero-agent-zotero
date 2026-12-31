/* Zotero-Agent-Zotero — Single Source of Truth for MinerU Token & Options
 * Token file is stored strictly outside `agent-zotero-cache/` so Cache.clearAll()
 * never wipes it:
 *   <Zotero.DataDirectory.dir>/zotero-agent-mcp/mineru-token
 * All writes are serialized and debounced for interactive input events.
 */

(function (global) {
  "use strict";

  const PrefsStore =
    global.ZoteroAgentPrefsStore ||
    (typeof require !== "undefined" ? require("./prefs-store.js") : null);
  const Platform =
    global.ZoteroAgentPlatform ||
    (typeof require !== "undefined" ? require("./platform.js") : null);

  const MINERU_BASE_DEFAULT = "https://mineru.net/api/v4";
  const OPTION_DEFAULTS = {
    mineruModelVersion: "vlm",
    mineruLanguage: "ch",
    mineruIsOcr: true,
    mineruApiUrl: MINERU_BASE_DEFAULT,
  };
  const OPTION_KEYS = Object.keys(OPTION_DEFAULTS);

  let _restorePromise = null;
  let _writeQueue = Promise.resolve();
  let _debounceTimer = null;

  function dataRootDir() {
    try {
      if (global.Zotero && global.Zotero.DataDirectory && global.Zotero.DataDirectory.dir) {
        return Platform.joinPath(global.Zotero.DataDirectory.dir, "zotero-agent-mcp");
      }
    } catch (e) {}
    return "";
  }

  function tokenFilePath() {
    const root = dataRootDir();
    return root ? Platform.joinPath(root, "mineru-token") : "";
  }

  function legacyAzTokenFilePath() {
    try {
      if (global.Zotero && global.Zotero.Profile && global.Zotero.Profile.dir) {
        return Platform.joinPath(global.Zotero.Profile.dir, "agent-zotero-cache", "mineru-token");
      }
    } catch (e) {}
    return "";
  }

  function getToken() {
    const mcp = String(PrefsStore.getMcp("mineruToken", "") || "").trim();
    if (mcp) return mcp;
    return String(PrefsStore.getAz("mineruApiToken", "") || "").trim();
  }

  function getOption(key) {
    if (!Object.prototype.hasOwnProperty.call(OPTION_DEFAULTS, key)) return undefined;
    const def = OPTION_DEFAULTS[key];
    const mcp = PrefsStore.getMcp(key, undefined);
    if (mcp !== undefined && mcp !== null && mcp !== "") return mcp;
    const az = PrefsStore.getAz(key, undefined);
    if (az !== undefined && az !== null && az !== "") return az;
    return def;
  }

  function setOption(key, value) {
    if (!Object.prototype.hasOwnProperty.call(OPTION_DEFAULTS, key)) return false;
    PrefsStore.setMcp(key, value);
    PrefsStore.setAz(key, value);
    return true;
  }

  function getApiUrl() {
    const raw = String(getOption("mineruApiUrl") || "").trim();
    return (raw || MINERU_BASE_DEFAULT).replace(/\/+$/, "");
  }

  function getAllOptions() {
    return {
      apiUrl: getApiUrl(),
      token: getToken(),
      modelVersion: String(getOption("mineruModelVersion") || "vlm"),
      language: String(getOption("mineruLanguage") || "ch"),
      isOcr: getOption("mineruIsOcr") !== false,
    };
  }

  function enqueueFileWrite(tok) {
    _writeQueue = _writeQueue
      .then(async () => {
        const f = tokenFilePath();
        if (!f || !global.IOUtils) return;
        const dir = dataRootDir();
        if (dir) {
          await global.IOUtils.makeDirectory(dir, { ignoreExisting: true, createAncestors: true });
        }
        if (tok) {
          await Platform.atomicWriteUTF8(f, tok);
        } else {
          await global.IOUtils.remove(f, { ignoreAbsent: true });
        }
      })
      .catch((e) => {
        try {
          global.Zotero.debug("[MineruStore] token write failed: " + e);
        } catch (_) {}
      });
    return _writeQueue;
  }

  async function saveToken(value) {
    if (_debounceTimer) {
      try {
        clearTimeout(_debounceTimer);
      } catch (e) {}
      _debounceTimer = null;
    }
    const tok = String(value || "").trim();
    PrefsStore.setMcp("mineruToken", tok);
    PrefsStore.setAz("mineruApiToken", tok);
    await enqueueFileWrite(tok);
    return tok;
  }

  function scheduleSaveToken(value, delayMs = 300) {
    const tok = String(value || "").trim();
    PrefsStore.setMcp("mineruToken", tok);
    PrefsStore.setAz("mineruApiToken", tok);
    if (_debounceTimer) {
      try {
        clearTimeout(_debounceTimer);
      } catch (e) {}
    }
    const setT = typeof setTimeout === "function" ? setTimeout : null;
    if (!setT) return enqueueFileWrite(tok);
    return new Promise((resolve) => {
      _debounceTimer = setT(() => {
        _debounceTimer = null;
        enqueueFileWrite(tok).then(() => resolve(tok));
      }, delayMs);
    });
  }

  async function restoreOnce() {
    if (_restorePromise) return _restorePromise;
    _restorePromise = (async () => {
      let fileTok = "";
      let legacyTok = "";
      const f = tokenFilePath();
      const lf = legacyAzTokenFilePath();
      try {
        if (f && global.IOUtils && (await global.IOUtils.exists(f))) {
          fileTok = String(await global.IOUtils.readUTF8(f) || "").trim();
        }
      } catch (e) {}
      try {
        if (lf && global.IOUtils && (await global.IOUtils.exists(lf))) {
          legacyTok = String(await global.IOUtils.readUTF8(lf) || "").trim();
        }
      } catch (e) {}

      const mcpCur = String(PrefsStore.getMcp("mineruToken", "") || "").trim();
      const azCur = String(PrefsStore.getAz("mineruApiToken", "") || "").trim();
      const resolved = fileTok || mcpCur || azCur || legacyTok;

      if (resolved) {
        if (mcpCur !== resolved) PrefsStore.setMcp("mineruToken", resolved);
        if (azCur !== resolved) PrefsStore.setAz("mineruApiToken", resolved);
        if (fileTok !== resolved) await enqueueFileWrite(resolved);
      }

      // Mirror options deterministically (MCP branch wins when explicitly set, else AZ branch)
      for (const k of OPTION_KEYS) {
        const mcpVal = PrefsStore.getMcp(k, undefined);
        const azVal = PrefsStore.getAz(k, undefined);
        if (mcpVal !== undefined && mcpVal !== null && mcpVal !== "") {
          if (azVal !== mcpVal) PrefsStore.setAz(k, mcpVal);
        } else if (azVal !== undefined && azVal !== null && azVal !== "") {
          PrefsStore.setMcp(k, azVal);
        } else {
          PrefsStore.setMcp(k, OPTION_DEFAULTS[k]);
          PrefsStore.setAz(k, OPTION_DEFAULTS[k]);
        }
      }
      return resolved;
    })();
    return _restorePromise;
  }

  function resetRestoreStateForTest() {
    _restorePromise = null;
  }

  const exported = {
    MINERU_BASE_DEFAULT,
    OPTION_DEFAULTS,
    OPTION_KEYS,
    dataRootDir,
    tokenFilePath,
    legacyAzTokenFilePath,
    getToken,
    getOption,
    setOption,
    getApiUrl,
    getAllOptions,
    saveToken,
    scheduleSaveToken,
    restoreOnce,
    resetRestoreStateForTest,
  };

  global.ZoteroAgentMineruStore = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof _globalThis !== "undefined" ? _globalThis : globalThis);
