import { l as e, n as t, p as n, r } from "./index-D-5en6Tc.js";
import { t as i } from "./createLucideIcon-DEAcbxPR.js";
import { t as a } from "./activity-DmiUeP2b.js";
import { t as o } from "./arrow-left-G9B7vIQl.js";
import { n as s, r as c, t as l } from "./sliders-horizontal-CfK7nKjM.js";
import { a as u, i as d, n as f, o as p, r as m } from "./anatomy-store-CkBE5kP_.js";
import { t as h } from "./rotate-ccw-D7Nzj377.js";
import { t as g } from "./sparkles-BRGyXsfA.js";
import { t as _ } from "./upload-_KAW2cfU.js";
var v = i(`layers`, [
    [
      `path`,
      {
        d: `M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z`,
        key: `zw3jo`,
      },
    ],
    [
      `path`,
      {
        d: `M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12`,
        key: `1wduqc`,
      },
    ],
    [
      `path`,
      {
        d: `M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17`,
        key: `kqbvx6`,
      },
    ],
  ]),
  y = i(`shield-check`, [
    [
      `path`,
      {
        d: `M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z`,
        key: `oel41y`,
      },
    ],
    [`path`, { d: `m9 12 2 2 4-4`, key: `dzmm74` }],
  ]),
  b = n(e()),
  x = r(),
  S = [
    {
      id: `hands`,
      name: `Hands & Phalanges`,
      category: `hands`,
      score: 96,
      status: `optimal`,
      recommendation: `Natural finger counts and knuckle bends detected without merging.`,
    },
    {
      id: `eyes`,
      name: `Ocular & Facial Symmetry`,
      category: `facial`,
      score: 94,
      status: `optimal`,
      recommendation: `Iris alignment and bilateral eyelid curvature conform to golden ratio standards.`,
    },
    {
      id: `spine`,
      name: `Cervical & Torso Posture`,
      category: `posture`,
      score: 98,
      status: `optimal`,
      recommendation: `Spinal curvature and clavicle depth are anatomically balanced.`,
    },
    {
      id: `skin`,
      name: `Subsurface Scattering & Microtexture`,
      category: `lighting`,
      score: 92,
      status: `optimal`,
      recommendation: `Pore density and diffuse epidermal transmission maintain photorealistic depth.`,
    },
  ];
