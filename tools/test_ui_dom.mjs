#!/usr/bin/env node
// Lightweight zero-dependency DOM regression tests for reader.js, agent.js, prefs-ui.js and companion confirmation.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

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

function makeMiniDOM() {
  const nodes = new Map();
  const makeEl = (tag) => {
    const attrs = new Map();
    const classes = new Set();
    const listeners = new Map();
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      style: {},
      dataset: {},
      textContent: "",
      value: "",
      hidden: false,
      disabled: false,
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        toggle(c, force) {
          const next = force === undefined ? !classes.has(c) : Boolean(force);
          if (next) classes.add(c);
          else classes.delete(c);
          return next;
        },
        contains(c) { return classes.has(c); },
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === "id") nodes.set(String(v), el);
        if (k === "disabled") el.disabled = true;
        if (k === "hidden") el.hidden = true;
      },
      getAttribute(k) { return attrs.get(k); },
      removeAttribute(k) {
        attrs.delete(k);
        if (k === "disabled") el.disabled = false;
        if (k === "hidden") el.hidden = false;
      },
      toggleAttribute(k, force) {
        const next = force === undefined ? !attrs.has(k) : Boolean(force);
        if (next) el.setAttribute(k, "");
        else el.removeAttribute(k);
        return next;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      appendChild(child) { children.push(child); return child; },
      removeChild(child) {
        const i = children.indexOf(child);
        if (i >= 0) children.splice(i, 1);
      },
      select() {},
      get children() { return children; },
    };
    return el;
  };
  const body = makeEl("body");
  const documentElement = makeEl("html");
  return {
    body,
    documentElement,
    createElement: makeEl,
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
    getElementById: (id) => nodes.get(id) || null,
    execCommand: (cmd) => cmd === "copy",
  };
}

console.log("Running lightweight UI DOM tests...");

await test("prefs-ui creates elements, toggles disabled/hidden and shows toast", async () => {
  const doc = makeMiniDOM();
  const toastEl = doc.createElement("div");
  toastEl.setAttribute("id", "t");
  toastEl.setAttribute("hidden", "");
  doc.body.appendChild(toastEl);

  const ctx = { setTimeout, clearTimeout };
  ctx._globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "plugin/shared/prefs-ui.js"), "utf8"), ctx);
  const ui = ctx.ZoteroAgentPrefsUI;
  const btn = ui.createEl(doc, "button", { id: "b", class: "primary", text: "OK" });
  doc.body.appendChild(btn);
  ui.setBusy(btn, true);
  assert.equal(btn.disabled, true);
  ui.setBusy(btn, false);
  assert.equal(btn.disabled, false);

  const toast = ui.createToast(doc, "t", 5000);
  toast("Saved", false);
  assert.equal(toastEl.hidden, false);
  assert.equal(toastEl.textContent, "Saved");
});

await test("reader.js applyTheme preserves all 4 themes and isColVisibleForSearch honors cc-block-single", () => {
  const src = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/reader.js"), "utf8");
  const themeStart = src.indexOf("  function applyTheme(theme)");
  const themeEnd = src.indexOf("  const VALID_FONTS =", themeStart);
  const visStart = src.indexOf("  function isColVisibleForSearch(card, col)");
  const visEnd = src.indexOf("  function highlightSearchInCol(", visStart);
  const doc = makeMiniDOM();
  const ctx = { document: doc, state: { viewMode: "target" } };
  vm.runInNewContext(src.slice(themeStart, themeEnd) + "\n" + src.slice(visStart, visEnd), ctx);

  for (const t of ["light", "sepia", "dark", "black"]) {
    ctx.applyTheme(t);
    assert.equal(doc.documentElement.getAttribute("data-theme"), t);
  }
  ctx.applyTheme("invalid");
  assert.equal(doc.documentElement.getAttribute("data-theme"), "light");

  const srcCol = doc.createElement("div");
  const dstCol = doc.createElement("div");
  dstCol.classList.add("cc-col-dst");
  const singleCard = doc.createElement("div");
  singleCard.classList.add("cc-block-single");
  const normalCard = doc.createElement("div");
  assert.equal(ctx.isColVisibleForSearch(singleCard, srcCol), true);
  assert.equal(ctx.isColVisibleForSearch(normalCard, srcCol), false);
  assert.equal(ctx.isColVisibleForSearch(normalCard, dstCol), true);
});

await test("agent.js copyTextToClipboard falls back cleanly to execCommand('copy')", async () => {
  const src = fs.readFileSync(path.join(ROOT, "plugin/agent-zotero/content/agent.js"), "utf8");
  const start = src.indexOf("  function copyTextToClipboard(text)");
  const end = src.indexOf("  function renderMd(text)", start);
  const doc = makeMiniDOM();
  let copied = false;
  doc.execCommand = (cmd) => {
    copied = cmd === "copy";
    return copied;
  };
  const ctx = { document: doc, navigator: {}, Promise };
  vm.runInNewContext(src.slice(start, end), ctx);
  const ok = await ctx.copyTextToClipboard("hello world");
  assert.equal(ok, true);
  assert.equal(copied, true);
});

await test("confirmIfCompanion prompts only for companion header and ignores external MCP", () => {
  const src = fs.readFileSync(path.join(ROOT, "plugin/zotero-agent-mcp.js"), "utf8");
  const start = src.indexOf("  function confirmIfCompanion(");
  const end = src.indexOf("  const hDeleteItem =", start);
  let promptCount = 0;
  let answer = true;
  class ABError extends Error {
    constructor(status, code, msg) { super(msg); this.status = status; this.code = code; }
  }
  const ctx = {
    ABError,
    Zotero: { getMainWindow: () => ({}) },
    Services: {
      prompt: {
        confirm: () => { promptCount++; return answer; },
      },
    },
  };
  vm.runInNewContext(src.slice(start, end), ctx);

  // External MCP client (no header): zero prompts
  ctx.confirmIfCompanion({ headers: {} }, "Delete", "msg");
  assert.equal(promptCount, 0);

  // Companion CLI allowed
  ctx.confirmIfCompanion({ headers: { "x-zotero-agent-confirm": "companion" } }, "Delete", "msg");
  assert.equal(promptCount, 1);

  // Companion CLI rejected
  answer = false;
  assert.throws(
    () => ctx.confirmIfCompanion({ headers: { "x-zotero-agent-confirm": "companion" } }, "Delete", "msg"),
    (err) => err.status === 403 && err.code === "user_cancelled"
  );
  assert.equal(promptCount, 2);
});

console.log(`\nALL ${passed} UI DOM tests passed!`);
