/* Zotero-Agent-Zotero — Shared Platform, Path & Atomic IO Helpers */

(function (global) {
  "use strict";

  function isWindows() {
    try {
      if (global.Zotero && typeof global.Zotero.isWin === "boolean") {
        return global.Zotero.isWin;
      }
    } catch (e) {}
    try {
      const appInfo = global.Services && global.Services.appinfo;
      if (appInfo && appInfo.OS) return /^WINNT/i.test(appInfo.OS);
    } catch (e) {}
    try {
      if (typeof process !== "undefined" && process.platform) {
        return process.platform === "win32";
      }
    } catch (e) {}
    return false;
  }

  function normalizePath(p, winOverride) {
    const raw = String(p || "").trim();
    if (!raw) return "";
    const win = typeof winOverride === "boolean" ? winOverride : isWindows();
    if (!win) {
      return raw.replace(/\/{2,}/g, "/");
    }
    let out = raw.replace(/\//g, "\\");
    if (out.startsWith("\\\\")) {
      out = "\\\\" + out.slice(2).replace(/\\{2,}/g, "\\");
    } else {
      out = out.replace(/\\{2,}/g, "\\");
    }
    return out;
  }

  function joinPath(base, ...parts) {
    const win = isWindows();
    const cleanParts = [];
    for (const raw of parts) {
      const s = String(raw || "").trim();
      if (!s) continue;
      for (const seg of s.split(/[\\/]+/)) {
        if (seg && seg !== ".") cleanParts.push(seg);
      }
    }
    let cur = normalizePath(base, win);
    if (global.PathUtils && typeof global.PathUtils.join === "function" && cur && cleanParts.length) {
      try {
        let p = cur;
        for (const seg of cleanParts) {
          p = global.PathUtils.join(p, seg);
        }
        return p;
      } catch (e) {}
    }
    const sep = win ? "\\" : "/";
    for (const seg of cleanParts) {
      if (!cur) cur = seg;
      else if (cur.endsWith("/") || cur.endsWith("\\")) cur += seg;
      else cur += sep + seg;
    }
    return normalizePath(cur, win);
  }

  function parentDirPath(p) {
    const norm = normalizePath(p);
    if (!norm) return "";
    if (global.PathUtils && typeof global.PathUtils.parent === "function") {
      try {
        const res = global.PathUtils.parent(norm);
        if (res) return res;
      } catch (e) {}
    }
    const trimmed = norm.replace(/[\\/]+$/, "");
    const idx = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"));
    if (idx <= 0) return trimmed.startsWith("/") ? "/" : trimmed;
    if (idx === 2 && /^[A-Za-z]:/.test(trimmed)) return trimmed.slice(0, 3);
    return trimmed.slice(0, idx);
  }

  function envVar(name) {
    if (!name) return "";
    try {
      const comp = global.Components;
      if (comp && comp.classes && comp.interfaces) {
        const env = comp.classes["@mozilla.org/process/environment;1"].getService(
          comp.interfaces.nsIEnvironment
        );
        if (env && typeof env.get === "function") {
          return String(env.get(name) || "");
        }
      }
    } catch (e) {}
    try {
      if (typeof process !== "undefined" && process.env) {
        return String(process.env[name] || "");
      }
    } catch (e) {}
    return "";
  }

  function homeDirPath() {
    try {
      if (global.Services && global.Services.dirsvc) {
        const f = global.Services.dirsvc.get("Home", global.Ci ? global.Ci.nsIFile : global.Components.interfaces.nsIFile);
        if (f && f.path) return normalizePath(f.path);
      }
    } catch (e) {}
    try {
      if (global.PathUtils && global.PathUtils.homeDir) {
        return normalizePath(global.PathUtils.homeDir);
      }
    } catch (e) {}
    const fromEnv = envVar("HOME") || envVar("USERPROFILE");
    return fromEnv ? normalizePath(fromEnv) : "";
  }

  function expandPath(raw, winOverride) {
    const win = typeof winOverride === "boolean" ? winOverride : isWindows();
    let s = String(raw || "").trim();
    if (!s) return "";
    if (s === "~" || s.startsWith("~/") || s.startsWith("~\\")) {
      const home = homeDirPath();
      if (home) s = home + s.slice(1);
    }
    if (win) {
      s = s.replace(/%([^%]+)%/g, (m, k) => {
        const v = envVar(k);
        return v || m;
      });
    } else {
      s = s.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g, (m, k1, k2) => {
        const v = envVar(k1 || k2);
        return v || m;
      });
    }
    return normalizePath(s, win);
  }

  function randomString(len = 8) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let s = "";
    for (let i = 0; i < len; i++) {
      s += chars[Math.floor(Math.random() * chars.length)];
    }
    return s;
  }

  async function atomicWriteUTF8(path, text) {
    const dest = normalizePath(path);
    const tmp = `${dest}.tmp-${Date.now()}-${randomString(4)}`;
    try {
      await global.IOUtils.writeUTF8(dest, text, { tmpPath: tmp });
    } catch (e) {
      try {
        await global.IOUtils.writeUTF8(tmp, text);
        await global.IOUtils.move(tmp, dest);
      } catch (e2) {
        await global.IOUtils.remove(tmp, { ignoreAbsent: true }).catch(() => {});
        throw e2;
      }
    }
    return dest;
  }

  async function writeIfChanged(path, text) {
    const dest = normalizePath(path);
    try {
      if (await global.IOUtils.exists(dest)) {
        const cur = await global.IOUtils.readUTF8(dest);
        if (cur === text) return false;
      }
    } catch (e) {}
    await atomicWriteUTF8(dest, text);
    return true;
  }

  function createKeyedQueue() {
    const queues = new Map();
    return function runExclusive(key, fn) {
      const k = String(key || "__default__");
      const prev = queues.get(k) || Promise.resolve();
      const next = prev.then(
        () => fn(),
        () => fn()
      );
      queues.set(
        k,
        next.finally(() => {
          if (queues.get(k) === next) queues.delete(k);
        })
      );
      return next;
    };
  }

  function safeFileURI(filePath) {
    const norm = normalizePath(filePath);
    if (!norm) return "";
    try {
      if (global.Services && global.Services.io && global.Zotero && global.Zotero.File) {
        return global.Services.io.newFileURI(global.Zotero.File.pathToFile(norm)).spec;
      }
    } catch (e) {}
    if (/^[A-Za-z]:\\/.test(norm)) {
      const encoded = norm
        .replace(/\\/g, "/")
        .split("/")
        .map((seg, i) => (i === 0 ? seg : encodeURIComponent(seg)))
        .join("/");
      return "file:///" + encoded;
    }
    return "file://" + norm.split("/").map((seg) => encodeURIComponent(seg)).join("/");
  }

  const exported = {
    isWindows,
    normalizePath,
    joinPath,
    parentDirPath,
    envVar,
    homeDirPath,
    expandPath,
    randomString,
    atomicWriteUTF8,
    writeIfChanged,
    createKeyedQueue,
    safeFileURI,
  };

  global.ZoteroAgentPlatform = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof _globalThis !== "undefined" ? _globalThis : globalThis);
