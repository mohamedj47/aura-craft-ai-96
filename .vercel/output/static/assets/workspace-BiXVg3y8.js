import { l as e, n as t, p as n, r } from "./index-D-5en6Tc.js";
import { t as i } from "./createLucideIcon-DEAcbxPR.js";
import { t as a } from "./arrow-left-G9B7vIQl.js";
import { n as o, r as s, t as c } from "./sliders-horizontal-CfK7nKjM.js";
import { t as l } from "./download-Dz4bN7td.js";
import { t as u } from "./image-BqdtHUJb.js";
import { t as d } from "./rotate-ccw-D7Nzj377.js";
import { t as f } from "./sparkles-BRGyXsfA.js";
import { t as p } from "./upload-_KAW2cfU.js";
var m = i(`chevron-down`, [[`path`, { d: `m6 9 6 6 6-6`, key: `qrunsl` }]]),
  h = i(`crop`, [
    [`path`, { d: `M6 2v14a2 2 0 0 0 2 2h14`, key: `ron5a4` }],
    [`path`, { d: `M18 22V8a2 2 0 0 0-2-2H2`, key: `7s9ehn` }],
  ]),
  g = i(`history`, [
    [`path`, { d: `M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8`, key: `1357e3` }],
    [`path`, { d: `M3 3v5h5`, key: `1xhq8a` }],
    [`path`, { d: `M12 7v5l4 2`, key: `1fdv2h` }],
  ]),
  _ = i(`minus`, [[`path`, { d: `M5 12h14`, key: `1ays0h` }]]),
  v = i(`plus`, [
    [`path`, { d: `M5 12h14`, key: `1ays0h` }],
    [`path`, { d: `M12 5v14`, key: `s699le` }],
  ]),
  y = i(`redo-2`, [
    [`path`, { d: `m15 14 5-5-5-5`, key: `12vg1m` }],
    [`path`, { d: `M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13`, key: `6uklza` }],
  ]),
  b = i(`undo-2`, [
    [`path`, { d: `M9 14 4 9l5-5`, key: `102s5s` }],
    [`path`, { d: `M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11`, key: `f3b9sd` }],
  ]),
  x = i(`wand-sparkles`, [
    [
      `path`,
      {
        d: `m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72`,
        key: `ul74o6`,
      },
    ],
    [`path`, { d: `m14 7 3 3`, key: `1r5n42` }],
    [`path`, { d: `M5 6v4`, key: `ilb8ba` }],
    [`path`, { d: `M19 14v4`, key: `blhpug` }],
    [`path`, { d: `M10 2v2`, key: `7u0qdc` }],
    [`path`, { d: `M7 8H3`, key: `zfb6yr` }],
    [`path`, { d: `M21 16h-4`, key: `1cnmox` }],
    [`path`, { d: `M11 3H9`, key: `1obp7u` }],
  ]),
  S = n(e()),
  C = `/assets/editor-portrait-CKyAXp92.jpg`,
  w = r(),
  T = { brightness: 0, contrast: 0, saturation: 0 },
  E = [
    {
      label: `معالجة التكوين`,
      key: `composition`,
      options: [`بدون تغيير`, `تحسين تلقائي`, `توازن الوجه`, `قاعدة الأثلاث`],
    },
    { label: `لون العينين`, key: `eyes`, options: [`طبيعي`, `بني عسلي`, `أخضر`, `أزرق رمادي`] },
    { label: `لون الشعر`, key: `hair`, options: [`طبيعي`, `أسود داكن`, `بني شوكولاتة`, `كستنائي`] },
  ];
