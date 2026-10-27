import { o as __toESM } from "../_runtime.mjs";
import { r as require_react } from "../_libs/react+tanstack__react-query.mjs";
import { y as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as require_jsx_dev_runtime } from "../_libs/react.mjs";
import { H as Activity, M as Download, T as LoaderCircle, V as ArrowLeft, a as Upload, l as Terminal, m as ScanLine, t as Zap } from "../_libs/lucide-react.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/enhance-DEQbs9NZ.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_dev_runtime = require_jsx_dev_runtime();
var artifact_hands_default = "/assets/artifact-hands-Ca0cP_qe.jpg";
var artifact_texture_default = "/assets/artifact-texture-CZZSACNT.jpg";
var artifact_noise_default = "/assets/artifact-noise-BG9WxuNd.jpg";
var _jsxFileName = "/app/applet/src/routes/enhance.tsx?tsr-split=component";
var SAMPLES = [
	{
		src: artifact_hands_default,
		label: "Hand artifacts"
	},
	{
		src: artifact_texture_default,
		label: "Soft texture"
	},
	{
		src: artifact_noise_default,
		label: "Noise & banding"
	}
];
var wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
function EnhanceLab() {
	const [source, setSource] = (0, import_react.useState)(artifact_hands_default);
	const [denoise, setDenoise] = (0, import_react.useState)(48);
	const [artifact, setArtifact] = (0, import_react.useState)(62);
	const [sharpen, setSharpen] = (0, import_react.useState)(42);
	const [compare, setCompare] = (0, import_react.useState)(50);
	const [progress, setProgress] = (0, import_react.useState)(0);
	const [processing, setProcessing] = (0, import_react.useState)(false);
	const [complete, setComplete] = (0, import_react.useState)(false);
	const [logs, setLogs] = (0, import_react.useState)(["[READY] Neural restoration pipeline standing by."]);
	const fileRef = (0, import_react.useRef)(null);
	const canvasRef = (0, import_react.useRef)(null);
	const logRef = (0, import_react.useRef)(null);
	const ssim = complete ? Math.min(.998, .9 + denoise * 35e-5 + artifact * 55e-5) : .742;
	const psnr = complete ? Math.min(48, 28 + denoise * .08 + sharpen * .1) : 21.8;
	const loss = complete ? Math.max(.003, (100 - progress) / 100 + (100 - artifact) / 1e3) : .284;
	(0, import_react.useEffect)(() => {
		if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
	}, [logs]);
	const chooseSource = (0, import_react.useCallback)((next) => {
		if (source.startsWith("blob:")) URL.revokeObjectURL(source);
		setSource(next);
		setComplete(false);
		setProgress(0);
		setLogs(["[READY] Source tensor loaded. Awaiting correction command."]);
	}, [source]);
	const acceptFile = (file) => {
		if (!file?.type.startsWith("image/")) return;
		chooseSource(URL.createObjectURL(file));
	};
	const onFileChange = (event) => acceptFile(event.target.files?.[0]);
	const onDrop = (event) => {
		event.preventDefault();
		acceptFile(event.dataTransfer.files[0]);
	};
	const applyCorrection = async () => {
		if (processing) return;
		setProcessing(true);
		setComplete(false);
		setProgress(4);
		setLogs([]);
		const steps = [
			"[LOG] Initializing Sub-Pixel Convolutional Layer...",
			"[TENSOR] Projecting RGB matrix to 3840 × 2160 latent field...",
			`[FILTER] Applying denoise kernel at λ=${(denoise / 100).toFixed(2)}...`,
			`[HEAL] Correcting localized generation artifacts at ${artifact}%...`,
			`[EDGE] Reconstructing high-frequency textures at ${sharpen}%...`,
			"[METRIC] Solving SSIM luminance and contrast maps...",
			"[METRIC] Calculating PSNR convergence envelope...",
			"[DONE] Simulated 4K correction converged. L_artifact → 0."
		];
		for (let index = 0; index < steps.length; index += 1) {
			await wait(320);
			setLogs((current) => [...current, steps[index] ?? ""]);
			setProgress(Math.round((index + 1) / steps.length * 100));
		}
		setComplete(true);
		setProcessing(false);
	};
	const exportImage = () => {
		const image = new Image();
		image.crossOrigin = "anonymous";
		image.onload = () => {
			const canvas = canvasRef.current;
			if (!canvas) return;
			const landscape = image.width >= image.height;
			canvas.width = landscape ? 3840 : 2160;
			canvas.height = landscape ? 2160 : 3840;
			const ctx = canvas.getContext("2d");
			if (!ctx) return;
			ctx.filter = `contrast(${1 + artifact / 500}) saturate(${1 + artifact / 1e3}) blur(${denoise > 70 ? .15 : 0}px)`;
			ctx.imageSmoothingEnabled = true;
			ctx.imageSmoothingQuality = "high";
			ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
			ctx.filter = "none";
			canvas.toBlob((blob) => {
				if (!blob) return;
				const url = URL.createObjectURL(blob);
				const anchor = document.createElement("a");
				anchor.href = url;
				anchor.download = "auracraft-enhanced-4k.png";
				anchor.click();
				URL.revokeObjectURL(url);
			}, "image/png");
		};
		image.src = source;
	};
	const enhancedFilter = `contrast(${1 + artifact / 400}) saturate(${1 + artifact / 800}) brightness(${1 + denoise / 1e3})`;
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
		className: "min-h-screen bg-slate-950 text-slate-100 font-sans",
		children: [
			/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("header", {
				className: "sticky top-0 z-50 flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-6 py-4 backdrop-blur",
				children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "flex items-center gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
							to: "/",
							"aria-label": "Back to studio",
							className: "rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-cyan-400",
							children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ArrowLeft, { className: "h-4 w-4" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 101,
								columnNumber: 13
							}, this)
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 100,
							columnNumber: 11
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
							children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ScanLine, { className: "h-5 w-5" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 104,
								columnNumber: 13
							}, this)
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 103,
							columnNumber: 11
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h1", {
							className: "text-lg font-bold text-slate-100",
							children: "4K Enhancement Lab"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 107,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
							className: "font-mono text-xs text-cyan-400",
							children: "NEURAL VISION PIPELINE // ONLINE"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 108,
							columnNumber: 13
						}, this)] }, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 106,
							columnNumber: 11
						}, this)
					]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 99,
					columnNumber: 9
				}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
					className: "hidden items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs text-emerald-400 sm:flex",
					children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Activity, { className: "h-3.5 w-3.5" }, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 112,
						columnNumber: 11
					}, this), "LOCAL SIMULATION"]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 111,
					columnNumber: 9
				}, this)]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 98,
				columnNumber: 7
			}, this),
			/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("main", {
				className: "mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6",
				children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
					className: "border-b border-slate-800 pb-6",
					children: [
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
							className: "font-mono text-xs text-emerald-400",
							children: "SUPREME RESOLUTION ENHANCEMENT ARCHITECT"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 119,
							columnNumber: 11
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h2", {
							className: "mt-2 text-3xl font-extrabold text-slate-100",
							children: "Generative Artifact Healing Console"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 122,
							columnNumber: 11
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
							className: "mt-2 max-w-3xl text-sm text-slate-400",
							children: [
								"I",
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("sub", { children: "SR" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 126,
									columnNumber: 14
								}, this),
								" = ℋ",
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("sub", { children: "Up" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 126,
									columnNumber: 31
								}, this),
								"(I",
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("sub", { children: "LR" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 126,
									columnNumber: 46
								}, this),
								") + 𝒢",
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("sub", { children: "Refine" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 126,
									columnNumber: 65
								}, this),
								"(ε",
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("sub", { children: "Artifact" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 127,
									columnNumber: 13
								}, this),
								")"
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 125,
							columnNumber: 11
						}, this)
					]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 118,
					columnNumber: 9
				}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
					className: "grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]",
					children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("aside", {
						className: "space-y-5 rounded-lg border border-slate-800 bg-slate-900 p-5",
						children: [
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h3", {
								className: "text-sm font-bold text-slate-100",
								children: "Source Input"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 134,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
								className: "mt-1 text-xs text-slate-500",
								children: "Upload an image or select a diagnostic sample."
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 135,
								columnNumber: 15
							}, this)] }, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 133,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								onDragOver: (e) => e.preventDefault(),
								onDrop,
								onClick: () => fileRef.current?.click(),
								className: "flex cursor-pointer flex-col items-center justify-center border border-dashed border-cyan-400/40 bg-slate-950 px-4 py-6 text-center transition hover:border-cyan-400",
								children: [
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Upload, { className: "mb-2 h-5 w-5 text-cyan-400" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 140,
										columnNumber: 15
									}, this),
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "text-xs font-bold",
										children: "Drop image or browse"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 141,
										columnNumber: 15
									}, this),
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "mt-1 text-[10px] text-slate-500",
										children: "PNG, JPG, WEBP"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 142,
										columnNumber: 15
									}, this),
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
										ref: fileRef,
										type: "file",
										accept: "image/*",
										onChange: onFileChange,
										className: "hidden"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 143,
										columnNumber: 15
									}, this)
								]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 139,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "grid grid-cols-3 gap-2",
								children: SAMPLES.map((sample) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									type: "button",
									onClick: () => chooseSource(sample.src),
									title: sample.label,
									className: "overflow-hidden rounded border border-slate-700 transition hover:border-cyan-400",
									children: sample.src ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("img", {
										src: sample.src || void 0,
										alt: sample.label,
										width: 1024,
										height: 1024,
										loading: "lazy",
										className: "aspect-square w-full object-cover"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 147,
										columnNumber: 33
									}, this) : null
								}, sample.label, false, {
									fileName: _jsxFileName,
									lineNumber: 146,
									columnNumber: 38
								}, this))
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 145,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
								className: "mb-1 flex justify-between text-xs text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Target Resolution" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 152,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("b", {
									className: "text-cyan-400",
									children: "4K UHD"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 153,
									columnNumber: 17
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 151,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "rounded border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-300",
								children: "3840 × 2160"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 155,
								columnNumber: 15
							}, this)] }, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 150,
								columnNumber: 13
							}, this),
							[
								[
									"Denoise Strength",
									denoise,
									setDenoise
								],
								[
									"Artifact Correction",
									artifact,
									setArtifact
								],
								[
									"Edge Sharpening",
									sharpen,
									setSharpen
								]
							].map(([label, value, setter]) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
								className: "block text-xs text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "mb-2 flex justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: label }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 161,
										columnNumber: 19
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("b", {
										className: "font-mono text-emerald-400",
										children: [value, "%"]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 162,
										columnNumber: 19
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 160,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
									type: "range",
									min: "0",
									max: "100",
									value,
									onChange: (e) => setter(Number(e.target.value)),
									className: "w-full accent-emerald-500"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 164,
									columnNumber: 17
								}, this)]
							}, label, true, {
								fileName: _jsxFileName,
								lineNumber: 159,
								columnNumber: 180
							}, this)),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
								type: "button",
								onClick: applyCorrection,
								disabled: processing,
								className: "flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-3 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60",
								children: [processing ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(LoaderCircle, { className: "h-4 w-4 animate-spin" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 167,
									columnNumber: 29
								}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Zap, { className: "h-4 w-4" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 167,
									columnNumber: 76
								}, this), processing ? "Processing..." : "Apply 4K Correction"]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 166,
								columnNumber: 13
							}, this)
						]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 132,
						columnNumber: 11
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "space-y-6",
						children: [
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "relative aspect-video overflow-hidden rounded-lg border border-slate-800 bg-slate-900",
								children: [
									source ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("img", {
										src: source || void 0,
										alt: "Low resolution original",
										className: "absolute inset-0 h-full w-full object-cover opacity-70 blur-[0.7px]"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 174,
										columnNumber: 25
									}, this) : null,
									source ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
										className: "absolute inset-y-0 right-0 overflow-hidden",
										style: { width: `${100 - compare}%` },
										children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("img", {
											src: source || void 0,
											alt: "Enhanced 4K preview",
											className: "absolute inset-y-0 right-0 h-full max-w-none object-cover",
											style: {
												width: `${1e4 / (100 - compare || 1)}%`,
												filter: enhancedFilter
											}
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 178,
											columnNumber: 19
										}, this)
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 175,
										columnNumber: 25
									}, this) : null,
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
										className: "absolute inset-y-0 z-10 w-px bg-cyan-400",
										style: { left: `${compare}%` },
										children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
											className: "absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-cyan-400 bg-slate-950 text-cyan-400",
											children: "↔"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 186,
											columnNumber: 17
										}, this)
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 183,
										columnNumber: 15
									}, this),
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "absolute left-3 top-3 rounded bg-slate-950/80 px-2 py-1 font-mono text-[10px] text-slate-400",
										children: "BEFORE"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 190,
										columnNumber: 15
									}, this),
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "absolute right-3 top-3 rounded bg-emerald-500/90 px-2 py-1 font-mono text-[10px] text-slate-950",
										children: "4K HEALED"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 193,
										columnNumber: 15
									}, this),
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
										"aria-label": "Before and after comparison",
										type: "range",
										min: "5",
										max: "95",
										value: compare,
										onChange: (e) => setCompare(Number(e.target.value)),
										className: "absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 196,
										columnNumber: 15
									}, this)
								]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 173,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "grid gap-3 sm:grid-cols-3",
								children: [
									[
										"SSIM",
										ssim.toFixed(3),
										"Structural similarity"
									],
									[
										"PSNR",
										`${psnr.toFixed(1)} dB`,
										"Signal-to-noise"
									],
									[
										"L_ARTIFACT",
										loss.toFixed(3),
										`Convergence ${progress}%`
									]
								].map(([name, value, caption]) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "rounded-lg border border-slate-800 bg-slate-900 p-4",
									children: [
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
											className: "font-mono text-[10px] text-slate-500",
											children: name
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 200,
											columnNumber: 19
										}, this),
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
											className: "mt-1 font-mono text-2xl font-bold text-cyan-400",
											children: value
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 201,
											columnNumber: 19
										}, this),
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
											className: "mt-1 text-[10px] text-slate-500",
											children: caption
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 202,
											columnNumber: 19
										}, this)
									]
								}, name, true, {
									fileName: _jsxFileName,
									lineNumber: 199,
									columnNumber: 216
								}, this))
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 198,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "overflow-hidden rounded-lg border border-slate-800 bg-slate-950",
								children: [
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
										className: "flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-2",
										children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
											className: "flex items-center gap-2 font-mono text-xs text-slate-300",
											children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Terminal, { className: "h-3.5 w-3.5 text-emerald-400" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 208,
												columnNumber: 19
											}, this), "NEURAL DIAGNOSTIC TERMINAL"]
										}, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 207,
											columnNumber: 17
										}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
											className: "font-mono text-[10px] text-emerald-400",
											children: processing ? "EXECUTING" : complete ? "CONVERGED" : "READY"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 211,
											columnNumber: 17
										}, this)]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 206,
										columnNumber: 15
									}, this),
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
										ref: logRef,
										className: "h-48 overflow-y-auto p-4 font-mono text-xs leading-6 text-emerald-400",
										children: logs.map((log, index) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", { children: log }, `${index}-${log}`, false, {
											fileName: _jsxFileName,
											lineNumber: 216,
											columnNumber: 43
										}, this))
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 215,
										columnNumber: 15
									}, this),
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
										className: "h-1 bg-slate-800",
										children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
											className: "h-full bg-emerald-500 transition-all duration-300",
											style: { width: `${progress}%` }
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 219,
											columnNumber: 17
										}, this)
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 218,
										columnNumber: 15
									}, this)
								]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 205,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
								type: "button",
								onClick: exportImage,
								disabled: !complete,
								className: "flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-400/50 bg-cyan-400/10 px-4 py-3 text-xs font-bold text-cyan-400 transition hover:bg-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-40",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Download, { className: "h-4 w-4" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 225,
									columnNumber: 15
								}, this), "Export Enhanced 4K PNG"]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 224,
								columnNumber: 13
							}, this)
						]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 172,
						columnNumber: 11
					}, this)]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 131,
					columnNumber: 9
				}, this)]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 117,
				columnNumber: 7
			}, this),
			/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("canvas", {
				ref: canvasRef,
				className: "hidden"
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 231,
				columnNumber: 7
			}, this)
		]
	}, void 0, true, {
		fileName: _jsxFileName,
		lineNumber: 97,
		columnNumber: 10
	}, this);
}
//#endregion
export { EnhanceLab as component };
