/* Zotero-Agent-Zotero — Shared Preference Pane UI Helpers
 * Reusable across plugin/prefs.js (Zotero-Agent) and plugin/agent-zotero/prefs/preferences.js (Agent-Zotero).
 */

(function (global) {
  "use strict";

  function $(doc, id) {
    return doc ? doc.getElementById(id) : null;
  }

  function createEl(doc, tag, attrs = {}, children = []) {
    const node = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class" || k === "className") node.className = String(v);
      else if (k === "text") node.textContent = String(v);
      else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else {
        node.setAttribute(k, v === true ? "" : String(v));
      }
    }
    for (const c of children) {
      if (c === undefined || c === null || c === false) continue;
      node.appendChild(typeof c === "string" ? doc.createTextNode(c) : c);
    }
    return node;
  }

  function setBusy(el, busy) {
    if (!el) return;
    if (typeof el.toggleAttribute === "function") {
      el.toggleAttribute("disabled", Boolean(busy));
    } else if (busy) {
      el.setAttribute("disabled", "disabled");
    } else {
      el.removeAttribute("disabled");
    }
  }

  function createToast(doc, toastId, durationMs = 2400) {
    let timer = null;
    return function showToast(msg, isError = false, ms = durationMs) {
      const node = $(doc, toastId);
      if (!node) return;
      node.textContent = String(msg || "");
      node.classList.toggle("err", Boolean(isError));
      node.removeAttribute("hidden");
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        node.setAttribute("hidden", "");
      }, ms);
    };
  }

  function waitForPaneElement(doc, targetId, onReady, timeoutMs = 10000) {
    if ($(doc, targetId)) {
      onReady();
      return () => {};
    }
    const ObserverCtor = (doc.defaultView && doc.defaultView.MutationObserver) || global.MutationObserver;
    if (!ObserverCtor || !doc.documentElement) {
      const t = setTimeout(onReady, 50);
      return () => clearTimeout(t);
    }
    let done = false;
    const mo = new ObserverCtor(() => {
      if (!done && $(doc, targetId)) {
        done = true;
        mo.disconnect();
        clearTimeout(timer);
        onReady();
      }
    });
    mo.observe(doc.documentElement, { childList: true, subtree: true });
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        mo.disconnect();
      }
    }, timeoutMs);
    return () => {
      done = true;
      mo.disconnect();
      clearTimeout(timer);
    };
  }

  const exported = {
    $,
    createEl,
    setBusy,
    createToast,
    waitForPaneElement,
  };

  global.ZoteroAgentPrefsUI = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof _globalThis !== "undefined" ? _globalThis : globalThis);
