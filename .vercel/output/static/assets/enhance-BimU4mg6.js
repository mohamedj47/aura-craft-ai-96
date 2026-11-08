import { l as e, n as t, p as n, r } from "./index-D-5en6Tc.js";
import { t as i } from "./activity-DmiUeP2b.js";
import { t as a } from "./arrow-left-G9B7vIQl.js";
import { t as o } from "./download-Dz4bN7td.js";
import { n as s, r as c, t as l } from "./zap-DVr9qil8.js";
import { t as u } from "./terminal-BV819trL.js";
import { t as d } from "./upload-_KAW2cfU.js";
var f = n(e()),
  p = `/assets/artifact-hands-Ca0cP_qe.jpg`,
  m = `/assets/artifact-texture-CZZSACNT.jpg`,
  h = `/assets/artifact-noise-BG9WxuNd.jpg`,
  g = r(),
  _ = [
    { src: p, label: `Hand artifacts` },
    { src: m, label: `Soft texture` },
    { src: h, label: `Noise & banding` },
  ],
  v = (e) => new Promise((t) => window.setTimeout(t, e));
function y() {
  let [e, n] = (0, f.useState)(p),
    [r, m] = (0, f.useState)(48),
    [h, y] = (0, f.useState)(62),
    [b, x] = (0, f.useState)(42),
    [S, C] = (0, f.useState)(50),
    [w, T] = (0, f.useState)(0),
    [E, D] = (0, f.useState)(!1),
    [O, k] = (0, f.useState)(!1),
    [A, j] = (0, f.useState)([`[READY] Neural restoration pipeline standing by.`]),
    M = (0, f.useRef)(null),
    N = (0, f.useRef)(null),
    P = (0, f.useRef)(null),
    F = O ? Math.min(0.998, 0.9 + r * 35e-5 + h * 55e-5) : 0.742,
    I = O ? Math.min(48, 28 + r * 0.08 + b * 0.1) : 21.8,
    L = O ? Math.max(0.003, (100 - w) / 100 + (100 - h) / 1e3) : 0.284;
  (0, f.useEffect)(() => {
    P.current && (P.current.scrollTop = P.current.scrollHeight);
  }, [A]);
  let R = (0, f.useCallback)(
      (t) => {
        (e.startsWith(`blob:`) && URL.revokeObjectURL(e),
          n(t),
          k(!1),
          T(0),
          j([`[READY] Source tensor loaded. Awaiting correction command.`]));
      },
      [e],
    ),
    z = (e) => {
      e?.type.startsWith(`image/`) && R(URL.createObjectURL(e));
    },
    B = (e) => z(e.target.files?.[0]),
    V = (e) => {
      (e.preventDefault(), z(e.dataTransfer.files[0]));
    },
    H = async () => {
      if (E) return;
      (D(!0), k(!1), T(4), j([]));
      let e = [
        `[LOG] Initializing Sub-Pixel Convolutional Layer...`,
        `[TENSOR] Projecting RGB matrix to 3840 × 2160 latent field...`,
        `[FILTER] Applying denoise kernel at λ=${(r / 100).toFixed(2)}...`,
        `[HEAL] Correcting localized generation artifacts at ${h}%...`,
        `[EDGE] Reconstructing high-frequency textures at ${b}%...`,
        `[METRIC] Solving SSIM luminance and contrast maps...`,
        `[METRIC] Calculating PSNR convergence envelope...`,
        `[DONE] Simulated 4K correction converged. L_artifact → 0.`,
      ];
      for (let t = 0; t < e.length; t += 1)
        (await v(320), j((n) => [...n, e[t] ?? ``]), T(Math.round(((t + 1) / e.length) * 100)));
      (k(!0), D(!1));
    },
    U = () => {
      let t = new Image();
      ((t.crossOrigin = `anonymous`),
        (t.onload = () => {
          let e = N.current;
          if (!e) return;
          let n = t.width >= t.height;
          ((e.width = n ? 3840 : 2160), (e.height = n ? 2160 : 3840));
          let i = e.getContext(`2d`);
          i &&
            ((i.filter = `contrast(${1 + h / 500}) saturate(${1 + h / 1e3}) blur(${r > 70 ? 0.15 : 0}px)`),
            (i.imageSmoothingEnabled = !0),
            (i.imageSmoothingQuality = `high`),
            i.drawImage(t, 0, 0, e.width, e.height),
            (i.filter = `none`),
            e.toBlob((e) => {
              if (!e) return;
              let t = URL.createObjectURL(e),
                n = document.createElement(`a`);
              ((n.href = t),
                (n.download = `auracraft-enhanced-4k.png`),
                n.click(),
                URL.revokeObjectURL(t));
            }, `image/png`));
        }),
        (t.src = e));
    },
    W = `contrast(${1 + h / 400}) saturate(${1 + h / 800}) brightness(${1 + r / 1e3})`;
  return (0, g.jsxs)(`div`, {
    className: `min-h-screen bg-slate-950 text-slate-100 font-sans`,
    children: [
      (0, g.jsxs)(`header`, {
        className: `sticky top-0 z-50 flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-6 py-4 backdrop-blur`,
        children: [
          (0, g.jsxs)(`div`, {
            className: `flex items-center gap-3`,
            children: [
              (0, g.jsx)(t, {
                to: `/`,
                "aria-label": `Back to studio`,
                className: `rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-cyan-400`,
                children: (0, g.jsx)(a, { className: `h-4 w-4` }),
              }),
              (0, g.jsx)(`div`, {
                className: `flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400`,
                children: (0, g.jsx)(s, { className: `h-5 w-5` }),
              }),
              (0, g.jsxs)(`div`, {
                children: [
                  (0, g.jsx)(`h1`, {
                    className: `text-lg font-bold text-slate-100`,
                    children: `4K Enhancement Lab`,
                  }),
                  (0, g.jsx)(`p`, {
                    className: `font-mono text-xs text-cyan-400`,
                    children: `NEURAL VISION PIPELINE // ONLINE`,
                  }),
                ],
              }),
            ],
          }),
          (0, g.jsxs)(`span`, {
            className: `hidden items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs text-emerald-400 sm:flex`,
            children: [(0, g.jsx)(i, { className: `h-3.5 w-3.5` }), `LOCAL SIMULATION`],
          }),
        ],
      }),
      (0, g.jsxs)(`main`, {
        className: `mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6`,
        children: [
          (0, g.jsxs)(`section`, {
            className: `border-b border-slate-800 pb-6`,
            children: [
              (0, g.jsx)(`p`, {
                className: `font-mono text-xs text-emerald-400`,
                children: `SUPREME RESOLUTION ENHANCEMENT ARCHITECT`,
              }),
              (0, g.jsx)(`h2`, {
                className: `mt-2 text-3xl font-extrabold text-slate-100`,
                children: `Generative Artifact Healing Console`,
              }),
              (0, g.jsxs)(`p`, {
                className: `mt-2 max-w-3xl text-sm text-slate-400`,
                children: [
                  `I`,
                  (0, g.jsx)(`sub`, { children: `SR` }),
                  ` = ℋ`,
                  (0, g.jsx)(`sub`, { children: `Up` }),
                  `(I`,
                  (0, g.jsx)(`sub`, { children: `LR` }),
                  `) + 𝒢`,
                  (0, g.jsx)(`sub`, { children: `Refine` }),
                  `(ε`,
                  (0, g.jsx)(`sub`, { children: `Artifact` }),
                  `)`,
                ],
              }),
            ],
          }),
          (0, g.jsxs)(`section`, {
            className: `grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]`,
            children: [
              (0, g.jsxs)(`aside`, {
                className: `space-y-5 rounded-lg border border-slate-800 bg-slate-900 p-5`,
                children: [
                  (0, g.jsxs)(`div`, {
                    children: [
                      (0, g.jsx)(`h3`, {
                        className: `text-sm font-bold text-slate-100`,
                        children: `Source Input`,
                      }),
                      (0, g.jsx)(`p`, {
                        className: `mt-1 text-xs text-slate-500`,
                        children: `Upload an image or select a diagnostic sample.`,
                      }),
                    ],
                  }),
                  (0, g.jsxs)(`div`, {
                    onDragOver: (e) => e.preventDefault(),
                    onDrop: V,
                    onClick: () => M.current?.click(),
                    className: `flex cursor-pointer flex-col items-center justify-center border border-dashed border-cyan-400/40 bg-slate-950 px-4 py-6 text-center transition hover:border-cyan-400`,
                    children: [
                      (0, g.jsx)(d, { className: `mb-2 h-5 w-5 text-cyan-400` }),
                      (0, g.jsx)(`span`, {
                        className: `text-xs font-bold`,
                        children: `Drop image or browse`,
                      }),
                      (0, g.jsx)(`span`, {
                        className: `mt-1 text-[10px] text-slate-500`,
                        children: `PNG, JPG, WEBP`,
                      }),
                      (0, g.jsx)(`input`, {
                        ref: M,
                        type: `file`,
                        accept: `image/*`,
                        onChange: B,
                        className: `hidden`,
                      }),
                    ],
                  }),
                  (0, g.jsx)(`div`, {
                    className: `grid grid-cols-3 gap-2`,
                    children: _.map((e) =>
                      (0, g.jsx)(
                        `button`,
                        {
                          type: `button`,
                          onClick: () => R(e.src),
                          title: e.label,
                          className: `overflow-hidden rounded border border-slate-700 transition hover:border-cyan-400`,
                          children: e.src
                            ? (0, g.jsx)(`img`, {
                                src: e.src || void 0,
                                alt: e.label,
                                width: 1024,
                                height: 1024,
                                loading: `lazy`,
                                className: `aspect-square w-full object-cover`,
                              })
                            : null,
                        },
                        e.label,
                      ),
                    ),
                  }),
                  (0, g.jsxs)(`div`, {
                    children: [
                      (0, g.jsxs)(`label`, {
                        className: `mb-1 flex justify-between text-xs text-slate-400`,
                        children: [
                          (0, g.jsx)(`span`, { children: `Target Resolution` }),
                          (0, g.jsx)(`b`, { className: `text-cyan-400`, children: `4K UHD` }),
                        ],
                      }),
                      (0, g.jsx)(`div`, {
                        className: `rounded border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-300`,
                        children: `3840 × 2160`,
                      }),
                    ],
                  }),
                  [
                    [`Denoise Strength`, r, m],
                    [`Artifact Correction`, h, y],
                    [`Edge Sharpening`, b, x],
                  ].map(([e, t, n]) =>
                    (0, g.jsxs)(
                      `label`,
                      {
                        className: `block text-xs text-slate-400`,
                        children: [
                          (0, g.jsxs)(`span`, {
                            className: `mb-2 flex justify-between`,
                            children: [
                              (0, g.jsx)(`span`, { children: e }),
                              (0, g.jsxs)(`b`, {
                                className: `font-mono text-emerald-400`,
                                children: [t, `%`],
                              }),
                            ],
                          }),
                          (0, g.jsx)(`input`, {
                            type: `range`,
                            min: `0`,
                            max: `100`,
                            value: t,
                            onChange: (e) => n(Number(e.target.value)),
                            className: `w-full accent-emerald-500`,
                          }),
                        ],
                      },
                      e,
                    ),
                  ),
                  (0, g.jsxs)(`button`, {
                    type: `button`,
                    onClick: H,
                    disabled: E,
                    className: `flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-3 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60`,
                    children: [
                      E
                        ? (0, g.jsx)(c, { className: `h-4 w-4 animate-spin` })
                        : (0, g.jsx)(l, { className: `h-4 w-4` }),
                      E ? `Processing...` : `Apply 4K Correction`,
                    ],
                  }),
                ],
              }),
              (0, g.jsxs)(`div`, {
                className: `space-y-6`,
                children: [
                  (0, g.jsxs)(`div`, {
                    className: `relative aspect-video overflow-hidden rounded-lg border border-slate-800 bg-slate-900`,
                    children: [
                      e
                        ? (0, g.jsx)(`img`, {
                            src: e || void 0,
                            alt: `Low resolution original`,
                            className: `absolute inset-0 h-full w-full object-cover opacity-70 blur-[0.7px]`,
                          })
                        : null,
                      e
                        ? (0, g.jsx)(`div`, {
                            className: `absolute inset-y-0 right-0 overflow-hidden`,
                            style: { width: `${100 - S}%` },
                            children: (0, g.jsx)(`img`, {
                              src: e || void 0,
                              alt: `Enhanced 4K preview`,
                              className: `absolute inset-y-0 right-0 h-full max-w-none object-cover`,
                              style: { width: `${1e4 / (100 - S || 1)}%`, filter: W },
                            }),
                          })
                        : null,
                      (0, g.jsx)(`div`, {
                        className: `absolute inset-y-0 z-10 w-px bg-cyan-400`,
                        style: { left: `${S}%` },
                        children: (0, g.jsx)(`span`, {
                          className: `absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-cyan-400 bg-slate-950 text-cyan-400`,
                          children: `↔`,
                        }),
                      }),
                      (0, g.jsx)(`span`, {
                        className: `absolute left-3 top-3 rounded bg-slate-950/80 px-2 py-1 font-mono text-[10px] text-slate-400`,
                        children: `BEFORE`,
                      }),
                      (0, g.jsx)(`span`, {
                        className: `absolute right-3 top-3 rounded bg-emerald-500/90 px-2 py-1 font-mono text-[10px] text-slate-950`,
                        children: `4K HEALED`,
                      }),
                      (0, g.jsx)(`input`, {
                        "aria-label": `Before and after comparison`,
                        type: `range`,
                        min: `5`,
                        max: `95`,
                        value: S,
                        onChange: (e) => C(Number(e.target.value)),
                        className: `absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0`,
                      }),
                    ],
                  }),
                  (0, g.jsx)(`div`, {
                    className: `grid gap-3 sm:grid-cols-3`,
                    children: [
                      [`SSIM`, F.toFixed(3), `Structural similarity`],
                      [`PSNR`, `${I.toFixed(1)} dB`, `Signal-to-noise`],
                      [`L_ARTIFACT`, L.toFixed(3), `Convergence ${w}%`],
                    ].map(([e, t, n]) =>
                      (0, g.jsxs)(
                        `div`,
                        {
                          className: `rounded-lg border border-slate-800 bg-slate-900 p-4`,
                          children: [
                            (0, g.jsx)(`p`, {
                              className: `font-mono text-[10px] text-slate-500`,
                              children: e,
                            }),
                            (0, g.jsx)(`p`, {
                              className: `mt-1 font-mono text-2xl font-bold text-cyan-400`,
                              children: t,
                            }),
                            (0, g.jsx)(`p`, {
                              className: `mt-1 text-[10px] text-slate-500`,
                              children: n,
                            }),
                          ],
                        },
                        e,
                      ),
                    ),
                  }),
                  (0, g.jsxs)(`div`, {
                    className: `overflow-hidden rounded-lg border border-slate-800 bg-slate-950`,
                    children: [
                      (0, g.jsxs)(`div`, {
                        className: `flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-2`,
                        children: [
                          (0, g.jsxs)(`span`, {
                            className: `flex items-center gap-2 font-mono text-xs text-slate-300`,
                            children: [
                              (0, g.jsx)(u, { className: `h-3.5 w-3.5 text-emerald-400` }),
                              `NEURAL DIAGNOSTIC TERMINAL`,
                            ],
                          }),
                          (0, g.jsx)(`span`, {
                            className: `font-mono text-[10px] text-emerald-400`,
                            children: E ? `EXECUTING` : O ? `CONVERGED` : `READY`,
                          }),
                        ],
                      }),
                      (0, g.jsx)(`div`, {
                        ref: P,
                        className: `h-48 overflow-y-auto p-4 font-mono text-xs leading-6 text-emerald-400`,
                        children: A.map((e, t) => (0, g.jsx)(`p`, { children: e }, `${t}-${e}`)),
                      }),
                      (0, g.jsx)(`div`, {
                        className: `h-1 bg-slate-800`,
                        children: (0, g.jsx)(`div`, {
                          className: `h-full bg-emerald-500 transition-all duration-300`,
                          style: { width: `${w}%` },
                        }),
                      }),
                    ],
                  }),
                  (0, g.jsxs)(`button`, {
                    type: `button`,
                    onClick: U,
                    disabled: !O,
                    className: `flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-400/50 bg-cyan-400/10 px-4 py-3 text-xs font-bold text-cyan-400 transition hover:bg-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-40`,
                    children: [(0, g.jsx)(o, { className: `h-4 w-4` }), `Export Enhanced 4K PNG`],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      (0, g.jsx)(`canvas`, { ref: N, className: `hidden` }),
    ],
  });
}
export { y as component };
