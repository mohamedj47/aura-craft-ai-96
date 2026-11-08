import { l as e, n as t, p as n, r } from "./index-D-5en6Tc.js";
import { t as i } from "./createLucideIcon-DEAcbxPR.js";
import { t as a } from "./arrow-left-G9B7vIQl.js";
import { t as o } from "./download-Dz4bN7td.js";
import { t as s } from "./image-BqdtHUJb.js";
import { t as c } from "./sparkles-BRGyXsfA.js";
import {
  a as l,
  i as u,
  l as d,
  n as f,
  o as p,
  r as m,
  s as h,
} from "./gallery-store-CwcHg11i.js";
var g = i(`clock`, [
    [`circle`, { cx: `12`, cy: `12`, r: `10`, key: `1mglay` }],
    [`path`, { d: `M12 6v6l4 2`, key: `mmk7yg` }],
  ]),
  _ = i(`film`, [
    [`rect`, { width: `18`, height: `18`, x: `3`, y: `3`, rx: `2`, key: `afitv7` }],
    [`path`, { d: `M7 3v18`, key: `bbkbws` }],
    [`path`, { d: `M3 7.5h4`, key: `zfgn84` }],
    [`path`, { d: `M3 12h18`, key: `1i2n21` }],
    [`path`, { d: `M3 16.5h4`, key: `1230mu` }],
    [`path`, { d: `M17 3v18`, key: `in4fa5` }],
    [`path`, { d: `M17 7.5h4`, key: `myr1c1` }],
    [`path`, { d: `M17 16.5h4`, key: `go4c1d` }],
  ]),
  v = i(`refresh-cw`, [
    [`path`, { d: `M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8`, key: `v9h5vc` }],
    [`path`, { d: `M21 3v5h-5`, key: `1q7to0` }],
    [`path`, { d: `M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16`, key: `3uifl3` }],
    [`path`, { d: `M8 16H3v5`, key: `1cv678` }],
  ]),
  y = i(`trash-2`, [
    [`path`, { d: `M10 11v6`, key: `nco0om` }],
    [`path`, { d: `M14 11v6`, key: `outv1u` }],
    [`path`, { d: `M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6`, key: `miytrc` }],
    [`path`, { d: `M3 6h18`, key: `d0wm0j` }],
    [`path`, { d: `M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2`, key: `e791ji` }],
  ]),
  b = n(e()),
  x = r();
