#!/usr/bin/env node
// Regression tests for the 0.99.0 shared core & Phase 1-5 bug fixes.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

let passed = 0;
function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed++;
      console.log(`  ✓ ${name}`);
    });
}

console.log("Running refactor regression tests...");

// 1. plugin/shared/prefs-store.js isolates global=false (MCP) vs global=true (AZ)
await test("prefs-store isolates Zotero.Prefs global flag for MCP vs AZ", () => {
  const calls = [];
  const store = new Map();
  const ctx = {
    Zotero: {
      Prefs: {
        get(k, g) {
          calls.push(["get", k, g]);
          return store.get(`${Boolean(g)}:${k}`);
        },
        set(k, v, g) {
          calls.push(["set", k, v, g]);
          store.set(`${Boolean(g)}:${k}`, v);
        },
        registerObserver() { return Symbol("obs"); },
        unregisterObserver() {},
      },
    },
  };
  ctx._globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "plugin/shared/prefs-store.js"), "utf8"), ctx);
  ctx.ZoteroAgentPrefsStore.setMcp("enabled", false);
  ctx.ZoteroAgentPrefsStore.setAz("targetLang", "English");
  assert.equal(ctx.ZoteroAgentPrefsStore.getMcp("enabled", true), false);
  assert.equal(ctx.ZoteroAgentPrefsStore.getAz("targetLang", "简体中文"), "English");
  assert.deepEqual(calls[0], ["set", "zotero-agent-mcp.enabled", false, false]);
  assert.deepEqual(calls[1], ["set", "extensions.agent-zotero.targetLang", "English", true]);
});

// 2. plugin/shared/mineru-store.js single token source outside agent-zotero-cache
await test("mineru-store stores token under zotero-agent-mcp/ and restores once", async () => {
  const fsMap = new Map();
  const prefs = new Map();
  const ctx = {
    Zotero: {
      DataDirectory: { dir: "/data" },
      Profile: { dir: "/profile" },
      Prefs: {
        get(k, g) { return prefs.get(`${Boolean(g)}:${k}`); },
        set(k, v, g) { prefs.set(`${Boolean(g)}:${k}`, v); },
      },
      debug() {},
    },
    IOUtils: {
      async exists(p) { return fsMap.has(p); },
      async readUTF8(p) { return fsMap.get(p); },
      async writeUTF8(p, txt) { fsMap.set(p, txt); },
      async makeDirectory() {},
      async remove(p) { fsMap.delete(p); },
    },
    PathUtils: { join: (...args) => path.posix.join(...args) },
    setTimeout,
    clearTimeout,
  };
  ctx._globalThis = ctx;
  for (const rel of ["plugin/shared/platform.js", "plugin/shared/prefs-store.js", "plugin/shared/mineru-store.js"]) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), "utf8"), ctx);
  }
  const tokPath = ctx.ZoteroAgentMineruStore.tokenFilePath();
  assert.equal(tokPath, "/data/zotero-agent-mcp/mineru-token");
  fsMap.set("/profile/agent-zotero-cache/mineru-token", "legacy-key");
  const resolved = await ctx.ZoteroAgentMineruStore.restoreOnce();
  assert.equal(resolved, "legacy-key");
  assert.equal(fsMap.get(tokPath), "legacy-key");
  assert.equal(ctx.ZoteroAgentPrefsStore.getMcp("mineruToken"), "legacy-key");
  assert.equal(ctx.ZoteroAgentPrefsStore.getAz("mineruApiToken"), "legacy-key");
});

function loadScript(rels) {
  const ctx = {
    console,
    setTimeout,
    clearTimeout,
    Zotero: {},
    URL,
    TextDecoder,
    TextEncoder,
  };
  ctx._globalThis = ctx;
  for (const rel of rels) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), "utf8"), ctx, { filename: rel });
  }
  return ctx;
}

