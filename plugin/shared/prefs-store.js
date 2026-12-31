/* Zotero-Agent-Zotero — Shared Preferences Branch Wrapper
 * Eliminates cross-branch `global` flag bugs between:
 *   - Zotero-Agent: extensions.zotero.zotero-agent-mcp.*  (Zotero.Prefs global=false)
 *   - Agent-Zotero: extensions.agent-zotero.*             (Zotero.Prefs global=true)
 */

(function (global) {
  "use strict";

  const MCP_PREF_PREFIX = "zotero-agent-mcp.";
  const AZ_PREF_PREFIX = "extensions.agent-zotero.";

  function getMcp(key, fallback) {
    try {
      const val = global.Zotero.Prefs.get(MCP_PREF_PREFIX + key, false);
      return val === undefined || val === null ? fallback : val;
    } catch (e) {
      return fallback;
    }
  }

  function setMcp(key, value) {
    global.Zotero.Prefs.set(MCP_PREF_PREFIX + key, value, false);
  }

  function getAz(key, fallback) {
    try {
      const val = global.Zotero.Prefs.get(AZ_PREF_PREFIX + key, true);
      return val === undefined || val === null ? fallback : val;
    } catch (e) {
      return fallback;
    }
  }

  function setAz(key, value) {
    global.Zotero.Prefs.set(AZ_PREF_PREFIX + key, value, true);
  }

  function observeMcp(key, callback) {
    try {
      const symbol = global.Zotero.Prefs.registerObserver(MCP_PREF_PREFIX + key, callback, false);
      return () => {
        try {
          global.Zotero.Prefs.unregisterObserver(symbol);
        } catch (e) {}
      };
    } catch (e) {
      return () => {};
    }
  }

  function observeAz(key, callback) {
    try {
      const symbol = global.Zotero.Prefs.registerObserver(AZ_PREF_PREFIX + key, callback, true);
      return () => {
        try {
          global.Zotero.Prefs.unregisterObserver(symbol);
        } catch (e) {}
      };
    } catch (e) {
      return () => {};
    }
  }

  const exported = {
    MCP_PREF_PREFIX,
    AZ_PREF_PREFIX,
    getMcp,
    setMcp,
    getAz,
    setAz,
    observeMcp,
    observeAz,
  };

  global.ZoteroAgentPrefsStore = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof _globalThis !== "undefined" ? _globalThis : globalThis);