function S() {
  let [e, n] = (0, b.useState)(`images`),
    [r, i] = (0, b.useState)([]),
    [S, C] = (0, b.useState)([]),
    [w, T] = (0, b.useState)(!0),
    [E, D] = (0, b.useState)(null),
    [O, k] = (0, b.useState)(null),
    A = async () => {
      T(!0);
      try {
        let [e, t] = await Promise.all([p(), h()]);
        (i(e), C(t));
      } catch (e) {
        console.error(`Failed to load gallery items:`, e);
      } finally {
        T(!1);
      }
    };
  (0, b.useEffect)(() => {
    A();
    let e = () => A(),
      t = () => A();
    return (
      window.addEventListener(`auracraft:image-saved`, e),
      window.addEventListener(`auracraft:video-saved`, t),
      () => {
        (window.removeEventListener(`auracraft:image-saved`, e),
          window.removeEventListener(`auracraft:video-saved`, t));
      }
    );
  }, []);
  let j = async (e, t) => {
      (t.stopPropagation(),
        confirm(`هل تريد بالتأكيد حذف هذه الصورة من المعرض؟`) &&
          (await f(e), i((t) => t.filter((t) => t.id !== e)), E?.id === e && D(null)));
    },
    M = async (e, t) => {
      (t.stopPropagation(),
        confirm(`هل تريد بالتأكيد حذف هذا الفيديو من المعرض؟`) &&
          (await m(e), C((t) => t.filter((t) => t.id !== e)), O?.id === e && k(null)));
    };
  return (0, x.jsxs)(`div`, {
    className: `min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500 selection:text-white pb-20`,
    children: [
      (0, x.jsx)(`header`, {
        className: `border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-30 px-4 sm:px-8 py-4`,
        children: (0, x.jsxs)(`div`, {
          className: `max-w-7xl mx-auto flex items-center justify-between gap-4`,
          children: [
            (0, x.jsxs)(`div`, {
              className: `flex items-center gap-3`,
              children: [
                (0, x.jsx)(t, {
                  to: `/`,
                  className: `p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition flex items-center justify-center border border-slate-700`,
                  title: `العودة للاستوديو`,
                  children: (0, x.jsx)(a, { className: `w-5 h-5` }),
                }),
                (0, x.jsxs)(`div`, {
                  children: [
                    (0, x.jsxs)(`h1`, {
                      className: `text-lg sm:text-xl font-black text-white flex items-center gap-2`,
                      children: [
                        (0, x.jsx)(`span`, { children: `🖼️ معرض الإبداعات` }),
                        (0, x.jsx)(`span`, {
                          className: `text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono`,
                          children: `Gallery`,
                        }),
                      ],
                    }),
                    (0, x.jsx)(`p`, {
                      className: `text-xs text-slate-400`,
                      children: `جميع الصور والفيديوهات المولدة محفوظة محلياً وسحابياً بدقة فائقة`,
                    }),
                  ],
                }),
              ],
            }),
            (0, x.jsxs)(`div`, {
              className: `flex items-center gap-2`,
              children: [
                (0, x.jsx)(`button`, {
                  type: `button`,
                  onClick: A,
                  className: `p-2 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white transition`,
                  title: `تحديث المعرض`,
                  children: (0, x.jsx)(v, { className: `w-4 h-4 ${w ? `animate-spin` : ``}` }),
                }),
                (0, x.jsxs)(t, {
                  to: `/`,
                  className: `px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5`,
                  children: [
                    (0, x.jsx)(c, { className: `w-3.5 h-3.5` }),
                    (0, x.jsx)(`span`, { children: `توليد جديد` }),
                  ],
                }),
              ],
            }),
          ],
        }),
      }),
      (0, x.jsxs)(`main`, {
        className: `max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8`,
        children: [
          (0, x.jsxs)(`div`, {
            className: `flex items-center justify-between border-b border-slate-800 pb-4`,
            children: [
              (0, x.jsxs)(`div`, {
                className: `flex items-center gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-800`,
                children: [
                  (0, x.jsxs)(`button`, {
                    type: `button`,
                    onClick: () => n(`images`),
                    className: `flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition ${e === `images` ? `bg-indigo-600 text-white shadow-md shadow-indigo-600/30` : `text-slate-400 hover:text-white`}`,
                    children: [
                      (0, x.jsx)(s, { className: `w-4 h-4` }),
                      (0, x.jsxs)(`span`, { children: [`الصور (`, r.length, `)`] }),
                    ],
                  }),
                  (0, x.jsxs)(`button`, {
                    type: `button`,
                    onClick: () => n(`videos`),
                    className: `flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition ${e === `videos` ? `bg-indigo-600 text-white shadow-md shadow-indigo-600/30` : `text-slate-400 hover:text-white`}`,
                    children: [
                      (0, x.jsx)(d, { className: `w-4 h-4` }),
                      (0, x.jsxs)(`span`, { children: [`الفيديوهات (`, S.length, `)`] }),
                    ],
                  }),
                ],
              }),
              (0, x.jsx)(`span`, {
                className: `text-xs text-slate-500 font-mono hidden sm:inline`,
                children: `AuraCraft Visual Vault`,
              }),
            ],
          }),
          w
            ? (0, x.jsx)(`div`, {
                className: `grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6`,
                children: [1, 2, 3, 4, 5, 6, 7, 8].map((e) =>
                  (0, x.jsx)(
                    `div`,
                    {
                      className: `aspect-square rounded-2xl bg-slate-900 border border-slate-800/80 animate-pulse`,
                    },
                    e,
                  ),
                ),
              })
            : e === `images`
              ? r.length === 0
                ? (0, x.jsxs)(`div`, {
                    className: `text-center py-24 rounded-3xl border border-dashed border-slate-800 bg-slate-900/30 p-8 space-y-4`,
                    children: [
                      (0, x.jsx)(`div`, {
                        className: `w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto`,
                        children: (0, x.jsx)(s, { className: `w-8 h-8` }),
                      }),
                      (0, x.jsx)(`h3`, {
                        className: `text-base font-bold text-white`,
                        children: `لا توجد صور محفوظة بعد`,
                      }),
                      (0, x.jsx)(`p`, {
                        className: `text-xs text-slate-400 max-w-sm mx-auto`,
                        children: `كل صورة تقوم بتوليدها من الاستوديو أو تحسينها بدقة 4K تُحفظ هنا تلقائياً لتتمكن من تنزيلها في أي وقت.`,
                      }),
                      (0, x.jsxs)(t, {
                        to: `/`,
                        className: `inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-lg shadow-indigo-600/25`,
                        children: [
                          (0, x.jsx)(c, { className: `w-4 h-4` }),
                          (0, x.jsx)(`span`, { children: `ابدأ بتوليد الصور الآن` }),
                        ],
                      }),
                    ],
                  })
                : (0, x.jsx)(`div`, {
                    className: `grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6`,
                    children: r.map((e) =>
                      (0, x.jsxs)(
                        `div`,
                        {
                          onClick: () => D(e),
                          className: `group relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 hover:border-indigo-500/50 transition cursor-pointer shadow-lg flex flex-col`,
                          children: [
                            (0, x.jsxs)(`div`, {
                              className: `relative aspect-square overflow-hidden bg-black flex items-center justify-center`,
                              children: [
                                e.local_data_url || e.image_url
                                  ? (0, x.jsx)(`img`, {
                                      src: e.local_data_url || e.image_url || void 0,
                                      alt: e.prompt,
                                      className: `w-full h-full object-cover group-hover:scale-105 transition duration-300`,
                                      loading: `lazy`,
                                    })
                                  : (0, x.jsx)(`div`, {
                                      className: `w-full h-full flex items-center justify-center bg-slate-900 text-slate-500`,
                                      children: (0, x.jsx)(s, { className: `w-8 h-8` }),
                                    }),
                                (0, x.jsxs)(`div`, {
                                  className: `absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-3 justify-between`,
                                  children: [
                                    (0, x.jsx)(`button`, {
                                      type: `button`,
                                      onClick: (t) => {
                                        (t.stopPropagation(), u(e));
                                      },
                                      className: `p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow transition`,
                                      title: `تنزيل الصورة`,
                                      children: (0, x.jsx)(o, { className: `w-4 h-4` }),
                                    }),
                                    (0, x.jsx)(`button`, {
                                      type: `button`,
                                      onClick: (t) => j(e.id, t),
                                      className: `p-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white shadow transition`,
                                      title: `حذف`,
                                      children: (0, x.jsx)(y, { className: `w-4 h-4` }),
                                    }),
                                  ],
                                }),
                              ],
                            }),
                            (0, x.jsxs)(`div`, {
                              className: `p-3.5 space-y-1.5 flex-1 flex flex-col justify-between`,
                              children: [
                                (0, x.jsx)(`p`, {
                                  className: `text-xs text-slate-300 font-medium line-clamp-2 leading-relaxed`,
                                  children: e.prompt,
                                }),
                                (0, x.jsxs)(`div`, {
                                  className: `flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800/80 font-mono`,
                                  children: [
                                    (0, x.jsx)(`span`, {
                                      children: new Date(e.created_at).toLocaleDateString(`ar-EG`),
                                    }),
                                    e.source &&
                                      (0, x.jsx)(`span`, {
                                        className: `px-1.5 py-0.5 rounded bg-slate-800 text-slate-400`,
                                        children: e.source,
                                      }),
                                  ],
                                }),
                              ],
                            }),
                          ],
                        },
                        e.id,
                      ),
                    ),
                  })
              : S.length === 0
                ? (0, x.jsxs)(`div`, {
                    className: `text-center py-24 rounded-3xl border border-dashed border-slate-800 bg-slate-900/30 p-8 space-y-4`,
                    children: [
                      (0, x.jsx)(`div`, {
                        className: `w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto`,
                        children: (0, x.jsx)(_, { className: `w-8 h-8` }),
                      }),
                      (0, x.jsx)(`h3`, {
                        className: `text-base font-bold text-white`,
                        children: `لا توجد فيديوهات محفوظة بعد`,
                      }),
                      (0, x.jsx)(`p`, {
                        className: `text-xs text-slate-400 max-w-sm mx-auto`,
                        children: `حوّل أي صورة إلى فيديو واقعي عبر محرك Wan 2.2 وستظهر مقاطعك هنا تلقائياً.`,
                      }),
                      (0, x.jsxs)(t, {
                        to: `/`,
                        className: `inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-lg shadow-indigo-600/25`,
                        children: [
                          (0, x.jsx)(d, { className: `w-4 h-4` }),
                          (0, x.jsx)(`span`, { children: `توليد فيديو الآن` }),
                        ],
                      }),
                    ],
                  })
                : (0, x.jsx)(`div`, {
                    className: `grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6`,
                    children: S.map((e) =>
                      (0, x.jsxs)(
                        `div`,
                        {
                          onClick: () => k(e),
                          className: `group relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 hover:border-indigo-500/50 transition cursor-pointer shadow-lg flex flex-col`,
                          children: [
                            (0, x.jsxs)(`div`, {
                              className: `relative aspect-video overflow-hidden bg-black flex items-center justify-center`,
                              children: [
                                e.local_data_url || e.video_url
                                  ? (0, x.jsx)(`video`, {
                                      src: e.local_data_url || e.video_url || void 0,
                                      className: `w-full h-full object-cover`,
                                      muted: !0,
                                      loop: !0,
                                      playsInline: !0,
                                      onMouseEnter: (e) => e.currentTarget.play(),
                                      onMouseLeave: (e) => {
                                        (e.currentTarget.pause(),
                                          (e.currentTarget.currentTime = 0));
                                      },
                                    })
                                  : (0, x.jsx)(`div`, {
                                      className: `w-full h-full flex items-center justify-center bg-slate-900 text-slate-500`,
                                      children: (0, x.jsx)(_, { className: `w-8 h-8` }),
                                    }),
                                (0, x.jsxs)(`div`, {
                                  className: `absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur text-[10px] font-mono text-white flex items-center gap-1 border border-white/10`,
                                  children: [
                                    (0, x.jsx)(g, { className: `w-3 h-3 text-indigo-400` }),
                                    (0, x.jsx)(`span`, { children: e.duration }),
                                  ],
                                }),
                                (0, x.jsxs)(`div`, {
                                  className: `absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-3 justify-between`,
                                  children: [
                                    (0, x.jsx)(`button`, {
                                      type: `button`,
                                      onClick: (t) => {
                                        (t.stopPropagation(), l(e));
                                      },
                                      className: `p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow transition`,
                                      title: `تنزيل الفيديو`,
                                      children: (0, x.jsx)(o, { className: `w-4 h-4` }),
                                    }),
                                    (0, x.jsx)(`button`, {
                                      type: `button`,
                                      onClick: (t) => M(e.id, t),
                                      className: `p-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white shadow transition`,
                                      title: `حذف`,
                                      children: (0, x.jsx)(y, { className: `w-4 h-4` }),
                                    }),
                                  ],
                                }),
                              ],
                            }),
                            (0, x.jsxs)(`div`, {
                              className: `p-3.5 space-y-2 flex-1 flex flex-col justify-between`,
                              children: [
                                (0, x.jsx)(`p`, {
                                  className: `text-xs text-slate-300 font-medium line-clamp-2 leading-relaxed`,
                                  children: e.prompt,
                                }),
                                (0, x.jsxs)(`div`, {
                                  className: `flex flex-wrap gap-1.5 pt-1`,
                                  children: [
                                    e.camera_motion &&
                                      (0, x.jsx)(`span`, {
                                        className: `text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700/60`,
                                        children: e.camera_motion,
                                      }),
                                    e.style &&
                                      (0, x.jsx)(`span`, {
                                        className: `text-[10px] px-2 py-0.5 rounded-md bg-indigo-950/50 text-indigo-300 border border-indigo-500/20`,
                                        children: e.style,
                                      }),
                                  ],
                                }),
                                (0, x.jsxs)(`div`, {
                                  className: `flex items-center justify-between text-[10px] text-slate-500 pt-1.5 border-t border-slate-800/80 font-mono`,
                                  children: [
                                    (0, x.jsx)(`span`, {
                                      children: new Date(e.created_at).toLocaleDateString(`ar-EG`),
                                    }),
                                    (0, x.jsx)(`span`, { children: `Wan 2.2` }),
                                  ],
                                }),
                              ],
                            }),
                          ],
                        },
                        e.id,
                      ),
                    ),
                  }),
        ],
      }),
      E &&
        (0, x.jsx)(`div`, {
          onClick: () => D(null),
          className: `fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8`,
          children: (0, x.jsxs)(`div`, {
            onClick: (e) => e.stopPropagation(),
            className: `relative max-w-4xl w-full bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]`,
            children: [
              (0, x.jsx)(`div`, {
                className: `relative flex-1 bg-black flex items-center justify-center overflow-hidden min-h-[300px]`,
                children:
                  E.local_data_url || E.image_url
                    ? (0, x.jsx)(`img`, {
                        src: E.local_data_url || E.image_url || void 0,
                        alt: E.prompt,
                        className: `max-h-[65vh] w-auto object-contain`,
                      })
                    : (0, x.jsx)(`div`, {
                        className: `w-full h-full flex items-center justify-center text-slate-500`,
                        children: (0, x.jsx)(s, { className: `w-10 h-10` }),
                      }),
              }),
              (0, x.jsxs)(`div`, {
                className: `p-5 bg-slate-900 border-t border-slate-800 space-y-3`,
                children: [
                  (0, x.jsx)(`p`, {
                    className: `text-sm text-slate-200 font-medium leading-relaxed`,
                    children: E.prompt,
                  }),
                  (0, x.jsxs)(`div`, {
                    className: `flex items-center justify-between gap-3 pt-2`,
                    children: [
                      (0, x.jsx)(`span`, {
                        className: `text-xs text-slate-400 font-mono`,
                        children: new Date(E.created_at).toLocaleString(`ar-EG`),
                      }),
                      (0, x.jsxs)(`div`, {
                        className: `flex items-center gap-2`,
                        children: [
                          (0, x.jsxs)(`button`, {
                            type: `button`,
                            onClick: () => u(E),
                            className: `px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow transition`,
                            children: [
                              (0, x.jsx)(o, { className: `w-4 h-4` }),
                              (0, x.jsx)(`span`, { children: `تنزيل بدقة عالية` }),
                            ],
                          }),
                          (0, x.jsx)(`button`, {
                            type: `button`,
                            onClick: () => D(null),
                            className: `px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition`,
                            children: `إغلاق`,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        }),
      O &&
        (0, x.jsx)(`div`, {
          onClick: () => k(null),
          className: `fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8`,
          children: (0, x.jsxs)(`div`, {
            onClick: (e) => e.stopPropagation(),
            className: `relative max-w-4xl w-full bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]`,
            children: [
              (0, x.jsx)(`div`, {
                className: `relative flex-1 bg-black flex items-center justify-center overflow-hidden`,
                children:
                  O.local_data_url || O.video_url
                    ? (0, x.jsx)(`video`, {
                        src: O.local_data_url || O.video_url || void 0,
                        controls: !0,
                        autoPlay: !0,
                        loop: !0,
                        playsInline: !0,
                        className: `max-h-[65vh] w-full object-contain`,
                      })
                    : (0, x.jsx)(`div`, {
                        className: `w-full h-full flex items-center justify-center text-slate-500`,
                        children: (0, x.jsx)(_, { className: `w-10 h-10` }),
                      }),
              }),
              (0, x.jsxs)(`div`, {
                className: `p-5 bg-slate-900 border-t border-slate-800 space-y-3`,
                children: [
                  (0, x.jsx)(`p`, {
                    className: `text-sm text-slate-200 font-medium leading-relaxed`,
                    children: O.prompt,
                  }),
                  (0, x.jsxs)(`div`, {
                    className: `flex items-center justify-between gap-3 pt-2`,
                    children: [
                      (0, x.jsxs)(`div`, {
                        className: `flex items-center gap-2 text-xs text-slate-400 font-mono`,
                        children: [
                          (0, x.jsx)(`span`, {
                            children: new Date(O.created_at).toLocaleString(`ar-EG`),
                          }),
                          (0, x.jsx)(`span`, { children: `•` }),
                          (0, x.jsx)(`span`, { children: O.duration }),
                        ],
                      }),
                      (0, x.jsxs)(`div`, {
                        className: `flex items-center gap-2`,
                        children: [
                          (0, x.jsxs)(`button`, {
                            type: `button`,
                            onClick: () => l(O),
                            className: `px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow transition`,
                            children: [
                              (0, x.jsx)(o, { className: `w-4 h-4` }),
                              (0, x.jsx)(`span`, { children: `تنزيل MP4` }),
                            ],
                          }),
                          (0, x.jsx)(`button`, {
                            type: `button`,
                            onClick: () => k(null),
                            className: `px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition`,
                            children: `إغلاق`,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        }),
    ],
  });
}
export { S as component };