// 3. plugin/shared/mineru-client.js slices ArrayBuffer views safely
await test("mineru-client sliceExactArrayBuffer avoids leaking backing buffer", () => {
  const ctx = loadScript([
    "plugin/shared/platform.js",
    "plugin/shared/prefs-store.js",
    "plugin/shared/mineru-store.js",
    "plugin/shared/mineru-client.js",
  ]);
  const client = ctx.ZoteroAgentMineruClient;
  const backing = new Uint8Array([1, 2, 3, 4, 5, 6]);
  const view = backing.subarray(2, 5);
  const sliced = client.sliceExactArrayBuffer(view);
  assert.equal(sliced.byteLength, 3);
  assert.deepEqual([...new Uint8Array(sliced)], [3, 4, 5]);
});

// 4. plugin/shared/lang-utils.js & client-ids.js
await test("lang-utils and client-ids normalize values consistently", () => {
  const ctx = loadScript(["plugin/shared/lang-utils.js", "plugin/shared/client-ids.js"]);
  const lang = ctx.ZoteroAgentLangUtils;
  assert.equal(lang.getTranslationsFilename("简体中文"), "translations.json");
  assert.equal(lang.getTranslationsFilename("English"), "translations.en.json");
  assert.equal(lang.getGlossaryFilename("日本語"), "glossary.ja.json");
  assert.equal(lang.isChineseText("这是一段足够长的中文学术论文正文用于检测语言比例。"), true);
  assert.equal(lang.isChineseText("This is an English academic paragraph."), false);

  const ids = ctx.ZoteroAgentClientIds;
  assert.equal(ids.CLIENT_TO_CLI["claude-code"], "claude");
  assert.equal(ids.CLIENT_TO_CLI["antigravity"], "agy");
  assert.equal(ids.CLI_TO_CLIENT["dsh"], "deepseek-harness");
});

// 5. repair-rules.js publisherSupCluster is stateless (no /g flag)
await test("repair-rules publisherSupCluster regex has no global flag", () => {
  const ctx = loadScript(["plugin/agent-zotero/core/repair-rules.js"]);
  const rules = ctx.AgentZoteroRepairRules;
  const sample = "<sup>a</sup><sup>b</sup><sup>c</sup><sup>d</sup>";
  assert.equal(rules.WATERMARK_PATTERNS.publisherSupCluster.global, false);
  for (let i = 0; i < 6; i++) {
    assert.equal(rules.WATERMARK_PATTERNS.publisherSupCluster.test(sample), true);
  }
});

// 6. cache.js clearAll preserves mineru-token and _-prefixed entries
await test("cache.js clearAll preserves mineru-token and _bin/_repair-history", async () => {
  const entries = new Set([
    "/agent-zotero-cache/ABCD1234",
    "/agent-zotero-cache/mineru-token",
    "/agent-zotero-cache/_bin",
    "/agent-zotero-cache/_repair-history.jsonl",
  ]);
  const ctx = {
    Zotero: { Profile: { dir: "/" }, logError(e) { throw e; } },
    PathUtils: { join: (...args) => path.posix.join(...args) },
    IOUtils: {
      async exists(p) { return p === "/agent-zotero-cache" || entries.has(p); },
      async getChildren(p) { return p === "/agent-zotero-cache" ? [...entries] : []; },
      async remove(p) { entries.delete(p); },
      async makeDirectory() {},
    },
  };
  ctx._globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/core/cache.js"), "utf8"), ctx);
  await ctx.CLICompanionCache.clearAll();
  assert.equal(entries.has("/agent-zotero-cache/ABCD1234"), false);
  assert.equal(entries.has("/agent-zotero-cache/mineru-token"), true);
  assert.equal(entries.has("/agent-zotero-cache/_bin"), true);
  assert.equal(entries.has("/agent-zotero-cache/_repair-history.jsonl"), true);
});

