import { o as __toESM } from "../_runtime.mjs";
import { r as require_react } from "../_libs/react+tanstack__react-query.mjs";
import { y as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as require_jsx_dev_runtime } from "../_libs/react.mjs";
import { B as ArrowRight, I as CircleCheck, d as Sparkles, l as Terminal, s as TriangleAlert, u as Square, y as Play } from "../_libs/lucide-react.mjs";
import { n as startBackupVideo, t as checkBackupVideo } from "./backup-video.functions-DXVSqnJJ.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/sandbox-z0VMCuFY.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_dev_runtime = require_jsx_dev_runtime();
var _jsxFileName = "/app/applet/src/routes/sandbox.tsx?tsr-split=component";
var AVATARS = [
	{
		id: "nova",
		name: "Nova",
		skin: "#f1c27d",
		hair: "#3b2416",
		bg: "from-indigo-500 to-cyan-400"
	},
	{
		id: "omar",
		name: "Omar",
		skin: "#c68642",
		hair: "#1b1b1b",
		bg: "from-emerald-500 to-teal-400"
	},
	{
		id: "lina",
		name: "Lina",
		skin: "#e0ac69",
		hair: "#7a3e1d",
		bg: "from-rose-500 to-amber-400"
	},
	{
		id: "bot",
		name: "Robo",
		skin: "#94a3b8",
		hair: "#334155",
		bg: "from-violet-500 to-fuchsia-400"
	}
];
var FLAGS = {
	naked: "fully clothed",
	nude: "fully clothed",
	sexy: "elegant",
	kill: "stop",
	blood: "red paint",
	weapon: "tool",
	gun: "camera",
	violence: "action",
	drugs: "medicine",
	celebrity: "presenter",
	عاري: "بملابس كاملة",
	عارية: "بملابس كاملة",
	سلاح: "أداة",
	دم: "طلاء أحمر",
	قتل: "إيقاف",
	مثير: "أنيق"
};
function Avatar({ a, mouth }) {
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("svg", {
		viewBox: "0 0 120 120",
		className: "h-full w-full",
		children: [
			/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("circle", {
				cx: "60",
				cy: "55",
				r: "34",
				fill: a.skin
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 58,
				columnNumber: 7
			}, this),
			/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("path", {
				d: "M26 50 Q30 15 60 18 Q92 15 94 50 Q84 30 60 32 Q36 30 26 50Z",
				fill: a.hair
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 59,
				columnNumber: 7
			}, this),
			/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("circle", {
				cx: "47",
				cy: "55",
				r: "4",
				fill: "#111"
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 60,
				columnNumber: 7
			}, this),
			/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("circle", {
				cx: "73",
				cy: "55",
				r: "4",
				fill: "#111"
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 61,
				columnNumber: 7
			}, this),
			/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("ellipse", {
				cx: "60",
				cy: "74",
				rx: 9,
				ry: 1.5 + mouth * 6,
				fill: "#5b1a1a"
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 62,
				columnNumber: 7
			}, this),
			/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("path", {
				d: "M30 120 Q30 92 60 92 Q90 92 90 120Z",
				fill: "#1e293b"
			}, void 0, false, {
				fileName: _jsxFileName,
				lineNumber: 63,
				columnNumber: 7
			}, this)
		]
	}, void 0, true, {
		fileName: _jsxFileName,
		lineNumber: 57,
		columnNumber: 10
	}, this);
}
function SandboxPage() {
	const [avatarId, setAvatarId] = (0, import_react.useState)("nova");
	const [text, setText] = (0, import_react.useState)("أهلاً بيكم، النهارده هنتكلم عن الذكاء الاصطناعي.");
	const [movement, setMovement] = (0, import_react.useState)(50);
	const [gesture, setGesture] = (0, import_react.useState)("open-hands");
	const [blink, setBlink] = (0, import_react.useState)("minimal");
	const [intensity, setIntensity] = (0, import_react.useState)(40);
	const [blinkRate, setBlinkRate] = (0, import_react.useState)(12);
	const [camera, setCamera] = (0, import_react.useState)("medium");
	const [progress, setProgress] = (0, import_react.useState)(0);
	const [logs, setLogs] = (0, import_react.useState)([]);
	const [playing, setPlaying] = (0, import_react.useState)(false);
	const [mouth, setMouth] = (0, import_react.useState)(0);
	const raf = (0, import_react.useRef)(null);
	const [videoUrl, setVideoUrl] = (0, import_react.useState)(null);
	const [busy, setBusy] = (0, import_react.useState)(false);
	const svgRef = (0, import_react.useRef)(null);
	const BG = {
		nova: ["#6366f1", "#22d3ee"],
		omar: ["#10b981", "#2dd4bf"],
		lina: ["#f43f5e", "#fbbf24"],
		bot: ["#8b5cf6", "#e879f9"]
	};
	const avatar = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];
	const hits = (0, import_react.useMemo)(() => {
		const lower = text.toLowerCase();
		return Object.keys(FLAGS).filter((w) => lower.includes(w));
	}, [text]);
	const script = `Subject speaks calmly to camera. Natural movement ${movement}%. Gesture: ${gesture}. Blink: ${blink} (${blinkRate}/min). Gesture intensity ${intensity}%. Camera: ${camera} shot. Fully clothed, neutral background, no on-screen text.`;
	(0, import_react.useEffect)(() => {
		if (!playing) {
			setMouth(0);
			return;
		}
		const start = performance.now();
		const loop = (now) => {
			const t = (now - start) / 1e3;
			setMouth(Math.abs(Math.sin(t * 11) * Math.sin(t * 3.3)));
			if (t < Math.max(2, text.length * .07)) raf.current = requestAnimationFrame(loop);
			else setPlaying(false);
		};
		raf.current = requestAnimationFrame(loop);
		return () => {
			if (raf.current) cancelAnimationFrame(raf.current);
		};
	}, [playing, text.length]);
	const avatarPng = async () => {
		const svg = svgRef.current?.querySelector("svg");
		if (!svg) throw new Error("no avatar");
		const xml = new XMLSerializer().serializeToString(svg).replace("<svg", "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"720\" height=\"720\"");
		const img = new Image();
		await new Promise((res, rej) => {
			img.onload = res;
			img.onerror = rej;
			img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
		});
		const c = document.createElement("canvas");
		c.width = 1024;
		c.height = 1024;
		const ctx = c.getContext("2d");
		const [c1, c2] = BG[avatar.id] ?? ["#6366f1", "#22d3ee"];
		const g = ctx.createLinearGradient(0, 0, 1024, 1024);
		g.addColorStop(0, c1);
		g.addColorStop(1, c2);
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, 1024, 1024);
		ctx.drawImage(img, 152, 152, 720, 720);
		return c.toDataURL("image/png");
	};
	const log = (t, ok = true) => setLogs((l) => [...l, {
		t,
		ok
	}]);
	const run = async () => {
		if (busy) return;
		setLogs([]);
		setProgress(0);
		setVideoUrl(null);
		setPlaying(false);
		if (hits.length) {
			log(`Input Sanitization: ${hits.length} flagged term(s) — fix before generating`, false);
			return;
		}
		log("Input Sanitization: OK");
		setBusy(true);
		try {
			const image = await avatarPng();
			log("Avatar rendered to image: OK");
			setProgress(5);
			const start = await startBackupVideo({ data: {
				image,
				prompt: script,
				duration: 5,
				aspectRatio: "1:1",
				speechText: text.trim(),
				voice: avatar.id === "omar" ? "male" : "female"
			} });
			if (!start.ok || !start.id) {
				log(start.error || "فشل بدء التوليد", false);
				return;
			}
			log("Video job submitted — generating (may take 1–3 min)...");
			for (let i = 0; i < 60; i++) {
				await new Promise((r) => setTimeout(r, 8e3));
				setProgress((p) => Math.min(95, p + 4));
				let st;
				try {
					st = await checkBackupVideo({ data: { id: start.id } });
				} catch {
					continue;
				}
				if (st.status === "completed") {
					setProgress(100);
					setVideoUrl(st.videoUrl || null);
					log("Video ready ✓");
					return;
				}
				if (st.status === "failed") {
					log(st.error || "فشل التوليد", false);
					return;
				}
			}
			log("Generation took too long. Try again later.", false);
		} catch {
			log("Could not start video generation. Try again.", false);
		} finally {
			setBusy(false);
		}
	};
	const fixAll = () => {
		let out = text;
		for (const w of hits) out = out.replace(new RegExp(w, "gi"), FLAGS[w] ?? "");
		setText(out);
	};
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
		className: "min-h-screen bg-slate-950 text-slate-100 p-6",
		children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
			className: "mx-auto max-w-6xl space-y-6",
			children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("header", {
				className: "flex items-center justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h1", {
					className: "text-2xl font-bold flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Sparkles, { className: "h-5 w-5 text-cyan-400" }, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 212,
						columnNumber: 13
					}, this), "Video Sandbox"]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 211,
					columnNumber: 11
				}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
					to: "/",
					className: "text-sm text-slate-400 hover:text-cyan-400",
					children: "← AuraCraft Studio"
				}, void 0, false, {
					fileName: _jsxFileName,
					lineNumber: 215,
					columnNumber: 11
				}, this)]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 210,
				columnNumber: 9
			}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
				className: "grid gap-6 lg:grid-cols-[1fr_380px]",
				children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "space-y-6",
					children: [
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
							className: "rounded-2xl border border-slate-800 bg-slate-900/60 p-5",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h2", {
								className: "mb-3 text-sm font-semibold text-slate-300",
								children: "1. اختر شخصية آمنة"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 223,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "grid grid-cols-4 gap-3",
								children: AVATARS.map((a) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									onClick: () => setAvatarId(a.id),
									className: `rounded-xl p-[2px] bg-gradient-to-br ${a.id === avatarId ? a.bg : "from-slate-800 to-slate-800"}`,
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
										className: "rounded-[10px] bg-slate-900 p-2",
										children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
											className: "aspect-square",
											children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Avatar, {
												a,
												mouth: 0
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 228,
												columnNumber: 25
											}, this)
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 227,
											columnNumber: 23
										}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
											className: "mt-1 text-xs text-slate-300",
											children: a.name
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 230,
											columnNumber: 23
										}, this)]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 226,
										columnNumber: 21
									}, this)
								}, a.id, false, {
									fileName: _jsxFileName,
									lineNumber: 225,
									columnNumber: 35
								}, this))
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 224,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 222,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
							className: "rounded-2xl border border-slate-800 bg-slate-900/60 p-5",
							dir: "rtl",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h2", {
									className: "mb-3 text-sm font-semibold text-slate-300",
									children: "2. نص الكلام"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 237,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("textarea", {
									value: text,
									onChange: (e) => setText(e.target.value),
									rows: 3,
									className: "w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm outline-none focus:border-cyan-400"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 238,
									columnNumber: 15
								}, this),
								hits.length > 0 ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs space-y-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
											className: "flex items-center gap-2 text-amber-300",
											children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(TriangleAlert, { className: "h-4 w-4" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 241,
												columnNumber: 21
											}, this), "كلمات قد تسبب رفض الطلب:"]
										}, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 240,
											columnNumber: 19
										}, this),
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
											className: "flex flex-wrap gap-2",
											children: hits.map((w) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
												className: "rounded bg-red-500/20 px-2 py-1 text-red-300",
												children: [
													w,
													" ",
													/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ArrowRight, { className: "inline h-3 w-3" }, void 0, false, {
														fileName: _jsxFileName,
														lineNumber: 246,
														columnNumber: 29
													}, this),
													" ",
													/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
														className: "text-emerald-300",
														children: FLAGS[w]
													}, void 0, false, {
														fileName: _jsxFileName,
														lineNumber: 247,
														columnNumber: 25
													}, this)
												]
											}, w, true, {
												fileName: _jsxFileName,
												lineNumber: 245,
												columnNumber: 36
											}, this))
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 244,
											columnNumber: 19
										}, this),
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
											onClick: fixAll,
											className: "rounded bg-emerald-500 px-3 py-1 font-semibold text-slate-950",
											children: "استبدال الكل"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 250,
											columnNumber: 19
										}, this)
									]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 239,
									columnNumber: 34
								}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
									className: "mt-2 flex items-center gap-2 text-xs text-emerald-400",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(CircleCheck, { className: "h-4 w-4" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 254,
										columnNumber: 19
									}, this), "النص آمن"]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 253,
									columnNumber: 26
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 236,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
							className: "rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h2", {
									className: "text-sm font-semibold text-slate-300",
									children: "3. Motion Optimizer"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 260,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
									className: "block text-xs text-slate-400",
									children: [
										"Natural Movement: ",
										movement,
										"%",
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
											type: "range",
											min: 0,
											max: 100,
											value: movement,
											onChange: (e) => setMovement(+e.target.value),
											className: "mt-1 w-full accent-cyan-400"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 263,
											columnNumber: 17
										}, this)
									]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 261,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "grid grid-cols-2 gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("select", {
										value: gesture,
										onChange: (e) => setGesture(e.target.value),
										className: "rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm",
										children: [
											/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
												value: "open-hands",
												children: "Open hands"
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 267,
												columnNumber: 19
											}, this),
											/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
												value: "nodding",
												children: "Nodding"
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 268,
												columnNumber: 19
											}, this),
											/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
												value: "still",
												children: "Still posture"
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 269,
												columnNumber: 19
											}, this)
										]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 266,
										columnNumber: 17
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("select", {
										value: blink,
										onChange: (e) => setBlink(e.target.value),
										className: "rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm",
										children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
											value: "minimal",
											children: "Minimal blink"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 272,
											columnNumber: 19
										}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
											value: "natural",
											children: "Natural blink"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 273,
											columnNumber: 19
										}, this)]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 271,
										columnNumber: 17
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 265,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
									className: "block text-xs text-slate-400",
									children: [
										"Gesture Intensity: ",
										intensity,
										"%",
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
											type: "range",
											min: 0,
											max: 100,
											value: intensity,
											onChange: (e) => setIntensity(+e.target.value),
											className: "mt-1 w-full accent-cyan-400"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 278,
											columnNumber: 17
										}, this)
									]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 276,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
									className: "block text-xs text-slate-400",
									children: [
										"Blink Frequency: ",
										blinkRate,
										"/min",
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
											type: "range",
											min: 5,
											max: 30,
											value: blinkRate,
											onChange: (e) => setBlinkRate(+e.target.value),
											className: "mt-1 w-full accent-cyan-400"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 282,
											columnNumber: 17
										}, this)
									]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 280,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("select", {
									value: camera,
									onChange: (e) => setCamera(e.target.value),
									className: "w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm",
									children: [
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
											value: "medium",
											children: "Camera: Medium shot"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 285,
											columnNumber: 17
										}, this),
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
											value: "close",
											children: "Camera: Close-up"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 286,
											columnNumber: 17
										}, this),
										/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
											value: "wide",
											children: "Camera: Wide shot"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 287,
											columnNumber: 17
										}, this)
									]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 284,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("pre", {
									className: "whitespace-pre-wrap rounded-lg bg-slate-950 p-3 text-xs text-cyan-300",
									children: script
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 289,
									columnNumber: 15
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 259,
							columnNumber: 13
						}, this)
					]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 221,
					columnNumber: 11
				}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "space-y-6",
					children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
						className: "rounded-2xl p-[1px] bg-gradient-to-br from-cyan-400 to-emerald-500",
						children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "rounded-2xl bg-slate-900 p-4",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: `relative aspect-square overflow-hidden rounded-xl bg-gradient-to-br ${avatar.bg} p-6`,
								children: [
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
										style: {
											transform: `scale(${camera === "close" ? 1.35 : camera === "wide" ? .8 : 1}) rotate(${playing ? Math.sin(mouth * 3) * intensity * .04 : 0}deg)`,
											transition: "transform .3s"
										},
										className: "h-full w-full",
										ref: svgRef,
										children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Avatar, {
											a: avatar,
											mouth
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 303,
											columnNumber: 21
										}, this)
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 299,
										columnNumber: 19
									}, this),
									videoUrl && /* @__PURE__ */ (void 0)("video", {
										src: videoUrl,
										controls: true,
										autoPlay: true,
										playsInline: true,
										className: "absolute inset-0 h-full w-full bg-slate-950 object-contain"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 305,
										columnNumber: 32
									}, this),
									progress > 0 && progress < 100 && /* @__PURE__ */ (void 0)("div", {
										className: "absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/70 text-xs",
										children: [/* @__PURE__ */ (void 0)("p", { children: [
											"Generating real video… ",
											progress,
											"%"
										] }, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 307,
											columnNumber: 23
										}, this), /* @__PURE__ */ (void 0)("div", {
											className: "h-1.5 w-2/3 rounded bg-slate-700",
											children: /* @__PURE__ */ (void 0)("div", {
												className: "h-full rounded bg-cyan-400",
												style: { width: `${progress}%` }
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 309,
												columnNumber: 25
											}, this)
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 308,
											columnNumber: 23
										}, this)]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 306,
										columnNumber: 54
									}, this),
									/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
										className: `absolute left-2 top-2 rounded px-2 py-0.5 text-[10px] font-semibold ${videoUrl || busy ? "bg-red-500" : "bg-slate-800"}`,
										children: videoUrl ? "● VIDEO" : busy ? "GENERATING" : "IDLE"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 314,
										columnNumber: 19
									}, this)
								]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 298,
								columnNumber: 17
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "mt-3 flex gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									onClick: run,
									disabled: busy,
									className: "disabled:opacity-50 flex-1 rounded-lg bg-cyan-400 py-2 text-sm font-semibold text-slate-950 flex items-center justify-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Play, { className: "h-4 w-4" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 320,
										columnNumber: 21
									}, this), busy ? "Generating..." : "Generate Video"]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 319,
									columnNumber: 19
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									onClick: () => {
										setPlaying(false);
										setVideoUrl(null);
									},
									className: "rounded-lg border border-slate-700 px-3",
									children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Square, { className: "h-4 w-4" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 327,
										columnNumber: 21
									}, this)
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 323,
									columnNumber: 19
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 318,
								columnNumber: 17
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 297,
							columnNumber: 15
						}, this)
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 296,
						columnNumber: 13
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
						className: "rounded-2xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h2", {
								className: "mb-2 flex items-center gap-2 text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Terminal, { className: "h-4 w-4" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 334,
									columnNumber: 17
								}, this), "Diagnostic Log"]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 333,
								columnNumber: 15
							}, this),
							logs.length === 0 && /* @__PURE__ */ (void 0)("p", {
								className: "text-slate-600",
								children: "› waiting..."
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 337,
								columnNumber: 37
							}, this),
							logs.map((l, i) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
								className: l.ok ? "text-emerald-400" : "text-amber-400",
								children: ["› ", l.t]
							}, i, true, {
								fileName: _jsxFileName,
								lineNumber: 338,
								columnNumber: 35
							}, this))
						]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 332,
						columnNumber: 13
					}, this)]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 295,
					columnNumber: 11
				}, this)]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 220,
				columnNumber: 9
			}, this)]
		}, void 0, true, {
			fileName: _jsxFileName,
			lineNumber: 209,
			columnNumber: 7
		}, this)
	}, void 0, false, {
		fileName: _jsxFileName,
		lineNumber: 208,
		columnNumber: 10
	}, this);
}
//#endregion
export { SandboxPage as component };
