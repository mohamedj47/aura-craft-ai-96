import { n as e, r as t, t as n } from "./backup-video.functions-Cg9vNx8t.js";
import { l as r, n as i, p as a, r as o } from "./index-D-5en6Tc.js";
import { t as s } from "./createLucideIcon-DEAcbxPR.js";
import { t as c } from "./sparkles-BRGyXsfA.js";
import { t as l } from "./terminal-BV819trL.js";
var u = s(`arrow-right`, [
    [`path`, { d: `M5 12h14`, key: `1ays0h` }],
    [`path`, { d: `m12 5 7 7-7 7`, key: `xquz4c` }],
  ]),
  d = s(`play`, [
    [
      `path`,
      {
        d: `M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z`,
        key: `10ikf1`,
      },
    ],
  ]),
  f = s(`square`, [
    [`rect`, { width: `18`, height: `18`, x: `3`, y: `3`, rx: `2`, key: `afitv7` }],
  ]),
  p = s(`triangle-alert`, [
    [
      `path`,
      {
        d: `m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3`,
        key: `wmoenq`,
      },
    ],
    [`path`, { d: `M12 9v4`, key: `juzpu7` }],
    [`path`, { d: `M12 17h.01`, key: `p32p05` }],
  ]),
  m = a(r()),
  h = o(),
  g = [
    {
      id: `nova`,
      name: `Nova`,
      skin: `#f1c27d`,
      hair: `#3b2416`,
      bg: `from-indigo-500 to-cyan-400`,
    },
    {
      id: `omar`,
      name: `Omar`,
      skin: `#c68642`,
      hair: `#1b1b1b`,
      bg: `from-emerald-500 to-teal-400`,
    },
    {
      id: `lina`,
      name: `Lina`,
      skin: `#e0ac69`,
      hair: `#7a3e1d`,
      bg: `from-rose-500 to-amber-400`,
    },
    {
      id: `bot`,
      name: `Robo`,
      skin: `#94a3b8`,
      hair: `#334155`,
      bg: `from-violet-500 to-fuchsia-400`,
    },
  ],
  _ = {
    naked: `fully clothed`,
    nude: `fully clothed`,
    sexy: `elegant`,
    kill: `stop`,
    blood: `red paint`,
    weapon: `tool`,
    gun: `camera`,
    violence: `action`,
    drugs: `medicine`,
    celebrity: `presenter`,
    عاري: `بملابس كاملة`,
    عارية: `بملابس كاملة`,
    سلاح: `أداة`,
    دم: `طلاء أحمر`,
    قتل: `إيقاف`,
    مثير: `أنيق`,
  };