// 7. exporter.js ISO timestamp comparison + LWW translation merge
await test("exporter.js compareCacheDocs parses ISO timestamps & mergeTranslationMaps supports LWW/tombstones", () => {
  const ctx = loadScript(["plugin/agent-zotero/core/exporter.js"]);
  const exp = ctx.CLICompanionExporter || ctx.AgentZoteroExporter;
  const olderDoc = { engine: "mineru", autoCleanedVersion: 2, parsedAt: "2026-12-01T00:00:00.000Z", blocks: [{ id: "b1" }, { id: "b2" }, { id: "b3" }] };
  const newerCleanDoc = { engine: "mineru", autoCleanedVersion: 2, aiCleanedAt: "2026-12-20T00:00:00.000Z", blocks: [{ id: "b1" }, { id: "b2" }] };
  assert.equal(exp.compareCacheDocs(newerCleanDoc, 0, olderDoc, 0), 1);

  const localTr = { b1: { text: "旧译", updatedAt: 100 }, b2: { text: "待删", updatedAt: 100 } };
  const cloudTr = { b1: { text: "新译", updatedAt: 200 }, b3: "补空", _tombstones: { b2: 300 } };
  const { merged, changed } = exp.mergeTranslationMaps(localTr, cloudTr);
  assert.equal(changed, true);
  assert.equal(merged.b1.text, "新译");
  assert.equal(merged.b2, undefined);
  assert.equal(merged.b3, "补空");
});

// 8. reader.js / agent.js / css regression assertions (4 themes, --ink-soft, cc-block-single, toast z-index)
await test("UI regression checks: 4 themes, --ink-soft, cc-block-single & toast z-index", () => {
  const readerJs = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/reader.js"), "utf8");
  const readerCss = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/reader.css"), "utf8");
  const agentJs = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/agent.js"), "utf8");
  const agentCss = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/agent.css"), "utf8");
  const agentHtml = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/agent.html"), "utf8");

  assert.match(readerJs, /classList\.contains\("cc-block-single"\)/);
  assert.doesNotMatch(readerJs, /classList\.contains\("blk-src-only"\)/);
  assert.match(readerJs, /theme === "sepia"/);
  assert.match(agentJs, /theme === "sepia"/);
  assert.match(agentHtml, /theme=\(black\|dark\|sepia\|light\)/);
  assert.equal((readerCss.match(/--ink-soft:/g) || []).length >= 5, true);
  assert.match(agentCss, /--turn-glass:/);
  assert.match(agentCss, /\.az-toast[\s\S]*z-index:\s*110;/);
});

// 9. zotero-agent-mcp.js nested jsonCreateEntry avoids duplicate root keys
await test("jsonCreateEntry inserts missing nested container without duplicate root key", () => {
  const src = fs.readFileSync(path.join(ROOT, "plugin/zotero-agent-mcp.js"), "utf8");
  const start = src.indexOf("function skipWs(");
  const end = src.indexOf("function isParseableJson(");
  assert.ok(start > 0 && end > start, "JSON helpers must exist in zotero-agent-mcp.js");
  const ctx = {};
  vm.runInNewContext(src.slice(start, end), ctx);
  const input = '{\n  "mcp": { "other": true }\n}';
  const out = ctx.jsonCreateEntry(input, ["mcp", "servers"], "zotero-agent", '{"command":"node"}');
  const parsed = JSON.parse(out);
  assert.equal(parsed.mcp.other, true);
  assert.equal(parsed.mcp.servers["zotero-agent"].command, "node");
  assert.equal((out.match(/"mcp"\s*:/g) || []).length, 1);
});

// 10. Systematic refactor & P0/P1 regression assertions
await test("bootstrap single-instance shared scope, btoa forwarding, and highlight-rects embedding", () => {
  const boot = fs.readFileSync(path.join(ROOT, "plugin/bootstrap.js"), "utf8");
  assert.match(boot, /const sharedScope =/);
  assert.match(boot, /btoa:/);
  assert.match(boot, /atob:/);
  assert.match(boot, /core\/highlight-rects-source\.js/);
  assert.match(boot, /core\/crop-pdf-source\.js/);
  assert.equal((boot.match(/for \(const file of SHARED_FILES\)/g) || []).length, 1);
});

