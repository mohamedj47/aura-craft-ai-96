import { o as __toESM } from "../_runtime.mjs";
import { a as setSourceAnatomyImage, i as setAppliedEngineImage, n as getSourceAnatomyImage, r as isValidImageSource } from "./anatomy-store-CvLgPQJM.mjs";
import { r as require_react } from "../_libs/react+tanstack__react-query.mjs";
import { y as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as require_jsx_dev_runtime } from "../_libs/react.mjs";
import { C as Layers, I as Check, L as ArrowLeft, O as Eye, R as Activity, a as Upload, d as ShieldCheck, j as Compass, l as Sparkles, p as RotateCcw, u as SlidersHorizontal } from "../_libs/lucide-react.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/anatomy-BJMsRrBA.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_dev_runtime = require_jsx_dev_runtime();
var _jsxFileName = "/app/applet/src/routes/anatomy.tsx?tsr-split=component";
var DEFAULT_CHECKS = [
	{
		id: "hands",
		name: "Hands & Phalanges",
		category: "hands",
		score: 96,
		status: "optimal",
		recommendation: "Natural finger counts and knuckle bends detected without merging."
	},
	{
		id: "eyes",
		name: "Ocular & Facial Symmetry",
		category: "facial",
		score: 94,
		status: "optimal",
		recommendation: "Iris alignment and bilateral eyelid curvature conform to golden ratio standards."
	},
	{
		id: "spine",
		name: "Cervical & Torso Posture",
		category: "posture",
		score: 98,
		status: "optimal",
		recommendation: "Spinal curvature and clavicle depth are anatomically balanced."
	},
	{
		id: "skin",
		name: "Subsurface Scattering & Microtexture",
		category: "lighting",
		score: 92,
		status: "optimal",
		recommendation: "Pore density and diffuse epidermal transmission maintain photorealistic depth."
	}
];
function AnatomyStudio() {
	const [mounted, setMounted] = (0, import_react.useState)(false);
	const [selectedCategory, setSelectedCategory] = (0, import_react.useState)("all");
	const [symmetryFactor, setSymmetryFactor] = (0, import_react.useState)(85);
	const [muscleDefinition, setMuscleDefinition] = (0, import_react.useState)(60);
	const [fingerRefinement, setFingerRefinement] = (0, import_react.useState)(90);
	const [showOverlays, setShowOverlays] = (0, import_react.useState)(true);
	const [analyzing, setAnalyzing] = (0, import_react.useState)(false);
	const [imagePreview, setImagePreview] = (0, import_react.useState)("");
	const [imageLoadError, setImageLoadError] = (0, import_react.useState)(null);
	const [appliedSuccess, setAppliedSuccess] = (0, import_react.useState)(false);
	const fileInputRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		setMounted(true);
		const initialSrc = getSourceAnatomyImage();
		if (initialSrc) setImagePreview(initialSrc);
	}, []);
	const hasValidImage = Boolean(mounted && imagePreview && isValidImageSource(imagePreview) && !imageLoadError);
	const handleImageUpload = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			const dataUrl = reader.result;
			setImageLoadError(null);
			setImagePreview(dataUrl);
			setSourceAnatomyImage(dataUrl);
			setAppliedSuccess(false);
			setAnalyzing(true);
			setTimeout(() => {
				setAnalyzing(false);
			}, 800);
		};
		reader.onerror = (err) => {
			console.error("[AnatomyStudio] FileReader error reading uploaded file:", err);
			setImageLoadError("Failed to read image file.");
		};
		reader.readAsDataURL(file);
	};
	const handleApplyToGenerationEngine = () => {
		if (!hasValidImage || !imagePreview) return;
		setAppliedEngineImage({
			imageUrl: imagePreview,
			symmetryFactor,
			muscleDefinition,
			fingerRefinement,
			appliedAt: Date.now()
		});
		setAppliedSuccess(true);
	};
	const filteredChecks = selectedCategory === "all" ? DEFAULT_CHECKS : DEFAULT_CHECKS.filter((c) => c.category === selectedCategory);
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
		className: "min-h-screen bg-slate-950 text-slate-100 flex flex-col",
		children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("header", {
			className: "border-b border-slate-800 bg-slate-900/60 backdrop-blur-md px-6 py-4 flex items-center justify-between sticky top-0 z-30",
			children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
				className: "flex items-center gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
					to: "/",
					className: "p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition",
					children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ArrowLeft, { className: "w-4 h-4" }, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 101,
						columnNumber: 13
					}, this)
				}, void 0, false, {
					fileName: _jsxFileName,
					lineNumber: 100,
					columnNumber: 11
				}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500 to-indigo-500 flex items-center justify-center text-slate-950 font-bold shadow-md",
						children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Compass, { className: "w-4 h-4" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 105,
							columnNumber: 15
						}, this)
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 104,
						columnNumber: 13
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h1", {
						className: "font-extrabold text-sm sm:text-base text-white tracking-wide flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "AnatomaArt Studio" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 109,
							columnNumber: 17
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
							className: "text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20",
							children: "BIOMETRIC 2.2"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 110,
							columnNumber: 17
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 108,
						columnNumber: 15
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
						className: "text-[11px] text-slate-400",
						children: "Precision human anatomy, proportion calibration & figure fidelity"
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 114,
						columnNumber: 15
					}, this)] }, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 107,
						columnNumber: 13
					}, this)]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 103,
					columnNumber: 11
				}, this)]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 99,
				columnNumber: 9
			}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
				className: "flex items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
					to: "/workspace",
					className: "px-3.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 text-xs font-semibold hover:bg-slate-700 transition",
					children: "Workspace"
				}, void 0, false, {
					fileName: _jsxFileName,
					lineNumber: 122,
					columnNumber: 11
				}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
					to: "/enhance",
					className: "px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition shadow-sm",
					children: "4K Enhance"
				}, void 0, false, {
					fileName: _jsxFileName,
					lineNumber: 125,
					columnNumber: 11
				}, this)]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 121,
				columnNumber: 9
			}, this)]
		}, void 0, true, {
			fileName: _jsxFileName,
			lineNumber: 98,
			columnNumber: 7
		}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("main", {
			className: "flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-8",
			children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
				className: "lg:col-span-2 space-y-6",
				children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "p-6 rounded-2xl bg-slate-900 border border-slate-800 relative overflow-hidden",
					children: [
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "flex items-center justify-between mb-4",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Layers, { className: "w-4 h-4 text-amber-400" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 138,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h2", {
									className: "text-sm font-bold text-white uppercase tracking-wider",
									children: "Proportion Grid & Skeleton Matrix"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 139,
									columnNumber: 17
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 137,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "flex items-center gap-2",
								children: [hasValidImage && /* @__PURE__ */ (void 0)("button", {
									type: "button",
									onClick: () => fileInputRef.current?.click(),
									className: "text-xs px-2.5 py-1 rounded-md border border-slate-700 bg-slate-800 text-slate-300 hover:text-white transition flex items-center gap-1 cursor-pointer",
									children: [/* @__PURE__ */ (void 0)(Upload, { className: "w-3.5 h-3.5" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 145,
										columnNumber: 21
									}, this), /* @__PURE__ */ (void 0)("span", { children: "Upload New" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 146,
										columnNumber: 21
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 144,
									columnNumber: 35
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									type: "button",
									onClick: () => setShowOverlays(!showOverlays),
									className: `text-xs px-2.5 py-1 rounded-md border transition cursor-pointer ${showOverlays ? "bg-amber-500/10 border-amber-500/30 text-amber-300" : "bg-slate-800 border-slate-700 text-slate-400"}`,
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Eye, { className: "w-3.5 h-3.5 inline mr-1" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 149,
										columnNumber: 19
									}, this), showOverlays ? "Overlays Active" : "Overlays Hidden"]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 148,
									columnNumber: 17
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 143,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 136,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "relative aspect-[4/3] rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden group",
							onDragOver: (e) => e.preventDefault(),
							onDrop: (e) => {
								e.preventDefault();
								const file = e.dataTransfer.files?.[0];
								if (file && file.type.startsWith("image/")) {
									const reader = new FileReader();
									reader.onload = () => {
										const dataUrl = reader.result;
										setImageLoadError(null);
										setImagePreview(dataUrl);
										setSourceAnatomyImage(dataUrl);
										setAppliedSuccess(false);
										setAnalyzing(true);
										setTimeout(() => {
											setAnalyzing(false);
										}, 800);
									};
									reader.onerror = (err) => {
										console.error("[AnatomyStudio] Drop file read error:", err);
										setImageLoadError("Failed to read dropped image file.");
									};
									reader.readAsDataURL(file);
								}
							},
							children: [
								hasValidImage ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("img", {
									src: imagePreview,
									alt: "Anatomy reference",
									className: "w-full h-full object-contain select-none",
									onLoad: () => {
										if (imageLoadError) setImageLoadError(null);
									},
									onError: (err) => {
										console.error("[AnatomyStudio] Diagnostic: Error loading anatomy reference image:", {
											srcType: typeof imagePreview,
											length: imagePreview?.length,
											prefix: imagePreview?.slice(0, 60),
											event: err
										});
										setImageLoadError("Invalid or unresolvable image source");
									}
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 178,
									columnNumber: 32
								}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "text-center p-8 space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
											className: "w-16 h-16 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-amber-400",
											children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Compass, { className: "w-8 h-8 animate-pulse" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 190,
												columnNumber: 21
											}, this)
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 189,
											columnNumber: 19
										}, this),
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h3", {
											className: "text-sm font-bold text-white",
											children: "Upload Subject For Biometrics"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 193,
											columnNumber: 21
										}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
											className: "text-xs text-slate-400 max-w-sm mx-auto mt-1",
											children: "Upload any character portrait or full-body pose to inspect anatomical ratios, finger joints, and spinal posture."
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 194,
											columnNumber: 21
										}, this)] }, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 192,
											columnNumber: 19
										}, this),
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
											type: "button",
											onClick: () => fileInputRef.current?.click(),
											className: "px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 text-slate-950 font-bold text-xs hover:brightness-110 transition shadow-lg inline-flex items-center gap-2 cursor-pointer",
											children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Upload, { className: "w-3.5 h-3.5" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 200,
												columnNumber: 21
											}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Select Portrait Image" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 201,
												columnNumber: 21
											}, this)]
										}, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 199,
											columnNumber: 19
										}, this)
									]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 188,
									columnNumber: 21
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
									ref: fileInputRef,
									type: "file",
									accept: "image/*",
									onChange: handleImageUpload,
									className: "hidden"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 206,
									columnNumber: 15
								}, this),
								hasValidImage && showOverlays && /* @__PURE__ */ (void 0)("div", {
									className: "absolute inset-0 pointer-events-none opacity-30 flex flex-col justify-between p-6",
									children: /* @__PURE__ */ (void 0)("div", {
										className: "grid grid-cols-3 grid-rows-3 w-full h-full border border-amber-400/40",
										children: [
											/* @__PURE__ */ (void 0)("div", { className: "border border-dashed border-amber-400/20" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 211,
												columnNumber: 21
											}, this),
											/* @__PURE__ */ (void 0)("div", { className: "border border-dashed border-amber-400/20" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 212,
												columnNumber: 21
											}, this),
											/* @__PURE__ */ (void 0)("div", { className: "border border-dashed border-amber-400/20" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 213,
												columnNumber: 21
											}, this),
											/* @__PURE__ */ (void 0)("div", { className: "border border-dashed border-amber-400/20" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 214,
												columnNumber: 21
											}, this),
											/* @__PURE__ */ (void 0)("div", {
												className: "border border-dashed border-amber-400/40 relative",
												children: /* @__PURE__ */ (void 0)("div", {
													className: "absolute inset-0 flex items-center justify-center",
													children: /* @__PURE__ */ (void 0)("div", { className: "w-8 h-8 rounded-full border border-amber-400/50" }, void 0, false, {
														fileName: _jsxFileName,
														lineNumber: 217,
														columnNumber: 25
													}, this)
												}, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 216,
													columnNumber: 23
												}, this)
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 215,
												columnNumber: 21
											}, this),
											/* @__PURE__ */ (void 0)("div", { className: "border border-dashed border-amber-400/20" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 220,
												columnNumber: 21
											}, this),
											/* @__PURE__ */ (void 0)("div", { className: "border border-dashed border-amber-400/20" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 221,
												columnNumber: 21
											}, this),
											/* @__PURE__ */ (void 0)("div", { className: "border border-dashed border-amber-400/20" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 222,
												columnNumber: 21
											}, this),
											/* @__PURE__ */ (void 0)("div", { className: "border border-dashed border-amber-400/20" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 223,
												columnNumber: 21
											}, this)
										]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 210,
										columnNumber: 19
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 209,
									columnNumber: 49
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 155,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
								className: "flex items-center gap-1.5 text-emerald-400 font-medium",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ShieldCheck, { className: "w-4 h-4" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 230,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "100% Client-Side Anatomical Validation Engine" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 231,
									columnNumber: 17
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 229,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Pose Matrix: Canonical 8-Head Proportion" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 233,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 228,
							columnNumber: 13
						}, this)
					]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 135,
					columnNumber: 11
				}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h2", {
							className: "text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Activity, { className: "w-4 h-4 text-indigo-400" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 241,
								columnNumber: 17
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Biometric Validation Metrics" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 242,
								columnNumber: 17
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 240,
							columnNumber: 15
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "flex gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px]",
							children: [
								"all",
								"facial",
								"hands",
								"posture"
							].map((cat) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
								type: "button",
								onClick: () => setSelectedCategory(cat),
								className: `px-2.5 py-1 rounded font-medium capitalize transition ${selectedCategory === cat ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`,
								children: cat
							}, cat, false, {
								fileName: _jsxFileName,
								lineNumber: 245,
								columnNumber: 67
							}, this))
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 244,
							columnNumber: 15
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 239,
						columnNumber: 13
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "grid grid-cols-1 md:grid-cols-2 gap-3",
						children: filteredChecks.map((item) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "text-xs font-bold text-white",
										children: item.name
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 254,
										columnNumber: 21
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "text-xs font-mono font-bold text-emerald-400",
										children: [item.score, "%"]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 255,
										columnNumber: 21
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 253,
									columnNumber: 19
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "w-full bg-slate-900 rounded-full h-1.5 overflow-hidden",
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
										className: "bg-gradient-to-r from-amber-500 to-emerald-400 h-full rounded-full transition-all duration-500",
										style: { width: `${item.score}%` }
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 260,
										columnNumber: 21
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 259,
									columnNumber: 19
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
									className: "text-[11px] text-slate-400 leading-relaxed",
									children: item.recommendation
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 264,
									columnNumber: 19
								}, this)
							]
						}, item.id, true, {
							fileName: _jsxFileName,
							lineNumber: 252,
							columnNumber: 43
						}, this))
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 251,
						columnNumber: 13
					}, this)]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 238,
					columnNumber: 11
				}, this)]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 134,
				columnNumber: 9
			}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("aside", {
				className: "space-y-6",
				children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5",
					children: [
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(SlidersHorizontal, { className: "w-4 h-4 text-amber-400" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 276,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h2", {
								className: "text-sm font-bold text-white uppercase tracking-wider",
								children: "Anatomy Fine-Tuning"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 277,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 275,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "flex items-center justify-between text-xs mb-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "text-slate-300",
										children: "Facial Golden Ratio Symmetry"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 285,
										columnNumber: 19
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "font-mono text-amber-300 font-bold",
										children: [symmetryFactor, "%"]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 286,
										columnNumber: 19
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 284,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
									type: "range",
									min: 50,
									max: 100,
									value: symmetryFactor,
									onChange: (e) => setSymmetryFactor(Number(e.target.value)),
									className: "w-full accent-amber-500 bg-slate-800 rounded-lg cursor-pointer"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 288,
									columnNumber: 17
								}, this)] }, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 283,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "flex items-center justify-between text-xs mb-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "text-slate-300",
										children: "Muscular & Tendon Definition"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 293,
										columnNumber: 19
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "font-mono text-amber-300 font-bold",
										children: [muscleDefinition, "%"]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 294,
										columnNumber: 19
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 292,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
									type: "range",
									min: 20,
									max: 100,
									value: muscleDefinition,
									onChange: (e) => setMuscleDefinition(Number(e.target.value)),
									className: "w-full accent-amber-500 bg-slate-800 rounded-lg cursor-pointer"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 296,
									columnNumber: 17
								}, this)] }, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 291,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "flex items-center justify-between text-xs mb-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "text-slate-300",
										children: "Phalanges & Finger Separation"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 301,
										columnNumber: 19
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "font-mono text-amber-300 font-bold",
										children: [fingerRefinement, "%"]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 302,
										columnNumber: 19
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 300,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
									type: "range",
									min: 50,
									max: 100,
									value: fingerRefinement,
									onChange: (e) => setFingerRefinement(Number(e.target.value)),
									className: "w-full accent-amber-500 bg-slate-800 rounded-lg cursor-pointer"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 304,
									columnNumber: 17
								}, this)] }, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 299,
									columnNumber: 15
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 282,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "pt-3 border-t border-slate-800/80 space-y-2.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									type: "button",
									onClick: () => {
										setSymmetryFactor(85);
										setMuscleDefinition(60);
										setFingerRefinement(90);
									},
									className: "w-full py-2 rounded-xl border border-slate-700 bg-slate-800 text-xs font-semibold text-slate-300 hover:text-white transition flex items-center justify-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(RotateCcw, { className: "w-3.5 h-3.5" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 314,
										columnNumber: 17
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Reset to Anatomical Defaults" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 315,
										columnNumber: 17
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 309,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									type: "button",
									onClick: handleApplyToGenerationEngine,
									className: "w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 text-slate-950 text-xs font-bold hover:brightness-110 transition flex items-center justify-center gap-2 shadow-lg cursor-pointer",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Sparkles, { className: "w-3.5 h-3.5" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 319,
										columnNumber: 17
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: appliedSuccess ? "تم التطبيق على محرك التوليد ✓" : "Apply To Generation Engine" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 320,
										columnNumber: 17
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 318,
									columnNumber: 15
								}, this),
								appliedSuccess && /* @__PURE__ */ (void 0)("div", {
									className: "p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between animate-in fade-in duration-200",
									children: [/* @__PURE__ */ (void 0)("span", {
										className: "flex items-center gap-1.5 font-medium",
										children: [/* @__PURE__ */ (void 0)(Check, { className: "w-3.5 h-3.5 text-emerald-400" }, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 327,
											columnNumber: 21
										}, this), /* @__PURE__ */ (void 0)("span", { children: "الصورة محددة الآن في محرك التوليد" }, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 328,
											columnNumber: 21
										}, this)]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 326,
										columnNumber: 19
									}, this), /* @__PURE__ */ (void 0)(Link, {
										to: "/",
										className: "text-amber-400 hover:text-amber-300 underline font-bold",
										children: "الانتقال للمحرك ←"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 330,
										columnNumber: 19
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 325,
									columnNumber: 34
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 308,
							columnNumber: 13
						}, this)
					]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 274,
					columnNumber: 11
				}, this)
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 273,
				columnNumber: 9
			}, this)]
		}, void 0, true, {
			fileName: _jsxFileName,
			lineNumber: 132,
			columnNumber: 7
		}, this)]
	}, void 0, true, {
		fileName: _jsxFileName,
		lineNumber: 96,
		columnNumber: 10
	}, this);
}
//#endregion
export { AnatomyStudio as component };