function D() {
  let e = (0, S.useRef)(null),
    [n, r] = (0, S.useState)(C),
    [i, m] = (0, S.useState)(T),
    [D, M] = (0, S.useState)(100),
    [N, P] = (0, S.useState)(54),
    [F, I] = (0, S.useState)(!1),
    [L, R] = (0, S.useState)(!1),
    [z, B] = (0, S.useState)(!1),
    [V, H] = (0, S.useState)(1),
    U = `brightness(${100 + i.brightness}%) contrast(${100 + i.contrast}%) saturate(${100 + i.saturation}%)`,
    W = (e, t) => {
      (m((n) => ({ ...n, [e]: t })), H((e) => Math.min(e + 1, 99)), R(!1));
    },
    G = () => {
      (m(T), M(100), P(54), I(!1), H(1), B(!1));
    };
  return (0, w.jsxs)(`div`, {
    className: `dark min-h-screen bg-background text-foreground`,
    dir: `ltr`,
    children: [
      (0, w.jsxs)(`header`, {
        className: `grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-card px-4 sm:px-6`,
        children: [
          (0, w.jsxs)(`div`, {
            className: `flex min-w-0 items-center gap-3`,
            children: [
              (0, w.jsx)(t, {
                to: `/`,
                "aria-label": `العودة`,
                className: `grid h-9 w-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground transition hover:bg-accent hover:text-foreground`,
                children: (0, w.jsx)(a, { className: `h-4 w-4` }),
              }),
              (0, w.jsx)(`div`, {
                className: `grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground`,
                children: (0, w.jsx)(x, { className: `h-4 w-4` }),
              }),
              (0, w.jsxs)(`div`, {
                className: `min-w-0`,
                children: [
                  (0, w.jsx)(`h1`, {
                    className: `truncate text-sm font-semibold`,
                    children: `AuraCraft Studio`,
                  }),
                  (0, w.jsx)(`p`, {
                    className: `truncate text-[10px] text-muted-foreground`,
                    children: `IMAGE EDITOR · PORTRAIT_01`,
                  }),
                ],
              }),
            ],
          }),
          (0, w.jsxs)(`div`, {
            className: `flex shrink-0 items-center gap-2`,
            children: [
              (0, w.jsx)(`button`, {
                type: `button`,
                title: `تراجع`,
                className: `hidden h-9 w-9 place-items-center rounded-md text-muted-foreground hover:bg-accent sm:grid`,
                children: (0, w.jsx)(b, { className: `h-4 w-4` }),
              }),
              (0, w.jsx)(`button`, {
                type: `button`,
                title: `إعادة`,
                className: `hidden h-9 w-9 place-items-center rounded-md text-muted-foreground hover:bg-accent sm:grid`,
                children: (0, w.jsx)(y, { className: `h-4 w-4` }),
              }),
              (0, w.jsxs)(`button`, {
                type: `button`,
                onClick: () => R(!0),
                className: `flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:opacity-90`,
                children: [
                  L
                    ? (0, w.jsx)(s, { className: `h-4 w-4` })
                    : (0, w.jsx)(l, { className: `h-4 w-4` }),
                  (0, w.jsx)(`span`, {
                    className: `hidden sm:inline`,
                    children: L ? `تم الحفظ` : `تصدير الصورة`,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      (0, w.jsxs)(`main`, {
        className: `grid min-h-[calc(100vh-4rem)] xl:grid-cols-[minmax(0,1fr)_340px]`,
        children: [
          (0, w.jsxs)(`section`, {
            className: `flex min-w-0 flex-col bg-editor-canvas p-4 sm:p-6 lg:p-8`,
            children: [
              (0, w.jsxs)(`div`, {
                className: `mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3`,
                children: [
                  (0, w.jsxs)(`div`, {
                    className: `min-w-0`,
                    children: [
                      (0, w.jsx)(`p`, {
                        className: `truncate text-sm font-medium`,
                        children: `Portrait_Editorial.jpg`,
                      }),
                      (0, w.jsx)(`p`, {
                        className: `mt-0.5 text-[10px] text-muted-foreground`,
                        children: `1200 × 1500 · RGB`,
                      }),
                    ],
                  }),
                  (0, w.jsxs)(`button`, {
                    type: `button`,
                    onClick: () => e.current?.click(),
                    className: `flex shrink-0 items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-accent`,
                    children: [(0, w.jsx)(p, { className: `h-3.5 w-3.5` }), `استبدال`],
                  }),
                  (0, w.jsx)(`input`, {
                    ref: e,
                    className: `hidden`,
                    type: `file`,
                    accept: `image/*`,
                    onChange: (e) => {
                      let t = e.target.files?.[0];
                      t?.type.startsWith(`image/`) && (r(URL.createObjectURL(t)), G());
                    },
                  }),
                ],
              }),
              (0, w.jsxs)(`div`, {
                className: `relative flex min-h-[470px] flex-1 items-center justify-center overflow-hidden rounded-md border border-border bg-editor-stage p-5 sm:p-8`,
                children: [
                  (0, w.jsx)(`div`, {
                    className: `pointer-events-none absolute inset-0 opacity-35 [background-image:linear-gradient(var(--editor-grid)_1px,transparent_1px),linear-gradient(90deg,var(--editor-grid)_1px,transparent_1px)] [background-size:24px_24px]`,
                  }),
                  (0, w.jsxs)(`div`, {
                    className: `relative max-h-[68vh] max-w-full overflow-hidden shadow-2xl transition-transform duration-200`,
                    style: {
                      transform: `scale(${D / 100})`,
                      aspectRatio: `4 / 5`,
                      height: `min(62vh, 650px)`,
                    },
                    children: [
                      n
                        ? (0, w.jsx)(`img`, {
                            src: n || void 0,
                            alt: `الصورة الأصلية قبل التعديل`,
                            width: 1200,
                            height: 1500,
                            className: `h-full w-full object-cover`,
                          })
                        : null,
                      n
                        ? (0, w.jsx)(`div`, {
                            className: `absolute inset-y-0 left-0 overflow-hidden`,
                            style: { width: `${N}%` },
                            children: (0, w.jsx)(`img`, {
                              src: n || void 0,
                              alt: `معاينة الصورة بعد التعديل`,
                              width: 1200,
                              height: 1500,
                              className: `h-full max-w-none object-cover`,
                              style: { width: `100%`, minWidth: `100%`, filter: U },
                            }),
                          })
                        : null,
                      (0, w.jsx)(`div`, {
                        className: `absolute inset-y-0 w-px bg-foreground shadow-[0_0_0_1px_var(--background)]`,
                        style: { left: `${N}%` },
                        children: (0, w.jsx)(`span`, {
                          className: `absolute left-1/2 top-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-foreground/40 bg-background text-foreground shadow-lg`,
                          children: (0, w.jsx)(c, { className: `h-3.5 w-3.5 rotate-90` }),
                        }),
                      }),
                      (0, w.jsx)(`span`, {
                        className: `absolute left-3 top-3 rounded bg-background/80 px-2 py-1 text-[10px] font-semibold backdrop-blur`,
                        children: `بعد`,
                      }),
                      (0, w.jsx)(`span`, {
                        className: `absolute right-3 top-3 rounded bg-background/80 px-2 py-1 text-[10px] font-semibold backdrop-blur`,
                        children: `قبل`,
                      }),
                      F &&
                        (0, w.jsx)(`div`, {
                          className: `absolute inset-[12%] border border-dashed border-primary before:absolute before:inset-x-1/3 before:top-0 before:h-full before:border-x before:border-primary/40 after:absolute after:inset-y-1/3 after:left-0 after:w-full after:border-y after:border-primary/40`,
                        }),
                      (0, w.jsx)(`input`, {
                        "aria-label": `مقارنة قبل وبعد`,
                        type: `range`,
                        min: `5`,
                        max: `95`,
                        value: N,
                        onChange: (e) => P(Number(e.target.value)),
                        className: `absolute inset-0 h-full w-full cursor-col-resize opacity-0`,
                      }),
                    ],
                  }),
                ],
              }),
              (0, w.jsxs)(`div`, {
                className: `mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-border bg-card p-2`,
                children: [
                  (0, w.jsxs)(`div`, {
                    className: `flex min-w-0 items-center gap-1`,
                    children: [
                      (0, w.jsx)(O, {
                        title: `تصغير`,
                        onClick: () => M((e) => Math.max(60, e - 10)),
                        children: (0, w.jsx)(_, {}),
                      }),
                      (0, w.jsxs)(`span`, {
                        className: `w-12 text-center font-mono text-[10px] text-muted-foreground`,
                        children: [D, `%`],
                      }),
                      (0, w.jsx)(O, {
                        title: `تكبير`,
                        onClick: () => M((e) => Math.min(150, e + 10)),
                        children: (0, w.jsx)(v, {}),
                      }),
                      (0, w.jsx)(`span`, { className: `mx-1 h-5 w-px bg-border` }),
                      (0, w.jsx)(O, {
                        title: `قص الصورة`,
                        active: F,
                        onClick: () => I((e) => !e),
                        children: (0, w.jsx)(h, {}),
                      }),
                      (0, w.jsx)(O, {
                        title: `إعادة ضبط`,
                        onClick: G,
                        children: (0, w.jsx)(d, {}),
                      }),
                    ],
                  }),
                  (0, w.jsxs)(`div`, {
                    className: `flex shrink-0 items-center gap-2 border-l border-border pl-3 text-[10px] text-muted-foreground`,
                    children: [
                      (0, w.jsx)(g, { className: `h-3.5 w-3.5` }),
                      (0, w.jsx)(`span`, {
                        className: `hidden sm:inline`,
                        children: `سجل التعديلات`,
                      }),
                      (0, w.jsx)(`span`, {
                        className: `rounded bg-muted px-1.5 py-0.5 font-mono text-foreground`,
                        children: V,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          (0, w.jsxs)(`aside`, {
            className: `border-t border-border bg-card xl:border-l xl:border-t-0`,
            dir: `rtl`,
            children: [
              (0, w.jsxs)(`div`, {
                className: `border-b border-border px-5 py-5`,
                children: [
                  (0, w.jsxs)(`div`, {
                    className: `flex items-center gap-2`,
                    children: [
                      (0, w.jsx)(u, { className: `h-4 w-4 text-primary` }),
                      (0, w.jsx)(`h2`, {
                        className: `text-base font-semibold`,
                        children: `تعديل الصورة`,
                      }),
                    ],
                  }),
                  (0, w.jsx)(`p`, {
                    className: `mt-1.5 text-xs text-muted-foreground`,
                    children: `اضبط التفاصيل وشاهد النتيجة فورياً`,
                  }),
                ],
              }),
              (0, w.jsxs)(`div`, {
                className: `space-y-7 p-5`,
                children: [
                  (0, w.jsxs)(k, {
                    icon: (0, w.jsx)(c, {}),
                    title: `الألوان والإضاءة`,
                    children: [
                      (0, w.jsx)(A, {
                        label: `الإضاءة`,
                        value: i.brightness,
                        onChange: (e) => W(`brightness`, e),
                      }),
                      (0, w.jsx)(A, {
                        label: `التباين`,
                        value: i.contrast,
                        onChange: (e) => W(`contrast`, e),
                      }),
                      (0, w.jsx)(A, {
                        label: `تشبع الألوان`,
                        value: i.saturation,
                        onChange: (e) => W(`saturation`, e),
                      }),
                    ],
                  }),
                  (0, w.jsxs)(k, {
                    icon: (0, w.jsx)(f, {}),
                    title: `الإصلاح الذكي`,
                    children: [
                      (0, w.jsxs)(`button`, {
                        type: `button`,
                        onClick: () => {
                          (B((e) => !e), z || m({ brightness: 6, contrast: 8, saturation: 5 }));
                        },
                        className: `mb-4 flex w-full items-center justify-between rounded-md border p-3 text-right transition ${z ? `border-primary bg-primary/10` : `border-border bg-background hover:border-primary/50`}`,
                        children: [
                          (0, w.jsxs)(`span`, {
                            children: [
                              (0, w.jsx)(`span`, {
                                className: `block text-xs font-semibold`,
                                children: `تحسين تلقائي ذكي`,
                              }),
                              (0, w.jsx)(`span`, {
                                className: `mt-1 block text-[10px] text-muted-foreground`,
                                children: `موازنة الإضاءة والتفاصيل`,
                              }),
                            ],
                          }),
                          (0, w.jsx)(`span`, {
                            className: `grid h-8 w-8 place-items-center rounded-md ${z ? `bg-primary text-primary-foreground` : `bg-muted text-muted-foreground`}`,
                            children: (0, w.jsx)(x, { className: `h-4 w-4` }),
                          }),
                        ],
                      }),
                      E.map((e) => (0, w.jsx)(j, { label: e.label, options: e.options }, e.key)),
                    ],
                  }),
                ],
              }),
              (0, w.jsx)(`div`, {
                className: `mx-5 border-t border-border py-4 text-center text-[10px] text-muted-foreground`,
                children: (0, w.jsxs)(`span`, {
                  className: `inline-flex items-center gap-1.5`,
                  children: [
                    (0, w.jsx)(o, { className: `h-3 w-3 text-primary` }),
                    `معاينة مباشرة مفعّلة`,
                  ],
                }),
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
function O({ title: e, active: t, onClick: n, children: r }) {
  return (0, w.jsx)(`button`, {
    type: `button`,
    title: e,
    "aria-label": e,
    onClick: n,
    className: `grid h-8 w-8 shrink-0 place-items-center rounded-md transition ${t ? `bg-primary text-primary-foreground` : `text-muted-foreground hover:bg-accent hover:text-foreground`}`,
    children: r && (0, w.jsx)(`span`, { className: `[&>svg]:h-3.5 [&>svg]:w-3.5`, children: r }),
  });
}
function k({ icon: e, title: t, children: n }) {
  return (0, w.jsxs)(`section`, {
    children: [
      (0, w.jsxs)(`div`, {
        className: `mb-4 flex items-center gap-2 text-sm font-semibold`,
        children: [
          (0, w.jsx)(`span`, { className: `text-primary [&>svg]:h-4 [&>svg]:w-4`, children: e }),
          (0, w.jsx)(`h3`, { children: t }),
        ],
      }),
      (0, w.jsx)(`div`, { children: n }),
    ],
  });
}
function A({ label: e, value: t, onChange: n }) {
  return (0, w.jsxs)(`label`, {
    className: `mb-4 block last:mb-0`,
    children: [
      (0, w.jsxs)(`span`, {
        className: `mb-2 flex items-center justify-between text-xs`,
        children: [
          (0, w.jsx)(`span`, { children: e }),
          (0, w.jsx)(`span`, {
            className: `min-w-10 rounded bg-muted px-2 py-1 text-center font-mono text-[10px] text-primary`,
            dir: `ltr`,
            children: t > 0 ? `+${t}` : t,
          }),
        ],
      }),
      (0, w.jsx)(`input`, {
        type: `range`,
        min: `-50`,
        max: `50`,
        value: t,
        onChange: (e) => n(Number(e.target.value)),
        className: `editor-range w-full`,
      }),
    ],
  });
}
function j({ label: e, options: t }) {
  return (0, w.jsxs)(`label`, {
    className: `mb-3 block last:mb-0`,
    children: [
      (0, w.jsx)(`span`, {
        className: `mb-1.5 block text-[11px] text-muted-foreground`,
        children: e,
      }),
      (0, w.jsxs)(`span`, {
        className: `relative block`,
        children: [
          (0, w.jsx)(`select`, {
            className: `w-full appearance-none rounded-md border border-border bg-background px-3 py-2.5 pl-9 text-xs outline-none transition focus:border-primary`,
            defaultValue: t[0],
            children: t.map((e) => (0, w.jsx)(`option`, { children: e }, e)),
          }),
          (0, w.jsx)(m, {
            className: `pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground`,
          }),
        ],
      }),
    ],
  });
}
export { D as component };