await test("zotero-agent-mcp defines readMineruCache, secures fulltext/set & confirmIfCompanion, parses selftest stdout", () => {
  const src = fs.readFileSync(path.join(ROOT, "plugin/zotero-agent-mcp.js"), "utf8");
  assert.match(src, /async function readMineruCache\(/);
  assert.match(src, /\/zotero-agent-mcp\/item\/:key\/fulltext\/set",\s*scope:\s*"write"/);
  assert.match(src, /confirmIfCompanion\(ctx,\s*"确认永久删除保存的检索"/);
  assert.match(src, /confirmIfCompanion\(ctx,\s*"确认移入回收站"/);
  assert.match(src, /confirmIfCompanion\(ctx,\s*"确认删除集合"/);
  assert.doesNotMatch(src, /async function backupOnce\(/);
});

await test("bridge enforces TOOL_SET on live stdio tools/call", async () => {
  const { spawn } = await import("node:child_process");
  const callBridge = (toolSet, toolName, args = {}) =>
    new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [path.join(ROOT, "bridge/zotero-agent-mcp.mjs"), `--tools=${toolSet}`], {
        stdio: ["pipe", "pipe", "ignore"],
      });
      let buf = "";
      child.on("error", reject);
      child.stdout.on("data", (d) => {
        buf += d.toString("utf8");
        const lines = buf.split("\n");
        buf = lines.pop() || "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const msg = JSON.parse(line);
          if (msg.id === 1) {
            child.kill();
            resolve(msg);
          }
        }
      });
      child.stdin.write(
        JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: toolName, arguments: args } }) + "\n"
      );
      child.stdin.end();
    });

  const roDel = await callBridge("readonly", "zotero_delete", { target: "item", key: "ABCD1234" });
  assert.equal(roDel.result.isError, true);
  assert.match(roDel.result.content[0].text, /disabled in --tools=readonly/);

  const roAdd = await callBridge("readonly", "zotero_add_item", { title: "x" });
  assert.equal(roAdd.result.isError, true);
  assert.match(roAdd.result.content[0].text, /disabled in --tools=readonly/);

  const coreDel = await callBridge("core", "zotero_delete", { target: "item", key: "ABCD1234" });
  assert.equal(coreDel.result.isError, true);
  assert.match(coreDel.result.content[0].text, /disabled in --tools=core/);
});

