import { t as e } from "./index-D-5en6Tc.js";
import { t } from "./createLucideIcon-DEAcbxPR.js";
var n = t(`video`, [
    [
      `path`,
      {
        d: `m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5`,
        key: `ftymec`,
      },
    ],
    [`rect`, { x: `2`, y: `6`, width: `14`, height: `12`, rx: `2`, key: `158x01` }],
  ]),
  r = `auracraft_db`,
  i = `generated_images`,
  a = `generated_videos`,
  o = 3,
  s = `generated-images`,
  c = `auracraft_cached_images`,
  l = `auracraft_cached_videos`,
  u = new Map(),
  d = new Set();
function f() {
  return new Promise((e, t) => {
    if (typeof window > `u` || !window.indexedDB) {
      t(Error(`IndexedDB not available`));
      return;
    }
    let n = window.indexedDB.open(r, o);
    ((n.onupgradeneeded = (e) => {
      let t = e.target.result;
      if (!t.objectStoreNames.contains(i)) {
        let e = t.createObjectStore(i, { keyPath: `id` });
        (e.createIndex(`created_at`, `created_at`, { unique: !1 }),
          e.createIndex(`source`, `source`, { unique: !1 }));
      }
      t.objectStoreNames.contains(a) ||
        t
          .createObjectStore(a, { keyPath: `id` })
          .createIndex(`created_at`, `created_at`, { unique: !1 });
    }),
      (n.onsuccess = () => e(n.result)),
      (n.onerror = () => t(n.error)));
  });
}
function p(e) {
  try {
    if (!e || !e.startsWith(`data:`)) return null;
    let t = e.split(`,`),
      n = t[0]?.match(/:(.*?);/)?.[1] || `application/octet-stream`,
      r = atob(t[1] || ``),
      i = r.length,
      a = new Uint8Array(i);
    for (; i--;) a[i] = r.charCodeAt(i);
    return new Blob([a], { type: n });
  } catch {
    return null;
  }
}
async function m(e) {
  try {
    if (!e) return null;
    if (e.startsWith(`data:`)) return p(e);
    if (e.startsWith(`blob:`)) {
      let t = await fetch(e);
      return t.ok ? await t.blob() : null;
    }
    let t = await fetch(e, { mode: `cors` });
    if (t.ok) return await t.blob();
    let n = await fetch(e);
    return n.ok ? await n.blob() : null;
  } catch {
    try {
      let t = await fetch(e);
      if (t.ok) return await t.blob();
    } catch {}
    return null;
  }
}
async function h(e) {
  try {
    if (!e) return null;
    if (e.startsWith(`data:`)) return p(e);
    let t = await fetch(e);
    return t.ok ? await t.blob() : null;
  } catch {
    return null;
  }
}
function g(e) {
  return new Promise((t, n) => {
    let r = new FileReader();
    ((r.onloadend = () => t(r.result)), (r.onerror = n), r.readAsDataURL(e));
  });
}
function _(e) {
  try {
    let t = localStorage.getItem(c),
      n = (t ? JSON.parse(t) : []).filter((t) => t.id !== e.id),
      r = { ...e };
    (delete r.local_data_url,
      delete r.image_blob,
      (r.image_url.startsWith(`data:`) || r.image_url.startsWith(`blob:`)) && (r.image_url = ``),
      n.unshift(r),
      localStorage.setItem(c, JSON.stringify(n.slice(0, 50))));
  } catch (e) {
    console.warn(`LocalStorage save error:`, e);
  }
}
function v() {
  try {
    let e = localStorage.getItem(c);
    return e ? JSON.parse(e) : [];
  } catch {
    return [];
  }
}
async function y(t) {
  let n = t.id || t.image_url;
  if (u.has(n)) return u.get(n);
  if (d.has(n)) {
    console.debug(`[AuraCraft Gallery] Duplicate save skipped for:`, n);
    let e = v().find((e) => e.id === n || e.image_url === n);
    if (e) return e;
  }
  let r = (async () => {
    let r = t.id || `img_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      a = t.created_at || new Date().toISOString(),
      o = t.source || `generator`;
    (d.add(n), d.add(r));
    let c = t.user_id || null;
    try {
      let { data: t } = await e.auth.getSession();
      t?.session?.user?.id && (c = t.session.user.id);
    } catch {}
    let l = t.image_url,
      u,
      p = t.blob || (await m(t.image_url));
    if (p)
      try {
        u = await g(p);
      } catch {}
    try {
      if (p) {
        let t = `${r}.${p.type === `image/png` ? `png` : `jpg`}`,
          n = `${c || `public`}/${t}`,
          { data: i, error: a } = await e.storage
            .from(s)
            .upload(n, p, { contentType: p.type || `image/jpeg`, upsert: !0 });
        if (a) console.warn(`[AuraCraft Storage] Image upload error to bucket:`, a);
        else if (i?.path) {
          let { data: t } = e.storage.from(s).getPublicUrl(i.path);
          t?.publicUrl && (l = t.publicUrl);
        }
      }
      let { error: n } = await e
        .from(`generated_images`)
        .upsert({ id: r, user_id: c, image_url: l, prompt: t.prompt, created_at: a, source: o });
      n && console.warn(`[AuraCraft DB] Image record insert error:`, n);
    } catch (e) {
      console.warn(`[AuraCraft Gallery] Supabase sync issue (will persist locally):`, e);
    }
    let h = {
      id: r,
      image_url: l,
      prompt: t.prompt,
      created_at: a,
      user_id: c,
      source: o,
      ratio: t.ratio,
      country: t.country,
      width: t.width,
      height: t.height,
      local_data_url: u,
      image_blob: p || void 0,
    };
    try {
      let e = await f();
      e.objectStoreNames.contains(i) &&
        (await new Promise((t, n) => {
          let r = e.transaction(i, `readwrite`).objectStore(i).put(h);
          ((r.onsuccess = () => t()), (r.onerror = () => n(r.error)));
        }));
    } catch (e) {
      console.warn(`IndexedDB save error, using localStorage fallback:`, e);
    }
    return (
      _(h),
      typeof window < `u` &&
        window.dispatchEvent(new CustomEvent(`auracraft:image-saved`, { detail: h })),
      h
    );
  })();
  u.set(n, r);
  try {
    return await r;
  } finally {
    u.delete(n);
  }
}
var b = y;
async function x() {
  let t = new Map(),
    n = v();
  for (let e of n) t.set(e.id, e);
  try {
    let e = await f();
    if (e.objectStoreNames.contains(i)) {
      let n = await new Promise((t, n) => {
        let r = e.transaction(i, `readonly`).objectStore(i).getAll();
        ((r.onsuccess = () => t(r.result || [])), (r.onerror = () => n(r.error)));
      });
      for (let e of n) {
        let n = null;
        if (
          (e.image_blob instanceof Blob
            ? (n = e.image_blob)
            : e.image_blob && e.image_blob.buffer instanceof ArrayBuffer
              ? (n = new Blob([e.image_blob.buffer], { type: `image/jpeg` }))
              : e.image_blob instanceof ArrayBuffer &&
                (n = new Blob([e.image_blob], { type: `image/jpeg` })),
          n && typeof window < `u` && window.URL)
        ) {
          e.image_blob = n;
          let t = URL.createObjectURL(n);
          ((e.local_data_url ||= t),
            (!e.image_url || e.image_url.startsWith(`blob:`) || e.image_url === ``) &&
              (e.image_url = t));
        } else !e.image_url && e.local_data_url && (e.image_url = e.local_data_url);
        t.set(e.id, e);
      }
    }
  } catch (e) {
    console.warn(`IndexedDB read error:`, e);
  }
  try {
    let n = null;
    try {
      let { data: t } = await e.auth.getSession();
      n = t?.session?.user?.id || null;
    } catch {}
    let r = e.from(`generated_images`).select(`*`);
    n && (r = r.or(`user_id.eq.${n},user_id.is.null`));
    let { data: i, error: a } = await r.order(`created_at`, { ascending: !1 });
    if (!a && Array.isArray(i))
      for (let e of i) {
        let n = e.id;
        t.has(n) ||
          t.set(n, {
            id: n,
            image_url: e.image_url,
            prompt: e.prompt,
            created_at: e.created_at,
            user_id: e.user_id,
            source: e.source || `database`,
          });
      }
  } catch {}
  let r = Array.from(t.values());
  try {
    let { data: t } = await e.auth.getSession(),
      n = t?.session?.user?.id;
    n && (r = r.filter((e) => !e.user_id || e.user_id === n));
  } catch {}
  return (r.sort((e, t) => new Date(t.created_at).getTime() - new Date(e.created_at).getTime()), r);
}
async function S(t) {
  let n = null;
  try {
    let e = localStorage.getItem(c);
    if (e) {
      let r = JSON.parse(e);
      n = r.find((e) => e.id === t) || null;
      let i = r.filter((e) => e.id !== t);
      localStorage.setItem(c, JSON.stringify(i));
    }
  } catch {}
  try {
    let e = await f();
    if (!n) {
      let r = await new Promise((n) => {
        let r = e.transaction(i, `readonly`).objectStore(i).get(t);
        ((r.onsuccess = () => n(r.result || null)), (r.onerror = () => n(null)));
      });
      r && (n = r);
    }
    await new Promise((n, r) => {
      let a = e.transaction(i, `readwrite`).objectStore(i).delete(t);
      ((a.onsuccess = () => n()), (a.onerror = () => r(a.error)));
    });
  } catch {}
  try {
    await e.from(`generated_images`).delete().eq(`id`, t);
    let r = n?.user_id || `public`,
      i = [`${r}/${t}.png`, `${r}/${t}.jpg`, `${t}.png`, `${t}.jpg`];
    await e.storage.from(s).remove(i);
  } catch {}
  typeof window < `u` &&
    window.dispatchEvent(new CustomEvent(`auracraft:image-deleted`, { detail: { id: t } }));
}
async function C(e, t) {
  let n = e.local_data_url || e.image_url,
    r = t;
  if (!r)
    try {
      r = `generated-image-${new Date(e.created_at).toISOString().split(`T`)[0]}-${e.id.replace(/[^a-zA-Z0-9]/g, ``).slice(-4) || `001`}.${n.startsWith(`data:image/png`) || e.source === `enhance-4k` ? `png` : `jpg`}`;
    } catch {
      r = `generated-image-${Date.now()}.png`;
    }
  if (e.image_blob instanceof Blob && typeof window < `u` && window.URL) {
    let t = URL.createObjectURL(e.image_blob),
      n = document.createElement(`a`);
    ((n.href = t),
      (n.download = r),
      document.body.appendChild(n),
      n.click(),
      n.remove(),
      setTimeout(() => URL.revokeObjectURL(t), 1e4));
    return;
  }
  try {
    let e = await (await fetch(n, { mode: `cors` })).blob(),
      t = URL.createObjectURL(e),
      i = document.createElement(`a`);
    ((i.href = t),
      (i.download = r),
      document.body.appendChild(i),
      i.click(),
      i.remove(),
      setTimeout(() => URL.revokeObjectURL(t), 1e3));
  } catch (e) {
    (console.warn(`Direct blob download failed, falling back to window.open`, e),
      window.open(n, `_blank`, `noopener,noreferrer`));
  }
}
function w(e) {
  try {
    let t = localStorage.getItem(l),
      n = (t ? JSON.parse(t) : []).filter((t) => t.id !== e.id),
      r = { ...e };
    (delete r.local_data_url,
      delete r.video_blob,
      (r.video_url.startsWith(`blob:`) || r.video_url.startsWith(`data:`)) && (r.video_url = ``),
      n.unshift(r),
      localStorage.setItem(l, JSON.stringify(n.slice(0, 30))));
  } catch (e) {
    console.warn(`LocalStorage video save error:`, e);
  }
}
function T() {
  try {
    let e = localStorage.getItem(l);
    return e ? JSON.parse(e) : [];
  } catch {
    return [];
  }
}
async function E(e) {
  let t = e.id || `vid_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
    n = new Date().toISOString(),
    r = e.video_blob;
  if (!r && e.video_url)
    try {
      r = (await h(e.video_url)) || void 0;
    } catch {}
  let i = e.video_url;
  r &&
    typeof window < `u` &&
    window.URL &&
    (!i || i.startsWith(`blob:`)) &&
    (i = URL.createObjectURL(r));
  let o;
  if (r && r.size < 5242880)
    try {
      o = await g(r);
    } catch {}
  let s = {
    id: t,
    video_url: i,
    source_image_url: e.source_image_url,
    prompt: e.prompt,
    created_at: n,
    user_id: e.user_id || null,
    duration: e.duration,
    camera_motion: e.camera_motion,
    motion_level: e.motion_level,
    style: e.style,
    aspect_ratio: e.aspect_ratio,
    local_data_url: o,
    file_size_bytes: e.file_size_bytes || r?.size,
    source: `image-to-video`,
    video_blob: r,
  };
  try {
    let e = await f();
    e.objectStoreNames.contains(a) &&
      (await new Promise((t, n) => {
        let r = e.transaction(a, `readwrite`).objectStore(a).put(s);
        ((r.onsuccess = () => t()), (r.onerror = () => n(r.error)));
      }));
  } catch (e) {
    console.warn(`IndexedDB video save error:`, e);
  }
  return (
    w(s),
    typeof window < `u` &&
      window.dispatchEvent(new CustomEvent(`auracraft:video-saved`, { detail: s })),
    s
  );
}
var D = E;
async function O() {
  let e = new Map(),
    t = T();
  for (let n of t) e.set(n.id, n);
  try {
    let t = await f();
    if (t.objectStoreNames.contains(a)) {
      let n = await new Promise((e, n) => {
        let r = t.transaction(a, `readonly`).objectStore(a).getAll();
        ((r.onsuccess = () => e(r.result || [])), (r.onerror = () => n(r.error)));
      });
      for (let t of n) {
        let n = null;
        if (
          (t.video_blob instanceof Blob
            ? (n = t.video_blob)
            : t.video_blob && t.video_blob.buffer instanceof ArrayBuffer
              ? (n = new Blob([t.video_blob.buffer], { type: `video/mp4` }))
              : t.video_blob instanceof ArrayBuffer &&
                (n = new Blob([t.video_blob], { type: `video/mp4` })),
          n && typeof window < `u` && window.URL)
        )
          ((t.video_blob = n), (t.video_url = URL.createObjectURL(n)));
        else if (t.local_data_url) {
          let e = p(t.local_data_url);
          e && typeof window < `u` && window.URL
            ? ((t.video_url = URL.createObjectURL(e)), (t.video_blob = e))
            : (t.video_url = t.local_data_url);
        }
        e.set(t.id, t);
      }
    }
  } catch (e) {
    console.warn(`IndexedDB video read error:`, e);
  }
  let n = Array.from(e.values());
  return (n.sort((e, t) => new Date(t.created_at).getTime() - new Date(e.created_at).getTime()), n);
}
async function k(e) {
  try {
    let t = localStorage.getItem(l);
    if (t) {
      let n = JSON.parse(t).filter((t) => t.id !== e);
      localStorage.setItem(l, JSON.stringify(n));
    }
  } catch {}
  try {
    let t = await f();
    t.objectStoreNames.contains(a) &&
      (await new Promise((n, r) => {
        let i = t.transaction(a, `readwrite`).objectStore(a).delete(e);
        ((i.onsuccess = () => n()), (i.onerror = () => r(i.error)));
      }));
  } catch {}
  typeof window < `u` &&
    window.dispatchEvent(new CustomEvent(`auracraft:video-deleted`, { detail: { id: e } }));
}
async function A(e, t) {
  let n = t;
  if (!n)
    try {
      n = `cinematic-video-${new Date(e.created_at).toISOString().split(`T`)[0]}-${e.id.replace(/[^a-zA-Z0-9]/g, ``).slice(-4) || `001`}.${!e.video_url || e.video_url.includes(`mp4`) || !e.video_url.includes(`webm`) ? `mp4` : `webm`}`;
    } catch {
      n = `cinematic-video-${Date.now()}.mp4`;
    }
  if (e.video_blob instanceof Blob && typeof window < `u` && window.URL) {
    let t = URL.createObjectURL(e.video_blob),
      r = document.createElement(`a`);
    ((r.href = t),
      (r.download = n),
      document.body.appendChild(r),
      r.click(),
      r.remove(),
      setTimeout(() => URL.revokeObjectURL(t), 1e4));
    return;
  }
  let r = e.local_data_url || e.video_url;
  if (r)
    try {
      let e = await (await fetch(r)).blob(),
        t = URL.createObjectURL(e),
        i = document.createElement(`a`);
      ((i.href = t),
        (i.download = n),
        document.body.appendChild(i),
        i.click(),
        i.remove(),
        setTimeout(() => URL.revokeObjectURL(t), 1e4));
    } catch (e) {
      (console.warn(`Direct blob download failed, falling back to window.open`, e),
        window.open(r, `_blank`, `noopener,noreferrer`));
    }
}
export { A as a, D as c, C as i, n as l, S as n, x as o, k as r, O as s, b as t };