function v({ a: e, mouth: t }) {
  return (0, h.jsxs)(`svg`, {
    viewBox: `0 0 120 120`,
    className: `h-full w-full`,
    children: [
      (0, h.jsx)(`circle`, { cx: `60`, cy: `55`, r: `34`, fill: e.skin }),
      (0, h.jsx)(`path`, {
        d: `M26 50 Q30 15 60 18 Q92 15 94 50 Q84 30 60 32 Q36 30 26 50Z`,
        fill: e.hair,
      }),
      (0, h.jsx)(`circle`, { cx: `47`, cy: `55`, r: `4`, fill: `#111` }),
      (0, h.jsx)(`circle`, { cx: `73`, cy: `55`, r: `4`, fill: `#111` }),
      (0, h.jsx)(`ellipse`, { cx: `60`, cy: `74`, rx: 9, ry: 1.5 + t * 6, fill: `#5b1a1a` }),
      (0, h.jsx)(`path`, { d: `M30 120 Q30 92 60 92 Q90 92 90 120Z`, fill: `#1e293b` }),
    ],
  });
}
function y() {
  let [r, a] = (0, m.useState)(`nova`),
    [o, s] = (0, m.useState)(`أهلاً بيكم، النهارده هنتكلم عن الذكاء الاصطناعي.`),
    [y, b] = (0, m.useState)(50),
    [x, S] = (0, m.useState)(`open-hands`),
    [C, w] = (0, m.useState)(`minimal`),
    [T, E] = (0, m.useState)(40),
    [D, O] = (0, m.useState)(12),
    [k, A] = (0, m.useState)(`medium`),
    [j, M] = (0, m.useState)(0),
    [N, P] = (0, m.useState)([]),
    [F, I] = (0, m.useState)(!1),
    [L, R] = (0, m.useState)(0),
    z = (0, m.useRef)(null),
    [B, V] = (0, m.useState)(null),
    [H, U] = (0, m.useState)(!1),
    W = (0, m.useRef)(null),
    G = {
      nova: [`#6366f1`, `#22d3ee`],
      omar: [`#10b981`, `#2dd4bf`],
      lina: [`#f43f5e`, `#fbbf24`],
      bot: [`#8b5cf6`, `#e879f9`],
    },
    K = g.find((e) => e.id === r) ?? g[0],
    q = (0, m.useMemo)(() => {
      let e = o.toLowerCase();
      return Object.keys(_).filter((t) => e.includes(t));
    }, [o]),
    J = `Subject speaks calmly to camera. Natural movement ${y}%. Gesture: ${x}. Blink: ${C} (${D}/min). Gesture intensity ${T}%. Camera: ${k} shot. Fully clothed, neutral background, no on-screen text.`;
  (0, m.useEffect)(() => {
    if (!F) {
      R(0);
      return;
    }
    let e = performance.now(),
      t = (n) => {
        let r = (n - e) / 1e3;
        (R(Math.abs(Math.sin(r * 11) * Math.sin(r * 3.3))),
          r < Math.max(2, o.length * 0.07) ? (z.current = requestAnimationFrame(t)) : I(!1));
      };
    return (
      (z.current = requestAnimationFrame(t)),
      () => {
        z.current && cancelAnimationFrame(z.current);
      }
    );
  }, [F, o.length]);
  let Y = async () => {
      let e = W.current?.querySelector(`svg`);
      if (!e) throw Error(`no avatar`);
      let t = new XMLSerializer()
          .serializeToString(e)
          .replace(`<svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720"`),
        n = new Image();
      await new Promise((e, r) => {
        ((n.onload = e),
          (n.onerror = r),
          (n.src = `data:image/svg+xml;charset=utf-8,` + encodeURIComponent(t)));
      });
      let r = document.createElement(`canvas`);
      ((r.width = 1024), (r.height = 1024));
      let i = r.getContext(`2d`),
        [a, o] = G[K.id] ?? [`#6366f1`, `#22d3ee`],
        s = i.createLinearGradient(0, 0, 1024, 1024);
      return (
        s.addColorStop(0, a),
        s.addColorStop(1, o),
        (i.fillStyle = s),
        i.fillRect(0, 0, 1024, 1024),
        i.drawImage(n, 152, 152, 720, 720),
        r.toDataURL(`image/png`)
      );
    },
    X = (e, t = !0) => P((n) => [...n, { t: e, ok: t }]);
  return (0, h.jsx)(`div`, {
    className: `min-h-screen bg-slate-950 text-slate-100 p-6`,
    children: (0, h.jsxs)(`div`, {
      className: `mx-auto max-w-6xl space-y-6`,
      children: [
        (0, h.jsxs)(`header`, {
          className: `flex items-center justify-between`,
          children: [
            (0, h.jsxs)(`h1`, {
              className: `text-2xl font-bold flex items-center gap-2`,
              children: [(0, h.jsx)(c, { className: `h-5 w-5 text-cyan-400` }), `Video Sandbox`],
            }),
            (0, h.jsx)(i, {
              to: `/`,
              className: `text-sm text-slate-400 hover:text-cyan-400`,
              children: `← AuraCraft Studio`,
            }),
          ],
        }),
        (0, h.jsxs)(`div`, {
          className: `grid gap-6 lg:grid-cols-[1fr_380px]`,
          children: [
            (0, h.jsxs)(`div`, {
              className: `space-y-6`,
              children: [
                (0, h.jsxs)(`section`, {
                  className: `rounded-2xl border border-slate-800 bg-slate-900/60 p-5`,
                  children: [
                    (0, h.jsx)(`h2`, {
                      className: `mb-3 text-sm font-semibold text-slate-300`,
                      children: `1. اختر شخصية آمنة`,
                    }),
                    (0, h.jsx)(`div`, {
                      className: `grid grid-cols-4 gap-3`,
                      children: g.map((e) =>
                        (0, h.jsx)(
                          `button`,
                          {
                            onClick: () => a(e.id),
                            className: `rounded-xl p-[2px] bg-gradient-to-br ${e.id === r ? e.bg : `from-slate-800 to-slate-800`}`,
                            children: (0, h.jsxs)(`div`, {
                              className: `rounded-[10px] bg-slate-900 p-2`,
                              children: [
                                (0, h.jsx)(`div`, {
                                  className: `aspect-square`,
                                  children: (0, h.jsx)(v, { a: e, mouth: 0 }),
                                }),
                                (0, h.jsx)(`p`, {
                                  className: `mt-1 text-xs text-slate-300`,
                                  children: e.name,
                                }),
                              ],
                            }),
                          },
                          e.id,
                        ),
                      ),
                    }),
                  ],
                }),
                (0, h.jsxs)(`section`, {
                  className: `rounded-2xl border border-slate-800 bg-slate-900/60 p-5`,
                  dir: `rtl`,
                  children: [
                    (0, h.jsx)(`h2`, {
                      className: `mb-3 text-sm font-semibold text-slate-300`,
                      children: `2. نص الكلام`,
                    }),
                    (0, h.jsx)(`textarea`, {
                      value: o,
                      onChange: (e) => s(e.target.value),
                      rows: 3,
                      className: `w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm outline-none focus:border-cyan-400`,
                    }),
                    q.length > 0
                      ? (0, h.jsxs)(`div`, {
                          className: `mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs space-y-2`,
                          children: [
                            (0, h.jsxs)(`p`, {
                              className: `flex items-center gap-2 text-amber-300`,
                              children: [
                                (0, h.jsx)(p, { className: `h-4 w-4` }),
                                `كلمات قد تسبب رفض الطلب:`,
                              ],
                            }),
                            (0, h.jsx)(`div`, {
                              className: `flex flex-wrap gap-2`,
                              children: q.map((e) =>
                                (0, h.jsxs)(
                                  `span`,
                                  {
                                    className: `rounded bg-red-500/20 px-2 py-1 text-red-300`,
                                    children: [
                                      e,
                                      ` `,
                                      (0, h.jsx)(u, { className: `inline h-3 w-3` }),
                                      ` `,
                                      (0, h.jsx)(`span`, {
                                        className: `text-emerald-300`,
                                        children: _[e],
                                      }),
                                    ],
                                  },
                                  e,
                                ),
                              ),
                            }),
                            (0, h.jsx)(`button`, {
                              onClick: () => {
                                let e = o;
                                for (let t of q) e = e.replace(new RegExp(t, `gi`), _[t] ?? ``);
                                s(e);
                              },
                              className: `rounded bg-emerald-500 px-3 py-1 font-semibold text-slate-950`,
                              children: `استبدال الكل`,
                            }),
                          ],
                        })
                      : (0, h.jsxs)(`p`, {
                          className: `mt-2 flex items-center gap-2 text-xs text-emerald-400`,
                          children: [(0, h.jsx)(t, { className: `h-4 w-4` }), `النص آمن`],
                        }),
                  ],
                }),
                (0, h.jsxs)(`section`, {
                  className: `rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4`,
                  children: [
                    (0, h.jsx)(`h2`, {
                      className: `text-sm font-semibold text-slate-300`,
                      children: `3. Motion Optimizer`,
                    }),
                    (0, h.jsxs)(`label`, {
                      className: `block text-xs text-slate-400`,
                      children: [
                        `Natural Movement: `,
                        y,
                        `%`,
                        (0, h.jsx)(`input`, {
                          type: `range`,
                          min: 0,
                          max: 100,
                          value: y,
                          onChange: (e) => b(+e.target.value),
                          className: `mt-1 w-full accent-cyan-400`,
                        }),
                      ],
                    }),
                    (0, h.jsxs)(`div`, {
                      className: `grid grid-cols-2 gap-3`,
                      children: [
                        (0, h.jsxs)(`select`, {
                          value: x,
                          onChange: (e) => S(e.target.value),
                          className: `rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm`,
                          children: [
                            (0, h.jsx)(`option`, { value: `open-hands`, children: `Open hands` }),
                            (0, h.jsx)(`option`, { value: `nodding`, children: `Nodding` }),
                            (0, h.jsx)(`option`, { value: `still`, children: `Still posture` }),
                          ],
                        }),
                        (0, h.jsxs)(`select`, {
                          value: C,
                          onChange: (e) => w(e.target.value),
                          className: `rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm`,
                          children: [
                            (0, h.jsx)(`option`, { value: `minimal`, children: `Minimal blink` }),
                            (0, h.jsx)(`option`, { value: `natural`, children: `Natural blink` }),
                          ],
                        }),
                      ],
                    }),
                    (0, h.jsxs)(`label`, {
                      className: `block text-xs text-slate-400`,
                      children: [
                        `Gesture Intensity: `,
                        T,
                        `%`,
                        (0, h.jsx)(`input`, {
                          type: `range`,
                          min: 0,
                          max: 100,
                          value: T,
                          onChange: (e) => E(+e.target.value),
                          className: `mt-1 w-full accent-cyan-400`,
                        }),
                      ],
                    }),
                    (0, h.jsxs)(`label`, {
                      className: `block text-xs text-slate-400`,
                      children: [
                        `Blink Frequency: `,
                        D,
                        `/min`,
                        (0, h.jsx)(`input`, {
                          type: `range`,
                          min: 5,
                          max: 30,
                          value: D,
                          onChange: (e) => O(+e.target.value),
                          className: `mt-1 w-full accent-cyan-400`,
                        }),
                      ],
                    }),
                    (0, h.jsxs)(`select`, {
                      value: k,
                      onChange: (e) => A(e.target.value),
                      className: `w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm`,
                      children: [
                        (0, h.jsx)(`option`, { value: `medium`, children: `Camera: Medium shot` }),
                        (0, h.jsx)(`option`, { value: `close`, children: `Camera: Close-up` }),
                        (0, h.jsx)(`option`, { value: `wide`, children: `Camera: Wide shot` }),
                      ],
                    }),
                    (0, h.jsx)(`pre`, {
                      className: `whitespace-pre-wrap rounded-lg bg-slate-950 p-3 text-xs text-cyan-300`,
                      children: J,
                    }),
                  ],
                }),
              ],
            }),
            (0, h.jsxs)(`div`, {
              className: `space-y-6`,
              children: [
                (0, h.jsx)(`section`, {
                  className: `rounded-2xl p-[1px] bg-gradient-to-br from-cyan-400 to-emerald-500`,
                  children: (0, h.jsxs)(`div`, {
                    className: `rounded-2xl bg-slate-900 p-4`,
                    children: [
                      (0, h.jsxs)(`div`, {
                        className: `relative aspect-square overflow-hidden rounded-xl bg-gradient-to-br ${K.bg} p-6`,
                        children: [
                          (0, h.jsx)(`div`, {
                            style: {
                              transform: `scale(${k === `close` ? 1.35 : k === `wide` ? 0.8 : 1}) rotate(${F ? Math.sin(L * 3) * T * 0.04 : 0}deg)`,
                              transition: `transform .3s`,
                            },
                            className: `h-full w-full`,
                            ref: W,
                            children: (0, h.jsx)(v, { a: K, mouth: L }),
                          }),
                          B &&
                            (0, h.jsx)(`video`, {
                              src: B,
                              controls: !0,
                              autoPlay: !0,
                              playsInline: !0,
                              className: `absolute inset-0 h-full w-full bg-slate-950 object-contain`,
                            }),
                          j > 0 &&
                            j < 100 &&
                            (0, h.jsxs)(`div`, {
                              className: `absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/70 text-xs`,
                              children: [
                                (0, h.jsxs)(`p`, { children: [`Generating real video… `, j, `%`] }),
                                (0, h.jsx)(`div`, {
                                  className: `h-1.5 w-2/3 rounded bg-slate-700`,
                                  children: (0, h.jsx)(`div`, {
                                    className: `h-full rounded bg-cyan-400`,
                                    style: { width: `${j}%` },
                                  }),
                                }),
                              ],
                            }),
                          (0, h.jsx)(`span`, {
                            className: `absolute left-2 top-2 rounded px-2 py-0.5 text-[10px] font-semibold ${B || H ? `bg-red-500` : `bg-slate-800`}`,
                            children: B ? `● VIDEO` : H ? `GENERATING` : `IDLE`,
                          }),
                        ],
                      }),
                      (0, h.jsxs)(`div`, {
                        className: `mt-3 flex gap-2`,
                        children: [
                          (0, h.jsxs)(`button`, {
                            onClick: async () => {
                              if (!H) {
                                if ((P([]), M(0), V(null), I(!1), q.length)) {
                                  X(
                                    `Input Sanitization: ${q.length} flagged term(s) — fix before generating`,
                                    !1,
                                  );
                                  return;
                                }
                                (X(`Input Sanitization: OK`), U(!0));
                                try {
                                  let t = await Y();
                                  (X(`Avatar rendered to image: OK`), M(5));
                                  let r = await e({
                                    data: {
                                      image: t,
                                      prompt: J,
                                      duration: 5,
                                      aspectRatio: `1:1`,
                                      speechText: o.trim(),
                                      voice: K.id === `omar` ? `male` : `female`,
                                    },
                                  });
                                  if (!r.ok || !r.id) {
                                    X(r.error || `فشل بدء التوليد`, !1);
                                    return;
                                  }
                                  X(`Video job submitted — generating (may take 1–3 min)...`);
                                  for (let e = 0; e < 60; e++) {
                                    (await new Promise((e) => setTimeout(e, 8e3)),
                                      M((e) => Math.min(95, e + 4)));
                                    let e;
                                    try {
                                      e = await n({ data: { id: r.id } });
                                    } catch {
                                      continue;
                                    }
                                    if (e.status === `completed`) {
                                      (M(100), V(e.videoUrl || null), X(`Video ready ✓`));
                                      return;
                                    }
                                    if (e.status === `failed`) {
                                      X(e.error || `فشل التوليد`, !1);
                                      return;
                                    }
                                  }
                                  X(`Generation took too long. Try again later.`, !1);
                                } catch {
                                  X(`Could not start video generation. Try again.`, !1);
                                } finally {
                                  U(!1);
                                }
                              }
                            },
                            disabled: H,
                            className: `disabled:opacity-50 flex-1 rounded-lg bg-cyan-400 py-2 text-sm font-semibold text-slate-950 flex items-center justify-center gap-2`,
                            children: [
                              (0, h.jsx)(d, { className: `h-4 w-4` }),
                              H ? `Generating...` : `Generate Video`,
                            ],
                          }),
                          (0, h.jsx)(`button`, {
                            onClick: () => {
                              (I(!1), V(null));
                            },
                            className: `rounded-lg border border-slate-700 px-3`,
                            children: (0, h.jsx)(f, { className: `h-4 w-4` }),
                          }),
                        ],
                      }),
                    ],
                  }),
                }),
                (0, h.jsxs)(`section`, {
                  className: `rounded-2xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs`,
                  children: [
                    (0, h.jsxs)(`h2`, {
                      className: `mb-2 flex items-center gap-2 text-slate-400`,
                      children: [(0, h.jsx)(l, { className: `h-4 w-4` }), `Diagnostic Log`],
                    }),
                    N.length === 0 &&
                      (0, h.jsx)(`p`, { className: `text-slate-600`, children: `› waiting...` }),
                    N.map((e, t) =>
                      (0, h.jsxs)(
                        `p`,
                        {
                          className: e.ok ? `text-emerald-400` : `text-amber-400`,
                          children: [`› `, e.t],
                        },
                        t,
                      ),
                    ),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  });
}
export { y as component };