await test("cli-runner, preferences, and companion critical fixes stay intact", () => {
  const runner = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/core/cli-runner.js"), "utf8");
  const prefs = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/prefs/preferences.js"), "utf8");
  const companion = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/core/companion.js"), "utf8");

  assert.match(runner, /writeStdin\(proc,\s*stdinText\)/);
  assert.doesNotMatch(runner, /writeStdin\(proc\.stdin,/);
  assert.match(runner, /function resolveBackendCommand\(/);
  assert.match(runner, /model_reasoning_effort=/);
  assert.match(runner, /environmentAppend:\s*true/);
  assert.doesNotMatch(prefs, /\bSP\(/);
  assert.ok(
    companion.indexOf("const clearPushTimer = () =>") < companion.indexOf("const isVirtual = Boolean(parent.isVirtualScope);"),
    "clearPushTimer must be hoisted above try block in askInSidebar"
  );
});

await test("exporter symmetric tombstones, object rendering, and cache meta-key skipping", () => {
  const ctx = loadScript([
    "plugin/shared/lang-utils.js",
    "plugin/agent-zotero/core/markdown.js",
    "plugin/agent-zotero/core/cache.js",
    "plugin/agent-zotero/core/exporter.js",
  ]);
  const exp = ctx.CLICompanionExporter;
  const cache = ctx.CLICompanionCache;

  // Symmetric tombstone blocks resurrection of locally deleted key
  const localTr = { _tombstones: { b1: 500 } };
  const cloudTr = { b1: { text: "old resurrection", updatedAt: 200 }, b2: { text: "keep", updatedAt: 300 } };
  const { merged } = exp.mergeTranslationMaps(localTr, cloudTr);
  assert.equal(merged.b1, undefined);
  assert.equal(merged.b2.text, "keep");

  // cache.inspectTranslationHealth ignores _tombstones
  const doc = { blocks: [{ id: "b1", type: "paragraph", text: "Hello world." }] };
  const health = cache.inspectTranslationHealth(doc, { b1: "你好世界。", _tombstones: { b99: 100 } });
  assert.equal(health.orphans, 0);

  // buildBilingualMarkdown / HTML never stringify { text, updatedAt } as [object Object]
  const item = { key: "AAAA1111", getField: () => "Title", getDisplayTitle: () => "Title" };
  const mdOut = exp.buildBilingualMarkdown(item, doc, { b1: { text: "你好世界。", updatedAt: 100 } }, []);
  const htmlOut = exp.buildBilingualHTML(item, doc, { b1: { text: "你好世界。", updatedAt: 100 } }, []);
  assert.doesNotMatch(mdOut, /\[object Object\]/);
  assert.doesNotMatch(htmlOut, /\[object Object\]/);
  assert.match(mdOut, /你好世界。/);
  assert.match(htmlOut, /你好世界。/);
});

await test("markdown.js avoids [1] JSON cards, currency math false positives, and significance-star italics", () => {
  const ctx = loadScript(["plugin/agent-zotero/core/markdown.js"]);
  const md = ctx.CLICompanionMarkdown;
  const arrHtml = md.renderMarkdown("[1]\n\n[1, 2]");
  assert.doesNotMatch(arrHtml, /cc-fold/);
  const curHtml = md.renderMarkdown("between $10 million and $20 million");
  assert.doesNotMatch(curHtml, /cc-math-inline/);
  const starHtml = md.renderMarkdown("* p < 0.05; * p < 0.01");
  assert.doesNotMatch(starHtml, /<em>/);
  const okItalic = md.renderMarkdown("this is *italic* text");
  assert.match(okItalic, /<em>italic<\/em>/);
});

await test("CSS dark-mode specificity and reader/agent UI fixes", () => {
  const readerCss = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/reader.css"), "utf8");
  const agentCss = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/agent.css"), "utf8");
  const readerJs = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/reader.js"), "utf8");
  const agentJs = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/agent.js"), "utf8");

  assert.doesNotMatch(readerCss, /:root:not\(\[data-theme="light"\]\)/);
  assert.doesNotMatch(agentCss, /:root:not\(\[data-theme="light"\]\)/);
  assert.match(readerJs, /\$\{b\.id\}::\$\{idx\}/);
  assert.doesNotMatch(readerJs, /\$\{b\.id\}_\$\{idx\}/);
  assert.match(readerJs, /const keepExistingOnFail = Boolean\(force && hadValidDoc\)/);
  assert.match(agentJs, /x\.msgCount \|\| 0/);
  assert.match(agentJs, /state\.baseThinkingOptions = payload\.thinkingOptions/);
});

await test("Chinese journal AI clean visibility, glossary extraction & manual trigger", () => {
  const companion = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/core/companion.js"), "utf8");
  const readerJs = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/reader.js"), "utf8");
  const readerHtml = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/reader.html"), "utf8");

  assert.match(companion, /emitToTab\(itemKey,\s*"clean-state",\s*\{\s*cleaning:\s*true\s*\}\)/);
  assert.match(companion, /batchBlocksForAiClean\(doc\.blocks,\s*6000\)/);
  assert.match(companion, /Math\.min\(20,\s*concurrency\)/);
  assert.match(companion, /AI 精校完成（版面良好，无需修改）/);
  assert.match(companion, /else\s*\{\s*failedBatches\+\+;\s*\}/);
  assert.match(companion, /if \(prefs\.translateGlossaryFirst\)/);
  assert.match(readerHtml, /id="mi-ai-clean"/);
  assert.match(readerJs, /if \(type === "clean-state"\)/);
  assert.match(readerJs, /state\.cleanStateEventSeen/);
  assert.match(readerJs, /!latest\.cleaning && state\.cleaning/);
  assert.match(readerJs, /if \(!state\.translating && !state\.cleaning\) clearProgressBar\(\)/);
  assert.match(readerJs, /\$\("mi-ai-clean"\)\?\.addEventListener\("click"/);
});

await test("chunker.extractGlossary runs concurrently for long docs, merges duplicates, and preserves Chinese note-only terms", async () => {
  const ctx = loadScript([
    "plugin/shared/lang-utils.js",
    "plugin/agent-zotero/core/constants.js",
    "plugin/agent-zotero/core/chunker.js",
  ]);
  const chunker = ctx.CLICompanionChunker;
  const blocks = [
    { id: "b1", type: "paragraph", text: "行政检查与行政约谈是平台规制中的核心制度工具。".repeat(200) },
    { id: "b2", type: "paragraph", text: "间断时间序列分析用于评估政策干预的短期与长期效应。".repeat(200) },
    { id: "b3", type: "paragraph", text: "多重制度逻辑塑造了协同治理与情绪反应的变化。".repeat(200) },
  ];
  let calls = 0;
  const progressEvents = [];
  const runner = {
    async run() {
      const idx = ++calls;
      if (idx === 1) {
        return { text: JSON.stringify([{ term: "行政约谈", translation: "", note: "短定义" }]) };
      }
      return {
        text: JSON.stringify([
          { term: "行政约谈", translation: "administrative interview", note: "规制者通过约谈促成平台合规的柔性工具" },
          { term: "化零为整", translation: "", note: "将分散零工纳入统一治理框架的机制" },
        ]),
      };
    },
  };
  const out = await chunker.extractGlossary({
    blocks,
    runner,
    prefs: { targetLang: "简体中文", repairConcurrency: 10 },
    onProgress: (p) => progressEvents.push(p),
  });
  assert.ok(calls >= 2, `Expected concurrent multi-chunk glossary calls, got ${calls}`);
  assert.ok(progressEvents.length >= 3);
  const yt = out.find((g) => g.term === "行政约谈");
  assert.ok(yt);
  assert.equal(yt.translation, "administrative interview");
  assert.equal(yt.note, "规制者通过约谈促成平台合规的柔性工具");
  const zhOnly = out.find((g) => g.term === "化零为整");
  assert.ok(zhOnly, "Chinese concept with empty translation and non-empty note must be preserved");
});

await test("cleanupCliSessions removes matching zcode/dsh/magpie records and protects non-matching & usage.jsonl", async () => {
  const os = await import("node:os");
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "az-cleanup-test-"));
  try {
    const mkFile = (rel, content = "{}") => {
      const full = path.join(tmpHome, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, "utf8");
      return full;
    };

    // zcode
    const zMatch = mkFile(".zcode/cli/agents/sess_target123/meta.json");
    const zRollout = mkFile(".zcode/cli/rollout/model-io-sess_target123.jsonl");
    const zKeep = mkFile(".zcode/cli/agents/sess_keep456/meta.json");

    // dsh
    const dMatch = mkFile(".dsh/storages/session_projcache/sessions/dsh-target-uuid.json");
    const dKeep = mkFile(".dsh/storages/session_projcache/sessions/dsh-keep-uuid.json");
    const dRawMatch = mkFile(".dsh/sessions/--tmp-agent-zotero-cache-_tmp--/dsh-target-uuid/session.v4.jsonl.zstd");
    const dRawUser = mkFile(".dsh/sessions/--C-paper--/dsh-target-uuid/session.v4.jsonl.zstd");

    // magpie gateway-conversations + usage.jsonl
    const mMatch = mkFile(
      ".config/magpie/gateway-conversations/2026-12-31/hash-match/turns.jsonl",
      JSON.stringify({ agent: "claude", session: "magpie-target-sid" }) + "\n",
    );
    const mKeep = mkFile(
      ".config/magpie/gateway-conversations/2026-12-31/hash-keep/turns.jsonl",
      JSON.stringify({ agent: "claude", session: "magpie-keep-sid" }) + "\n",
    );
    const usageFile = mkFile(".config/magpie/usage.jsonl", '{"session":"magpie-target-sid"}\n');

    const runnerCode = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/core/cli-runner.js"), "utf8");
    const envMap = { HOME: tmpHome, PATH: process.env.PATH || "" };
    const rCtx = {
      console,
      setTimeout,
      clearTimeout,
      AbortController,
      TextDecoder,
      TextEncoder,
      URL,
      process: { env: envMap },
      Services: {
        env: { get: (k) => envMap[k] || "", exists: (k) => k in envMap },
        appinfo: { OS: "Darwin" },
      },
      PathUtils: { join: (...a) => path.join(...a) },
      IOUtils: {
        exists: async (p) => fs.existsSync(p),
        readUTF8: async (p) => fs.readFileSync(p, "utf8"),
        getChildren: async (p) => fs.readdirSync(p).map((x) => path.join(p, x)),
        stat: async (p) => ({ type: fs.statSync(p).isDirectory() ? "directory" : "regular" }),
        remove: async (p, opts) => {
          fs.rmSync(p, { recursive: Boolean(opts && opts.recursive), force: true });
        },
      },
      Zotero: { isWin: false, isMac: true },
      CLICompanionConstants: { CLI_PRESETS: {} },
    };
    vm.runInNewContext(runnerCode, rCtx, { filename: "cli-runner.js" });

    const res = await rCtx.CLICompanionRunner.cleanupCliSessions([
      { backend: "zcode", sessionId: "target123" },
      { backend: "dsh", sessionId: "dsh-target-uuid" },
      { backend: "claude", sessionId: "magpie-target-sid" },
      { backend: "zcode", sessionId: "../evil" },
      { backend: "claude", sessionId: "a/b/c" },
    ]);
    assert.ok(res.removed >= 4, `Expected >=4 removed, got ${res.removed}`);
    assert.equal(fs.existsSync(path.dirname(zMatch)), false);
    assert.equal(fs.existsSync(zRollout), false);
    assert.equal(fs.existsSync(zKeep), true);
    assert.equal(fs.existsSync(dMatch), false);
    assert.equal(fs.existsSync(dKeep), true);
    assert.equal(fs.existsSync(path.dirname(dRawMatch)), false);
    assert.equal(fs.existsSync(dRawUser), true, "user DSH workspace session must never be touched");
    assert.equal(fs.existsSync(path.dirname(mMatch)), false);
    assert.equal(fs.existsSync(mKeep), true);
    assert.equal(fs.existsSync(usageFile), true, "usage.jsonl must never be touched");

    // Verify chunker.extractGlossary and chunker.translateBlock emit onSessionCreated
    const chunkerCode = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/core/chunker.js"), "utf8");
    const cCtx = { console, setTimeout, clearTimeout };
    vm.runInNewContext(chunkerCode, cCtx, { filename: "chunker.js" });
    const seen = [];
    const mockRunner = {
      run: async () => ({ text: '[{"term":"T","translation":"译","note":""}]', backend: "claude", sessionId: "sid-glossary-1" }),
    };
    await cCtx.CLICompanionChunker.extractGlossary({
      blocks: [{ id: "b1", type: "paragraph", text: "Academic text for glossary test." }],
      runner: mockRunner,
      prefs: { targetLang: "简体中文" },
      onSessionCreated: (b, sid) => seen.push([b, sid]),
    });
    const trRunner = {
      run: async () => ({ text: "<<<BLOCK:b1>>>\n译文", backend: "claude", sessionId: "sid-block-2" }),
    };
    await cCtx.CLICompanionChunker.translateBlock({
      block: { id: "b1", type: "paragraph", text: "Hello world." },
      glossary: [],
      runner: trRunner,
      prefs: { targetLang: "简体中文" },
      onSessionCreated: (b, sid) => seen.push([b, sid]),
    });
    assert.deepEqual(seen, [["claude", "sid-glossary-1"], ["claude", "sid-block-2"]]);

    // Verify companion.js wiring
    const compJs = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/core/companion.js"), "utf8");
    assert.ok(compJs.includes("recordRepairSession"), "repairCorruptedTranslations must track sessions");
    assert.ok(compJs.includes("cleanupSession: false"), "askInSidebar must keep cleanupSession: false");
    assert.ok(compJs.includes("cleanupSession: true"), "one-shot calls must pass cleanupSession: true");
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});

console.log(`\nALL ${passed} refactor regression tests passed!`);
