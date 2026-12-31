/* Agent-Zotero — Preferences Pane (mirrors Zotero-Agent's exact lifecycle & XUL layout)
 *
 * Uses MutationObserver (start()) because Zotero 11 injects preference pane
 * scripts before the pane DOM exists and does NOT re-fire DOMContentLoaded or
 * inline onload handlers on dynamically added XUL fragments.
 */
(function () {
  if (window.__agentZoteroPrefsLoaded) return;
  window.__agentZoteroPrefsLoaded = true;

  const XUL = "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul";
  const HTML = "http://www.w3.org/1999/xhtml";
  const PREFIX = "extensions.agent-zotero.";

  const $ = (id) => window.document.getElementById(id);
  const api = () => (typeof Zotero !== "undefined" ? Zotero.AgentZotero : null);
  const P = (k) => {
    try {
      return Zotero.Prefs.get(PREFIX + k, true);
    } catch (e) {
      return undefined;
    }
  };
  const S = (k, v) => {
    try {
      Zotero.Prefs.set(PREFIX + k, v, true);
    } catch (e) {}
  };

  const STRINGS = {
    "zh-CN": {
      service: "服务", enableService: "启用服务", autosaveItem: "自动同步缓存附件 (JSON)",
      fulltextSection: "全文解析", mineruPlaceholder: "必填：用于 MinerU 云端解析",
      show: "显示", hide: "隐藏", test: "测试",
      parserEngine: "解析引擎", extractImages: "提取图片", syncImages: "同步图片", mineruOcr: "强制 OCR",
      mineruModel: "MinerU 模型", mineruLang: "文档语言",
      autoClean: "自动净化与精校",
      agentSection: "Agent 伴读", detecting: "检测中…", detect: "检测", testConn: "连接测试",
      customTitle: "自定义命令",
      customDesc: "支持 {{prompt}} / {{model}}，留空则用 stdin",
      useDefault: "设为默认",
      readingSection: "阅读与联动", defaultView: "默认视图", libScope: "检索范围",
      targetLang: "目标语言", autoTranslate: "默认翻译", glossaryFirst: "自动提取术语表", includeCtx: "附带正文上下文",
      advanced: "高级", advDesc: "语言 · 提示词 · 缓存",
      expand: "展开", collapse: "收起", uiLang: "界面语言",
      trPrompt: "翻译 Prompt", exPrompt: "伴读 Prompt", sumPrompt: "全文导读 Prompt",
      qpPrompt: "快捷指令 Prompt", qpReset: "恢复此条默认",
      openDir: "打开目录", clearCache: "清理缓存", resetAll: "恢复默认",
      running: "运行中", stopped: "已停用", notReady: "未就绪",
      cacheInfo: "已缓存文献：{count} 篇 · {dir}",
      trHealthChecking: "正在扫描译文…",
      trHealthRepair: "一键修复",
      repairConcurrency: "并发",
      trHealthStop: "停止修复",
      trHealthRepairing: "正在修复译文 {done}/{total} 篇…",
      trHealthRepairingBlocks: "正在修复译文 {done}/{total} 篇（{bdone}/{btotal} 块）…",
      trHealthEmpty: "暂无已缓存译文",
      trHealthOk: "译文检查正常（共 {scanned} 篇，未发现损坏）",
      trHealthBad: "检测到 {count} 篇译文存在损坏或截断",
      trHealthToastOk: "扫描完成：未发现损坏的译文",
      trHealthRepairDone: "修复完成：已修复 {repaired} 篇",
      trHealthRepairPartial: "修复完成：{repaired} 篇已修复，{failed} 篇失败",
      targetLangSynced: "已切换目标语言为 {lang}（默认提示词已同步适配）",
      uiLangSynced: "已切换界面语言（默认提示词已同步）",
    },
    "zh-TW": {
      service: "服務", enableService: "啟用服務", autosaveItem: "自動同步快取附件 (JSON)",
      fulltextSection: "全文解析", mineruPlaceholder: "必填：用於 MinerU 雲端解析",
      show: "顯示", hide: "隱藏", test: "測試",
      parserEngine: "解析引擎", extractImages: "擷取圖片", syncImages: "同步圖片", mineruOcr: "強制 OCR",
      mineruModel: "MinerU 模型", mineruLang: "文件語言",
      autoClean: "自動淨化與精校",
      agentSection: "Agent 伴讀", detecting: "偵測中…", detect: "偵測", testConn: "連線測試",
      customTitle: "自訂指令",
      customDesc: "支援 {{prompt}} / {{model}}，留空則用 stdin",
      useDefault: "設為預設",
      readingSection: "閱讀與聯動", defaultView: "預設檢視", libScope: "檢索範圍",
      targetLang: "目標語言", autoTranslate: "預設翻譯", glossaryFirst: "自動擷取術語表", includeCtx: "附帶正文上下文",
      advanced: "進階", advDesc: "語言 · 提示詞 · 快取",
      expand: "展開", collapse: "收起", uiLang: "介面語言",
      trPrompt: "翻譯 Prompt", exPrompt: "伴讀 Prompt", sumPrompt: "全文導讀 Prompt",
      qpPrompt: "快捷指令 Prompt", qpReset: "恢復此條預設",
      openDir: "開啟目錄", clearCache: "清理快取", resetAll: "恢復預設",
      running: "執行中", stopped: "已停用", notReady: "未就緒",
      cacheInfo: "已快取文獻：{count} 篇 · {dir}",
      trHealthChecking: "正在掃描譯文…",
      trHealthRepair: "一鍵修復",
      repairConcurrency: "併發",
      trHealthStop: "停止修復",
      trHealthRepairing: "正在修復譯文 {done}/{total} 篇…",
      trHealthRepairingBlocks: "正在修復譯文 {done}/{total} 篇（{bdone}/{btotal} 塊）…",
      trHealthEmpty: "暫無已快取譯文",
      trHealthOk: "譯文檢查正常（共 {scanned} 篇，未發現損壞）",
      trHealthBad: "偵測到 {count} 篇譯文存在損壞或截斷",
      trHealthToastOk: "掃描完成：未發現損壞的譯文",
      trHealthRepairDone: "修復完成：已修復 {repaired} 篇",
      trHealthRepairPartial: "修復完成：{repaired} 篇已修復，{failed} 篇失敗",
      targetLangSynced: "已切換目標語言為 {lang}（預設提示詞已同步適配）",
      uiLangSynced: "已切換介面語言（預設提示詞已同步）",
    },
    en: {
      service: "Service", enableService: "Enable service", autosaveItem: "Auto-sync cache attachment (JSON)",
      fulltextSection: "Full-text parsing", mineruPlaceholder: "Required for MinerU cloud parsing",
      show: "Show", hide: "Hide", test: "Test",
      parserEngine: "Parser", extractImages: "Extract images", syncImages: "Sync images", mineruOcr: "Force OCR",
      mineruModel: "MinerU model", mineruLang: "Document language",
      autoClean: "Auto-clean & proofread",
      agentSection: "Agent companion", detecting: "Detecting…", detect: "Detect", testConn: "Test",
      customTitle: "Custom command",
      customDesc: "Supports {{prompt}} / {{model}}, or stdin when omitted",
      useDefault: "Use default",
      readingSection: "Reading & sync", defaultView: "Default view", libScope: "Scope",
      targetLang: "Target language", autoTranslate: "Auto-translate", glossaryFirst: "Auto-extract glossary", includeCtx: "Attach full text",
      advanced: "Advanced", advDesc: "Language · Prompts · Cache",
      expand: "Expand", collapse: "Collapse", uiLang: "Language",
      trPrompt: "Translation Prompt", exPrompt: "Companion Prompt", sumPrompt: "Summary Prompt",
      qpPrompt: "Quick Prompt", qpReset: "Reset prompt",
      openDir: "Open folder", clearCache: "Clear cache", resetAll: "Reset defaults",
      running: "Running", stopped: "Disabled", notReady: "Not ready",
      cacheInfo: "Cached papers: {count} · {dir}",
      trHealthChecking: "Scanning translations…",
      trHealthRepair: "Repair",
      repairConcurrency: "Concurrency",
      trHealthStop: "Stop",
      trHealthRepairing: "Repairing translations {done}/{total}…",
      trHealthRepairingBlocks: "Repairing translations {done}/{total} ({bdone}/{btotal} blocks)…",
      trHealthEmpty: "No cached translations",
      trHealthOk: "Translations healthy ({scanned} checked, 0 corrupted)",
      trHealthBad: "{count} translated paper(s) appear corrupted or truncated",
      trHealthToastOk: "Scan complete: no corrupted translations found",
      trHealthRepairDone: "Repair complete: {repaired} paper(s) fixed",
      trHealthRepairPartial: "Repair complete: {repaired} fixed, {failed} failed",
      targetLangSynced: "Target language switched to {lang} (default prompts synced)",
      uiLangSynced: "Language updated (default prompts synced)",
    },
    ja: {
      service: "サービス", enableService: "サービスを有効化", autosaveItem: "キャッシュ添付を自動同期 (JSON)",
      fulltextSection: "全文解析", mineruPlaceholder: "必須：MinerU クラウド解析用",
      show: "表示", hide: "隠す", test: "テスト",
      parserEngine: "エンジン", extractImages: "画像抽出", syncImages: "画像同期", mineruOcr: "強制 OCR",
      mineruModel: "MinerU モデル", mineruLang: "文書言語",
      autoClean: "自動クリーン・校正",
      agentSection: "Agent 伴読", detecting: "検出中…", detect: "検出", testConn: "接続テスト",
      customTitle: "カスタムコマンド",
      customDesc: "{{prompt}} / {{model}} 対応（省略時は stdin）",
      useDefault: "既定にする",
      readingSection: "閲覧と連携", defaultView: "表示モード", libScope: "検索範囲",
      targetLang: "翻訳先言語", autoTranslate: "自動翻訳", glossaryFirst: "用語集を自動抽出", includeCtx: "本文を自動添付",
      advanced: "詳細", advDesc: "言語 · プロンプト · キャッシュ",
      expand: "展開", collapse: "折りたたむ", uiLang: "表示言語",
      trPrompt: "翻訳プロンプト", exPrompt: "伴読プロンプト", sumPrompt: "要約プロンプト",
      qpPrompt: "クイックプロンプト", qpReset: "初期値に戻す",
      openDir: "フォルダを開く", clearCache: "キャッシュ削除", resetAll: "デフォルトに戻す",
      running: "実行中", stopped: "停止中", notReady: "未準備",
      cacheInfo: "キャッシュ済み論文：{count} 件 · {dir}",
      trHealthChecking: "翻訳をスキャン中…",
      trHealthRepair: "一括修復",
      repairConcurrency: "並列",
      trHealthStop: "停止",
      trHealthRepairing: "翻訳を修復中 {done}/{total} 件…",
      trHealthRepairingBlocks: "翻訳を修復中 {done}/{total} 件（{bdone}/{btotal} ブロック）…",
      trHealthEmpty: "キャッシュ済み翻訳はありません",
      trHealthOk: "翻訳は正常です（{scanned} 件確認、破損なし）",
      trHealthBad: "{count} 件の翻訳に破損または欠落が見つかりました",
      trHealthToastOk: "スキャン完了：破損した翻訳はありません",
      trHealthRepairDone: "修復完了：{repaired} 件を修復しました",
      trHealthRepairPartial: "修復完了：{repaired} 件成功、{failed} 件失敗",
      targetLangSynced: "翻訳先言語を {lang} に切り替えました（デフォルトプロンプトを同期済み）",
      uiLangSynced: "言語を切り替えました（デフォルトプロンプトを同期済み）",
    },
  };

  const state = {
    lang: "zh-CN",
    initialized: false,
    armedAt: 0,
    detected: {},
    desktopApps: {},
    bindings: {},
    showMore: false,
    toastTimer: null,
    lastTrHealth: null,
    repairingTr: false,
    scanningTrHealth: false,
    trHealthTimer: null,
    quickPrompts: [],
    defaultPrompts: { summaryPrompt: "", quickPrompts: [] },
  };

  function t(key, vars) {
    let table = STRINGS[state.lang] || STRINGS["zh-CN"];
    let s = table[key];
    if (s === undefined) s = STRINGS["zh-CN"][key];
    if (s === undefined) s = key;
    if (vars) {
      for (let [k, v] of Object.entries(vars)) s = s.split("{" + k + "}").join(String(v));
    }
    return s;
  }

  function detectLang() {
    let saved = P("uiLang");
    if (saved && STRINGS[saved]) return saved;
    try {
      let mcpSaved = Zotero.Prefs.get("zotero-agent-mcp.uiLang");
      if (mcpSaved && STRINGS[mcpSaved]) return mcpSaved;
    } catch (e) {}
    let loc = "";
    try {
      loc = String(Zotero.locale || "").toLowerCase();
    } catch (e) {}
    if (!loc) return "zh-CN";
    if (loc.includes("zh")) {
      return loc.includes("tw") || loc.includes("hk") || loc.includes("hant") ? "zh-TW" : "zh-CN";
    }
    if (loc.includes("ja")) return "ja";
    return "en";
  }

  function applyI18n() {
    let root = $("agent-zotero-prefs");
    if (!root) return;
    for (let elNode of root.querySelectorAll("[data-i18n]")) {
      let val = t(elNode.getAttribute("data-i18n"));
      if (elNode.hasAttribute("label")) elNode.setAttribute("label", val);
      else if (elNode.hasAttribute("value")) elNode.setAttribute("value", val);
      else elNode.textContent = val;
    }
    for (let elNode of root.querySelectorAll("[data-i18n-ph]")) {
      elNode.setAttribute("placeholder", t(elNode.getAttribute("data-i18n-ph")));
    }
  }

  function refreshToggleLabels() {
    let mineru = $("az-mineru-token");
    let mt = $("az-mineru-toggle");
    if (mt) mt.setAttribute("label", mineru && mineru.getAttribute("type") === "text" ? t("hide") : t("show"));
    let adv = $("az-advanced");
    let ab = $("az-adv-toggle");
    if (ab) ab.setAttribute("label", adv && !adv.hasAttribute("hidden") ? t("collapse") : t("expand"));
  }

  function refreshPromptFields(langOverride) {
    let h = api();
    let curTarget = langOverride || String(P("targetLang") || "简体中文");
    if ($("az-target-lang")) $("az-target-lang").value = curTarget;
    let defs = h && typeof h.getDefaultPrompts === "function" ? h.getDefaultPrompts(curTarget) : null;
    if ($("az-tr-sys")) $("az-tr-sys").value = String(P("translateSystemPrompt") || (defs && defs.translateSystemPrompt) || "");
    if ($("az-ex-sys")) $("az-ex-sys").value = String(P("explainSystemPrompt") || (defs && defs.explainSystemPrompt) || "");
    if ($("az-sum-prompt")) $("az-sum-prompt").value = String(P("summaryPrompt") || (defs && defs.summaryPrompt) || "");
    renderQuickPromptEditor();
  }

  function bindLang() {
    let ml = $("az-ui-lang");
    if (!ml) return;
    ml.value = state.lang;
    ml.addEventListener("command", () => {
      let v = ml.value;
      if (!STRINGS[v]) return;
      state.lang = v;
      let h = api();
      if (h && typeof h.setPref === "function") h.setPref("uiLang", v);
      else S("uiLang", v);
      try {
        Zotero.Prefs.set("zotero-agent-mcp.uiLang", v);
      } catch (e) {}
      applyI18n();
      refreshToggleLabels();
      refreshPromptFields();
      refreshStatus();
      renderCLIList();
      if (state.lastTrHealth) renderTranslationHealth(state.lastTrHealth);
      if ($("az-advanced") && !$("az-advanced").hasAttribute("hidden")) refreshAdvancedInfo();
      toast(t("uiLangSynced"));
    });
  }

  function el(ns, tag, attrs, text) {
    let node = window.document.createElementNS(ns, tag);
    if (attrs) {
      for (let [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null) continue;
        if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, String(v));
      }
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function toast(msg) {
    let node = $("az-toast");
    if (!node) return;
    node.textContent = msg;
    node.classList.add("show");
    if (state.toastTimer) clearTimeout(state.toastTimer);
    let ms = msg && msg.length > 24 ? 4000 : 1800;
    state.toastTimer = setTimeout(() => node.classList.remove("show"), ms);
  }

  function showResult(text, detail = "") {
    let out = $("az-test-result");
    if (out) out.textContent = text || "";
    let pre = $("az-test-detail");
    if (!pre) return;
    if (!detail) {
      pre.setAttribute("hidden", "hidden");
      pre.textContent = "";
      return;
    }
    pre.removeAttribute("hidden");
    pre.textContent = detail;
  }

  function setBusy(btn, busy) {
    if (!btn) return;
    btn.disabled = !!busy;
  }

  function bindCheck(id, key, cb) {
    let node = $(id);
    if (!node) return;
    let cur = P(key);
    if (cur === undefined) {
      cur = api()?.getPrefs?.()?.[key];
    }
    node.checked = cur === undefined ? false : !!cur;
    node.addEventListener("command", () => {
      S(key, !!node.checked);
      if (cb) cb();
    });
  }

  function bindInput(id, key, numeric = false) {
    let node = $(id);
    if (!node) return;
    let cur = P(key);
    node.value = cur === undefined || cur === null ? "" : String(cur);
    let save = () => {
      if (numeric) {
        let n = parseInt(node.value, 10);
        S(key, isNaN(n) ? 0 : n);
      } else {
        S(key, node.value);
      }
    };
    node.addEventListener("change", save);
    node.addEventListener("input", save);
  }

  function bindMenu(id, key, cb) {
    let node = $(id);
    if (!node) return;
    let cur = P(key);
    if (cur !== undefined && cur !== null) node.value = String(cur);
    node.addEventListener("command", () => {
      S(key, node.value);
      if (cb) cb(node.value);
    });
  }

  function refreshStatus() {
    let h = api();
    let prefs = h ? h.getPrefs() : {};
    let serviceOn = prefs.enabled !== false;
    let active = prefs.cliBackend || "claude";
    let cliPath = active === "custom" ? (prefs.customTemplate || "") : (state.detected[active] || "");
    let cliOk = Boolean(cliPath);
    let pill = $("az-status");
    if (pill) {
      if (!serviceOn) {
        pill.textContent = t("stopped");
        pill.className = "az-pill off";
      } else {
        pill.textContent = cliOk ? t("running") : t("notReady");
        pill.className = cliOk ? "az-pill" : "az-pill off";
      }
    }
    let pathEl = $("az-path");
    if (pathEl) {
      pathEl.textContent = cliPath || "—";
    }
  }

  const TOP_CLI_IDS = [
    "agy",
    "claude",
    "codex",
    "pi",
    "minimax",
    "zcode",
    "kimi",
    "omp",
    "opencode",
    "grok",
    "hermes",
    "workbuddy",
    "doubao-work",
    "dsh",
  ];

  function hasEmbeddedThinkingSuffix(model, think) {
    if (!model || !think) return false;
    const tailMatch = String(model).match(/[\s(\-_:]+(none|off|minimal|low|medium|high|xhigh|max|ultra)\)?$/i);
    if (!tailMatch) return false;
    const normTail = tailMatch[1].toLowerCase() === "none" ? "off" : tailMatch[1].toLowerCase();
    const normThink = String(think).toLowerCase() === "none" ? "off" : String(think).toLowerCase();
    return normTail === normThink;
  }

  function shortBindingText(info) {
    if (!info) return "";
    const rawModel = String(info.boundModel || "").trim();
    const shortModel = rawModel
      ? rawModel.split("/").pop().replace(/^[^:]+::/, "").replace(/^[^~]+~/, "")
      : "";
    const think = String(info.boundThinking || "").trim();
    if (!shortModel && !think) return "";
    if (hasEmbeddedThinkingSuffix(shortModel, think)) return shortModel;
    return [shortModel, think].filter(Boolean).join(" · ");
  }

  const CLI_ICON_INNER = {
    // Anthropic Claude starburst (#D97757)
    claude: {
      vb: "0 0 24 24",
      body: '<path fill="#d97757" d="m4.714 15.956l4.718-2.648l.079-.23l-.08-.128h-.23l-.79-.048l-2.695-.073l-2.337-.097l-2.265-.122l-.57-.121l-.535-.704l.055-.353l.48-.321l.685.06l1.518.104l2.277.157l1.651.098l2.447.255h.389l.054-.158l-.133-.097l-.103-.098l-2.356-1.596l-2.55-1.688l-1.336-.972l-.722-.491L2 6.223l-.158-1.008l.656-.722l.88.06l.224.061l.893.686l1.906 1.476l2.49 1.833l.364.304l.146-.104l.018-.072l-.164-.274l-1.354-2.446l-1.445-2.49l-.644-1.032l-.17-.619a3 3 0 0 1-.103-.729L6.287.133L6.7 0l.995.134l.42.364l.619 1.415L9.735 4.14l1.555 3.03l.455.898l.243.832l.09.255h.159V9.01l.127-1.706l.237-2.095l.23-2.695l.08-.76l.376-.91l.747-.492l.583.28l.48.685l-.067.444l-.286 1.851l-.558 2.903l-.365 1.942h.213l.243-.242l.983-1.306l1.652-2.064l.728-.82l.85-.904l.547-.431h1.032l.759 1.129l-.34 1.166l-1.063 1.347l-.88 1.142l-1.263 1.7l-.79 1.36l.074.11l.188-.02l2.853-.606l1.542-.28l1.84-.315l.832.388l.09.395l-.327.807l-1.967.486l-2.307.462l-3.436.813l-.043.03l.049.061l1.548.146l.662.036h1.62l3.018.225l.79.522l.473.638l-.08.485l-1.213.62l-1.64-.389l-3.825-.91l-1.31-.329h-.183v.11l1.093 1.068l2.003 1.81l2.508 2.33l.127.578l-.321.455l-.34-.049l-2.204-1.657l-.85-.747l-1.925-1.62h-.127v.17l.443.649l2.343 3.521l.122 1.08l-.17.353l-.607.213l-.668-.122l-1.372-1.924l-1.415-2.168l-1.141-1.943l-.14.08l-.674 7.254l-.316.37l-.728.28l-.607-.461l-.322-.747l.322-1.476l.388-1.924l.316-1.53l.285-1.9l.17-.632l-.012-.042l-.14.018l-1.432 1.967l-2.18 2.945l-1.724 1.845l-.413.164l-.716-.37l.066-.662l.401-.589l2.386-3.036l1.439-1.882l.929-1.086l-.006-.158h-.055L4.138 18.56l-1.13.146l-.485-.456l.06-.746l.231-.243l1.907-1.312Z"/>',
    },
    // Official OpenAI Codex cloud + prompt mark (LobeHub raw codex.svg)
    codex: {
      vb: "0 0 24 24",
      body: '<path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M8.086.457a6.105 6.105 0 013.046-.415c1.333.153 2.521.72 3.564 1.7a.117.117 0 00.107.029c1.408-.346 2.762-.224 4.061.366l.063.03.154.076c1.357.703 2.33 1.77 2.918 3.198.278.679.418 1.388.421 2.126a5.655 5.655 0 01-.18 1.631.167.167 0 00.04.155 5.982 5.982 0 011.578 2.891c.385 1.901-.01 3.615-1.183 5.14l-.182.22a6.063 6.063 0 01-2.934 1.851.162.162 0 00-.108.102c-.255.736-.511 1.364-.987 1.992-1.199 1.582-2.962 2.462-4.948 2.451-1.583-.008-2.986-.587-4.21-1.736a.145.145 0 00-.14-.032c-.518.167-1.04.191-1.604.185a5.924 5.924 0 01-2.595-.622 6.058 6.058 0 01-2.146-1.781c-.203-.269-.404-.522-.551-.821a7.74 7.74 0 01-.495-1.283 6.11 6.11 0 01-.017-3.064.166.166 0 00.008-.074.115.115 0 00-.037-.064 5.958 5.958 0 01-1.38-2.202 5.196 5.196 0 01-.333-1.589 6.915 6.915 0 01.188-2.132c.45-1.484 1.309-2.648 2.577-3.493.282-.188.55-.334.802-.438.286-.12.573-.22.861-.304a.129.129 0 00.087-.087A6.016 6.016 0 015.635 2.31C6.315 1.464 7.132.846 8.086.457zm-.804 7.85a.848.848 0 00-1.473.842l1.694 2.965-1.688 2.848a.849.849 0 001.46.864l1.94-3.272a.849.849 0 00.007-.854l-1.94-3.393zm5.446 6.24a.849.849 0 000 1.695h4.848a.849.849 0 000-1.696h-4.848z"/>',
    },
    // DeepSeek / DSH whale outline
    dsh: {
      vb: "0 0 24 24",
      body: '<path d="M20.725 6.166a2.42 2.42 0 0 0-1.771.786c-.216-1.023-.859-1.324-1.593-1.665c-.465-.216-.659-.696-.722-1.043c-.024-.133-.133-.24-.268-.24c-.134 0-.262.055-.326.173c-.14.25-.354.8-.373 1.81c-.029 1.503 1.21 2.662 1.834 3.053c-.064.37-.29.942-.395 1.182a4.9 4.9 0 0 1-1.87-1.234c-.958-1.043-1.738-1.781-2.756-2.503s-.337-1.583.09-1.788s.103-.415-.962-.379c-.853.029-2.067.53-2.567.777c-.51-.162-1.572-.194-2.038-.19C2.425 4.905 1 8.98 1 11c0 6.086 4.873 9 8.373 9c3.958 0 5.345-1.614 5.345-1.614c.164.101.76.316 1.838.362c1.349.057 1.851-.324 1.89-.617s-.179-.4-.37-.49c-.19-.089-.49-.26-1.055-.445c-.453-.147-.657-.308-.702-.37c2.73-2.472 3.23-5.935 3.153-7.407c2.112-.082 2.943-1.488 3.217-2.2c.28-.726.454-1.716.164-1.94c-.232-.18-.426.036-.494.167c-.372.396-.644.719-1.635.719zm-8.725 4.402s.876-.27 1.645.255c1.041.71 1.355 1.676 1.355 1.676m-1.5 4s-1.041-.507-2.604-2.539c-1.878-2.44-3.647-5.074-7.367-4.213c0 0-.029 5.25 4.971 6.752" fill="none" stroke="#4d6bfe" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/>',
    },
    // Qwen official pinwheel hexagon
    qwen: {
      vb: "0 0 24 24",
      body: '<path fill="#615ced" d="M12.604 1.34c.393.69.784 1.382 1.174 2.075a.18.18 0 00.157.091h5.552c.174 0 .322.11.446.327l1.454 2.57c.19.337.24.478.024.837-.26.43-.513.864-.76 1.3l-.367.658c-.106.196-.223.28-.04.512l2.652 4.637c.172.301.111.494-.043.77-.437.785-.882 1.564-1.335 2.34-.159.272-.352.375-.68.37-.777-.016-1.552-.01-2.327.016a.099.099 0 00-.081.05 575.097 575.097 0 01-2.705 4.74c-.169.293-.38.363-.725.364-.997.003-2.002.004-3.017.002a.537.537 0 01-.465-.271l-1.335-2.323a.09.09 0 00-.083-.049H4.982c-.285.03-.553-.001-.805-.092l-1.603-2.77a.543.543 0 01-.002-.54l1.207-2.12a.198.198 0 000-.197 550.951 550.951 0 01-1.875-3.272l-.79-1.395c-.16-.31-.173-.496.095-.965.465-.813.927-1.625 1.387-2.436.132-.234.304-.334.584-.335a338.3 338.3 0 012.589-.001.124.124 0 00.107-.063l2.806-4.895a.488.488 0 01.422-.246c.524-.001 1.053 0 1.583-.006L11.704 1c.341-.003.724.032.9.34zm-3.432.403a.06.06 0 00-.052.03L6.254 6.788a.157.157 0 01-.135.078H3.253c-.056 0-.07.025-.041.074l5.81 10.156c.025.042.013.062-.034.063l-2.795.015a.218.218 0 00-.2.116l-1.32 2.31c-.044.078-.021.118.068.118l5.716.008c.046 0 .08.02.104.061l1.403 2.454c.046.081.092.082.139 0l5.006-8.76.783-1.382a.055.055 0 01.096 0l1.424 2.53a.122.122 0 00.107.062l2.763-.02a.04.04 0 00.035-.02.041.041 0 000-.04l-2.9-5.086a.108.108 0 010-.113l.293-.507 1.12-1.977c.024-.041.012-.062-.035-.062H9.2c-.059 0-.073-.026-.043-.077l1.434-2.505a.107.107 0 000-.114L9.225 1.774a.06.06 0 00-.053-.031zm6.29 8.02c.046 0 .058.02.034.06l-.832 1.465-2.613 4.585a.056.056 0 01-.05.029.058.058 0 01-.05-.029L8.498 9.841c-.02-.034-.01-.052.028-.054l.216-.012 6.722-.012z"/>',
    },
    // Moonshot Kimi official K + dot
    kimi: {
      vb: "0 0 512 512",
      body: '<path fill="#18181b" stroke="rgba(255,255,255,0.22)" stroke-width="16" d="M500 118v276c0 58-48 106-106 106H118c-58 0-106-48-106-106V118C12 60 60 12 118 12h276c58 0 106 48 106 106z"/><path d="M342.065 189.759c1.886-2.42 3.541-4.63 5.289-6.77.81-1.007.74-1.771-.046-2.824-7.58-9.965-8.298-21.028-3.935-32.254 3.275-8.448 10.52-12.406 19.373-13.25 5.52-.521 10.936.046 15.959 2.73 6.596 3.53 10.438 8.912 11.688 16.341.995 5.926.81 11.712-.868 17.452-2.974 10.161-10.277 15.427-20.287 16.758-8.31 1.11-16.734 1.25-25.113 1.817-.648.046-1.308 0-2.06 0z" fill="#027aff"/><path d="M321.512 144.254h-50.064l-39.637 90.384h-56.036v-89.99H131v232.868h44.787v-98.103h78.973c13.598 0 26.015-7.927 31.744-20.252v118.355h44.787v-98.103c0-23.342-18.239-42.97-41.523-44.671v-.116h-24.593a45.577 45.577 0 0026.884-24.534l29.453-65.838z" fill="#fff"/>',
    },
    // GitHub Copilot official goggles
    copilot: {
      vb: "0 0 256 208",
      body: '<path fill="currentColor" d="M205.28 31.36c14.096 14.88 20.016 35.2 22.512 63.68c6.626 0 12.805 1.47 16.976 7.152l7.792 10.56A17.55 17.55 0 0 1 256 123.2v28.688c-.008 3.704-1.843 7.315-4.832 9.504C215.885 187.222 172.35 208 128 208c-49.066 0-98.19-28.273-123.168-46.608c-2.989-2.189-4.825-5.8-4.832-9.504V123.2c0-3.776 1.2-7.424 3.424-10.464l7.792-10.544c4.173-5.657 10.38-7.152 16.992-7.152c2.496-28.48 8.4-48.8 22.512-63.68C77.331 3.165 112.567.06 127.552 0H128c14.72 0 50.4 2.88 77.28 31.36m-77.264 47.376c-3.04 0-6.544.176-10.272.544c-1.312 4.896-3.248 9.312-6.08 12.128c-11.2 11.2-24.704 12.928-31.936 12.928c-6.802 0-13.927-1.42-19.744-5.088c-5.502 1.808-10.786 4.415-11.136 10.912c-.586 12.28-.637 24.55-.688 36.824c-.026 6.16-.05 12.322-.144 18.488c.024 3.579 2.182 6.903 5.44 8.384C79.936 185.92 104.976 192 128.016 192c23.008 0 48.048-6.08 74.512-18.144c3.258-1.48 5.415-4.805 5.44-8.384c.317-18.418.062-36.912-.816-55.312h.016c-.342-6.534-5.648-9.098-11.168-10.912c-5.82 3.652-12.927 5.088-19.728 5.088c-7.232 0-20.72-1.728-31.936-12.928c-2.832-2.816-4.768-7.232-6.08-12.128a106 106 0 0 0-10.24-.544m-26.941 43.93c5.748 0 10.408 4.66 10.408 10.409v19.183c0 5.749-4.66 10.409-10.408 10.409s-10.408-4.66-10.408-10.409v-19.183c0-5.748 4.66-10.408 10.408-10.408m53.333 0c5.749 0 10.409 4.66 10.409 10.409v19.183c0 5.749-4.66 10.409-10.409 10.409c-5.748 0-10.408-4.66-10.408-10.409v-19.183c0-5.743 4.66-10.409 10.408-10.409Z"/>',
    },
    // OpenCode official nested block mark
    opencode: {
      vb: "0 0 24 24",
      body: '<rect x="1" y="1" width="22" height="22" rx="4" fill="#211e1e" stroke="rgba(255,255,255,0.18)" stroke-width="1"/><path fill="#cfcecd" d="M6 9.5h12V18H6z"/><path fill="#211e1e" d="M8.5 11.5h7v4h-7z"/><path fill="#211e1e" d="M6 4.5h12V9.5H6z"/>',
    },
    // Cline official robot face
    cline: {
      vb: "0 0 24 24",
      body: '<path fill="currentColor" d="m23.365 13.556-1.442-2.895V8.994c0-2.764-2.218-5.002-4.954-5.002h-2.464c.178-.367.276-.779.276-1.213A2.77 2.77 0 0 0 12.018 0a2.77 2.77 0 0 0-2.763 2.779c0 .434.098.846.276 1.213H7.067c-2.736 0-4.954 2.238-4.954 5.002v1.667L.64 13.549c-.149.29-.149.636 0 .927l1.472 2.855v1.667C2.113 21.762 4.33 24 7.067 24h9.902c2.736 0 4.954-2.238 4.954-5.002V17.33l1.44-2.865c.143-.286.143-.622.002-.91m-12.854 2.36a2.27 2.27 0 0 1-2.261 2.273 2.27 2.27 0 0 1-2.261-2.273v-4.042A2.27 2.27 0 0 1 8.249 9.6a2.267 2.267 0 0 1 2.262 2.274zm7.285 0a2.27 2.27 0 0 1-2.26 2.273 2.27 2.27 0 0 1-2.262-2.273v-4.042A2.267 2.267 0 0 1 15.535 9.6a2.267 2.267 0 0 1 2.261 2.274z"/>',
    },
    // Minimal monochrome geometric π mark (Pi Coding Agent)
    pi: {
      vb: "0 0 24 24",
      body: '<path fill="currentColor" d="M4.2 6.8h15.6v2.2h-2.9v8.1c0 .8.3 1.2 1 1.2.4 0 .8-.1 1.1-.3l.4 1.9c-.6.4-1.4.6-2.3.6-1.9 0-2.9-1.1-2.9-3.1V9h-4.1v4.4c0 3.1-.7 5.5-2.1 7.1l-2-1.3c1.1-1.3 1.7-3.3 1.7-5.8V9H4.2V6.8Z"/>',
    },
    // Official Oh My Pi logo (omp.sh/favicon.svg / can1357/oh-my-pi)
    omp: {
      vb: "0 0 64 64",
      body: '<defs><linearGradient id="az-omp-__ID__" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f84fcc"/><stop offset=".5" stop-color="#9362f4"/><stop offset="1" stop-color="#00dbe4"/></linearGradient></defs><rect width="64" height="64" rx="12" fill="#0f0a14"/><path fill="url(#az-omp-__ID__)" d="M10 14h45v9h-9v33h-9V23h-9v22h-9V23h-9z"/>',
    },
    // Official Google Antigravity arch (LobeHub raw antigravity-color.svg)
    agy: {
      vb: "0 0 24 24",
      body: '<mask height="23" id="az-agy-0-__ID__" maskUnits="userSpaceOnUse" width="24" x="0" y="1"><path d="M21.751 22.607c1.34 1.005 3.35.335 1.508-1.508C17.73 15.74 18.904 1 12.037 1 5.17 1 6.342 15.74.815 21.1c-2.01 2.009.167 2.511 1.507 1.506 5.192-3.517 4.857-9.714 9.715-9.714 4.857 0 4.522 6.197 9.714 9.715z" fill="#fff"/></mask><g mask="url(#az-agy-0-__ID__)"><g filter="url(#az-agy-1-__ID__)"><path d="M-1.018-3.992c-.408 3.591 2.686 6.89 6.91 7.37 4.225.48 7.98-2.043 8.387-5.633.408-3.59-2.686-6.89-6.91-7.37-4.225-.479-7.98 2.043-8.387 5.633z" fill="#FFE432"/></g><g filter="url(#az-agy-2-__ID__)"><path d="M15.269 7.747c1.058 4.557 5.691 7.374 10.348 6.293 4.657-1.082 7.575-5.653 6.516-10.21-1.058-4.556-5.691-7.374-10.348-6.292-4.657 1.082-7.575 5.653-6.516 10.21z" fill="#FC413D"/></g><g filter="url(#az-agy-3-__ID__)"><path d="M-12.443 10.804c1.338 4.703 7.36 7.11 13.453 5.378 6.092-1.733 9.947-6.95 8.61-11.652C8.282-.173 2.26-2.58-3.833-.848-9.925.884-13.78 6.1-12.443 10.804z" fill="#00B95C"/></g><g filter="url(#az-agy-5-__ID__)"><path d="M-7.608 14.703c3.352 3.424 9.126 3.208 12.896-.483 3.77-3.69 4.108-9.459.756-12.883C2.69-2.087-3.083-1.871-6.853 1.82c-3.77 3.69-4.108 9.458-.755 12.883z" fill="#00B95C"/></g><g filter="url(#az-agy-6-__ID__)"><path d="M9.932 27.617c1.04 4.482 5.384 7.303 9.7 6.3 4.316-1.002 6.971-5.448 5.93-9.93-1.04-4.483-5.384-7.304-9.7-6.301-4.316 1.002-6.971 5.448-5.93 9.93z" fill="#3186FF"/></g><g filter="url(#az-agy-7-__ID__)"><path d="M2.572-8.185C.392-3.329 2.778 2.472 7.9 4.771c5.122 2.3 11.042.227 13.222-4.63 2.18-4.855-.205-10.656-5.327-12.955-5.122-2.3-11.042-.227-13.222 4.63z" fill="#FBBC04"/></g><g filter="url(#az-agy-8-__ID__)"><path d="M-3.267 38.686c-5.277-2.072 3.742-19.117 5.984-24.83 2.243-5.712 8.34-8.664 13.616-6.592 5.278 2.071 11.533 13.482 9.29 19.195-2.242 5.713-23.613 14.298-28.89 12.227z" fill="#3186FF"/></g><g filter="url(#az-agy-9-__ID__)"><path d="M28.71 17.471c-1.413 1.649-5.1.808-8.236-1.878-3.135-2.687-4.531-6.201-3.118-7.85 1.412-1.649 5.1-.808 8.235 1.878s4.532 6.2 3.119 7.85z" fill="#749BFF"/></g><g filter="url(#az-agy-10-__ID__)"><path d="M18.163 9.077c5.81 3.93 12.502 4.19 14.946.577 2.443-3.612-.287-9.727-6.098-13.658-5.81-3.931-12.502-4.19-14.946-.577-2.443 3.612.287 9.727 6.098 13.658z" fill="#FC413D"/></g><g filter="url(#az-agy-11-__ID__)"><path d="M-.915 2.684c-1.44 3.473-.97 6.967 1.05 7.804 2.02.837 4.824-1.3 6.264-4.772 1.44-3.473.97-6.967-1.05-7.804-2.02-.837-4.824 1.3-6.264 4.772z" fill="#FFEE48"/></g></g><defs><filter color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" height="17.587" id="az-agy-1-__ID__" width="19.838" x="-3.288" y="-11.917"><feGaussianBlur stdDeviation="1.117"/></filter><filter color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" height="38.565" id="az-agy-2-__ID__" width="38.9" x="4.251" y="-13.493"><feGaussianBlur stdDeviation="5.4"/></filter><filter color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" height="36.517" id="az-agy-3-__ID__" width="40.955" x="-21.889" y="-10.592"><feGaussianBlur stdDeviation="4.591"/></filter><filter color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" height="36.595" id="az-agy-5-__ID__" width="36.632" x="-19.099" y="-10.278"><feGaussianBlur stdDeviation="4.591"/></filter><filter color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" height="34.087" id="az-agy-6-__ID__" width="33.533" x=".981" y="8.758"><feGaussianBlur stdDeviation="4.363"/></filter><filter color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" height="35.276" id="az-agy-7-__ID__" width="35.978" x="-6.143" y="-21.659"><feGaussianBlur stdDeviation="3.954"/></filter><filter color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" height="46.523" id="az-agy-8-__ID__" width="45.114" x="-11.96" y="-.46"><feGaussianBlur stdDeviation="3.531"/></filter><filter color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" height="24.054" id="az-agy-9-__ID__" width="25.094" x="10.485" y=".58"><feGaussianBlur stdDeviation="3.159"/></filter><filter color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" height="30.007" id="az-agy-10-__ID__" width="33.508" x="5.833" y="-12.467"><feGaussianBlur stdDeviation="2.669"/></filter><filter color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" height="26.151" id="az-agy-11-__ID__" width="22.194" x="-8.355" y="-8.876"><feGaussianBlur stdDeviation="3.303"/></filter></defs>',
    },
    // Official MiniMax mark (LobeHub minimax-color.svg)
    minimax: {
      vb: "0 0 24 24",
      body: '<defs><linearGradient id="az-mm-__ID__" x1="0%" x2="100.182%" y1="50.057%" y2="50.057%"><stop offset="0%" stop-color="#E2167E"/><stop offset="100%" stop-color="#FE603C"/></linearGradient></defs><path d="M16.278 2c1.156 0 2.093.927 2.093 2.07v12.501a.74.74 0 00.744.709.74.74 0 00.743-.709V9.099a2.06 2.06 0 012.071-2.049A2.06 2.06 0 0124 9.1v6.561a.649.649 0 01-.652.645.649.649 0 01-.653-.645V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v7.472a2.037 2.037 0 01-2.048 2.026 2.037 2.037 0 01-2.048-2.026v-12.5a.785.785 0 00-.788-.753.785.785 0 00-.789.752l-.001 15.904A2.037 2.037 0 0113.441 22a2.037 2.037 0 01-2.048-2.026V18.04c0-.356.292-.645.652-.645.36 0 .652.289.652.645v1.934c0 .263.142.506.372.638.23.131.514.131.744 0a.734.734 0 00.372-.638V4.07c0-1.143.937-2.07 2.093-2.07zm-5.674 0c1.156 0 2.093.927 2.093 2.07v11.523a.648.648 0 01-.652.645.648.648 0 01-.652-.645V4.07a.785.785 0 00-.789-.78.785.785 0 00-.789.78v14.013a2.06 2.06 0 01-2.07 2.048 2.06 2.06 0 01-2.071-2.048V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v3.8a2.06 2.06 0 01-2.071 2.049A2.06 2.06 0 010 12.9v-1.378c0-.357.292-.646.652-.646.36 0 .653.29.653.646V12.9c0 .418.343.757.766.757s.766-.339.766-.757V9.099a2.06 2.06 0 012.07-2.048 2.06 2.06 0 012.071 2.048v8.984c0 .419.343.758.767.758.423 0 .766-.339.766-.758V4.07c0-1.143.937-2.07 2.093-2.07z" fill="url(#az-mm-__ID__)" fill-rule="nonzero"/>',
    },
    // Official WorkBuddy mark (LobeHub workbuddy-color.svg)
    workbuddy: {
      vb: "0 0 24 24",
      body: '<g clip-path="url(#az-wb-0-__ID__)"><mask height="24" id="az-wb-1-__ID__" maskUnits="userSpaceOnUse" style="mask-type:luminance" width="24" x="0" y="0"><path d="M18.821 0H5.179A5.18 5.18 0 0 0 0 5.179v13.642A5.18 5.18 0 0 0 5.179 24h13.642A5.18 5.18 0 0 0 24 18.821V5.179A5.18 5.18 0 0 0 18.821 0" fill="#fff"/></mask><g mask="url(#az-wb-1-__ID__)"><path d="M18.821 0H5.179A5.18 5.18 0 0 0 0 5.179v13.642A5.18 5.18 0 0 0 5.179 24h13.642A5.18 5.18 0 0 0 24 18.821V5.179A5.18 5.18 0 0 0 18.821 0" fill="url(#az-wb-2-__ID__)"/><g filter="url(#az-wb-3-__ID__)"><path d="M18.804 33.894a7.722 7.722 0 1 0 0-15.445 7.722 7.722 0 0 0 0 15.445" fill="#ffe355" fill-opacity=".49"/></g><path d="M18.456 2.031c.235-.21.25-.219.422-.23.28-.02.535.115.971.512 1.019.925 2.437 2.827 3.318 4.452l.34.63.482.24c.464.235 1.226.715 1.544.973.144.12.165.122.315.064.675-.263 1.642.086 2.495.904.768.736 1.504 1.994 1.786 3.044.041.17.096.533.116.803.064.95-.24 1.708-.827 2.052-.12.069-.128.088-.125.386.027 1.423-.356 2.842-1.126 4.227-.87 1.555-2.418 3.163-4.513 4.679-1.126.819-3.788 2.37-4.991 2.915-2.884 1.298-5.196 1.795-7.204 1.55-1.197-.146-2.553-.613-3.355-1.156-.211-.146-.245-.155-.406-.109-.859.247-1.983-.26-2.938-1.32-.381-.424-.996-1.465-1.196-2.022-.461-1.303-.37-2.48.245-3.182.159-.181.164-.189.129-.493a12 12 0 0 1-.057-1.71l.02-.445-.666-1.18c-1.033-1.838-1.69-3.381-1.943-4.56-.133-.647-.125-.934.039-1.146.1-.128.428-.261.823-.335.994-.174 3.162-.016 5.575.41l.25.044.551-.488c.914-.81 1.522-1.263 2.642-1.962 1.166-.73 2.483-1.33 3.967-1.806l.475-.152.262-.687c.937-2.473 1.896-4.295 2.58-4.902m-7.845 12.67c-1.059.61-1.588.916-1.977 1.259a5.21 5.21 0 0 0-1.494 5.57c.165.491.47 1.02 1.082 2.08.61 1.058.917 1.587 1.26 1.976a5.21 5.21 0 0 0 5.571 1.493c.491-.165 1.02-.471 2.079-1.082l6.09-3.516c1.058-.611 1.587-.916 1.976-1.259a5.21 5.21 0 0 0 1.492-5.572c-.165-.491-.47-1.02-1.082-2.079-.611-1.058-.916-1.588-1.259-1.976a5.21 5.21 0 0 0-5.571-1.493c-.491.165-1.02.47-2.08 1.082z" fill="url(#az-wb-4-__ID__)"/><path d="M13.882 18.795a1.203 1.203 0 0 0-2.083 1.203l1.295 2.243a1.203 1.203 0 1 0 2.083-1.203zm6.49-3.747a1.203 1.203 0 1 0-2.083 1.203l1.295 2.243a1.203 1.203 0 0 0 2.083-1.203z" fill="#fff"/></g></g><defs><linearGradient gradientUnits="userSpaceOnUse" id="az-wb-2-__ID__" x1="12" x2="12" y1="0" y2="24"><stop stop-color="#0ec8a9"/><stop offset="1" stop-color="#01c886"/></linearGradient><linearGradient gradientUnits="userSpaceOnUse" id="az-wb-4-__ID__" x1="10.098" x2="21.325" y1="6.802" y2="26.248"><stop stop-color="#fff" stop-opacity=".8"/><stop offset=".438" stop-color="#fff"/></linearGradient><clipPath id="az-wb-0-__ID__"><path d="M0 0h24v24H0z" fill="#fff"/></clipPath><filter color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" height="37.445" id="az-wb-3-__ID__" width="37.446" x=".082" y="7.449"><feFlood flood-opacity="0" result="BackgroundImageFix"/><feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape"/><feGaussianBlur result="effect1_foregroundBlur_726_24" stdDeviation="5.5"/></filter></defs>',
    },
    // Official Doubao mark (LobeHub doubao-color.svg)
    "doubao-work": {
      vb: "0 0 24 24",
      body: '<path d="M5.31 15.756c.172-3.75 1.883-5.999 2.549-6.739-3.26 2.058-5.425 5.658-6.358 8.308v1.12C1.501 21.513 4.226 24 7.59 24a6.59 6.59 0 002.2-.375c.353-.12.7-.248 1.039-.378.913-.899 1.65-1.91 2.243-2.992-4.877 2.431-7.974.072-7.763-4.5l.002.001z" fill="#1E37FC"/><path d="M22.57 10.283c-1.212-.901-4.109-2.404-7.397-2.8.295 3.792.093 8.766-2.1 12.773a12.782 12.782 0 01-2.244 2.992c3.764-1.448 6.746-3.457 8.596-5.219 2.82-2.683 3.353-5.178 3.361-6.66a2.737 2.737 0 00-.216-1.084v-.002z" fill="#37E1BE"/><path d="M14.303 1.867C12.955.7 11.248 0 9.39 0 7.532 0 5.883.677 4.545 1.807 2.791 3.29 1.627 5.557 1.5 8.125v9.201c.932-2.65 3.097-6.25 6.357-8.307.5-.318 1.025-.595 1.569-.829 1.883-.801 3.878-.932 5.746-.706-.222-2.83-.718-5.002-.87-5.617h.001z" fill="#A569FF"/><path d="M17.305 4.961a199.47 199.47 0 01-1.08-1.094c-.202-.213-.398-.419-.586-.622l-1.333-1.378c.151.615.648 2.786.869 5.617 3.288.395 6.185 1.898 7.396 2.8-1.306-1.275-3.475-3.487-5.266-5.323z" fill="#1E37FC"/>',
    },
    // Z.ai / ZCode minimal Z glyph
    zcode: {
      vb: "0 0 24 24",
      body: '<path fill="currentColor" d="M5.5 5.5h13v2.7L9.3 15.8h9.2v2.7h-13v-2.7l9.2-7.6H5.5V5.5Z"/>',
    },
    // Official xAI Grok mark (LobeHub grok.svg)
    grok: {
      vb: "0 0 24 24",
      body: '<g fill="currentColor" fill-rule="evenodd"><path d="M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815"></path></g>',
    },
    // Official NousResearch / Hermes Agent mark (LobeHub nousresearch.svg)
    hermes: {
      vb: "0 0 24 24",
      body: '<g fill="currentColor" fill-rule="evenodd"><path d="M5.938 12.835c.127-.039.285.02.373.143.028.038.036.092.046.14.003.014-.02.033-.04.05-.124-.098-.24-.194-.354-.291-.011-.01-.016-.027-.025-.042zM8.396 9.412c.195-.032.39-.06.588-.05a.54.54 0 01.148.026c.202.071.402.147.601.224.028.01.05.036.075.055l-.013.027a9.203 9.203 0 01-.26-.089c-.115-.038-.213-.077-.315-.098-.25-.05-.25-.046-.292-.014l.574.144c.275.139.55.276.823.417.042.022.09.057.107.098.026.06.063.076.117.072.066-.006.132-.017.213-.027l-.04.086c.051.08.142.02.216.064-.074.13-.247.09-.334.199l.061.074-.12.087c0 .106-.038.168-.306.243l.026.085-.196.042.07.124h-.25l-.007.137c-.081-.01-.161-.018-.244-.027l-.053.123c-.027-.008-.052-.011-.073-.023-.067-.038-.128-.056-.195.006-.019.017-.063.014-.093.008-.026-.006-.05-.029-.07-.042-.11.095-.11.095-.208.003-.057.046-.12.074-.186.011-.063.027-.123-.02-.178-.014-.07.007-.097-.035-.133-.07l-.13.033c-.013-.236-.194-.19-.34-.203.005-.072.05-.092.095-.094a.474.474 0 01.159.022c.164.05.32.12.496.138.203.021.405.029.601-.015.265-.059.52-.149.707-.365.049-.056.083-.127.117-.195.019-.038.02-.084-.02-.116a1.397 1.397 0 00-.382-.217c.024.12-.031.182-.115.221 0 .014-.004.025 0 .03.08.115.084.16-.007.267a1.39 1.39 0 01-.218.211.477.477 0 01-.641-.05 1.36 1.36 0 01-.133-.152c-.078-.107-.076-.108-.033-.236-.165-.08-.128-.226-.104-.364.008-.05.028-.096.049-.163-.04.014-.067.017-.087.032a.897.897 0 00-.316.357c-.007.016-.01.034-.02.047-.012.015-.034.038-.045.035-.02-.006-.037-.027-.05-.045-.008-.012-.007-.032-.012-.057h-.126l.053-.172a14.82 14.82 0 00-.039-.049l.11-.284c-.06.026-.091.044-.124.051-.03.007-.064 0-.095 0 0-.031-.01-.07.004-.092.149-.22.305-.428.593-.476z"></path><path d="M8.06 10.788c-.003-.038-.004-.075.037-.062.016.006.034.048.028.067-.01.04-.038.032-.064-.005z"></path><path clip-rule="evenodd" d="M11.981.009c.226-.012.453-.011.679 0 .247.01.495.024.74.062.401.064.798.157 1.19.273.463.138.92.299 1.356.511a7.31 7.31 0 012.948 2.642c.292.469.536.963.739 1.479.219.556.446 1.11.623 1.683.204.654.329 1.326.458 1.997.097.504.182 1.01.29 1.511.156.722.329 1.44.494 2.16.186.812.4 1.615.63 2.415.102.355.193.713.282 1.072.11.436.202.876.254 1.323.031.278.066.557.073.837a7.56 7.56 0 01-.017.88c-.037.413-.1.818-.226 1.212a5.017 5.017 0 01-.915 1.649l-.13.156.018.023c.043-.023.088-.041.127-.068.2-.138.373-.307.531-.49.4-.46.721-.973.975-1.529a3.59 3.59 0 00.325-1.72c-.024-.424-.097-.834-.3-1.213-.013-.027-.015-.06-.03-.121.05.035.082.048.101.072.107.13.22.258.315.398.33.494.46 1.052.486 1.64a3.75 3.75 0 01-.47 1.97c-.36.655-.887 1.14-1.526 1.506-.193.111-.394.21-.595.308-.157.078-.248.211-.318.365a.522.522 0 00-.033.406.359.359 0 01.013.139c-.005.077-.077.155-.14.162-.054.006-.125-.043-.15-.116a1.206 1.206 0 01-.06-.233c-.04-.314-.155-.6-.308-.87a3.906 3.906 0 00-.73-.91 2.129 2.129 0 00-.897-.524 4.093 4.093 0 00-.692-.131c-.075-.008-.15-.04-.22.01.18.06.363.11.538.18.434.173.82.43 1.18.728.308.255.58.543.794.884.098.155.186.315.227.496.027.123.042.25.067.375.013.062-.002.109-.053.144-.047.033-.122.034-.163-.01a.455.455 0 01-.08-.14c-.03-.073-.038-.159-.078-.225a7.314 7.314 0 00-1.423-1.664c-.16-.137-.329-.26-.537-.323-.376-.114-.753-.203-1.15-.154-.213.025-.427.032-.64.053a1.6 1.6 0 00-.736.278 5.14 5.14 0 00-.834.72c-.329.342-.642.699-.955 1.055-.136.155-.264.319-.314.531a5.227 5.227 0 00-.012.051.096.096 0 01-.09.076h-.31c-.046 0-.082-.048-.072-.094.023-.108.045-.216.07-.324.075-.325.19-.635.368-.917.024-.039.04-.088.104-.08l.01.049.027.077c.28-.435.571-.834.996-1.135.283-.204.584-.378.89-.55a.196.196 0 00-.098-.002c-.162.043-.325.084-.485.134-.402.124-.764.33-1.11.566-.147.1-.298.193-.414.333a7.314 7.314 0 00-1.07 1.767.845.845 0 00-.04.12.075.075 0 01-.072.056h-.494c-.04 0-.062-.051-.036-.082.123-.14.246-.282.377-.415.275-.281.58-.532.777-.884.027-.048.063-.09.095-.135.238-.333.54-.607.818-.902.082-.086.175-.16.26-.24.029-.027.053-.057.079-.085l-.018-.025-.135.041c-.034.017-.07.031-.102.05-.248.144-.494.292-.743.433-.408.23-.825.439-1.209.711-.281.2-.591.358-.889.533-.02.012-.044.015-.08.028-.015-.135.143-.201.108-.336-.033.014-.064.02-.085.038-.111.096-.227.19-.328.296-.148.157-.284.325-.425.488-.125.143-.25.286-.373.431A.153.153 0 019.89 24H8.762a.316.316 0 00.016-.042c.028-.09.085-.172.083-.28-.091-.018-.162.001-.212.077a4.45 4.45 0 00-.136.215c-.01.016-.024.03-.042.03h-.093c-.019 0-.029-.022-.017-.037.071-.088.14-.178.209-.268.001-.002-.006-.012-.012-.024-.014.004-.03.006-.045.013-.176.09-.352.181-.527.274a.363.363 0 01-.168.042H5.202c-.026 0-.039-.036-.019-.053.21-.178.402-.374.558-.605.335-.496.538-1.047.667-1.629.004-.02-.003-.043-.006-.091-.037.048-.059.072-.076.1a1.943 1.943 0 01-.334.415c-.28.258-.59.448-.983.464-.297.012-.588 0-.865-.127-.46-.21-.722-.57-.794-1.072-.025-.17-.017-.171-.182-.219A3.513 3.513 0 011.97 20.6a2.286 2.286 0 01-.808-1.13 3.569 3.569 0 01-.16-1.245c.002-.034.016-.067.024-.1.032.023.046.043.05.066.033.153.059.308.096.46.086.355.257.664.516.92.258.256.571.419.91.532.358.118.717.138 1.07-.016a1.89 1.89 0 00.621-.452c.328-.348.533-.76.648-1.223.009-.034.005-.071.007-.11-.015.006-.026.006-.03.011-.031.05-.064.1-.093.152-.284.502-.679.887-1.196 1.135-.351.17-.718.255-1.11.159a1.607 1.607 0 01-.971-.64 2.006 2.006 0 01-.368-.924 2.903 2.903 0 01.02-.886c.05-.439.466-1.17.742-1.271-.02.063-.035.112-.053.16-.043.116-.097.227-.13.345a1.901 1.901 0 00-.05.82c.033.212.09.416.204.6.147.236.346.407.62.465.11.023.225.014.338.018a.576.576 0 00.386-.131c.164-.128.282-.292.366-.481.168-.375.24-.777.309-1.179.05-.296.093-.594.133-.893.039-.281.071-.563.104-.845.026-.232.048-.464.074-.696.024-.228.052-.455.076-.683.024-.227.047-.455.069-.683.013-.14.022-.28.034-.42l.037-.417c.022-.25.041-.5.065-.748.008-.082-.02-.132-.09-.177a2.46 2.46 0 01-.492-.418c-.1-.109-.188-.228-.282-.342-.035-.042-.056-.097-.116-.118a2.084 2.084 0 00.275.597c.06.092.131.176.196.265.063.086.182.115.234.226-.028.003-.046.01-.06.006a4.74 4.74 0 01-.22-.057 2.71 2.71 0 01-1.287-.819c-.435-.487-.656-1.076-.71-1.723a5.206 5.206 0 01.014-1.06c.072-.602.22-1.186.45-1.745.155-.376.338-.741.526-1.102.205-.393.466-.75.765-1.076.512-.559 1.104-1.024 1.726-1.448.717-.49 1.478-.898 2.277-1.233C8.244.828 8.767.632 9.31.494c.655-.166 1.31-.33 1.982-.415.229-.03.458-.058.688-.07zm-1.847 22.82c-.07.06-.147.111-.207.18-.238.27-.464.549-.668.869l-.044.108a.177.177 0 00.093-.057c.174-.19.351-.378.519-.574.104-.122.195-.255.288-.386.024-.034.03-.08.046-.12l-.027-.02zm1.65-3.695a5.51 5.51 0 00-.653.593l-.37.386a.963.963 0 01-.377.25 1.372 1.372 0 01-.467.09c-.044 0-.087.006-.151.012.028.058.043.097.064.131.15.242.301.482.45.724.136.22.276.438.399.666.068.125.105.267.156.404.077.027.14-.018.202-.048.29-.135.579-.274.867-.412.213-.101.437-.186.636-.31.347-.215.68-.455 1.018-.685.015-.01.026-.028.042-.046-.023-.019-.038-.037-.056-.044-.287-.111-.527-.3-.77-.482a5.319 5.319 0 01-.506-.42 1.757 1.757 0 01-.41-.653c-.019-.049-.045-.095-.075-.156zm-5.847.264c-.06.096-.097.194-.132.293a3.38 3.38 0 01-.555 1.01c-.2.25-.455.412-.762.493-.23.06-.464.076-.7.07-.048-.002-.097.002-.158.005.016.04.021.066.035.085.1.145.23.246.4.295.157.046.316.034.498.023.181-.037.343-.115.485-.234.238-.199.402-.454.536-.732.175-.363.264-.751.342-1.144.01-.053.008-.11.011-.164zm14.945-4.586c.008.029.016.057.027.107.024.155.051.31.072.464.03.219.067.437.078.657.017.344.027.689-.014 1.033-.037.315-.063.633-.116.946a6.153 6.153 0 01-.46 1.518c-.008.018-.01.039-.02.082.047-.03.077-.042.098-.064.085-.083.17-.167.248-.255.271-.305.458-.66.596-1.043.18-.498.228-1.011.145-1.531-.103-.65-.33-1.263-.597-1.881a9.055 9.055 0 00-.024-.055l-.033.022zM5.797 8.29a.26.26 0 00.018.153c.124.251.25.501.379.75.025.049.066.09.03.163-.284.06-.578.119-.88.255.059.038.097.06.132.087.042.032.112.058.09.12-.01.033-.075.048-.117.072.017.01.043.021.067.036.166.102.33.207.447.368.138.192.229.404.188.644-.079.469-.306.85-.69 1.132-.054.04-.106.083-.161.122a.243.243 0 00-.103.245.77.77 0 00.055.195c.083.196.22.35.375.492.083.076.159.164.222.257a.37.37 0 01.025.377c-.023.05-.05.099-.076.148-.03.06-.028.111.022.162.041.042.08.089.112.138.038.058.078.079.147.05a.486.486 0 01.333-.006c.16.046.302.126.444.21.13.077.264.149.4.219.067.035.14.05.219.026.071-.022.124.01.145.076.02.064-.003.108-.074.139-.07.03-.137.063-.209.088-.1.035-.201.073-.314.077-.013-.107.11-.088.127-.159-.206-.126-.643-.145-.801-.034.063.112.035.21-.096.313-.13-.1-.025-.202.002-.3a.209.209 0 00-.249.17c-.015.101.067.216.178.224.108.007.218-.005.326-.012.06-.005.12-.027.199 0-.103.123-.248.127-.357.19.002.05.07.086.019.131-.053.048-.095-.001-.132-.03-.08-.063-.16-.126-.231-.197a.474.474 0 01-.157-.311.52.52 0 00-.043-.172c-.032-.074-.032-.137.033-.19-.018-.03-.028-.053-.045-.072a1.222 1.222 0 01-.196-.369c-.053-.137-.046-.264.048-.381.024-.03.05-.06.064-.095a.664.664 0 00.047-.168c.017-.165-.064-.287-.182-.387-.186-.156-.36-.322-.46-.551-.005-.011-.024-.017-.037-.026-.011.017-.024.027-.025.038-.019.185-.045.37-.052.557-.014.377.058.743.162 1.104.118.41.289.798.488 1.173.267.502.537 1.002.812 1.5.055.098.13.189.208.27.198.202.452.272.724.273.202 0 .404-.006.605-.026.295-.03.59-.073.884-.113.183-.025.365-.057.548-.08.21-.026.38.073.522.21.16.156.305.327.447.5.22.265.397.56.554.867.05.098.07.1.147.03.13-.121.26-.242.394-.36.067-.059.088-.12.067-.213a3.535 3.535 0 01-.085-.796c.002-.157.006-.314.018-.471.015-.224.03-.45.06-.672a59.114 59.114 0 01.362-2.298c.087-.493.182-.984.268-1.477.06-.347.118-.694.162-1.043.034-.273.055-.55.063-.825.011-.332.003-.665.002-.998 0-.077.004-.155-.01-.23-.028-.142-.01-.155-.162-.19a5.826 5.826 0 00-.607-.107c-.146-.018-.207-.053-.221-.19-.006-.049-.025-.098-.041-.146-.009-.025-.024-.048-.046-.09l-.025.264c-.009.096-.029.116-.127.115-.055 0-.11-.008-.164-.008-.476 0-.952-.008-1.426.032-.095.008-.173-.015-.226-.103-.04-.066-.088-.126-.134-.186-.063-.084-.086-.093-.182-.06-.195.068-.388.138-.582.21a2.71 2.71 0 00-.675.394.986.986 0 01-.323.168c-.033.01-.07.008-.127.013.02-.066.024-.114.047-.15.064-.105.135-.205.205-.306.023-.033.049-.063.073-.095l-.015-.023-.201.037c-.146.04-.296.07-.437.122-.148.053-.266.023-.386-.072a3.623 3.623 0 01-.733-.786l-.093-.132zm8.592 8.963l-.147.09c-.22.134-.44.266-.659.402-.093.058-.184.12-.27.188-.085.07-.124.161-.072.272.047.1.093.2.147.294.047.08.124.138.213.147.11.01.228.012.336-.012.217-.05.372-.205.528-.357a.291.291 0 00.087-.308c-.046-.18-.079-.365-.118-.547-.011-.052-.027-.103-.045-.169zm-.257-2.409c-.12.291-.205.597-.325.91-.151.433-.294.87-.435 1.323.036-.01.054-.01.067-.018.261-.16.522-.324.785-.484.054-.033.071-.078.065-.138-.012-.13-.024-.262-.034-.393l-.068-.886c-.008-.103-.02-.206-.029-.31-.009 0-.017-.002-.026-.004zm3.081-8.13l.099.285c.08.231.159.463.24.714l.58 1.952c.187.63.372 1.262.558 1.893.114.382.235.762.343 1.146.072.257.126.519.186.799.044.206.087.413.127.64.034.106.023.226.077.325l.025-.006-.068-.362c-.038-.206-.077-.412-.113-.638-.015-.07-.029-.141-.046-.211-.095-.396-.177-.796-.29-1.187-.196-.685-.413-1.364-.618-2.046-.165-.549-.322-1.1-.488-1.648-.069-.227-.15-.45-.226-.695l-.117-.336c-.037-.107-.075-.216-.115-.322-.04-.106-.084-.21-.127-.314a7.558 7.558 0 01-.027.01zM6.225 14.304c-.063-.001-.115.014-.134.083a.35.35 0 00.41.012 4.533 4.533 0 00-.276-.095zM5.23 11.98c-.026-.027-.057-.048-.075.002-.012.032-.007.07-.01.113.082-.037.082-.037.085-.115zm.062-1.189a.135.135 0 00-.088.056.197.197 0 00-.025.11c.005.152.01.306.026.457a.751.751 0 00.066.218c.061.136.157.167.288.101.055-.027.06-.054.025-.11a4.52 4.52 0 01-.129-.211c-.015-.068-.066-.131-.033-.207.04-.09-.076-.116-.074-.19V10.874c-.003-.038-.006-.087-.056-.083zm-.017-.968a.867.867 0 00-.467.127c-.076.045-.084.07-.05.158.034.087.07.173.115.254.064.117.09.125.21.077a.657.657 0 01.336-.053c.202.022.357.136.504.264l.092.077c.007-.006.014-.013.022-.018-.019-.105-.035-.226-.149-.264-.157-.053-.324-.075-.508-.117l-.24-.005c.24-.169.452-.044.687.009-.063-.115-.153-.147-.23-.193-.082-.05-.17-.092-.25-.144-.06-.037-.12-.08-.072-.172zm10.233.325c-.23-.01-.427.08-.608.211-.034.026-.06.065-.105.117.087.026.15.046.232.065.044-.015.088-.03.13-.046.306-.114.61-.115.904.031.126.063.237.04.366-.005-.02-.031-.03-.054-.045-.071a.986.986 0 00-.448-.273c-.14-.044-.284-.024-.426-.03zM7.99 6.483a.308.308 0 00.002.133c.08.321.156.643.242.962.104.387.27.75.456 1.103.02.037.061.08.098.087a.404.404 0 00.253-.051l-.472-.84c-.23-.448-.405-.92-.579-1.394zM10.397.497c-.2-.008-.405.004-.603.034-.236.035-.47.087-.7.152-.287.08-.569.18-.852.273-.04.013-.074.038-.11.058.028.014.05.018.07.014.287-.068.58-.085.873-.09.134-.002.269.009.402.025.19.024.382.048.57.09.456.104.874.3 1.265.556.464.306.888.66 1.257 1.078.205.232.395.475.56.739.17.274.315.561.449.856.273.601.456 1.232.6 1.876.04.173.07.348.1.524.017.104.065.167.17.19.122.028.2.105.22.251-.003.102-.06.174-.129.24a1.065 1.065 0 00-.268.358.164.164 0 00.083-.039c.08-.086.162-.172.235-.265a.56.56 0 00.13-.333c.009-.05.022-.1.024-.15.007-.124-.017-.15-.143-.168-.025-.004-.049-.014-.073-.015-.082-.007-.125-.063-.137-.131-.033-.198-.004-.355.247-.408.086-.018.174-.03.26-.042.158-.023.315-.053.473-.067.14-.012.19.033.226.167.008.029.018.057.021.087.019.179-.008.225-.141.288-.027.013-.055.024-.078.042a.148.148 0 00-.051.067c-.039.144.073.382.206.445l.673.32c.023.011.05.015.075.023l.018-.026c-.015-.008-.032-.013-.044-.024a2.27 2.27 0 00-.544-.32 4.898 4.898 0 00-.173-.075.203.203 0 01-.126-.191c-.003-.085.045-.154.128-.187l.059-.025c.099-.044.118-.076.112-.187a.384.384 0 00-.008-.063c-.067-.294-.123-.59-.205-.88a9.478 9.478 0 00-.826-2.036 7.465 7.465 0 00-1.39-1.805 4.536 4.536 0 00-1.177-.824 3.656 3.656 0 00-1.016-.328 6.155 6.155 0 00-.712-.074zm6.719 5.955c.01.014.018.028.038.034l-.022-.044-.016.01zM4.103 3.917a.062.062 0 01-.03.012.455.455 0 01-.04.039c-.01.01-.02.02-.045.04l-.363.354c-.088.085-.17.178-.266.253-.284.22-.425.53-.544.855a.132.132 0 00-.007.071c.013.055.033.108.052.168l.074.026c-.017.056-.03.105-.047.152-.058.164-.118.327-.175.491-.005.015.008.036.019.077.08-.175.158-.33.225-.489.228-.544.484-1.074.819-1.561.09-.133.182-.266.283-.401.004-.006.007-.013.022-.03.001-.016.003-.032.015-.04l.008-.017zm12.976 2.408a.023.023 0 01.009.019.073.073 0 00-.006.01.188.188 0 00.007.02l.018.022c.002-.007.007-.016.005-.021-.003-.01-.012-.018-.02-.038a1.331 1.331 0 01-.013-.012zM4.199 4.48c-.003.004-.008.008-.027.014-.005.013-.011.025-.031.047a2.085 2.085 0 01-.124.167c-.048.07-.116.055-.181.041-.134-.028-.228.016-.287.143-.089.187-.187.37-.273.56-.049.108-.11.216-.118.36.081.003.154.007.228.008h.228a2.563 2.563 0 01-.079.264c-.01.052-.022.103-.033.155l.02.004c.018-.046.037-.092.067-.153.066-.142.13-.285.2-.426.02-.04.034-.1.116-.092 0 .043.004.084 0 .124-.005.045-.017.09-.028.143.141.043.086.174.115.269.102-.022.104-.195.248-.144v.205l.017.002.439-1.059c-.13 0-.246-.02-.358.033-.024.011-.058-.001-.108-.004.075-.15.139-.278.211-.417a.128.128 0 01.025-.036c0-.015-.001-.03.008-.038l.006-.02c-.005.006-.01.011-.028.017-.004.012-.009.024-.026.045a.085.085 0 01-.032.033c-.123.157-.09.164-.258.106-.079-.027-.078-.028-.047-.144.028-.046.056-.093.098-.15 0-.016-.001-.032.007-.042L4.2 4.48zm2.073-.67c-.003.006-.007.011-.027.016-.094.125-.194.246-.28.377-.155.238-.301.481-.451.723-.14.224-.345.368-.575.481-.017.008-.04.006-.079.011.012-.059.016-.109.033-.153a6.076 6.076 0 01.229-.518l-.007-.02a.138.138 0 01-.035.025c-.028.05-.055.1-.093.164-.26.424-.443.817-.442.95.024.004.048.011.073.013.177.013.188.007.26-.165.03-.07.077-.12.147-.15l.175-.07c.044-.018.085-.057.146-.032.003.05-.01.11.014.145.042.062.044.125.047.193.002.049.017.098.026.147.029-.034.039-.065.05-.097.142-.39.277-.782.428-1.17.1-.256.22-.504.33-.756.013-.03.013-.067.03-.092V3.81zm3.987-.34c0 .045.01.084.021.123.042.16.094.318.124.48.024.133.023.27.028.406 0 .033-.019.067-.032.11-.094-.058-.047-.158-.106-.215h-.125c-.015.072-.01.152-.046.2-.066.085-.155.154-.236.227-.043.038-.078.018-.103-.025l-.046-.087c-.065.035-.117.069-.172.093-.116.051-.235.095-.35.147-.085.038-.09.053-.07.147.014.075.034.148.047.223.013.072.05.109.123.124.233.05.462.115.657.265.058-.102.058-.102.168-.151.03-.014.06-.03.092-.042.08-.03.115-.017.15.06.023.048.041.098.066.158.06-.14-.042-.267.017-.416.157.18.24.39.375.567a.235.235 0 00.022-.098c.002-.124 0-.247.002-.371 0-.034.013-.067.02-.1l.032-.003c.11.155.13.354.226.52a3.036 3.036 0 00-.01-.392c-.004-.045 0-.074.05-.088.08.036.116.14.215.158-.03-.275-.423-1.137-.798-1.635-.114-.127-.2-.28-.34-.386zm-2.667.696c-.019.034-.03.05-.037.067-.061.185-.125.37-.18.556-.031.105-.087.169-.195.19-.09.019-.178.052-.268.073-.038.009-.089.015-.118-.003-.024-.016-.025-.069-.036-.106-.064.076-.082.087-.17.047-.133-.062-.262-.135-.393-.201-.048-.025-.093-.063-.17-.03-.043.12-.091.25-.137.382-.099.28-.087.242.095.453.046.048.102.03.154.023.054-.009.106-.03.16-.036.13-.013.26-.08.367-.015.204-.064.387-.122.571-.178.05-.015.089.005.114.054.022.042.034.093.082.121.038-.056-.013-.128.063-.178l.14.241-.042-1.46zm.278.358c-.096-.01-.107.01-.11.108-.002.038-.003.078.002.115.03.2.099.386.174.57.002.006.012.01.022.015l.078-.05c.052.036.081.088.153.088.205-.002.41.014.616.012.099-.001.158.042.205.12.018.03.024.077.088.066l-.08-.394c-.05-.195-.085-.395-.172-.589-.057.057-.114.068-.18.046a.72.72 0 00-.135-.028c-.22-.028-.44-.059-.66-.08zm10.254-1.727c.089.163.155.316.139.491-.016.168.026.342-.044.516-.047-.033-.088-.082-.112-.075-.117.035-.164-.057-.227-.115a4.772 4.772 0 01-.286-.29l-.104-.113a4.856 4.856 0 01-.023.019c.035.046.07.093.11.156.04.064.084.127.122.193.034.058.065.118.031.205-.082-.01-.164-.019-.246-.032-.06-.01-.101 0-.124.07-.031.098-.037.096-.15.09.02.042.036.08.057.116.041.074.03.138-.03.196-.06.06-.118.122-.178.181a.175.175 0 01-.185.046c-.222-.061-.447-.113-.67-.174-.032-.009-.063-.04-.086-.068-.03-.04-.052-.087-.08-.13-.044-.07-.09-.138-.136-.207a.18.18 0 00-.014.105c.012.127.03.253.035.38.005.1-.024.12-.121.104-.104-.017-.206-.04-.31-.058-.064-.012-.131-.028-.202.03l.081.208c.09 0 .166-.01.237.002a.819.819 0 01.458.251c.078.083.154.168.241.26l.018-.005c-.004-.006-.008-.013-.01-.04.014-.056-.062-.118.018-.178.031.03.064.057.088.09.058.078.111.159.169.257l.089.141.024-.013a2093.819 2093.819 0 01-.427-.934c.055.007.083.007.108.016.193.07.385.142.577.216.074.028.147.06.219.094.062.028.112.018.157-.033.05-.056.102-.112.154-.167.05-.051.095-.046.132.014.016.025.026.053.04.08.071.138.143.277.217.433l.159.308.025-.011c-.044-.106-.07-.218-.138-.334-.057-.182-.168-.346-.206-.545.136.034.362.326.567.732l.057.074.018-.011a1.563 1.563 0 01-.052-.127c-.046-.145-.097-.29-.136-.436-.022-.083-.036-.173.022-.26l.109.058-.026-.207.027-.016c.022.02.05.036.065.06.073.108.143.22.215.33.01.016.029.029.043.043-.036-.217-.2-.38-.229-.626l.155.112c.014-.166.012-.319.042-.465.032-.158-.023-.297-.063-.445.024.004.036.006.055.025.092.124.183.249.277.371.02.027.05.047.069.087l.04.063.019-.015a.293.293 0 01-.053-.082 27.922 27.922 0 01-.332-.49c-.221-.311-.363-.467-.485-.521zm-6.57.327c-.003.161.092.275.069.415l-.368.087c.09.139.032.237-.052.331-.05.057-.092.122-.143.178-.037.04-.046.078-.018.126l.16.275c.029.048.072.066.128.064.076-.003.152 0 .228-.001.116-.003.216.022.275.137.006.014.02.024.044.052.004-.059-.003-.098.01-.13.016-.04.04-.099.072-.108.084-.023.173-.024.26-.03.013-.001.027.018.04.029l.071.065c.019-.11-.082-.198-.024-.31l.126.04c-.026-.123-.07-.245-.071-.366 0-.123.051-.243.115-.36.107.062.16.156.234.253.183.265.36.533.494.834.165-.078.27.068.407.088-.003-.106-.133-.441-.197-.492a.142.142 0 00-.102-.028c-.06.011-.119.039-.191.063-.025-.039-.056-.078-.077-.122a3.936 3.936 0 00-.473-.783c-.076-.094-.16-.182-.228-.26l-.391.285c-.049.035-.094.03-.132-.017l-.169-.207c-.025-.03-.053-.059-.097-.108z"></path></g>',
    },
  };

  const BRAND_COLORS = {
    workbuddy: "#0d9488",
    "doubao-work": "#2563eb",
    minimax: "#e73562",
    droid: "#059669",
    amp: "#ea580c",
    commandcode: "#475569",
    aider: "#16a34a",
    ollama: "#334155",
    llm: "#64748b",
    goose: "#0284c7",
    custom: "#cc2936",
  };

  function buildCliIcon(id) {
    const icon = el(HTML, "span", { class: "az-cli-icon", "aria-hidden": "true" });
    const spec = CLI_ICON_INNER[id];
    if (spec) {
      const suffix = "p-" + String(id).replace(/[^a-z0-9]/gi, "");
      const body = spec.body.split("__ID__").join(suffix);
      icon.innerHTML =
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${spec.vb}" width="16" height="16" ` +
        `style="width:16px;height:16px;display:block;flex-shrink:0;" aria-hidden="true">${body}</svg>`;
      return icon;
    }
    const letter = id === "doubao-work" ? "豆" : String(id || "?").charAt(0).toUpperCase();
    icon.textContent = letter;
    icon.style.background = BRAND_COLORS[id] || "#cc2936";
    icon.style.color = "#ffffff";
    return icon;
  }

  function buildCliRow(d, path, active) {
    let row = el(XUL, "hbox", { align: "center", class: "az-client" });
    let nameWrap = el(HTML, "span", { class: "az-name-wrap" });
    nameWrap.appendChild(buildCliIcon(d.id));
    nameWrap.appendChild(el(HTML, "span", { class: "az-name" }, d.label || d.name || d.id));
    row.appendChild(nameWrap);
    let desktopPath = state.desktopApps && state.desktopApps[d.id] ? state.desktopApps[d.id] : "";
    if (path) {
      row.appendChild(
        el(HTML, "span", { class: "az-badge ok", title: path }, "已安装"),
      );
    } else if (desktopPath) {
      row.appendChild(
        el(HTML, "span", { class: "az-badge warn", title: `${desktopPath}（当前无独立 CLI，请通过上方 MCP / Skill 连接）` }, "桌面端"),
      );
    } else {
      row.appendChild(
        el(HTML, "span", { class: "az-badge" }, "未安装"),
      );
    }
    if (active === d.id) {
      row.appendChild(el(HTML, "span", { class: "az-badge warn", style: "margin-left:6px" }, "默认"));
    }
    let bindInfo = state.bindings && state.bindings[d.id];
    let bindText = shortBindingText(bindInfo);
    if (bindText && (path || desktopPath)) {
      let tip = [
        bindInfo.boundModel ? `模型：${bindInfo.boundModel}` : "",
        bindInfo.boundThinking && !hasEmbeddedThinkingSuffix(bindInfo.boundModel, bindInfo.boundThinking)
          ? `思考：${bindInfo.boundThinking}`
          : "",
        bindInfo.source ? `来源：${bindInfo.source}` : "",
      ].filter(Boolean).join(" | ");
      row.appendChild(
        el(HTML, "span", { class: "az-mono", style: "margin-left:6px;opacity:.85;min-width:0;flex-shrink:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:300px", title: tip }, bindText),
      );
    }
    row.appendChild(el(XUL, "spacer", { flex: "1" }));

    if (path && active !== d.id) {
      row.appendChild(
        el(XUL, "button", {
          label: "设为默认",
          title: path,
          oncommand: () => {
            let h = api();
            if (h && typeof h.setPref === "function") h.setPref("cliBackend", d.id);
            else S("cliBackend", d.id);
            renderCLIList();
            refreshStatus();
            toast(`已切换默认 CLI：${d.label || d.id}`);
          },
        }),
      );
    }

    if (path) {
      row.appendChild(
        el(XUL, "button", {
          label: "测试",
          title: path,
          oncommand: (ev) => runTest(d.id, ev.target),
        }),
      );
    }
    return row;
  }

  function renderCLIList() {
    let list = $("az-cli-list");
    let h = api();
    if (!list || !h) return;
    while (list.firstChild) list.removeChild(list.firstChild);

    let prefs = h.getPrefs();
    let active = prefs.cliBackend || "claude";
    let presets = (typeof h.getPresets === "function" ? h.getPresets() : {}) || {};
    let defs = Object.values(presets).filter((p) => p && p.id !== "custom");
    if (!defs.length) {
      defs = [
        { id: "claude", label: "Claude Code", command: "claude" },
        { id: "codex", label: "Codex CLI", command: "codex" },
        { id: "agy", label: "Antigravity CLI", command: "agy" },
      ];
    }

    let installed = 0;
    for (let d of defs) {
      if (state.detected[d.id]) installed++;
    }

    let byId = new Map(defs.map((d) => [d.id, d]));
    let top = TOP_CLI_IDS.map((id) => byId.get(id)).filter(Boolean);
    const rank = (a) => {
      if (a.id === active) return 0;
      if (state.detected[a.id]) return 1;
      if (state.desktopApps && state.desktopApps[a.id]) return 2;
      return 3;
    };
    top.sort((a, b) => {
      let aa = rank(a);
      let ba = rank(b);
      if (aa !== ba) return aa - ba;
      return TOP_CLI_IDS.indexOf(a.id) - TOP_CLI_IDS.indexOf(b.id);
    });

    let rest = defs.filter((d) => !TOP_CLI_IDS.includes(d.id));
    rest.sort((a, b) => {
      let aa = rank(a);
      let ba = rank(b);
      if (aa !== ba) return aa - ba;
      return String(a.label || a.id).localeCompare(String(b.label || b.id));
    });

    for (let d of top) list.appendChild(buildCliRow(d, state.detected[d.id] || "", active));

    let summary = $("az-cli-summary");
    if (summary) {
      summary.textContent = `${installed} 个已安装`;
    }
    refreshStatus();
  }

  async function detectCLIs(showToast = false) {
    let h = api();
    if (!h) {
      surfaceError("Zotero.AgentZotero 尚未就绪");
      return;
    }
    let summary = $("az-cli-summary");
    if (summary) summary.textContent = "检测中…";
    try {
      const [detected, desktopApps] = await Promise.all([
        h.detectCLIs(),
        typeof h.detectDesktopApps === "function" ? h.detectDesktopApps() : Promise.resolve({}),
      ]);
      state.detected = detected || {};
      state.desktopApps = desktopApps || {};
      renderCLIList();
      if (typeof h.scanBackendBinding === "function") {
        const targets = Object.keys(state.detected).filter(
          (id) => (state.detected[id] || (state.desktopApps && state.desktopApps[id])) && id !== "python3" && id !== "pdftotext" && id !== "customPath",
        );
        await Promise.allSettled(
          targets.map(async (id) => {
            try {
              const info = await h.scanBackendBinding(id, {
                forceRefresh: Boolean(showToast),
                skipSubprocess: true,
              });
              if (info) state.bindings[id] = info;
            } catch (e) {}
          }),
        );
        renderCLIList();
      }
      if (showToast) toast("本机 CLI 与模型绑定检测完成");
    } catch (e) {
      if (summary) summary.textContent = `检测失败：${e.message || e}`;
      showResult(`检测失败：${e.message || e}`);
    }
  }

  async function runTest(backendOverride, btn) {
    let h = api();
    if (!h) return;
    let backend = backendOverride || P("cliBackend") || "claude";
    let targetBtn = btn || $("az-btn-test");
    setBusy(targetBtn, true);
    showResult("测试中…");
    let t0 = Date.now();
    try {
      let res = await h.testCLI("请只回复：连接正常", backend);
      showResult(`连接正常 · ${Date.now() - t0}ms · ${backend}`, res.text && res.text.trim() !== "连接正常" ? res.text.trim() : "");
      toast(`${backend} 连接正常`);
    } catch (e) {
      showResult(`失败：${e.message || e}`);
      toast(`${backend} 测试失败`);
    } finally {
      setBusy(targetBtn, false);
    }
  }

  function renderTranslationHealth(res) {
    let elText = $("az-tr-health-text");
    let repairBtn = $("az-btn-repair-tr");
    if (!elText) return;
    state.lastTrHealth = res || { scanned: 0, corrupted: 0 };
    const scanned = Number(state.lastTrHealth.scanned) || 0;
    const corrupted = Number(state.lastTrHealth.corrupted) || 0;
    if (repairBtn && !state.repairingTr) {
      repairBtn.setAttribute("label", t("trHealthRepair"));
    }
    if (scanned === 0) {
      elText.textContent = t("trHealthEmpty");
      elText.style.color = "";
    } else if (corrupted === 0) {
      elText.textContent = t("trHealthOk", { scanned });
      elText.style.color = "#2da44e";
    } else {
      elText.textContent = t("trHealthBad", { count: corrupted });
      elText.style.color = "#bf8700";
    }
  }

  async function runRepairTranslations() {
    let h = api();
    let elText = $("az-tr-health-text");
    let repairBtn = $("az-btn-repair-tr");
    if (!h || typeof h.scanTranslationHealth !== "function" || typeof h.repairCorruptedTranslations !== "function" || !elText) return;
    if (state.repairingTr) {
      if (typeof h.stopRepairTranslations === "function") h.stopRepairTranslations();
      return;
    }
    state.repairingTr = true;
    if (repairBtn) {
      repairBtn.setAttribute("label", t("trHealthStop"));
    }
    try {
      // Step 1: always scan first
      elText.style.color = "";
      elText.textContent = t("trHealthChecking");
      const scanRes = await h.scanTranslationHealth();
      renderTranslationHealth(scanRes);
      const found = Number(scanRes && scanRes.corrupted) || 0;
      if (found === 0) {
        toast(t("trHealthToastOk"));
        return;
      }

      // Step 2: repair corrupted papers
      elText.style.color = "#bf8700";
      elText.textContent = t("trHealthRepairing", { done: 0, total: found });
      const res = await h.repairCorruptedTranslations({
        onProgress: (info) => {
          if (!elText || !info) return;
          const bTotal = Number(info.blockTotal) || 0;
          const bDone = Number(info.blockDone) || 0;
          const donePapers = Number(info.done) || 0;
          const totalPapers = Number(info.total) || found;
          elText.textContent = bTotal > 0
            ? t("trHealthRepairingBlocks", { done: donePapers, total: totalPapers, bdone: bDone, btotal: bTotal })
            : t("trHealthRepairing", { done: donePapers, total: totalPapers });
        },
      });
      state.repairingTr = false;
      renderTranslationHealth(res.remaining || { scanned: 0, corrupted: 0 });
      const msg =
        res.failed > 0
          ? t("trHealthRepairPartial", { repaired: res.repaired, failed: res.failed })
          : t("trHealthRepairDone", { repaired: res.repaired });
      toast(msg);
    } catch (e) {
      state.repairingTr = false;
      if (repairBtn) repairBtn.setAttribute("label", t("trHealthRepair"));
      elText.textContent = String((e && e.message) || e);
      elText.style.color = "#cf222e";
    } finally {
      state.repairingTr = false;
      if (repairBtn) repairBtn.setAttribute("label", t("trHealthRepair"));
    }
  }

  async function scanTranslationHealth(showToast = false) {
    let h = api();
    let elText = $("az-tr-health-text");
    let btn = $("az-btn-repair-tr");
    if (!h || typeof h.scanTranslationHealth !== "function" || !elText) return;
    if (state.repairingTr || state.scanningTrHealth) return;
    state.scanningTrHealth = true;
    if (showToast) {
      setBusy(btn, true);
      elText.textContent = t("trHealthChecking");
    }
    try {
      let res = await h.scanTranslationHealth();
      if (!state.repairingTr) renderTranslationHealth(res);
      if (showToast) {
        const corrupted = Number(res && res.corrupted) || 0;
        toast(corrupted > 0 ? t("trHealthBad", { count: corrupted }) : t("trHealthToastOk"));
      }
    } catch (e) {
      if (showToast) {
        elText.textContent = String((e && e.message) || e);
        elText.style.color = "#cf222e";
      }
    } finally {
      state.scanningTrHealth = false;
      if (showToast) setBusy(btn, false);
    }
  }

  async function refreshAdvancedInfo() {
    let h = api();
    let elInfo = $("az-cache-info");
    if (!h || !elInfo) return;
    try {
      let stats = await h.getCacheStats();
      elInfo.textContent = t("cacheInfo", { count: stats.items, dir: stats.dir });
    } catch (e) {}
  }

  function getQuickPromptsCopy() {
    let h = api();
    let defList = (h && typeof h.getDefaultPrompts === "function" ? h.getDefaultPrompts().quickPrompts : []) || [];
    state.defaultPrompts = (h && typeof h.getDefaultPrompts === "function" ? h.getDefaultPrompts() : null) || {
      summaryPrompt: "",
      quickPrompts: [],
    };
    let raw = P("quickPromptsJson");
    let defById = new Map((defList || []).map((q) => [q.id, q]));
    let list = [];
    if (raw) {
      try {
        let parsed = JSON.parse(String(raw));
        if (Array.isArray(parsed)) {
          list = parsed
            .filter((x) => x && x.id && x.label)
            .map((x) => {
              let def = defById.get(x.id);
              return def ? Object.assign({}, x, { label: def.label }) : x;
            });
        }
      } catch (e) {}
    }
    if (!list.length) {
      list = defList.map((x) => Object.assign({}, x));
    } else {
      let byId = new Map(list.map((x) => [x.id, x]));
      for (let d of defList) {
        if (!byId.has(d.id)) list.push(Object.assign({}, d));
      }
    }
    return list;
  }

  function renderQuickPromptEditor() {
    let sel = $("az-qp-select");
    let ta = $("az-qp-text");
    if (!sel || !ta) return;
    let prevId = sel.value || "";
    state.quickPrompts = getQuickPromptsCopy();
    while (sel.firstChild) sel.removeChild(sel.firstChild);
    let popup = el(XUL, "menupopup", {});
    for (let qp of state.quickPrompts) {
      popup.appendChild(el(XUL, "menuitem", { value: qp.id, label: qp.label }));
    }
    sel.appendChild(popup);
    let target = state.quickPrompts.find((q) => q.id === prevId) || state.quickPrompts[0];
    if (target) {
      sel.value = target.id;
      ta.value = String(target.prompt || "");
    } else {
      ta.value = "";
    }
  }

  function saveQuickPromptCurrent() {
    let sel = $("az-qp-select");
    let ta = $("az-qp-text");
    if (!sel || !ta) return;
    let id = sel.value;
    let entry = state.quickPrompts.find((q) => q.id === id);
    if (!entry) return;
    entry.prompt = ta.value;
    S("quickPromptsJson", JSON.stringify(state.quickPrompts));
    let h = api();
    if (h && typeof h.notifyPromptsChanged === "function") h.notifyPromptsChanged();
  }

  function loadAllFields() {
    let h = api();
    let logo = $("az-logo");
    if (logo && h) {
      try {
        logo.setAttribute("src", h.rootURI + "icons/prefs-64.png");
      } catch (e) {}
    }
    let ver = $("az-version");
    if (ver && h && typeof h.getVersion === "function") {
      ver.textContent = "v" + h.getVersion();
    }
    if ($("az-enabled")) $("az-enabled").checked = P("enabled") !== false;
    if ($("az-autosave-item")) $("az-autosave-item").checked = P("autoSaveTranslationToItem") !== false;
    if ($("az-lib-scope")) $("az-lib-scope").value = String(P("libraryScope") || "item");
    let mineruInput = $("az-mineru-token");
    if (mineruInput) mineruInput.value = String(P("mineruApiToken") || "");
    if ($("az-parser")) $("az-parser").value = String(P("pdfParser") || "mineru");
    if ($("az-mineru-model")) $("az-mineru-model").value = String(P("mineruModelVersion") || "vlm");
    if ($("az-mineru-lang")) $("az-mineru-lang").value = String(P("mineruLanguage") || "ch");
    if ($("az-mineru-ocr")) $("az-mineru-ocr").checked = P("mineruIsOcr") !== false;
    if ($("az-auto-translate")) $("az-auto-translate").checked = P("autoTranslateOnOpen") !== false;
    if ($("az-repair-concurrency")) {
      let cur = parseInt(P("repairConcurrency"), 10);
      $("az-repair-concurrency").value = String(Number.isFinite(cur) && cur >= 1 ? Math.min(50, cur) : 20);
    }
    if ($("az-auto-clean")) $("az-auto-clean").checked = P("autoCleanMarkdown") !== false;
    if ($("az-view-mode")) $("az-view-mode").value = String(P("defaultViewMode") || "side-by-side");
    if ($("az-custom-tpl")) $("az-custom-tpl").value = String(P("customTemplate") || "");
    if ($("az-target-lang")) $("az-target-lang").value = String(P("targetLang") || "简体中文");
    if ($("az-extract-img")) $("az-extract-img").checked = !!P("extractImages");
    if ($("az-sync-images")) $("az-sync-images").checked = P("syncImages") === true;
    if ($("az-glossary-first")) $("az-glossary-first").checked = P("translateGlossaryFirst") !== false;
    if ($("az-include-ctx")) $("az-include-ctx").checked = P("includeFulltextContext") !== false;
    if ($("az-tr-sys")) $("az-tr-sys").value = String(P("translateSystemPrompt") || "");
    if ($("az-ex-sys")) $("az-ex-sys").value = String(P("explainSystemPrompt") || "");
    let defPrompts = h && typeof h.getDefaultPrompts === "function" ? h.getDefaultPrompts() : { summaryPrompt: "" };
    if ($("az-sum-prompt")) $("az-sum-prompt").value = String(P("summaryPrompt") || defPrompts.summaryPrompt || "");
    renderQuickPromptEditor();
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;
    // Ignore spurious XUL command events fired while the pane is inserted
    state.armedAt = Date.now() + 400;
    let root = $("agent-zotero-prefs");
    if (root) {
      root.addEventListener(
        "command",
        (ev) => {
          if (Date.now() < state.armedAt) {
            ev.stopPropagation();
            ev.preventDefault();
          }
        },
        true,
      );
    }

    state.lang = detectLang();
    applyI18n();
    loadAllFields();
    bindLang();
    refreshToggleLabels();

    bindCheck("az-enabled", "enabled", () => {
      let h = api();
      let on = !!$("az-enabled")?.checked;
      if (h && typeof h.setEnabled === "function") h.setEnabled(on);
      refreshStatus();
      toast(on ? "已启用 Agent-Zotero" : "已停用 Agent-Zotero");
    });
    bindCheck("az-autosave-item", "autoSaveTranslationToItem");
    bindMenu("az-lib-scope", "libraryScope", () => toast("已保存检索范围"));

    // MinerU API Key input + Show/Hide + link (matches Zotero-Agent verbatim)
    let mineruInput = $("az-mineru-token");
    if (mineruInput) {
      let tokTimer = null;
      const flushKey = () => {
        if (tokTimer) {
          window.clearTimeout(tokTimer);
          tokTimer = null;
        }
        let v = mineruInput.value.trim();
        let h = api();
        let store = h && h.shared && h.shared.MineruStore;
        if (store && typeof store.saveToken === "function") {
          store.saveToken(v).catch(() => {});
        } else if (h && typeof h.setMineruToken === "function") {
          h.setMineruToken(v).catch(() => {});
        } else {
          S("mineruApiToken", v);
        }
        refreshStatus();
      };
      mineruInput.addEventListener("change", () => {
        flushKey();
        toast(mineruInput.value.trim() ? "MinerU API Key 已保存" : "已清除 MinerU API Key");
      });
      mineruInput.addEventListener("blur", flushKey);
      mineruInput.addEventListener("input", () => {
        let v = mineruInput.value.trim();
        let h = api();
        let store = h && h.shared && h.shared.MineruStore;
        if (store && typeof store.scheduleSaveToken === "function") {
          store.scheduleSaveToken(v);
          return;
        }
        S("mineruApiToken", v);
        if (tokTimer) window.clearTimeout(tokTimer);
        tokTimer = window.setTimeout(flushKey, 300);
      });
    }
    $("az-mineru-toggle")?.addEventListener("command", () => {
      if (!mineruInput) return;
      let show = mineruInput.getAttribute("type") !== "text";
      mineruInput.setAttribute("type", show ? "text" : "password");
      $("az-mineru-toggle").setAttribute("label", show ? t("hide") : t("show"));
    });
    $("az-mineru-test")?.addEventListener("command", async () => {
      let btn = $("az-mineru-test");
      let out = $("az-mineru-result");
      let h = api();
      if (!h || typeof h.testMineruToken !== "function") return;
      setBusy(btn, true);
      if (out) out.textContent = "正在校验 MinerU API Key…";
      try {
        let tok = mineruInput ? mineruInput.value.trim() : "";
        let res = await h.testMineruToken(tok);
        if (out) out.textContent = `✓ ${res.message}`;
        toast("MinerU API Key 有效");
      } catch (e) {
        if (out) out.textContent = `✗ ${e.message || e}`;
        toast("MinerU 校验失败");
      } finally {
        setBusy(btn, false);
      }
    });
    $("az-mineru-link")?.addEventListener("click", () => {
      try {
        Zotero.launchURL("https://mineru.net/apiManage");
      } catch (e) {}
    });

    bindMenu("az-parser", "pdfParser", () => {
      refreshStatus();
      toast("已保存默认解析引擎");
    });
    bindCheck("az-extract-img", "extractImages");
    bindCheck("az-sync-images", "syncImages");
    const syncMineru = (k, v) => {
      try {
        if (typeof Zotero !== "undefined" && Zotero.AgentMCP && typeof Zotero.AgentMCP.syncMineruOption === "function") {
          Zotero.AgentMCP.syncMineruOption(k, v);
        } else if (typeof Zotero !== "undefined" && Zotero.Prefs) {
          Zotero.Prefs.set("zotero-agent-mcp." + k, v);
        }
      } catch (e) {}
    };
    bindCheck("az-mineru-ocr", "mineruIsOcr", () => syncMineru("mineruIsOcr", !!$("az-mineru-ocr")?.checked));
    bindCheck("az-auto-clean", "autoCleanMarkdown");
    bindMenu("az-mineru-model", "mineruModelVersion", (v) => {
      syncMineru("mineruModelVersion", v);
      toast("已保存 MinerU 模型版本");
    });
    bindMenu("az-mineru-lang", "mineruLanguage", (v) => {
      syncMineru("mineruLanguage", v);
      toast("已保存 MinerU 文档语言");
    });

    $("az-btn-detect")?.addEventListener("command", () => detectCLIs(true));
    $("az-btn-test")?.addEventListener("command", () => runTest());
    bindInput("az-custom-tpl", "customTemplate", false);
    $("az-btn-use-custom")?.addEventListener("command", () => {
      let h = api();
      S("customTemplate", ($("az-custom-tpl")?.value || "").trim());
      if (h && typeof h.setPref === "function") h.setPref("cliBackend", "custom");
      else S("cliBackend", "custom");
      renderCLIList();
      toast("已切换为自定义 CLI");
    });

    bindMenu("az-view-mode", "defaultViewMode", () => toast("已保存默认对照模式"));
    {
      const tlInput = $("az-target-lang");
      if (tlInput) {
        const applyTargetLang = () => {
          const next = String(tlInput.value || "").trim() || "简体中文";
          if (tlInput.value !== next) tlInput.value = next;
          const prev = String(P("targetLang") || "简体中文").trim();
          if (next === prev) return;
          const h = api();
          if (h && typeof h.setPref === "function") h.setPref("targetLang", next);
          else S("targetLang", next);
          // Immediately refresh prompt textareas to reflect language-adapted defaults
          refreshPromptFields(next);
          toast(t("targetLangSynced", { lang: next }));
        };
        tlInput.addEventListener("change", applyTargetLang);
        tlInput.addEventListener("blur", applyTargetLang);
      }
    }
    bindCheck("az-auto-translate", "autoTranslateOnOpen");
    bindCheck("az-glossary-first", "translateGlossaryFirst");
    bindCheck("az-include-ctx", "includeFulltextContext");
    $("az-repair-concurrency")?.addEventListener("change", (ev) => {
      let v = parseInt(ev.target.value, 10);
      if (!Number.isFinite(v) || v < 1) v = 20;
      v = Math.min(50, v);
      ev.target.value = String(v);
      S("repairConcurrency", v);
    });
    $("az-btn-repair-tr")?.addEventListener("command", () => runRepairTranslations());

    $("az-adv-toggle")?.addEventListener("command", () => {
      let box = $("az-advanced");
      if (!box) return;
      let show = box.hasAttribute("hidden");
      box.toggleAttribute("hidden", !show);
      $("az-adv-toggle").setAttribute("label", show ? t("collapse") : t("expand"));
      if (show) refreshAdvancedInfo();
    });

    bindInput("az-tr-sys", "translateSystemPrompt", false);
    bindInput("az-ex-sys", "explainSystemPrompt", false);
    bindInput("az-sum-prompt", "summaryPrompt", false);
    $("az-qp-select")?.addEventListener("command", () => {
      let id = $("az-qp-select")?.value;
      let entry = state.quickPrompts.find((q) => q.id === id);
      if ($("az-qp-text")) $("az-qp-text").value = entry ? String(entry.prompt || "") : "";
    });
    $("az-qp-text")?.addEventListener("input", saveQuickPromptCurrent);
    $("az-qp-text")?.addEventListener("change", saveQuickPromptCurrent);
    $("az-qp-reset")?.addEventListener("command", () => {
      let id = $("az-qp-select")?.value;
      let defItem = (state.defaultPrompts.quickPrompts || []).find((q) => q.id === id);
      let entry = state.quickPrompts.find((q) => q.id === id);
      if (!defItem || !entry) return;
      entry.prompt = defItem.prompt;
      if ($("az-qp-text")) $("az-qp-text").value = defItem.prompt;
      S("quickPromptsJson", JSON.stringify(state.quickPrompts));
      let h = api();
      if (h && typeof h.notifyPromptsChanged === "function") h.notifyPromptsChanged();
      toast(`已恢复「${entry.label}」默认提示词`);
    });

    $("az-btn-open-cache")?.addEventListener("command", () => {
      let h = api();
      if (h && typeof h.openCacheDir === "function") h.openCacheDir();
    });
    $("az-btn-clear-cache")?.addEventListener("command", async () => {
      let h = api();
      if (!h) return;
      await h.clearCache();
      await refreshAdvancedInfo();
      await scanTranslationHealth(false);
      toast("已清理全部本地缓存");
    });
    $("az-btn-reset")?.addEventListener("command", () => {
      let h = api();
      if (!h) return;
      h.resetPrefs();
      let store = h.shared && h.shared.MineruStore;
      if (store && typeof store.saveToken === "function") {
        store.saveToken("").catch(() => {});
      }
      let prefsStore = h.shared && h.shared.PrefsStore;
      if (prefsStore && typeof prefsStore.setMcp === "function") {
        prefsStore.setMcp("uiLang", "");
      }
      state.lang = detectLang();
      if ($("az-ui-lang")) $("az-ui-lang").value = state.lang;
      applyI18n();
      loadAllFields();
      refreshToggleLabels();
      refreshStatus();
      renderCLIList();
      toast("已恢复默认设置");
    });

    const scheduleTrHealthRefresh = () => {
      if (state.repairingTr || state.scanningTrHealth) return;
      if (state.trHealthTimer) window.clearTimeout(state.trHealthTimer);
      state.trHealthTimer = window.setTimeout(() => {
        state.trHealthTimer = null;
        if (!window.document.hidden) scanTranslationHealth(false);
      }, 300);
    };
    const onVisibilityChange = () => {
      if (!window.document.hidden) scheduleTrHealthRefresh();
    };
    window.addEventListener("focus", scheduleTrHealthRefresh);
    window.document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("unload", () => {
      if (state.trHealthTimer) {
        window.clearTimeout(state.trHealthTimer);
        state.trHealthTimer = null;
      }
      window.removeEventListener("focus", scheduleTrHealthRefresh);
      window.document.removeEventListener("visibilitychange", onVisibilityChange);
    }, { once: true });

    window.requestAnimationFrame(() => {
      detectCLIs(false);
      scanTranslationHealth(false);
    });
  }

  function start() {
    if (window.document.getElementById("agent-zotero-prefs")) return init();
    let observer = new MutationObserver(() => {
      if (!window.document.getElementById("agent-zotero-prefs")) return;
      observer.disconnect();
      init();
    });
    try {
      observer.observe(window.document.documentElement, { childList: true, subtree: true });
    } catch (e) {
      return;
    }
    window.setTimeout(() => {
      try {
        observer.disconnect();
      } catch (e) {}
    }, 10000);
  }

  function surfaceError(msg) {
    try {
      let box = window.document.getElementById("az-cli-summary");
      if (box) box.textContent = `初始化失败：${msg}`;
    } catch (e) {}
  }

  try {
    start();
  } catch (e) {
    surfaceError(String((e && e.message) || e));
    try {
      Zotero.logError(e);
    } catch (e2) {}
  }
})();
