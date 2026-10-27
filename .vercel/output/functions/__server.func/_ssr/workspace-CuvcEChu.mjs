import { o as __toESM } from "../_runtime.mjs";
import { r as require_react } from "../_libs/react+tanstack__react-query.mjs";
import { y as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as require_jsx_dev_runtime } from "../_libs/react.mjs";
import { D as Image, M as Download, N as Crop, O as History, R as ChevronDown, S as Minus, V as ArrowLeft, _ as Redo2, a as Upload, d as Sparkles, f as SlidersHorizontal, h as RotateCcw, j as Eye, o as Undo2, r as WandSparkles, v as Plus, z as Check } from "../_libs/lucide-react.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/workspace-CuvcEChu.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_dev_runtime = require_jsx_dev_runtime();
var editor_portrait_default = "/assets/editor-portrait-CKyAXp92.jpg";
var _jsxFileName = "/app/applet/src/routes/workspace.tsx?tsr-split=component";
var DEFAULTS = {
	brightness: 0,
	contrast: 0,
	saturation: 0
};
var SELECTS = [
	{
		label: "معالجة التكوين",
		key: "composition",
		options: [
			"بدون تغيير",
			"تحسين تلقائي",
			"توازن الوجه",
			"قاعدة الأثلاث"
		]
	},
	{
		label: "لون العينين",
		key: "eyes",
		options: [
			"طبيعي",
			"بني عسلي",
			"أخضر",
			"أزرق رمادي"
		]
	},
	{
		label: "لون الشعر",
		key: "hair",
		options: [
			"طبيعي",
			"أسود داكن",
			"بني شوكولاتة",
			"كستنائي"
		]
	}
];
function ImageWorkspace() {
	const fileRef = (0, import_react.useRef)(null);
	const [image, setImage] = (0, import_react.useState)(editor_portrait_default);
	const [adjustments, setAdjustments] = (0, import_react.useState)(DEFAULTS);
	const [zoom, setZoom] = (0, import_react.useState)(100);
	const [compare, setCompare] = (0, import_react.useState)(54);
	const [cropMode, setCropMode] = (0, import_react.useState)(false);
	const [saved, setSaved] = (0, import_react.useState)(false);
	const [smartFix, setSmartFix] = (0, import_react.useState)(false);
	const [historyCount, setHistoryCount] = (0, import_react.useState)(1);
	const filter = `brightness(${100 + adjustments.brightness}%) contrast(${100 + adjustments.contrast}%) saturate(${100 + adjustments.saturation}%)`;
	const updateAdjustment = (key, value) => {
		setAdjustments((current) => ({
			...current,
			[key]: value
		}));
		setHistoryCount((count) => Math.min(count + 1, 99));
		setSaved(false);
	};
	const reset = () => {
		setAdjustments(DEFAULTS);
		setZoom(100);
		setCompare(54);
		setCropMode(false);
		setHistoryCount(1);
		setSmartFix(false);
	};
	const onFileChange = (event) => {
		const file = event.target.files?.[0];
		if (!file?.type.startsWith("image/")) return;
		setImage(URL.createObjectURL(file));
		reset();
	};
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
		className: "dark min-h-screen bg-background text-foreground",
		dir: "ltr",
		children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("header", {
			className: "grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-card px-4 sm:px-6",
			children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
				className: "flex min-w-0 items-center gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
						to: "/",
						"aria-label": "العودة",
						className: "grid h-9 w-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground transition hover:bg-accent hover:text-foreground",
						children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ArrowLeft, { className: "h-4 w-4" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 65,
							columnNumber: 13
						}, this)
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 64,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground",
						children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(WandSparkles, { className: "h-4 w-4" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 68,
							columnNumber: 13
						}, this)
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 67,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h1", {
							className: "truncate text-sm font-semibold",
							children: "AuraCraft Studio"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 71,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
							className: "truncate text-[10px] text-muted-foreground",
							children: "IMAGE EDITOR · PORTRAIT_01"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 72,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 70,
						columnNumber: 11
					}, this)
				]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 63,
				columnNumber: 9
			}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
				className: "flex shrink-0 items-center gap-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
						type: "button",
						title: "تراجع",
						className: "hidden h-9 w-9 place-items-center rounded-md text-muted-foreground hover:bg-accent sm:grid",
						children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Undo2, { className: "h-4 w-4" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 77,
							columnNumber: 13
						}, this)
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 76,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
						type: "button",
						title: "إعادة",
						className: "hidden h-9 w-9 place-items-center rounded-md text-muted-foreground hover:bg-accent sm:grid",
						children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Redo2, { className: "h-4 w-4" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 80,
							columnNumber: 13
						}, this)
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 79,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
						type: "button",
						onClick: () => setSaved(true),
						className: "flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:opacity-90",
						children: [saved ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Check, { className: "h-4 w-4" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 83,
							columnNumber: 22
						}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Download, { className: "h-4 w-4" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 83,
							columnNumber: 54
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
							className: "hidden sm:inline",
							children: saved ? "تم الحفظ" : "تصدير الصورة"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 84,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 82,
						columnNumber: 11
					}, this)
				]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 75,
				columnNumber: 9
			}, this)]
		}, void 0, true, {
			fileName: _jsxFileName,
			lineNumber: 62,
			columnNumber: 7
		}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("main", {
			className: "grid min-h-[calc(100vh-4rem)] xl:grid-cols-[minmax(0,1fr)_340px]",
			children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
				className: "flex min-w-0 flex-col bg-editor-canvas p-4 sm:p-6 lg:p-8",
				children: [
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
									className: "truncate text-sm font-medium",
									children: "Portrait_Editorial.jpg"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 93,
									columnNumber: 15
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
									className: "mt-0.5 text-[10px] text-muted-foreground",
									children: "1200 × 1500 · RGB"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 94,
									columnNumber: 15
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 92,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
								type: "button",
								onClick: () => fileRef.current?.click(),
								className: "flex shrink-0 items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-accent",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Upload, { className: "h-3.5 w-3.5" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 97,
									columnNumber: 15
								}, this), "استبدال"]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 96,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
								ref: fileRef,
								className: "hidden",
								type: "file",
								accept: "image/*",
								onChange: onFileChange
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 100,
								columnNumber: 13
							}, this)
						]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 91,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "relative flex min-h-[470px] flex-1 items-center justify-center overflow-hidden rounded-md border border-border bg-editor-stage p-5 sm:p-8",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { className: "pointer-events-none absolute inset-0 opacity-35 [background-image:linear-gradient(var(--editor-grid)_1px,transparent_1px),linear-gradient(90deg,var(--editor-grid)_1px,transparent_1px)] [background-size:24px_24px]" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 104,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "relative max-h-[68vh] max-w-full overflow-hidden shadow-2xl transition-transform duration-200",
							style: {
								transform: `scale(${zoom / 100})`,
								aspectRatio: "4 / 5",
								height: "min(62vh, 650px)"
							},
							children: [
								image ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("img", {
									src: image || void 0,
									alt: "الصورة الأصلية قبل التعديل",
									width: 1200,
									height: 1500,
									className: "h-full w-full object-cover"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 110,
									columnNumber: 24
								}, this) : null,
								image ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "absolute inset-y-0 left-0 overflow-hidden",
									style: { width: `${compare}%` },
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("img", {
										src: image || void 0,
										alt: "معاينة الصورة بعد التعديل",
										width: 1200,
										height: 1500,
										className: "h-full max-w-none object-cover",
										style: {
											width: "100%",
											minWidth: "100%",
											filter
										}
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 114,
										columnNumber: 19
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 111,
									columnNumber: 24
								}, this) : null,
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "absolute inset-y-0 w-px bg-foreground shadow-[0_0_0_1px_var(--background)]",
									style: { left: `${compare}%` },
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: "absolute left-1/2 top-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-foreground/40 bg-background text-foreground shadow-lg",
										children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(SlidersHorizontal, { className: "h-3.5 w-3.5 rotate-90" }, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 124,
											columnNumber: 19
										}, this)
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 123,
										columnNumber: 17
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 120,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "absolute left-3 top-3 rounded bg-background/80 px-2 py-1 text-[10px] font-semibold backdrop-blur",
									children: "بعد"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 127,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "absolute right-3 top-3 rounded bg-background/80 px-2 py-1 text-[10px] font-semibold backdrop-blur",
									children: "قبل"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 130,
									columnNumber: 15
								}, this),
								cropMode && /* @__PURE__ */ (void 0)("div", { className: "absolute inset-[12%] border border-dashed border-primary before:absolute before:inset-x-1/3 before:top-0 before:h-full before:border-x before:border-primary/40 after:absolute after:inset-y-1/3 after:left-0 after:w-full after:border-y after:border-primary/40" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 133,
									columnNumber: 28
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
									"aria-label": "مقارنة قبل وبعد",
									type: "range",
									min: "5",
									max: "95",
									value: compare,
									onChange: (event) => setCompare(Number(event.target.value)),
									className: "absolute inset-0 h-full w-full cursor-col-resize opacity-0"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 134,
									columnNumber: 15
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 105,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 103,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-border bg-card p-2",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "flex min-w-0 items-center gap-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ToolButton, {
									title: "تصغير",
									onClick: () => setZoom((value) => Math.max(60, value - 10)),
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Minus, {}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 141,
										columnNumber: 17
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 140,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "w-12 text-center font-mono text-[10px] text-muted-foreground",
									children: [zoom, "%"]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 143,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ToolButton, {
									title: "تكبير",
									onClick: () => setZoom((value) => Math.min(150, value + 10)),
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Plus, {}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 147,
										columnNumber: 17
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 146,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { className: "mx-1 h-5 w-px bg-border" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 149,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ToolButton, {
									title: "قص الصورة",
									active: cropMode,
									onClick: () => setCropMode((value) => !value),
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Crop, {}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 151,
										columnNumber: 17
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 150,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ToolButton, {
									title: "إعادة ضبط",
									onClick: reset,
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(RotateCcw, {}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 154,
										columnNumber: 17
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 153,
									columnNumber: 15
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 139,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "flex shrink-0 items-center gap-2 border-l border-border pl-3 text-[10px] text-muted-foreground",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(History, { className: "h-3.5 w-3.5" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 158,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "hidden sm:inline",
									children: "سجل التعديلات"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 159,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "rounded bg-muted px-1.5 py-0.5 font-mono text-foreground",
									children: historyCount
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 160,
									columnNumber: 15
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 157,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 138,
						columnNumber: 11
					}, this)
				]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 90,
				columnNumber: 9
			}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("aside", {
				className: "border-t border-border bg-card xl:border-l xl:border-t-0",
				dir: "rtl",
				children: [
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "border-b border-border px-5 py-5",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Image, { className: "h-4 w-4 text-primary" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 170,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h2", {
								className: "text-base font-semibold",
								children: "تعديل الصورة"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 171,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 169,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
							className: "mt-1.5 text-xs text-muted-foreground",
							children: "اضبط التفاصيل وشاهد النتيجة فورياً"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 173,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 168,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "space-y-7 p-5",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(SettingsSection, {
							icon: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(SlidersHorizontal, {}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 178,
								columnNumber: 36
							}, this),
							title: "الألوان والإضاءة",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Slider, {
									label: "الإضاءة",
									value: adjustments.brightness,
									onChange: (value) => updateAdjustment("brightness", value)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 179,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Slider, {
									label: "التباين",
									value: adjustments.contrast,
									onChange: (value) => updateAdjustment("contrast", value)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 180,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Slider, {
									label: "تشبع الألوان",
									value: adjustments.saturation,
									onChange: (value) => updateAdjustment("saturation", value)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 181,
									columnNumber: 15
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 178,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(SettingsSection, {
							icon: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Sparkles, {}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 184,
								columnNumber: 36
							}, this),
							title: "الإصلاح الذكي",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
								type: "button",
								onClick: () => {
									setSmartFix((value) => !value);
									if (!smartFix) setAdjustments({
										brightness: 6,
										contrast: 8,
										saturation: 5
									});
								},
								className: `mb-4 flex w-full items-center justify-between rounded-md border p-3 text-right transition ${smartFix ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/50"}`,
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "block text-xs font-semibold",
									children: "تحسين تلقائي ذكي"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 194,
									columnNumber: 19
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "mt-1 block text-[10px] text-muted-foreground",
									children: "موازنة الإضاءة والتفاصيل"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 195,
									columnNumber: 19
								}, this)] }, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 193,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: `grid h-8 w-8 place-items-center rounded-md ${smartFix ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`,
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(WandSparkles, { className: "h-4 w-4" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 200,
										columnNumber: 19
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 199,
									columnNumber: 17
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 185,
								columnNumber: 15
							}, this), SELECTS.map((select) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(EditorSelect, {
								label: select.label,
								options: select.options
							}, select.key, false, {
								fileName: _jsxFileName,
								lineNumber: 203,
								columnNumber: 38
							}, this))]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 184,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 177,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "mx-5 border-t border-border py-4 text-center text-[10px] text-muted-foreground",
						children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
							className: "inline-flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Eye, { className: "h-3 w-3 text-primary" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 208,
								columnNumber: 15
							}, this), "معاينة مباشرة مفعّلة"]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 207,
							columnNumber: 13
						}, this)
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 206,
						columnNumber: 11
					}, this)
				]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 167,
				columnNumber: 9
			}, this)]
		}, void 0, true, {
			fileName: _jsxFileName,
			lineNumber: 89,
			columnNumber: 7
		}, this)]
	}, void 0, true, {
		fileName: _jsxFileName,
		lineNumber: 61,
		columnNumber: 10
	}, this);
}
function ToolButton({ title, active, onClick, children }) {
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
		type: "button",
		title,
		"aria-label": title,
		onClick,
		className: `grid h-8 w-8 shrink-0 place-items-center rounded-md transition ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`,
		children: children && /* @__PURE__ */ (void 0)("span", {
			className: "[&>svg]:h-3.5 [&>svg]:w-3.5",
			children
		}, void 0, false, {
			fileName: _jsxFileName,
			lineNumber: 230,
			columnNumber: 20
		}, this)
	}, void 0, false, {
		fileName: _jsxFileName,
		lineNumber: 229,
		columnNumber: 10
	}, this);
}
function SettingsSection({ icon, title, children }) {
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
		className: "mb-4 flex items-center gap-2 text-sm font-semibold",
		children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
			className: "text-primary [&>svg]:h-4 [&>svg]:w-4",
			children: icon
		}, void 0, false, {
			fileName: _jsxFileName,
			lineNumber: 244,
			columnNumber: 9
		}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h3", { children: title }, void 0, false, {
			fileName: _jsxFileName,
			lineNumber: 245,
			columnNumber: 9
		}, this)]
	}, void 0, true, {
		fileName: _jsxFileName,
		lineNumber: 243,
		columnNumber: 7
	}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children }, void 0, false, {
		fileName: _jsxFileName,
		lineNumber: 247,
		columnNumber: 7
	}, this)] }, void 0, true, {
		fileName: _jsxFileName,
		lineNumber: 242,
		columnNumber: 10
	}, this);
}
function Slider({ label, value, onChange }) {
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
		className: "mb-4 block last:mb-0",
		children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
			className: "mb-2 flex items-center justify-between text-xs",
			children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: label }, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 261,
				columnNumber: 9
			}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
				className: "min-w-10 rounded bg-muted px-2 py-1 text-center font-mono text-[10px] text-primary",
				dir: "ltr",
				children: value > 0 ? `+${value}` : value
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 262,
				columnNumber: 9
			}, this)]
		}, void 0, true, {
			fileName: _jsxFileName,
			lineNumber: 260,
			columnNumber: 7
		}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
			type: "range",
			min: "-50",
			max: "50",
			value,
			onChange: (event) => onChange(Number(event.target.value)),
			className: "editor-range w-full"
		}, void 0, false, {
			fileName: _jsxFileName,
			lineNumber: 266,
			columnNumber: 7
		}, this)]
	}, void 0, true, {
		fileName: _jsxFileName,
		lineNumber: 259,
		columnNumber: 10
	}, this);
}
function EditorSelect({ label, options }) {
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
		className: "mb-3 block last:mb-0",
		children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
			className: "mb-1.5 block text-[11px] text-muted-foreground",
			children: label
		}, void 0, false, {
			fileName: _jsxFileName,
			lineNumber: 277,
			columnNumber: 7
		}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
			className: "relative block",
			children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("select", {
				className: "w-full appearance-none rounded-md border border-border bg-background px-3 py-2.5 pl-9 text-xs outline-none transition focus:border-primary",
				defaultValue: options[0],
				children: options.map((option) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", { children: option }, option, false, {
					fileName: _jsxFileName,
					lineNumber: 280,
					columnNumber: 34
				}, this))
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 279,
				columnNumber: 9
			}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ChevronDown, { className: "pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" }, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 282,
				columnNumber: 9
			}, this)]
		}, void 0, true, {
			fileName: _jsxFileName,
			lineNumber: 278,
			columnNumber: 7
		}, this)]
	}, void 0, true, {
		fileName: _jsxFileName,
		lineNumber: 276,
		columnNumber: 10
	}, this);
}
//#endregion
export { ImageWorkspace as component };
