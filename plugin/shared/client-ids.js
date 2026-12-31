/* Zotero-Agent-Zotero — Canonical Client <-> CLI ID Mapping & Pinned Order */

(function (global) {
  "use strict";

  // Canonical order shared across Zotero-Agent (MCP clients) and Agent-Zotero (CLIs)
  const CLIENT_CLI_PAIRS = [
    { clientId: "antigravity", cliId: "agy" },
    { clientId: "claude-code", cliId: "claude" },
    { clientId: "codex", cliId: "codex" },
    { clientId: "pi", cliId: "pi" },
    { clientId: "minimax-code", cliId: "minimax" },
    { clientId: "zcode", cliId: "zcode" },
    { clientId: "kimi-code", cliId: "kimi" },
    { clientId: "omp", cliId: "omp" },
    { clientId: "workbuddy", cliId: "workbuddy" },
    { clientId: "doubao-work", cliId: "doubao-work" },
    { clientId: "deepseek-harness", cliId: "dsh" },
  ];

  const TOP_CLIENT_IDS = CLIENT_CLI_PAIRS.map((p) => p.clientId);
  const TOP_CLI_IDS = CLIENT_CLI_PAIRS.map((p) => p.cliId);

  const CLIENT_TO_CLI = {};
  const CLI_TO_CLIENT = {};
  for (const p of CLIENT_CLI_PAIRS) {
    CLIENT_TO_CLI[p.clientId] = p.cliId;
    CLI_TO_CLIENT[p.cliId] = p.clientId;
  }

  const exported = {
    CLIENT_CLI_PAIRS,
    TOP_CLIENT_IDS,
    TOP_CLI_IDS,
    CLIENT_TO_CLI,
    CLI_TO_CLIENT,
  };

  global.ZoteroAgentClientIds = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof _globalThis !== "undefined" ? _globalThis : globalThis);
