import { o as __toESM } from "../_runtime.mjs";
import { r as require_react } from "../_libs/react+tanstack__react-query.mjs";
import { y as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as require_jsx_dev_runtime } from "../_libs/react.mjs";
import { A as Film, D as Image, F as Clock, M as Download, V as ArrowLeft, c as Trash2, d as Sparkles, g as RefreshCw, i as Video } from "../_libs/lucide-react.mjs";
import { a as downloadGeneratedVideo, i as downloadGeneratedImage, n as deleteGalleryImage, o as getGalleryImages, r as deleteGalleryVideo, s as getGalleryVideos } from "./gallery-store-BNfSsjA8.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/gallery-Gji6iVKz.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_dev_runtime = require_jsx_dev_runtime();
var _jsxFileName = "/app/applet/src/routes/gallery.tsx?tsr-split=component";
function GalleryPage() {
	const [activeTab, setActiveTab] = (0, import_react.useState)("images");
	const [images, setImages] = (0, import_react.useState)([]);
	const [videos, setVideos] = (0, import_react.useState)([]);
	const [loading, setLoading] = (0, import_react.useState)(true);
	const [selectedImage, setSelectedImage] = (0, import_react.useState)(null);
	const [selectedVideo, setSelectedVideo] = (0, import_react.useState)(null);
	const loadMedia = async () => {
		setLoading(true);
		try {
			const [imgs, vids] = await Promise.all([getGalleryImages(), getGalleryVideos()]);
			setImages(imgs);
			setVideos(vids);
		} catch (e) {
			console.error("Failed to load gallery items:", e);
		} finally {
			setLoading(false);
		}
	};
	(0, import_react.useEffect)(() => {
		loadMedia();
		const handleImageSaved = () => loadMedia();
		const handleVideoSaved = () => loadMedia();
		window.addEventListener("auracraft:image-saved", handleImageSaved);
		window.addEventListener("auracraft:video-saved", handleVideoSaved);
		return () => {
			window.removeEventListener("auracraft:image-saved", handleImageSaved);
			window.removeEventListener("auracraft:video-saved", handleVideoSaved);
		};
	}, []);
	const handleDeleteImage = async (id, e) => {
		e.stopPropagation();
		if (confirm("هل تريد بالتأكيد حذف هذه الصورة من المعرض؟")) {
			await deleteGalleryImage(id);
			setImages((prev) => prev.filter((img) => img.id !== id));
			if (selectedImage?.id === id) setSelectedImage(null);
		}
	};
	const handleDeleteVideo = async (id, e) => {
		e.stopPropagation();
		if (confirm("هل تريد بالتأكيد حذف هذا الفيديو من المعرض؟")) {
			await deleteGalleryVideo(id);
			setVideos((prev) => prev.filter((vid) => vid.id !== id));
			if (selectedVideo?.id === id) setSelectedVideo(null);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
		className: "min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500 selection:text-white pb-20",
		children: [
			/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("header", {
				className: "border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-30 px-4 sm:px-8 py-4",
				children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "max-w-7xl mx-auto flex items-center justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "flex items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
							to: "/",
							className: "p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition flex items-center justify-center border border-slate-700",
							title: "العودة للاستوديو",
							children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ArrowLeft, { className: "w-5 h-5" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 57,
								columnNumber: 15
							}, this)
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 56,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h1", {
							className: "text-lg sm:text-xl font-black text-white flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "🖼️ معرض الإبداعات" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 61,
								columnNumber: 17
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
								className: "text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono",
								children: "Gallery"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 62,
								columnNumber: 17
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 60,
							columnNumber: 15
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
							className: "text-xs text-slate-400",
							children: "جميع الصور والفيديوهات المولدة محفوظة محلياً وسحابياً بدقة فائقة"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 66,
							columnNumber: 15
						}, this)] }, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 59,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 55,
						columnNumber: 11
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
							type: "button",
							onClick: loadMedia,
							className: "p-2 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white transition",
							title: "تحديث المعرض",
							children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(RefreshCw, { className: `w-4 h-4 ${loading ? "animate-spin" : ""}` }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 74,
								columnNumber: 15
							}, this)
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 73,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
							to: "/",
							className: "px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Sparkles, { className: "w-3.5 h-3.5" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 77,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "توليد جديد" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 78,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 76,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 72,
						columnNumber: 11
					}, this)]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 54,
					columnNumber: 9
				}, this)
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 53,
				columnNumber: 7
			}, this),
			/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("main", {
				className: "max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8",
				children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "flex items-center justify-between border-b border-slate-800 pb-4",
					children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "flex items-center gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
							type: "button",
							onClick: () => setActiveTab("images"),
							className: `flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition ${activeTab === "images" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-white"}`,
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Image, { className: "w-4 h-4" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 90,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: [
								"الصور (",
								images.length,
								")"
							] }, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 91,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 89,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
							type: "button",
							onClick: () => setActiveTab("videos"),
							className: `flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition ${activeTab === "videos" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-white"}`,
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Video, { className: "w-4 h-4" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 95,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: [
								"الفيديوهات (",
								videos.length,
								")"
							] }, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 96,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 94,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 88,
						columnNumber: 11
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
						className: "text-xs text-slate-500 font-mono hidden sm:inline",
						children: "AuraCraft Visual Vault"
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 100,
						columnNumber: 11
					}, this)]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 87,
					columnNumber: 9
				}, this), loading ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6",
					children: [
						1,
						2,
						3,
						4,
						5,
						6,
						7,
						8
					].map((n) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { className: "aspect-square rounded-2xl bg-slate-900 border border-slate-800/80 animate-pulse" }, n, false, {
						fileName: _jsxFileName,
						lineNumber: 107,
						columnNumber: 48
					}, this))
				}, void 0, false, {
					fileName: _jsxFileName,
					lineNumber: 106,
					columnNumber: 20
				}, this) : activeTab === "images" ? images.length === 0 ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "text-center py-24 rounded-3xl border border-dashed border-slate-800 bg-slate-900/30 p-8 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto",
							children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Image, { className: "w-8 h-8" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 110,
								columnNumber: 17
							}, this)
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 109,
							columnNumber: 15
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h3", {
							className: "text-base font-bold text-white",
							children: "لا توجد صور محفوظة بعد"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 112,
							columnNumber: 15
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
							className: "text-xs text-slate-400 max-w-sm mx-auto",
							children: "كل صورة تقوم بتوليدها من الاستوديو أو تحسينها بدقة 4K تُحفظ هنا تلقائياً لتتمكن من تنزيلها في أي وقت."
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 113,
							columnNumber: 15
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
							to: "/",
							className: "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-lg shadow-indigo-600/25",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Sparkles, { className: "w-4 h-4" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 118,
								columnNumber: 17
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "ابدأ بتوليد الصور الآن" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 119,
								columnNumber: 17
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 117,
							columnNumber: 15
						}, this)
					]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 108,
					columnNumber: 67
				}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6",
					children: images.map((img) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						onClick: () => setSelectedImage(img),
						className: "group relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 hover:border-indigo-500/50 transition cursor-pointer shadow-lg flex flex-col",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "relative aspect-square overflow-hidden bg-black flex items-center justify-center",
							children: [img.local_data_url || img.image_url ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("img", {
								src: img.local_data_url || img.image_url || void 0,
								alt: img.prompt,
								className: "w-full h-full object-cover group-hover:scale-105 transition duration-300",
								loading: "lazy"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 124,
								columnNumber: 60
							}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "w-full h-full flex items-center justify-center bg-slate-900 text-slate-500",
								children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Image, { className: "w-8 h-8" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 125,
									columnNumber: 25
								}, this)
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 124,
								columnNumber: 242
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-3 justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									type: "button",
									onClick: (e) => {
										e.stopPropagation();
										downloadGeneratedImage(img);
									},
									className: "p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow transition",
									title: "تنزيل الصورة",
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Download, { className: "w-4 h-4" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 132,
										columnNumber: 25
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 128,
									columnNumber: 23
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									type: "button",
									onClick: (e) => handleDeleteImage(img.id, e),
									className: "p-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white shadow transition",
									title: "حذف",
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Trash2, { className: "w-4 h-4" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 135,
										columnNumber: 25
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 134,
									columnNumber: 23
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 127,
								columnNumber: 21
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 123,
							columnNumber: 19
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "p-3.5 space-y-1.5 flex-1 flex flex-col justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
								className: "text-xs text-slate-300 font-medium line-clamp-2 leading-relaxed",
								children: img.prompt
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 141,
								columnNumber: 21
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800/80 font-mono",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: new Date(img.created_at).toLocaleDateString("ar-EG") }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 145,
									columnNumber: 23
								}, this), img.source && /* @__PURE__ */ (void 0)("span", {
									className: "px-1.5 py-0.5 rounded bg-slate-800 text-slate-400",
									children: img.source
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 146,
									columnNumber: 38
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 144,
								columnNumber: 21
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 140,
							columnNumber: 19
						}, this)]
					}, img.id, true, {
						fileName: _jsxFileName,
						lineNumber: 122,
						columnNumber: 34
					}, this))
				}, void 0, false, {
					fileName: _jsxFileName,
					lineNumber: 121,
					columnNumber: 22
				}, this) : videos.length === 0 ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "text-center py-24 rounded-3xl border border-dashed border-slate-800 bg-slate-900/30 p-8 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto",
							children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Film, { className: "w-8 h-8" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 154,
								columnNumber: 15
							}, this)
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 153,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h3", {
							className: "text-base font-bold text-white",
							children: "لا توجد فيديوهات محفوظة بعد"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 156,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
							className: "text-xs text-slate-400 max-w-sm mx-auto",
							children: "حوّل أي صورة إلى فيديو واقعي عبر محرك Wan 2.2 وستظهر مقاطعك هنا تلقائياً."
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 157,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
							to: "/",
							className: "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-lg shadow-indigo-600/25",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Video, { className: "w-4 h-4" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 161,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "توليد فيديو الآن" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 162,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 160,
							columnNumber: 13
						}, this)
					]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 152,
					columnNumber: 44
				}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6",
					children: videos.map((vid) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						onClick: () => setSelectedVideo(vid),
						className: "group relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 hover:border-indigo-500/50 transition cursor-pointer shadow-lg flex flex-col",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "relative aspect-video overflow-hidden bg-black flex items-center justify-center",
							children: [
								vid.local_data_url || vid.video_url ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("video", {
									src: vid.local_data_url || vid.video_url || void 0,
									className: "w-full h-full object-cover",
									muted: true,
									loop: true,
									playsInline: true,
									onMouseEnter: (e) => e.currentTarget.play(),
									onMouseLeave: (e) => {
										e.currentTarget.pause();
										e.currentTarget.currentTime = 0;
									}
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 167,
									columnNumber: 58
								}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "w-full h-full flex items-center justify-center bg-slate-900 text-slate-500",
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Film, { className: "w-8 h-8" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 171,
										columnNumber: 23
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 170,
									columnNumber: 21
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur text-[10px] font-mono text-white flex items-center gap-1 border border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Clock, { className: "w-3 h-3 text-indigo-400" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 174,
										columnNumber: 21
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: vid.duration }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 175,
										columnNumber: 21
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 173,
									columnNumber: 19
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-3 justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
										type: "button",
										onClick: (e) => {
											e.stopPropagation();
											downloadGeneratedVideo(vid);
										},
										className: "p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow transition",
										title: "تنزيل الفيديو",
										children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Download, { className: "w-4 h-4" }, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 182,
											columnNumber: 23
										}, this)
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 178,
										columnNumber: 21
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
										type: "button",
										onClick: (e) => handleDeleteVideo(vid.id, e),
										className: "p-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white shadow transition",
										title: "حذف",
										children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Trash2, { className: "w-4 h-4" }, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 185,
											columnNumber: 23
										}, this)
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 184,
										columnNumber: 21
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 177,
									columnNumber: 19
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 166,
							columnNumber: 17
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "p-3.5 space-y-2 flex-1 flex flex-col justify-between",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
									className: "text-xs text-slate-300 font-medium line-clamp-2 leading-relaxed",
									children: vid.prompt
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 191,
									columnNumber: 19
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "flex flex-wrap gap-1.5 pt-1",
									children: [vid.camera_motion && /* @__PURE__ */ (void 0)("span", {
										className: "text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700/60",
										children: vid.camera_motion
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 195,
										columnNumber: 43
									}, this), vid.style && /* @__PURE__ */ (void 0)("span", {
										className: "text-[10px] px-2 py-0.5 rounded-md bg-indigo-950/50 text-indigo-300 border border-indigo-500/20",
										children: vid.style
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 198,
										columnNumber: 35
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 194,
									columnNumber: 19
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "flex items-center justify-between text-[10px] text-slate-500 pt-1.5 border-t border-slate-800/80 font-mono",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: new Date(vid.created_at).toLocaleDateString("ar-EG") }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 203,
										columnNumber: 21
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Wan 2.2" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 204,
										columnNumber: 21
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 202,
									columnNumber: 19
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 190,
							columnNumber: 17
						}, this)]
					}, vid.id, true, {
						fileName: _jsxFileName,
						lineNumber: 165,
						columnNumber: 32
					}, this))
				}, void 0, false, {
					fileName: _jsxFileName,
					lineNumber: 164,
					columnNumber: 20
				}, this)]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 85,
				columnNumber: 7
			}, this),
			selectedImage && /* @__PURE__ */ (void 0)("div", {
				onClick: () => setSelectedImage(null),
				className: "fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8",
				children: /* @__PURE__ */ (void 0)("div", {
					onClick: (e) => e.stopPropagation(),
					className: "relative max-w-4xl w-full bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]",
					children: [/* @__PURE__ */ (void 0)("div", {
						className: "relative flex-1 bg-black flex items-center justify-center overflow-hidden min-h-[300px]",
						children: selectedImage.local_data_url || selectedImage.image_url ? /* @__PURE__ */ (void 0)("img", {
							src: selectedImage.local_data_url || selectedImage.image_url || void 0,
							alt: selectedImage.prompt,
							className: "max-h-[65vh] w-auto object-contain"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 215,
							columnNumber: 74
						}, this) : /* @__PURE__ */ (void 0)("div", {
							className: "w-full h-full flex items-center justify-center text-slate-500",
							children: /* @__PURE__ */ (void 0)(Image, { className: "w-10 h-10" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 216,
								columnNumber: 19
							}, this)
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 215,
							columnNumber: 233
						}, this)
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 214,
						columnNumber: 13
					}, this), /* @__PURE__ */ (void 0)("div", {
						className: "p-5 bg-slate-900 border-t border-slate-800 space-y-3",
						children: [/* @__PURE__ */ (void 0)("p", {
							className: "text-sm text-slate-200 font-medium leading-relaxed",
							children: selectedImage.prompt
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 220,
							columnNumber: 15
						}, this), /* @__PURE__ */ (void 0)("div", {
							className: "flex items-center justify-between gap-3 pt-2",
							children: [/* @__PURE__ */ (void 0)("span", {
								className: "text-xs text-slate-400 font-mono",
								children: new Date(selectedImage.created_at).toLocaleString("ar-EG")
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 224,
								columnNumber: 17
							}, this), /* @__PURE__ */ (void 0)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (void 0)("button", {
									type: "button",
									onClick: () => downloadGeneratedImage(selectedImage),
									className: "px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow transition",
									children: [/* @__PURE__ */ (void 0)(Download, { className: "w-4 h-4" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 229,
										columnNumber: 21
									}, this), /* @__PURE__ */ (void 0)("span", { children: "تنزيل بدقة عالية" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 230,
										columnNumber: 21
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 228,
									columnNumber: 19
								}, this), /* @__PURE__ */ (void 0)("button", {
									type: "button",
									onClick: () => setSelectedImage(null),
									className: "px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition",
									children: "إغلاق"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 232,
									columnNumber: 19
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 227,
								columnNumber: 17
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 223,
							columnNumber: 15
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 219,
						columnNumber: 13
					}, this)]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 213,
					columnNumber: 11
				}, this)
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 212,
				columnNumber: 25
			}, this),
			selectedVideo && /* @__PURE__ */ (void 0)("div", {
				onClick: () => setSelectedVideo(null),
				className: "fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8",
				children: /* @__PURE__ */ (void 0)("div", {
					onClick: (e) => e.stopPropagation(),
					className: "relative max-w-4xl w-full bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]",
					children: [/* @__PURE__ */ (void 0)("div", {
						className: "relative flex-1 bg-black flex items-center justify-center overflow-hidden",
						children: selectedVideo.local_data_url || selectedVideo.video_url ? /* @__PURE__ */ (void 0)("video", {
							src: selectedVideo.local_data_url || selectedVideo.video_url || void 0,
							controls: true,
							autoPlay: true,
							loop: true,
							playsInline: true,
							className: "max-h-[65vh] w-full object-contain"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 245,
							columnNumber: 74
						}, this) : /* @__PURE__ */ (void 0)("div", {
							className: "w-full h-full flex items-center justify-center text-slate-500",
							children: /* @__PURE__ */ (void 0)(Film, { className: "w-10 h-10" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 246,
								columnNumber: 19
							}, this)
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 245,
							columnNumber: 243
						}, this)
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 244,
						columnNumber: 13
					}, this), /* @__PURE__ */ (void 0)("div", {
						className: "p-5 bg-slate-900 border-t border-slate-800 space-y-3",
						children: [/* @__PURE__ */ (void 0)("p", {
							className: "text-sm text-slate-200 font-medium leading-relaxed",
							children: selectedVideo.prompt
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 250,
							columnNumber: 15
						}, this), /* @__PURE__ */ (void 0)("div", {
							className: "flex items-center justify-between gap-3 pt-2",
							children: [/* @__PURE__ */ (void 0)("div", {
								className: "flex items-center gap-2 text-xs text-slate-400 font-mono",
								children: [
									/* @__PURE__ */ (void 0)("span", { children: new Date(selectedVideo.created_at).toLocaleString("ar-EG") }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 255,
										columnNumber: 19
									}, this),
									/* @__PURE__ */ (void 0)("span", { children: "•" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 256,
										columnNumber: 19
									}, this),
									/* @__PURE__ */ (void 0)("span", { children: selectedVideo.duration }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 257,
										columnNumber: 19
									}, this)
								]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 254,
								columnNumber: 17
							}, this), /* @__PURE__ */ (void 0)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (void 0)("button", {
									type: "button",
									onClick: () => downloadGeneratedVideo(selectedVideo),
									className: "px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow transition",
									children: [/* @__PURE__ */ (void 0)(Download, { className: "w-4 h-4" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 261,
										columnNumber: 21
									}, this), /* @__PURE__ */ (void 0)("span", { children: "تنزيل MP4" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 262,
										columnNumber: 21
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 260,
									columnNumber: 19
								}, this), /* @__PURE__ */ (void 0)("button", {
									type: "button",
									onClick: () => setSelectedVideo(null),
									className: "px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition",
									children: "إغلاق"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 264,
									columnNumber: 19
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 259,
								columnNumber: 17
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 253,
							columnNumber: 15
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 249,
						columnNumber: 13
					}, this)]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 243,
					columnNumber: 11
				}, this)
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 242,
				columnNumber: 25
			}, this)
		]
	}, void 0, true, {
		fileName: _jsxFileName,
		lineNumber: 51,
		columnNumber: 10
	}, this);
}
//#endregion
export { GalleryPage as component };
