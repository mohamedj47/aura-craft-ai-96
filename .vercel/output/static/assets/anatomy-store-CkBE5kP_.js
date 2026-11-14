import { t as e } from "./createLucideIcon-DEAcbxPR.js";
var t = e(`compass`, [
    [`circle`, { cx: `12`, cy: `12`, r: `10`, key: `1mglay` }],
    [
      `path`,
      {
        d: `m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z`,
        key: `9ktpf1`,
      },
    ],
  ]),
  n = `auracraft_anatomy_source_image`,
  r = `auracraft_anatomy_applied_engine_image`,
  i = ``,
  a = null;
function o(e) {
  if (!e || typeof e != `string`) return !1;
  let t = e.trim();
  return t.length === 0 || t === `undefined` || t === `null` || t === `[object Object]`
    ? !1
    : !!(
        t.startsWith(`data:image/`) ||
        t.startsWith(`blob:`) ||
        t.startsWith(`http://`) ||
        t.startsWith(`https://`) ||
        t.startsWith(`/`)
      );
}
function s() {
  if (typeof window < `u`)
    try {
      let e = sessionStorage.getItem(n) || localStorage.getItem(n);
      if (e) {
        if (o(e)) return ((i = e), e);
        try {
          (sessionStorage.removeItem(n), localStorage.removeItem(n));
        } catch {}
      }
    } catch {}
  return o(i) ? i : ``;
}
function c(e) {
  if (!o(e)) {
    if (!e && ((i = ``), typeof window < `u`))
      try {
        (sessionStorage.removeItem(n), localStorage.removeItem(n));
      } catch {}
    return;
  }
  if (((i = e), typeof window < `u`)) {
    try {
      sessionStorage.setItem(n, e);
    } catch {}
    try {
      localStorage.setItem(n, e);
    } catch {}
  }
}
function l() {
  if (a) return a;
  if (typeof window < `u`)
    try {
      let e = sessionStorage.getItem(r) || localStorage.getItem(r);
      if (e) return ((a = JSON.parse(e)), a);
    } catch {}
  return null;
}
function u(e) {
  if (((a = e), typeof window < `u`)) {
    try {
      let t = JSON.stringify(e);
      (sessionStorage.setItem(r, t), localStorage.setItem(r, t));
    } catch {}
    window.dispatchEvent(new CustomEvent(`auracraft:anatomy-applied`, { detail: e }));
  }
}
export { c as a, u as i, s as n, t as o, o as r, l as t };