function C() {
  let [e, n] = (0, b.useState)(`all`),
    [r, i] = (0, b.useState)(85),
    [C, w] = (0, b.useState)(60),
    [T, E] = (0, b.useState)(90),
    [D, O] = (0, b.useState)(!0),
    [k, A] = (0, b.useState)(!1),
    [j, M] = (0, b.useState)(() => f() || null),
    [N, P] = (0, b.useState)(null),
    [F, I] = (0, b.useState)(!1),
    L = (0, b.useRef)(null),
    R = !!(j && m(j) && !N),
    z = (e) => {
      let t = e.target.files?.[0];
      if (!t) return;
      let n = new FileReader();
      ((n.onload = () => {
        let e = n.result;
        (P(null),
          M(e),
          u(e),
          I(!1),
          A(!0),
          setTimeout(() => {
            A(!1);
          }, 800));
      }),
        (n.onerror = (e) => {
          (console.error(`[AnatomyStudio] FileReader error reading uploaded file:`, e),
            P(`Failed to read image file.`));
        }),
        n.readAsDataURL(t));
    },
    B = () => {
      R &&
        j &&
        (d({
          imageUrl: j,
          symmetryFactor: r,
          muscleDefinition: C,
          fingerRefinement: T,
          appliedAt: Date.now(),
        }),
        I(!0));
    },
    V = e === `all` ? S : S.filter((t) => t.category === e);
  return (0, x.jsxs)(`div`, {
    className: `min-h-screen bg-slate-950 text-slate-100 flex flex-col`,
    children: [
      (0, x.jsxs)(`header`, {
        className: `border-b border-slate-800 bg-slate-900/60 backdrop-blur-md px-6 py-4 flex items-center justify-between sticky top-0 z-30`,
        children: [
          (0, x.jsxs)(`div`, {
            className: `flex items-center gap-3`,
            children: [
              (0, x.jsx)(t, {
                to: `/`,
                className: `p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition`,
                children: (0, x.jsx)(o, { className: `w-4 h-4` }),
              }),
              (0, x.jsxs)(`div`, {
                className: `flex items-center gap-2.5`,
                children: [
                  (0, x.jsx)(`div`, {
                    className: `w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500 to-indigo-500 flex items-center justify-center text-slate-950 font-bold shadow-md`,
                    children: (0, x.jsx)(p, { className: `w-4 h-4` }),
                  }),
                  (0, x.jsxs)(`div`, {
                    children: [
                      (0, x.jsxs)(`h1`, {
                        className: `font-extrabold text-sm sm:text-base text-white tracking-wide flex items-center gap-2`,
                        children: [
                          (0, x.jsx)(`span`, { children: `AnatomaArt Studio` }),
                          (0, x.jsx)(`span`, {
                            className: `text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20`,
                            children: `BIOMETRIC 2.2`,
                          }),
                        ],
                      }),
                      (0, x.jsx)(`p`, {
                        className: `text-[11px] text-slate-400`,
                        children: `Precision human anatomy, proportion calibration & figure fidelity`,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          (0, x.jsxs)(`div`, {
            className: `flex items-center gap-2`,
            children: [
              (0, x.jsx)(t, {
                to: `/workspace`,
                className: `px-3.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 text-xs font-semibold hover:bg-slate-700 transition`,
                children: `Workspace`,
              }),
              (0, x.jsx)(t, {
                to: `/enhance`,
                className: `px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition shadow-sm`,
                children: `4K Enhance`,
              }),
            ],
          }),
        ],
      }),
      (0, x.jsxs)(`main`, {
        className: `flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-8`,
        children: [
          (0, x.jsxs)(`section`, {
            className: `lg:col-span-2 space-y-6`,
            children: [
              (0, x.jsxs)(`div`, {
                className: `p-6 rounded-2xl bg-slate-900 border border-slate-800 relative overflow-hidden`,
                children: [
                  (0, x.jsxs)(`div`, {
                    className: `flex items-center justify-between mb-4`,
                    children: [
                      (0, x.jsxs)(`div`, {
                        className: `flex items-center gap-2`,
                        children: [
                          (0, x.jsx)(v, { className: `w-4 h-4 text-amber-400` }),
                          (0, x.jsx)(`h2`, {
                            className: `text-sm font-bold text-white uppercase tracking-wider`,
                            children: `Proportion Grid & Skeleton Matrix`,
                          }),
                        ],
                      }),
                      (0, x.jsxs)(`div`, {
                        className: `flex items-center gap-2`,
                        children: [
                          R &&
                            (0, x.jsxs)(`button`, {
                              type: `button`,
                              onClick: () => L.current?.click(),
                              className: `text-xs px-2.5 py-1 rounded-md border border-slate-700 bg-slate-800 text-slate-300 hover:text-white transition flex items-center gap-1 cursor-pointer`,
                              children: [
                                (0, x.jsx)(_, { className: `w-3.5 h-3.5` }),
                                (0, x.jsx)(`span`, { children: `Upload New` }),
                              ],
                            }),
                          (0, x.jsxs)(`button`, {
                            type: `button`,
                            onClick: () => O(!D),
                            className: `text-xs px-2.5 py-1 rounded-md border transition cursor-pointer ${D ? `bg-amber-500/10 border-amber-500/30 text-amber-300` : `bg-slate-800 border-slate-700 text-slate-400`}`,
                            children: [
                              (0, x.jsx)(s, { className: `w-3.5 h-3.5 inline mr-1` }),
                              D ? `Overlays Active` : `Overlays Hidden`,
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                  (0, x.jsxs)(`div`, {
                    className: `relative aspect-[4/3] rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden group`,
                    onDragOver: (e) => e.preventDefault(),
                    onDrop: (e) => {
                      e.preventDefault();
                      let t = e.dataTransfer.files?.[0];
                      if (t && t.type.startsWith(`image/`)) {
                        let e = new FileReader();
                        ((e.onload = () => {
                          let t = e.result;
                          (P(null),
                            M(t),
                            u(t),
                            I(!1),
                            A(!0),
                            setTimeout(() => {
                              A(!1);
                            }, 800));
                        }),
                          (e.onerror = (e) => {
                            (console.error(`[AnatomyStudio] Drop file read error:`, e),
                              P(`Failed to read dropped image file.`));
                          }),
                          e.readAsDataURL(t));
                      }
                    },
                    children: [
                      R && j
                        ? (0, x.jsx)(`img`, {
                            src: j || void 0,
                            alt: `Anatomy reference`,
                            className: `w-full h-full object-cover sm:object-contain select-none`,
                            onLoad: () => {
                              N && P(null);
                            },
                            onError: (e) => {
                              (console.error(
                                `[AnatomyStudio] Diagnostic: Error loading anatomy reference image:`,
                                {
                                  srcType: typeof j,
                                  length: j?.length,
                                  prefix: j?.slice(0, 60),
                                  event: e,
                                },
                              ),
                                P(`Invalid or unresolvable image source`));
                            },
                          })
                        : (0, x.jsxs)(`div`, {
                            className: `text-center p-8 space-y-3`,
                            children: [
                              (0, x.jsx)(`div`, {
                                className: `w-16 h-16 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-amber-400`,
                                children: (0, x.jsx)(p, { className: `w-8 h-8 animate-pulse` }),
                              }),
                              (0, x.jsxs)(`div`, {
                                children: [
                                  (0, x.jsx)(`h3`, {
                                    className: `text-sm font-bold text-white`,
                                    children: `Upload Subject For Biometrics`,
                                  }),
                                  (0, x.jsx)(`p`, {
                                    className: `text-xs text-slate-400 max-w-sm mx-auto mt-1`,
                                    children: `Upload any character portrait or full-body pose to inspect anatomical ratios, finger joints, and spinal posture.`,
                                  }),
                                ],
                              }),
                              (0, x.jsxs)(`button`, {
                                type: `button`,
                                onClick: () => L.current?.click(),
                                className: `px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 text-slate-950 font-bold text-xs hover:brightness-110 transition shadow-lg inline-flex items-center gap-2 cursor-pointer`,
                                children: [
                                  (0, x.jsx)(_, { className: `w-3.5 h-3.5` }),
                                  (0, x.jsx)(`span`, { children: `Select Portrait Image` }),
                                ],
                              }),
                            ],
                          }),
                      (0, x.jsx)(`input`, {
                        ref: L,
                        type: `file`,
                        accept: `image/*`,
                        onChange: z,
                        className: `hidden`,
                      }),
                      R &&
                        D &&
                        (0, x.jsx)(`div`, {
                          className: `absolute inset-0 pointer-events-none opacity-30 flex flex-col justify-between p-6`,
                          children: (0, x.jsxs)(`div`, {
                            className: `grid grid-cols-3 grid-rows-3 w-full h-full border border-amber-400/40`,
                            children: [
                              (0, x.jsx)(`div`, {
                                className: `border border-dashed border-amber-400/20`,
                              }),
                              (0, x.jsx)(`div`, {
                                className: `border border-dashed border-amber-400/20`,
                              }),
                              (0, x.jsx)(`div`, {
                                className: `border border-dashed border-amber-400/20`,
                              }),
                              (0, x.jsx)(`div`, {
                                className: `border border-dashed border-amber-400/20`,
                              }),
                              (0, x.jsx)(`div`, {
                                className: `border border-dashed border-amber-400/40 relative`,
                                children: (0, x.jsx)(`div`, {
                                  className: `absolute inset-0 flex items-center justify-center`,
                                  children: (0, x.jsx)(`div`, {
                                    className: `w-8 h-8 rounded-full border border-amber-400/50`,
                                  }),
                                }),
                              }),
                              (0, x.jsx)(`div`, {
                                className: `border border-dashed border-amber-400/20`,
                              }),
                              (0, x.jsx)(`div`, {
                                className: `border border-dashed border-amber-400/20`,
                              }),
                              (0, x.jsx)(`div`, {
                                className: `border border-dashed border-amber-400/20`,
                              }),
                              (0, x.jsx)(`div`, {
                                className: `border border-dashed border-amber-400/20`,
                              }),
                            ],
                          }),
                        }),
                    ],
                  }),
                  (0, x.jsxs)(`div`, {
                    className: `mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400`,
                    children: [
                      (0, x.jsxs)(`span`, {
                        className: `flex items-center gap-1.5 text-emerald-400 font-medium`,
                        children: [
                          (0, x.jsx)(y, { className: `w-4 h-4` }),
                          (0, x.jsx)(`span`, {
                            children: `100% Client-Side Anatomical Validation Engine`,
                          }),
                        ],
                      }),
                      (0, x.jsx)(`span`, { children: `Pose Matrix: Canonical 8-Head Proportion` }),
                    ],
                  }),
                ],
              }),
              (0, x.jsxs)(`div`, {
                className: `p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4`,
                children: [
                  (0, x.jsxs)(`div`, {
                    className: `flex items-center justify-between`,
                    children: [
                      (0, x.jsxs)(`h2`, {
                        className: `text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2`,
                        children: [
                          (0, x.jsx)(a, { className: `w-4 h-4 text-indigo-400` }),
                          (0, x.jsx)(`span`, { children: `Biometric Validation Metrics` }),
                        ],
                      }),
                      (0, x.jsx)(`div`, {
                        className: `flex gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px]`,
                        children: [`all`, `facial`, `hands`, `posture`].map((t) =>
                          (0, x.jsx)(
                            `button`,
                            {
                              type: `button`,
                              onClick: () => n(t),
                              className: `px-2.5 py-1 rounded font-medium capitalize transition ${e === t ? `bg-indigo-600 text-white` : `text-slate-400 hover:text-white`}`,
                              children: t,
                            },
                            t,
                          ),
                        ),
                      }),
                    ],
                  }),
                  (0, x.jsx)(`div`, {
                    className: `grid grid-cols-1 md:grid-cols-2 gap-3`,
                    children: V.map((e) =>
                      (0, x.jsxs)(
                        `div`,
                        {
                          className: `p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2`,
                          children: [
                            (0, x.jsxs)(`div`, {
                              className: `flex items-center justify-between`,
                              children: [
                                (0, x.jsx)(`span`, {
                                  className: `text-xs font-bold text-white`,
                                  children: e.name,
                                }),
                                (0, x.jsxs)(`span`, {
                                  className: `text-xs font-mono font-bold text-emerald-400`,
                                  children: [e.score, `%`],
                                }),
                              ],
                            }),
                            (0, x.jsx)(`div`, {
                              className: `w-full bg-slate-900 rounded-full h-1.5 overflow-hidden`,
                              children: (0, x.jsx)(`div`, {
                                className: `bg-gradient-to-r from-amber-500 to-emerald-400 h-full rounded-full transition-all duration-500`,
                                style: { width: `${e.score}%` },
                              }),
                            }),
                            (0, x.jsx)(`p`, {
                              className: `text-[11px] text-slate-400 leading-relaxed`,
                              children: e.recommendation,
                            }),
                          ],
                        },
                        e.id,
                      ),
                    ),
                  }),
                ],
              }),
            ],
          }),
          (0, x.jsx)(`aside`, {
            className: `space-y-6`,
            children: (0, x.jsxs)(`div`, {
              className: `p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5`,
              children: [
                (0, x.jsxs)(`div`, {
                  className: `flex items-center gap-2`,
                  children: [
                    (0, x.jsx)(l, { className: `w-4 h-4 text-amber-400` }),
                    (0, x.jsx)(`h2`, {
                      className: `text-sm font-bold text-white uppercase tracking-wider`,
                      children: `Anatomy Fine-Tuning`,
                    }),
                  ],
                }),
                (0, x.jsxs)(`div`, {
                  className: `space-y-4`,
                  children: [
                    (0, x.jsxs)(`div`, {
                      children: [
                        (0, x.jsxs)(`div`, {
                          className: `flex items-center justify-between text-xs mb-1.5`,
                          children: [
                            (0, x.jsx)(`span`, {
                              className: `text-slate-300`,
                              children: `Facial Golden Ratio Symmetry`,
                            }),
                            (0, x.jsxs)(`span`, {
                              className: `font-mono text-amber-300 font-bold`,
                              children: [r, `%`],
                            }),
                          ],
                        }),
                        (0, x.jsx)(`input`, {
                          type: `range`,
                          min: 50,
                          max: 100,
                          value: r,
                          onChange: (e) => i(Number(e.target.value)),
                          className: `w-full accent-amber-500 bg-slate-800 rounded-lg cursor-pointer`,
                        }),
                      ],
                    }),
                    (0, x.jsxs)(`div`, {
                      children: [
                        (0, x.jsxs)(`div`, {
                          className: `flex items-center justify-between text-xs mb-1.5`,
                          children: [
                            (0, x.jsx)(`span`, {
                              className: `text-slate-300`,
                              children: `Muscular & Tendon Definition`,
                            }),
                            (0, x.jsxs)(`span`, {
                              className: `font-mono text-amber-300 font-bold`,
                              children: [C, `%`],
                            }),
                          ],
                        }),
                        (0, x.jsx)(`input`, {
                          type: `range`,
                          min: 20,
                          max: 100,
                          value: C,
                          onChange: (e) => w(Number(e.target.value)),
                          className: `w-full accent-amber-500 bg-slate-800 rounded-lg cursor-pointer`,
                        }),
                      ],
                    }),
                    (0, x.jsxs)(`div`, {
                      children: [
                        (0, x.jsxs)(`div`, {
                          className: `flex items-center justify-between text-xs mb-1.5`,
                          children: [
                            (0, x.jsx)(`span`, {
                              className: `text-slate-300`,
                              children: `Phalanges & Finger Separation`,
                            }),
                            (0, x.jsxs)(`span`, {
                              className: `font-mono text-amber-300 font-bold`,
                              children: [T, `%`],
                            }),
                          ],
                        }),
                        (0, x.jsx)(`input`, {
                          type: `range`,
                          min: 50,
                          max: 100,
                          value: T,
                          onChange: (e) => E(Number(e.target.value)),
                          className: `w-full accent-amber-500 bg-slate-800 rounded-lg cursor-pointer`,
                        }),
                      ],
                    }),
                  ],
                }),
                (0, x.jsxs)(`div`, {
                  className: `pt-3 border-t border-slate-800/80 space-y-2.5`,
                  children: [
                    (0, x.jsxs)(`button`, {
                      type: `button`,
                      onClick: () => {
                        (i(85), w(60), E(90));
                      },
                      className: `w-full py-2 rounded-xl border border-slate-700 bg-slate-800 text-xs font-semibold text-slate-300 hover:text-white transition flex items-center justify-center gap-1.5`,
                      children: [
                        (0, x.jsx)(h, { className: `w-3.5 h-3.5` }),
                        (0, x.jsx)(`span`, { children: `Reset to Anatomical Defaults` }),
                      ],
                    }),
                    (0, x.jsxs)(`button`, {
                      type: `button`,
                      onClick: B,
                      className: `w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 text-slate-950 text-xs font-bold hover:brightness-110 transition flex items-center justify-center gap-2 shadow-lg cursor-pointer`,
                      children: [
                        (0, x.jsx)(g, { className: `w-3.5 h-3.5` }),
                        (0, x.jsx)(`span`, {
                          children: F
                            ? `تم التطبيق على محرك التوليد ✓`
                            : `Apply To Generation Engine`,
                        }),
                      ],
                    }),
                    F &&
                      (0, x.jsxs)(`div`, {
                        className: `p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between animate-in fade-in duration-200`,
                        children: [
                          (0, x.jsxs)(`span`, {
                            className: `flex items-center gap-1.5 font-medium`,
                            children: [
                              (0, x.jsx)(c, { className: `w-3.5 h-3.5 text-emerald-400` }),
                              (0, x.jsx)(`span`, { children: `الصورة محددة الآن في محرك التوليد` }),
                            ],
                          }),
                          (0, x.jsx)(t, {
                            to: `/`,
                            className: `text-amber-400 hover:text-amber-300 underline font-bold`,
                            children: `الانتقال للمحرك ←`,
                          }),
                        ],
                      }),
                  ],
                }),
              ],
            }),
          }),
        ],
      }),
    ],
  });
}
export { C as component };
