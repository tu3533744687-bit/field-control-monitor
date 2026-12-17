// ==UserScript==
// @name         星炎云场控+审核一体化（双课程·标签页音频ASR定位）
// @namespace    marscrm-field-monitor
// @version      0.7.0
// @description  自更新加载器壳：每次打开场控页自动拉取 GitHub 最新主代码运行，刷新即最新，不用再手动更新油猴脚本。拉不到时用缓存的上一版。
// @match        https://assistant.marscrm.cn/*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        unsafeWindow
// @connect      raw.githubusercontent.com
// @updateURL    https://raw.githubusercontent.com/tu3533744687-bit/field-control-monitor/main/field-control.user.js
// @downloadURL  https://raw.githubusercontent.com/tu3533744687-bit/field-control-monitor/main/field-control.user.js
// ==/UserScript==
(() => {
'use strict';
// ===== 自更新加载器 v0.7.0（壳，基本不用再改）=====
// 主代码在 GitHub field-control-main.user.js，后续改版只推主代码并升其 @version/SCRIPT_VERSION。
// 本壳每次页面加载拉最新主代码注入页面上下文执行（主代码 grant none、不用 GM_*，与旧版运行环境一致）；
// 拉取失败/超时 3 秒用 GM 缓存的上一版；首次无缓存且拉不到则页面左下角提示。
const MAIN_URL = 'https://raw.githubusercontent.com/tu3533744687-bit/field-control-monitor/main/field-control-main.user.js';
const CACHE_KEY = 'fieldControlMainCodeCacheV1';
const pageWindow = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;
if (pageWindow.__fieldLoaderV07) return; // 同一页面只执行一次
pageWindow.__fieldLoaderV07 = true;

function stripHeader(code) {
  return code.replace(/^\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\s*/, '');
}
function looksValid(code) {
  return typeof code === 'string' && code.length > 10000 &&
    code.includes('SCRIPT_VERSION') && code.includes('__fieldAuditV04');
}
function tip(msg) {
  try {
    const d = document.createElement('div');
    d.textContent = msg;
    d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:999999;background:#7a1f1f;color:#fff;' +
      'font-size:12px;padding:6px 10px;border-radius:6px;max-width:70vw';
    (document.body || document.documentElement).appendChild(d);
    setTimeout(() => d.remove(), 15000);
  } catch (e) { /* 页面还没 body 时静默 */ }
}
function runCode(code, source) {
  const body = stripHeader(code);
  // 优先注入 <script> 在页面上下文执行（与旧版 grant none 完全一致）
  try {
    const s = document.createElement('script');
    s.textContent = body;
    (document.head || document.documentElement).appendChild(s);
    s.remove();
  } catch (e) { /* 落到下面兜底 */ }
  // CSP 可能拦内联脚本：注入后主代码没启动则在沙箱里 eval 兜底
  setTimeout(() => {
    if (!pageWindow.__fieldAuditV04) {
      try { (0, eval)(body); } catch (e) { tip('场控插件启动失败（' + source + '）：' + e.message); }
    }
  }, 600);
}
function runCache(reason) {
  let cached = '';
  try { cached = GM_getValue(CACHE_KEY, '') || ''; } catch (e) { /* ignore */ }
  if (looksValid(cached)) { runCode(cached, '缓存版'); return true; }
  tip('场控插件：拉取最新版失败（' + reason + '），且无缓存可用，请检查网络后刷新');
  return false;
}
try {
  GM_xmlhttpRequest({
    method: 'GET',
    url: MAIN_URL + '?t=' + Date.now(), // 破 raw CDN 缓存，刷新即最新
    timeout: 3000,
    nocache: true,
    onload: (res) => {
      const code = (res && res.status >= 200 && res.status < 300) ? res.responseText : '';
      if (looksValid(code)) {
        try { GM_setValue(CACHE_KEY, code); } catch (e) { /* 缓存失败不影响运行 */ }
        runCode(code, '最新版');
      } else {
        runCache('HTTP ' + (res && res.status));
      }
    },
    onerror: () => runCache('网络错误'),
    ontimeout: () => runCache('超时3秒'),
  });
} catch (e) {
  runCache(String(e && e.message || e));
}
})();
