import { o as __toESM } from "../_runtime.mjs";
import { t as getAppliedEngineImage } from "./anatomy-store-CvLgPQJM.mjs";
import { r as require_react } from "../_libs/react+tanstack__react-query.mjs";
import { y as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as require_jsx_dev_runtime } from "../_libs/react.mjs";
import { C as Mail, I as CircleCheck, L as CircleAlert, M as Download, P as Compass, T as LoaderCircle, a as Upload, b as PenLine, d as Sparkles, h as RotateCcw, i as Video, k as Globe, m as ScanLine, n as X, t as Zap, w as Lock, x as PanelsTopLeft } from "../_libs/lucide-react.mjs";
import { c as saveGeneratedVideo, t as autoSaveGeneratedImage } from "./gallery-store-BNfSsjA8.mjs";
import { n as startBackupVideo, t as checkBackupVideo } from "./backup-video.functions-DXVSqnJJ.mjs";
import { t as motion } from "../_libs/motion.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-CLH32nkl.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_dev_runtime = require_jsx_dev_runtime();
var _jsxFileName$1 = "/app/applet/src/components/LivingPortrait.tsx";
var GRID = 20;
function LivingPortrait() {
	const canvasRef = (0, import_react.useRef)(null);
	const containerRef = (0, import_react.useRef)(null);
	const imageRef = (0, import_react.useRef)(null);
	const offscreenRef = (0, import_react.useRef)(null);
	const animRef = (0, import_react.useRef)(0);
	const mouseRef = (0, import_react.useRef)({
		x: .5,
		y: .5
	});
	const [imageSrc, setImageSrc] = (0, import_react.useState)(null);
	const [imageBase64, setImageBase64] = (0, import_react.useState)(null);
	const [userPrompt, setUserPrompt] = (0, import_react.useState)("");
	const [speechText, setSpeechText] = (0, import_react.useState)("");
	const [duration, setDuration] = (0, import_react.useState)(5);
	const [cameraMotion, setCameraMotion] = (0, import_react.useState)("none");
	const [motionLevel, setMotionLevel] = (0, import_react.useState)("medium");
	const [style, setStyle] = (0, import_react.useState)("cinematic");
	const [aspectRatio, setAspectRatio] = (0, import_react.useState)("1:1");
	const [generating, setGenerating] = (0, import_react.useState)(false);
	const [generatedVideoUrl, setGeneratedVideoUrl] = (0, import_react.useState)(null);
	const [generatedVideoBlob, setGeneratedVideoBlob] = (0, import_react.useState)(null);
	const [savingToGallery, setSavingToGallery] = (0, import_react.useState)(false);
	const [isSavedToGallery, setIsSavedToGallery] = (0, import_react.useState)(false);
	const [statusMessage, setStatusMessage] = (0, import_react.useState)(null);
	const [isQuotaExhausted, setIsQuotaExhausted] = (0, import_react.useState)(false);
	const [fallbackOffer, setFallbackOffer] = (0, import_react.useState)(null);
	const loadFile = (file) => {
		if (!file?.type.startsWith("image/")) return;
		setStatusMessage(null);
		setIsQuotaExhausted(false);
		setFallbackOffer(null);
		setGeneratedVideoUrl(null);
		setGeneratedVideoBlob(null);
		setIsSavedToGallery(false);
		setSavingToGallery(false);
		const reader = new FileReader();
		reader.onload = () => {
			setImageBase64(reader.result);
		};
		reader.readAsDataURL(file);
		const url = URL.createObjectURL(file);
		const img = new Image();
		img.onload = () => {
			imageRef.current = img;
			if (typeof OffscreenCanvas !== "undefined") {
				const offscreen = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
				offscreen.getContext("2d")?.drawImage(img, 0, 0);
				offscreenRef.current = offscreen;
			}
			setImageSrc(url);
		};
		img.src = url;
	};
	const onFileChange = (e) => loadFile(e.target.files?.[0]);
	const draw = (0, import_react.useCallback)((time) => {
		const canvas = canvasRef.current;
		const img = imageRef.current;
		if (!canvas || !img) {
			animRef.current = requestAnimationFrame(draw);
			return;
		}
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		const source = offscreenRef.current ?? img;
		const sourceWidth = offscreenRef.current?.width ?? img.naturalWidth;
		const sourceHeight = offscreenRef.current?.height ?? img.naturalHeight;
		const W = canvas.width;
		const H = canvas.height;
		ctx.clearRect(0, 0, W, H);
		const t = time * .001;
		const mx = mouseRef.current.x;
		const my = mouseRef.current.y;
		const parallaxX = (mx - .5) * 12;
		const parallaxY = (my - .5) * 8;
		const cellW = W / GRID;
		const cellH = H / GRID;
		for (let row = 0; row < GRID; row++) for (let col = 0; col < GRID; col++) {
			const sx = col / GRID * sourceWidth;
			const sy = row / GRID * sourceHeight;
			const sw = sourceWidth / GRID;
			const sh = sourceHeight / GRID;
			let dx = col * cellW + parallaxX;
			let dy = row * cellH + parallaxY;
			const breathAmp = 1.8 * Math.sin(row / GRID * Math.PI);
			dy += Math.sin(t * 1.6) * breathAmp;
			if (row / GRID > .2 && row / GRID < .38 && col / GRID > .3 && col / GRID < .7) {
				dx += (Math.random() - .5) * .6;
				dy += (Math.random() - .5) * .4;
			}
			ctx.drawImage(source, sx, sy, sw, sh, dx, dy, cellW + .5, cellH + .5);
		}
		const pulse = .04 + .025 * Math.sin(t * 2.4);
		const grad = ctx.createRadialGradient(W * .5, H * .42, W * .08, W * .5, H * .42, W * .55);
		grad.addColorStop(0, `rgba(255, 160, 80, ${pulse})`);
		grad.addColorStop(1, "rgba(255, 160, 80, 0)");
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, W, H);
		animRef.current = requestAnimationFrame(draw);
	}, []);
	(0, import_react.useEffect)(() => {
		animRef.current = requestAnimationFrame(draw);
		return () => cancelAnimationFrame(animRef.current);
	}, [draw]);
	(0, import_react.useEffect)(() => {
		const resize = () => {
			const canvas = canvasRef.current;
			const container = containerRef.current;
			if (!canvas || !container) return;
			const rect = container.getBoundingClientRect();
			canvas.width = rect.width * window.devicePixelRatio;
			canvas.height = rect.height * window.devicePixelRatio;
			canvas.style.width = `${rect.width}px`;
			canvas.style.height = `${rect.height}px`;
		};
		resize();
		window.addEventListener("resize", resize);
		return () => window.removeEventListener("resize", resize);
	}, [imageSrc]);
	const onMouseMove = (e) => {
		const rect = e.currentTarget.getBoundingClientRect();
		mouseRef.current = {
			x: (e.clientX - rect.left) / rect.width,
			y: (e.clientY - rect.top) / rect.height
		};
	};
	const handleCancelFallback = () => {
		setFallbackOffer(null);
		setGenerating(false);
		setIsQuotaExhausted(false);
		setStatusMessage(null);
	};
	const handleAcceptFallback = async (chosenDuration) => {
		setFallbackOffer(null);
		setDuration(chosenDuration);
		await handleGenerateVideo(chosenDuration);
	};
	const handleGenerateVideo = async (durationOverride) => {
		if (!imageBase64 && !imageSrc) return;
		const activeDuration = durationOverride ?? duration;
		setGenerating(true);
		setStatusMessage(null);
		setIsQuotaExhausted(false);
		setFallbackOffer(null);
		setIsSavedToGallery(false);
		setSavingToGallery(false);
		setGeneratedVideoBlob(null);
		try {
			const targetImage = imageBase64 || imageSrc || "";
			let cleanBase64 = "";
			let mimeType = "image/jpeg";
			if (targetImage.startsWith("blob:") || targetImage.startsWith("http://") || targetImage.startsWith("https://") || targetImage.startsWith("/")) {
				const blobRes = await fetch(targetImage);
				if (!blobRes.ok) throw new Error(`تعذر جلب ملف الصورة (${blobRes.status})`);
				const blob = await blobRes.blob();
				mimeType = blob.type || "image/jpeg";
				cleanBase64 = await new Promise((resolve, reject) => {
					const r = new FileReader();
					r.onload = () => {
						const res = r.result || "";
						resolve(res.includes(",") ? res.split(",")[1] ?? "" : res);
					};
					r.onerror = reject;
					r.readAsDataURL(blob);
				});
			} else if (targetImage.startsWith("data:")) {
				const parts = targetImage.split(",");
				const m = parts[0]?.match(/data:(.*?);/);
				if (m && m[1]) mimeType = m[1];
				cleanBase64 = parts[1] || "";
			} else cleanBase64 = targetImage;
			const prompt = userPrompt?.trim() || "Animate this portrait with subtle lifelike motion, natural blinking and gentle breathing.";
			if (speechText.trim()) {
				setStatusMessage("جاري إنشاء فيديو متحدث مع نطق متزامن...");
				const backupStart = await startBackupVideo({ data: {
					image: imageSrc || imageBase64 || "",
					prompt,
					duration: activeDuration,
					aspectRatio,
					speechText: speechText.trim()
				} });
				if (!backupStart.ok || !backupStart.id) {
					setStatusMessage(backupStart.error || "تعذر بدء توليد الفيديو الصوتي.");
					setGenerating(false);
					return;
				}
				let attempts = 0;
				const maxAttempts = 60;
				while (attempts < maxAttempts) {
					await new Promise((r) => setTimeout(r, 3e3));
					attempts++;
					const st = await checkBackupVideo({ data: { id: backupStart.id } });
					if (st.status === "completed" && st.videoUrl) {
						let videoBlob;
						let finalVideoUrl = st.videoUrl;
						try {
							const dlRes = await fetch(st.videoUrl);
							if (dlRes.ok) {
								videoBlob = await dlRes.blob();
								finalVideoUrl = URL.createObjectURL(videoBlob);
							}
						} catch {}
						if (videoBlob) setGeneratedVideoBlob(videoBlob);
						setGeneratedVideoUrl(finalVideoUrl);
						setStatusMessage("تم توليد الفيديو المتحدث بنجاح!");
						try {
							await saveGeneratedVideo({
								video_url: finalVideoUrl,
								source_image_url: imageSrc || imageBase64 || "",
								prompt: `${speechText.trim()} — ${userPrompt || "Talking Portrait"}`,
								duration: `${activeDuration}s`,
								camera_motion: cameraMotion,
								motion_level: motionLevel,
								style,
								aspect_ratio: aspectRatio,
								video_blob: videoBlob
							});
							setIsSavedToGallery(true);
						} catch (autoSaveErr) {
							console.warn("[LivingPortrait] Auto-save note:", autoSaveErr);
						}
						setGenerating(false);
						return;
					}
					if (st.status === "failed") {
						setStatusMessage(st.error || "تعذر إكمال توليد الفيديو المتحدث.");
						setGenerating(false);
						return;
					}
				}
				setStatusMessage("انتهت مهلة انتظار المعالجة. يرجى المحاولة مرة أخرى.");
				setGenerating(false);
				return;
			}
			const startRes = await fetch("/api/video/start", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					imageBase64: cleanBase64,
					imageUrl: targetImage.startsWith("/") || targetImage.startsWith("http") ? targetImage : void 0,
					mimeType,
					prompt,
					userPrompt: userPrompt?.trim(),
					cameraMotion,
					motionLevel,
					durationSeconds: activeDuration,
					style,
					aspectRatio
				})
			});
			const startData = await startRes.json();
			if (!startRes.ok || !startData.ok || !startData.operationName) {
				if (startData?.fallbackAvailable) {
					setFallbackOffer({
						requestedDuration: startData.requestedDuration || activeDuration,
						requestedGpuSeconds: startData.requestedGpuSeconds || 150,
						availableGpuSeconds: startData.availableGpuSeconds || 0,
						fallbackDuration: startData.fallbackDuration || 3,
						fallbackGpuSeconds: startData.fallbackGpuSeconds || 85
					});
					setGenerating(false);
					setIsQuotaExhausted(false);
					setStatusMessage(null);
					return;
				}
				if (startData?.isQuota || startData?.error === "QUOTA_EXHAUSTED") {
					setIsQuotaExhausted(true);
					setStatusMessage("حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.");
				} else if (startData?.error === "ZEROGPU_UNAVAILABLE" || startData?.isZeroGpuUnavailable) setStatusMessage("خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.");
				else setStatusMessage(startData?.message || startData?.error || "تعذر بدء توليد الفيديو");
				return;
			}
			const operationName = startData.operationName;
			let attempts = 0;
			const maxAttempts = 60;
			let videoSuccess = false;
			while (attempts < maxAttempts) {
				await new Promise((r) => setTimeout(r, 3e3));
				attempts++;
				const statusData = await (await fetch("/api/video/status", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ operationName })
				})).json();
				if (statusData.error) {
					const isQuota = statusData.isQuota || statusData.errorCode === "QUOTA_EXHAUSTED";
					const isUnavailable = statusData.isZeroGpuUnavailable || statusData.errorCode === "ZEROGPU_UNAVAILABLE";
					if (isQuota) {
						setIsQuotaExhausted(true);
						setStatusMessage("حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.");
					} else if (isUnavailable) setStatusMessage("خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.");
					else setStatusMessage(statusData.error);
					return;
				}
				if (statusData.done && statusData.videoUri) {
					const fetchUrl = statusData.videoUri.startsWith("/") ? statusData.videoUri : `/api/video/stream?uri=${encodeURIComponent(statusData.videoUri)}`;
					const dlRes = await fetch(fetchUrl);
					if (dlRes.ok) {
						const videoBlob = await dlRes.blob();
						const finalVideoUrl = URL.createObjectURL(videoBlob);
						setGeneratedVideoBlob(videoBlob);
						setGeneratedVideoUrl(finalVideoUrl);
						setStatusMessage("تم توليد الفيديو بنجاح عبر Wan 2.2!");
						videoSuccess = true;
						try {
							await saveGeneratedVideo({
								video_url: finalVideoUrl,
								source_image_url: imageSrc || imageBase64 || "",
								prompt: userPrompt?.trim() || "Living Portrait cinematic character animation",
								duration: `${duration}s`,
								camera_motion: cameraMotion,
								motion_level: motionLevel,
								style,
								aspect_ratio: aspectRatio,
								video_blob: videoBlob
							});
							setIsSavedToGallery(true);
						} catch (autoSaveErr) {
							console.warn("[LivingPortrait] Auto-save video to gallery note:", autoSaveErr);
						}
					} else setStatusMessage("تعذر تحميل ملف الفيديو الناتج");
					break;
				}
			}
			if (!videoSuccess) setStatusMessage("انتهت مهلة انتظار المعالجة دون اكتمال. يرجى المحاولة مرة أخرى.");
		} catch (err) {
			const errMsg = err?.message || String(err);
			const isQuota = errMsg.toLowerCase().includes("quota") || errMsg.includes("ZeroGPU");
			const isUnavailable = errMsg.includes("503") || errMsg.includes("502") || errMsg.includes("504") || errMsg.toLowerCase().includes("unavailable") || errMsg.toLowerCase().includes("failed to fetch");
			if (isQuota) {
				setIsQuotaExhausted(true);
				setStatusMessage("حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.");
			} else if (isUnavailable) setStatusMessage("خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.");
			else setStatusMessage(`تعذر توليد الفيديو: ${errMsg}`);
		} finally {
			setGenerating(false);
		}
	};
	const handleSaveToGallery = async () => {
		if (!generatedVideoUrl || savingToGallery) return;
		setSavingToGallery(true);
		try {
			await saveGeneratedVideo({
				video_url: generatedVideoUrl,
				source_image_url: imageSrc || imageBase64 || "",
				prompt: userPrompt?.trim() || "Living Portrait cinematic character animation",
				duration: `${duration}s`,
				camera_motion: cameraMotion,
				motion_level: motionLevel,
				style,
				aspect_ratio: aspectRatio,
				video_blob: generatedVideoBlob || void 0
			});
			setIsSavedToGallery(true);
			setStatusMessage("تم حفظ الفيديو في المعرض بنجاح ✓");
		} catch (error) {
			console.error("[LivingPortrait] Failed to save video to Gallery:", error);
			setStatusMessage("تعذر حفظ الفيديو في المعرض. حاول مرة أخرى.");
		} finally {
			setSavingToGallery(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
		className: "border-t border-slate-800 pt-10",
		children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
			className: "mb-5 flex flex-wrap items-end justify-between gap-3",
			children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
				className: "font-mono text-xs font-bold text-indigo-400",
				children: "WAN 2.2 IMAGE-TO-VIDEO ENGINE"
			}, void 0, false, {
				fileName: _jsxFileName$1,
				lineNumber: 494,
				columnNumber: 11
			}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h2", {
				className: "mt-1 text-2xl font-extrabold text-white",
				children: "Living Portrait & Video Studio"
			}, void 0, false, {
				fileName: _jsxFileName$1,
				lineNumber: 497,
				columnNumber: 11
			}, this)] }, void 0, true, {
				fileName: _jsxFileName$1,
				lineNumber: 493,
				columnNumber: 9
			}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
				className: "font-mono text-[10px] text-slate-500",
				children: "WAN 2.2 · REAL AI VIDEO"
			}, void 0, false, {
				fileName: _jsxFileName$1,
				lineNumber: 501,
				columnNumber: 9
			}, this)]
		}, void 0, true, {
			fileName: _jsxFileName$1,
			lineNumber: 492,
			columnNumber: 7
		}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
			className: "grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]",
			children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
				ref: containerRef,
				onMouseMove,
				onMouseLeave: () => {
					mouseRef.current = {
						x: .5,
						y: .5
					};
				},
				className: "relative aspect-[4/5] max-h-[680px] overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 flex items-center justify-center",
				children: [generatedVideoUrl ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "relative h-full w-full flex flex-col items-center justify-center bg-black",
					children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("video", {
						src: generatedVideoUrl || void 0,
						controls: true,
						autoPlay: true,
						loop: true,
						playsInline: true,
						className: "h-full w-full object-contain"
					}, void 0, false, {
						fileName: _jsxFileName$1,
						lineNumber: 516,
						columnNumber: 15
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "absolute top-4 left-4 flex items-center gap-2 rounded-lg bg-emerald-950/80 px-3 py-1.5 font-mono text-xs text-emerald-400 border border-emerald-500/30",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(CircleCheck, { className: "h-3.5 w-3.5" }, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 525,
							columnNumber: 17
						}, this), " Wan 2.2 AI Video"]
					}, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 524,
						columnNumber: 15
					}, this)]
				}, void 0, true, {
					fileName: _jsxFileName$1,
					lineNumber: 515,
					columnNumber: 13
				}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(import_jsx_dev_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("canvas", {
					ref: canvasRef,
					className: "h-full w-full"
				}, void 0, false, {
					fileName: _jsxFileName$1,
					lineNumber: 530,
					columnNumber: 15
				}, this), !imageSrc && /* @__PURE__ */ (void 0)("label", {
					className: "absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-3 text-center",
					children: [
						/* @__PURE__ */ (void 0)("span", {
							className: "flex h-14 w-14 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400",
							children: /* @__PURE__ */ (void 0)(Upload, { className: "h-6 w-6" }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 534,
								columnNumber: 21
							}, this)
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 533,
							columnNumber: 19
						}, this),
						/* @__PURE__ */ (void 0)("span", {
							className: "text-sm font-bold text-slate-200",
							children: "Upload an image for Wan 2.2 Video"
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 536,
							columnNumber: 19
						}, this),
						/* @__PURE__ */ (void 0)("span", {
							className: "text-xs text-slate-500",
							children: "PNG, JPG or WEBP"
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 539,
							columnNumber: 19
						}, this),
						/* @__PURE__ */ (void 0)("input", {
							type: "file",
							accept: "image/*",
							onChange: onFileChange,
							className: "hidden"
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 540,
							columnNumber: 19
						}, this)
					]
				}, void 0, true, {
					fileName: _jsxFileName$1,
					lineNumber: 532,
					columnNumber: 17
				}, this)] }, void 0, true, {
					fileName: _jsxFileName$1,
					lineNumber: 529,
					columnNumber: 13
				}, this), generating && /* @__PURE__ */ (void 0)("div", {
					className: "absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-20",
					children: [
						/* @__PURE__ */ (void 0)(LoaderCircle, { className: "h-8 w-8 animate-spin text-indigo-400" }, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 548,
							columnNumber: 15
						}, this),
						/* @__PURE__ */ (void 0)("p", {
							className: "text-xs font-mono font-bold text-slate-200",
							children: "Generating authentic video via Wan 2.2..."
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 549,
							columnNumber: 15
						}, this),
						/* @__PURE__ */ (void 0)("p", {
							className: "text-[11px] text-slate-400 text-center max-w-xs px-4",
							children: "Executing diffusion pipeline on Hugging Face ZeroGPU"
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 552,
							columnNumber: 15
						}, this)
					]
				}, void 0, true, {
					fileName: _jsxFileName$1,
					lineNumber: 547,
					columnNumber: 13
				}, this)]
			}, void 0, true, {
				fileName: _jsxFileName$1,
				lineNumber: 506,
				columnNumber: 9
			}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("aside", {
				className: "h-fit space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h3", {
						className: "text-sm font-bold text-white flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Sparkles, { className: "h-4 w-4 text-indigo-400" }, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 563,
							columnNumber: 15
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Image-to-Video Settings" }, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 564,
							columnNumber: 15
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 562,
						columnNumber: 13
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
						className: "mt-1 text-xs leading-5 text-slate-400",
						children: "Provide motion directions for Wan 2.2. User prompt is the primary source of truth."
					}, void 0, false, {
						fileName: _jsxFileName$1,
						lineNumber: 566,
						columnNumber: 13
					}, this)] }, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 561,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
						className: "block text-xs font-medium text-slate-300 mb-1",
						children: "User Prompt (تعليمات الحركة)"
					}, void 0, false, {
						fileName: _jsxFileName$1,
						lineNumber: 573,
						columnNumber: 13
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("textarea", {
						rows: 3,
						value: userPrompt,
						onChange: (e) => setUserPrompt(e.target.value),
						placeholder: "e.g. The woman raises her hand and waves at the camera while camera remains completely static...",
						className: "w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
					}, void 0, false, {
						fileName: _jsxFileName$1,
						lineNumber: 576,
						columnNumber: 13
					}, this)] }, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 572,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
							className: "block text-xs font-medium text-slate-300 mb-1 flex items-center justify-between",
							children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
								className: "flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "نص الكلام (اختياري)" }, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 589,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "text-indigo-400",
									children: "🔊"
								}, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 590,
									columnNumber: 17
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName$1,
								lineNumber: 588,
								columnNumber: 15
							}, this)
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 587,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("textarea", {
							rows: 3,
							value: speechText,
							onChange: (e) => setSpeechText(e.target.value.slice(0, 220)),
							placeholder: ".مثال: أهلاً بكم، أنا سعيدة جداً بلقائكم اليوم",
							className: "w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500",
							dir: "rtl"
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 593,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "mt-1 flex items-center justify-between text-[10px] text-slate-500",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "اتركه فارغاً للحركة والصوت المحيطي فقط" }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 602,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
								className: "font-mono",
								children: [speechText.length, "/220"]
							}, void 0, true, {
								fileName: _jsxFileName$1,
								lineNumber: 603,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName$1,
							lineNumber: 601,
							columnNumber: 13
						}, this)
					] }, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 586,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
							className: "block text-xs font-medium text-slate-300 mb-1",
							children: "Duration (المدة)"
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 609,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
							className: "grid grid-cols-2 gap-2",
							children: [5, 10].map((d) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
								type: "button",
								onClick: () => {
									setDuration(d);
									setFallbackOffer(null);
								},
								className: `py-1.5 rounded-lg text-xs font-medium transition ${duration === d ? "bg-indigo-600 text-white" : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-white"}`,
								children: [d, " seconds"]
							}, d, true, {
								fileName: _jsxFileName$1,
								lineNumber: 614,
								columnNumber: 17
							}, this))
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 612,
							columnNumber: 13
						}, this),
						duration !== 5 && duration !== 10 && /* @__PURE__ */ (void 0)("div", {
							className: "mt-1.5 flex items-center justify-between px-2.5 py-1 rounded-lg bg-indigo-950/40 border border-indigo-500/30 text-[11px] text-indigo-300",
							children: [/* @__PURE__ */ (void 0)("span", { children: "المدة المحددة حاليًا حسب الرصيد:" }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 633,
								columnNumber: 17
							}, this), /* @__PURE__ */ (void 0)("span", {
								className: "font-bold",
								children: [duration, " ثوانٍ"]
							}, void 0, true, {
								fileName: _jsxFileName$1,
								lineNumber: 634,
								columnNumber: 17
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName$1,
							lineNumber: 632,
							columnNumber: 15
						}, this)
					] }, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 608,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
							className: "block text-xs font-medium text-slate-300 mb-1",
							children: "Camera Motion (حركة الكاميرا)"
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 641,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("select", {
							value: cameraMotion,
							onChange: (e) => setCameraMotion(e.target.value),
							className: "w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
									value: "none",
									children: "Static (ثابتة - موصى بها)"
								}, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 649,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
									value: "zoom_in",
									children: "Zoom In (تكبير تدريجي)"
								}, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 650,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
									value: "zoom_out",
									children: "Zoom Out (تصغير تدريجي)"
								}, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 651,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
									value: "pan_left",
									children: "Pan Left (تحريك يساراً)"
								}, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 652,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
									value: "pan_right",
									children: "Pan Right (تحريك يميناً)"
								}, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 653,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
									value: "tilt_up",
									children: "Tilt Up (إمالة لأعلى)"
								}, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 654,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
									value: "tilt_down",
									children: "Tilt Down (إمالة لأسفل)"
								}, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 655,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
									value: "orbit",
									children: "Orbit (دوران حول الهدف)"
								}, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 656,
									columnNumber: 15
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName$1,
							lineNumber: 644,
							columnNumber: 13
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
							className: "mt-1 text-[10px] text-slate-500",
							children: "* ملحوظة: إذا حددت حركة كاميرا صريحة في نص الـPrompt، ستكون لها الأولوية."
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 658,
							columnNumber: 13
						}, this)
					] }, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 640,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
						className: "block text-xs font-medium text-slate-300 mb-1",
						children: "Motion Level (مستوى الحركة)"
					}, void 0, false, {
						fileName: _jsxFileName$1,
						lineNumber: 665,
						columnNumber: 13
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "grid grid-cols-3 gap-2",
						children: [
							"low",
							"medium",
							"high"
						].map((lvl) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
							type: "button",
							onClick: () => setMotionLevel(lvl),
							className: `py-1.5 rounded-lg text-xs font-medium capitalize transition ${motionLevel === lvl ? "bg-indigo-600 text-white" : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-white"}`,
							children: lvl
						}, lvl, false, {
							fileName: _jsxFileName$1,
							lineNumber: 670,
							columnNumber: 17
						}, this))
					}, void 0, false, {
						fileName: _jsxFileName$1,
						lineNumber: 668,
						columnNumber: 13
					}, this)] }, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 664,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
						className: "block text-xs font-medium text-slate-300 mb-1",
						children: "Style (النمط)"
					}, void 0, false, {
						fileName: _jsxFileName$1,
						lineNumber: 688,
						columnNumber: 13
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("select", {
						value: style,
						onChange: (e) => setStyle(e.target.value),
						className: "w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500",
						children: [
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
								value: "cinematic",
								children: "Cinematic (سينمائي)"
							}, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 694,
								columnNumber: 15
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
								value: "realistic",
								children: "Realistic (واقعي)"
							}, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 695,
								columnNumber: 15
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
								value: "anime",
								children: "Anime (أنمي)"
							}, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 696,
								columnNumber: 15
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
								value: "3d",
								children: "3D Render (ثلاثي الأبعاد)"
							}, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 697,
								columnNumber: 15
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
								value: "vibrant",
								children: "Vibrant (ألوان مشبعة)"
							}, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 698,
								columnNumber: 15
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
								value: "none",
								children: "None (بدون تعديل)"
							}, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 699,
								columnNumber: 15
							}, this)
						]
					}, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 689,
						columnNumber: 13
					}, this)] }, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 687,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
						className: "block text-xs font-medium text-slate-300 mb-1",
						children: "Aspect Ratio (الأبعاد)"
					}, void 0, false, {
						fileName: _jsxFileName$1,
						lineNumber: 705,
						columnNumber: 13
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "grid grid-cols-3 gap-2",
						children: [
							"1:1",
							"16:9",
							"9:16"
						].map((r) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
							type: "button",
							onClick: () => setAspectRatio(r),
							className: `py-1.5 rounded-lg text-xs font-medium transition ${aspectRatio === r ? "bg-indigo-600 text-white" : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-white"}`,
							children: r
						}, r, false, {
							fileName: _jsxFileName$1,
							lineNumber: 710,
							columnNumber: 17
						}, this))
					}, void 0, false, {
						fileName: _jsxFileName$1,
						lineNumber: 708,
						columnNumber: 13
					}, this)] }, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 704,
						columnNumber: 11
					}, this),
					fallbackOffer && /* @__PURE__ */ (void 0)("div", {
						className: "p-4 rounded-xl bg-amber-950/40 border border-amber-500/50 text-right space-y-3 animate-in fade-in zoom-in-95 duration-200",
						children: [
							/* @__PURE__ */ (void 0)("div", {
								className: "flex items-center gap-2 text-amber-300 font-bold text-xs",
								children: [/* @__PURE__ */ (void 0)(CircleAlert, { className: "w-4 h-4 text-amber-400 shrink-0" }, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 730,
									columnNumber: 17
								}, this), /* @__PURE__ */ (void 0)("span", { children: [
									"حصة ZeroGPU الحالية غير كافية لـ ",
									fallbackOffer.requestedDuration,
									" ثوانٍ"
								] }, void 0, true, {
									fileName: _jsxFileName$1,
									lineNumber: 731,
									columnNumber: 17
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName$1,
								lineNumber: 729,
								columnNumber: 15
							}, this),
							/* @__PURE__ */ (void 0)("p", {
								className: "text-xs text-slate-300 leading-relaxed",
								children: [
									"لا توجد حصة كافية لتوليد فيديو مدته",
									" ",
									/* @__PURE__ */ (void 0)("strong", {
										className: "text-amber-300 font-bold",
										children: [fallbackOffer.requestedDuration, " ثوانٍ"]
									}, void 0, true, {
										fileName: _jsxFileName$1,
										lineNumber: 737,
										columnNumber: 17
									}, this),
									" ",
									"(يتطلب ",
									fallbackOffer.requestedGpuSeconds,
									" ثانية GPU). الرصيد المتاح حاليًا (",
									/* @__PURE__ */ (void 0)("strong", {
										className: "text-amber-300 font-bold",
										children: [fallbackOffer.availableGpuSeconds, " ثانية"]
									}, void 0, true, {
										fileName: _jsxFileName$1,
										lineNumber: 741,
										columnNumber: 17
									}, this),
									") يسمح بتوليد فيديو مدته",
									" ",
									/* @__PURE__ */ (void 0)("strong", {
										className: "text-emerald-300 font-bold",
										children: [fallbackOffer.fallbackDuration, " ثوانٍ"]
									}, void 0, true, {
										fileName: _jsxFileName$1,
										lineNumber: 745,
										columnNumber: 17
									}, this),
									" ",
									"(يتطلب ",
									fallbackOffer.fallbackGpuSeconds,
									" ثانية)."
								]
							}, void 0, true, {
								fileName: _jsxFileName$1,
								lineNumber: 735,
								columnNumber: 15
							}, this),
							/* @__PURE__ */ (void 0)("div", {
								className: "flex items-center gap-2 justify-end pt-1",
								children: [/* @__PURE__ */ (void 0)("button", {
									type: "button",
									onClick: handleCancelFallback,
									className: "px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 border border-slate-700 text-slate-300 hover:bg-slate-800 transition",
									children: "إلغاء"
								}, void 0, false, {
									fileName: _jsxFileName$1,
									lineNumber: 751,
									columnNumber: 17
								}, this), /* @__PURE__ */ (void 0)("button", {
									type: "button",
									onClick: () => handleAcceptFallback(fallbackOffer.fallbackDuration),
									className: "px-4 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-amber-500 to-emerald-500 text-slate-950 hover:brightness-110 transition shadow-md flex items-center gap-1.5",
									children: [/* @__PURE__ */ (void 0)(Sparkles, { className: "w-3.5 h-3.5" }, void 0, false, {
										fileName: _jsxFileName$1,
										lineNumber: 763,
										columnNumber: 19
									}, this), /* @__PURE__ */ (void 0)("span", { children: [
										"توليد ",
										fallbackOffer.fallbackDuration,
										" ثوانٍ الآن"
									] }, void 0, true, {
										fileName: _jsxFileName$1,
										lineNumber: 764,
										columnNumber: 19
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName$1,
									lineNumber: 758,
									columnNumber: 17
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName$1,
								lineNumber: 750,
								columnNumber: 15
							}, this)
						]
					}, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 728,
						columnNumber: 13
					}, this),
					statusMessage && !fallbackOffer && /* @__PURE__ */ (void 0)("div", {
						className: `rounded-xl border p-3 text-xs flex items-start gap-2 ${isQuotaExhausted ? "border-amber-500/40 bg-amber-500/10 text-amber-300" : generatedVideoUrl ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-rose-500/40 bg-rose-500/10 text-rose-300"}`,
						children: [/* @__PURE__ */ (void 0)(CircleAlert, { className: "h-4 w-4 shrink-0 mt-0.5" }, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 781,
							columnNumber: 15
						}, this), /* @__PURE__ */ (void 0)("span", { children: statusMessage }, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 782,
							columnNumber: 15
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 772,
						columnNumber: 13
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
						className: "flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-indigo-500",
						children: [
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Upload, { className: "h-4 w-4" }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 788,
								columnNumber: 13
							}, this),
							" Replace portrait",
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
								type: "file",
								accept: "image/*",
								onChange: onFileChange,
								className: "hidden"
							}, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 789,
								columnNumber: 13
							}, this)
						]
					}, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 787,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(motion.button, {
						type: "button",
						whileHover: { scale: 1.02 },
						whileTap: { scale: .98 },
						onClick: () => handleGenerateVideo(),
						disabled: !imageSrc && !imageBase64 || generating,
						className: "flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 text-xs font-bold text-white disabled:opacity-40 shadow-lg shadow-indigo-600/30",
						children: generating ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(import_jsx_dev_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(LoaderCircle, { className: "h-4 w-4 animate-spin" }, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 803,
							columnNumber: 17
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Generating with Wan 2.2..." }, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 804,
							columnNumber: 17
						}, this)] }, void 0, true, {
							fileName: _jsxFileName$1,
							lineNumber: 802,
							columnNumber: 15
						}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(import_jsx_dev_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Video, { className: "h-4 w-4" }, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 808,
							columnNumber: 17
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Generate Video with Wan 2.2" }, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 809,
							columnNumber: 17
						}, this)] }, void 0, true, {
							fileName: _jsxFileName$1,
							lineNumber: 807,
							columnNumber: 15
						}, this)
					}, void 0, false, {
						fileName: _jsxFileName$1,
						lineNumber: 793,
						columnNumber: 11
					}, this),
					generatedVideoUrl && /* @__PURE__ */ (void 0)("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ (void 0)("a", {
							href: generatedVideoUrl,
							download: `auracraft-wan2.2-${Date.now()}.mp4`,
							target: "_blank",
							rel: "noreferrer",
							className: "flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition shadow-sm",
							children: [/* @__PURE__ */ (void 0)(Download, { className: "h-4 w-4" }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 824,
								columnNumber: 17
							}, this), /* @__PURE__ */ (void 0)("span", { children: "Download MP4" }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 825,
								columnNumber: 17
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName$1,
							lineNumber: 817,
							columnNumber: 15
						}, this), /* @__PURE__ */ (void 0)("button", {
							type: "button",
							onClick: handleSaveToGallery,
							disabled: savingToGallery || isSavedToGallery,
							className: `flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition shadow-sm ${isSavedToGallery ? "bg-slate-800 text-emerald-400 border border-emerald-500/30 cursor-default" : savingToGallery ? "bg-slate-800 text-slate-400 border border-slate-700 cursor-wait" : "bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"}`,
							children: savingToGallery ? /* @__PURE__ */ (void 0)(import_jsx_dev_runtime.Fragment, { children: [/* @__PURE__ */ (void 0)(LoaderCircle, { className: "h-4 w-4 animate-spin" }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 842,
								columnNumber: 21
							}, this), /* @__PURE__ */ (void 0)("span", { children: "Saving..." }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 843,
								columnNumber: 21
							}, this)] }, void 0, true, {
								fileName: _jsxFileName$1,
								lineNumber: 841,
								columnNumber: 19
							}, this) : isSavedToGallery ? /* @__PURE__ */ (void 0)(import_jsx_dev_runtime.Fragment, { children: [/* @__PURE__ */ (void 0)(CircleCheck, { className: "h-4 w-4 text-emerald-400" }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 847,
								columnNumber: 21
							}, this), /* @__PURE__ */ (void 0)("span", { children: "Saved to Gallery ✓" }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 848,
								columnNumber: 21
							}, this)] }, void 0, true, {
								fileName: _jsxFileName$1,
								lineNumber: 846,
								columnNumber: 19
							}, this) : /* @__PURE__ */ (void 0)(import_jsx_dev_runtime.Fragment, { children: [/* @__PURE__ */ (void 0)(Sparkles, { className: "h-4 w-4" }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 852,
								columnNumber: 21
							}, this), /* @__PURE__ */ (void 0)("span", { children: "Save to Gallery" }, void 0, false, {
								fileName: _jsxFileName$1,
								lineNumber: 853,
								columnNumber: 21
							}, this)] }, void 0, true, {
								fileName: _jsxFileName$1,
								lineNumber: 851,
								columnNumber: 19
							}, this)
						}, void 0, false, {
							fileName: _jsxFileName$1,
							lineNumber: 828,
							columnNumber: 15
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName$1,
						lineNumber: 816,
						columnNumber: 13
					}, this)
				]
			}, void 0, true, {
				fileName: _jsxFileName$1,
				lineNumber: 560,
				columnNumber: 9
			}, this)]
		}, void 0, true, {
			fileName: _jsxFileName$1,
			lineNumber: 504,
			columnNumber: 7
		}, this)]
	}, void 0, true, {
		fileName: _jsxFileName$1,
		lineNumber: 491,
		columnNumber: 5
	}, this);
}
var _jsxFileName = "/app/applet/src/routes/index.tsx?tsr-split=component";
var CHARACTER_COUNTRIES = [
	{
		code: "none",
		nameAr: "تلقائي / حسب نص الوصف",
		nameEn: "Auto / Prompt Defined",
		flag: "🌐",
		regionalStyling: "يتم تحديد الطابع والبيئة تلقائياً من نص الوصف دون فرض طراز إقليمي مسبق.",
		traditionalAesthetics: "جماليات مرنة متوافقة تماماً مع سياق الوصف.",
		culturalElements: [
			"مرن",
			"متعدد الثقافات",
			"طبيعي"
		],
		stylingPrompt: ""
	},
	{
		code: "EG",
		nameAr: "مصر",
		nameEn: "Egypt",
		flag: "🇪🇬",
		regionalStyling: "طابع مصري أصيل يدمج بين الأناقة التراثية النيلية ودفء العمارة المصرية والمتوسطية.",
		traditionalAesthetics: "أردية وأقمشة تراثية ناعمة، درجات ترابية وذهبية دافئة، تفاصيل حجرية عريقة.",
		culturalElements: [
			"نقوش مصرية أصيلة",
			"درجات حجرية ونيليّة",
			"دفء ضوء شمس وادي النيل",
			"أقمشة كتانية وقطنية كلاسيكية"
		],
		stylingPrompt: "authentic Egyptian regional styling, traditional Egyptian aesthetic nuances, warm Mediterranean and Nile valley architectural ambient tones, subtle authentic Egyptian cultural motifs"
	},
	{
		code: "JP",
		nameAr: "اليابان",
		nameEn: "Japan",
		flag: "🇯🇵",
		regionalStyling: "جماليات الوابي-سابي والبساطة الهادئة المستوحاة من العمارة الخشبية وتناغم الطبيعة.",
		traditionalAesthetics: "خطوط تصميم نظيفة متوازنة، درجات خشبية طبيعية، أناقة مينيمالية عريقة.",
		culturalElements: [
			"فلسفة Wabi-Sabi",
			"أقمشة حريرية وقطنية منسوجة",
			"إضاءة نهارية ناعمة ومنتشرة",
			"زخارف يابانية راقية"
		],
		stylingPrompt: "authentic Japanese regional styling, traditional Japanese aesthetic balance, refined Japanese cultural motifs, subtle harmonious textures, elegant serene composition"
	},
	{
		code: "BR",
		nameAr: "البرازيل",
		nameEn: "Brazil",
		flag: "🇧🇷",
		regionalStyling: "طاقة بصرية نابضة بالحياة، دفء استوائي ساحلي وألوان غنية تعكس التنوع الثقافي البرازيلي.",
		traditionalAesthetics: "ألوان استوائية حيوية، أنسجة عضوية مريحة، إضاءة شمسية مشرقة ومبهجة.",
		culturalElements: [
			"حيوية استوائية",
			"تنوع لوني طبيعي",
			"طابع بوهيمي ساحلي",
			"تفاصيل معمارية حارة"
		],
		stylingPrompt: "authentic Brazilian regional styling, vibrant Brazilian cultural aesthetics, lush tropical architectural warmth, rich dynamic cultural vibrancy"
	},
	{
		code: "MA",
		nameAr: "المغرب",
		nameEn: "Morocco",
		flag: "🇲🇦",
		regionalStyling: "طراز أندلسي مغاربي غني بالنقوش الهندسية والفسيفساء والخشب المنقوش وأقواس الأبواب العريقة.",
		traditionalAesthetics: "زليج هندسي متقن، درجات التراكوتا والطين الأطلسي والأزرق النيلي، تطريزات تقليدية.",
		culturalElements: [
			"فن الزليج Zellij",
			"أقواس وزخارف مغاربية",
			"أقمشة صوفية وحريرية مطرزة",
			"فوانيس نحاسية وإضاءة دافئة"
		],
		stylingPrompt: "authentic Moroccan regional styling, traditional Maghrebi architectural aesthetics, intricate zellij geometric patterns, warm terracotta and indigo earth tones, handcrafted cultural elegance"
	},
	{
		code: "FR",
		nameAr: "فرنسا",
		nameEn: "France",
		flag: "🇫🇷",
		regionalStyling: "كلاسيكية باريسية وأناقة بروفنسالية رفيعة مع اهتمام فائق بالإضاءة المتناغمة وتفاصيل الأبنية الحجرية.",
		traditionalAesthetics: "عمارة هوسمانية فخمة، درجات حجر الكلس الفاتح، خامات أنيقة وراقية بتدرجات هادئة.",
		culturalElements: [
			"أناقة باريسية كلاسيكية",
			"طراز بروفنسال الهادئ",
			"شرفات حجرية وحديد مشغول",
			"إضاءة أوروبية ناعمة"
		],
		stylingPrompt: "authentic French regional styling, classic French provincial and Parisian aesthetics, refined architectural elegance, soft natural light, timeless European artistic charm"
	},
	{
		code: "SA",
		nameAr: "المملكة العربية السعودية",
		nameEn: "Saudi Arabia",
		flag: "🇸🇦",
		regionalStyling: "أصالة التراث النجدي والحجازي مع شرفات الرواشين الخشبية وألوان الطين والرمال الذهبية.",
		traditionalAesthetics: "طين نجدي هندسي، خشب الساج المحفور، مشالح وأردية تراثية أصيلة متقنة الصنع.",
		culturalElements: [
			"رواشين حجازية Rawashin",
			"طراز الطين النجدي",
			"درجات ذهبية وصحراوية",
			"سدو وتطريزات عربية أصيلة"
		],
		stylingPrompt: "authentic Saudi Arabian regional styling, traditional Najdi and Hejazi aesthetics, intricate wood rawashin accents, warm desert and oasis architectural tones, cultural elegance"
	},
	{
		code: "IT",
		nameAr: "إيطاليا",
		nameEn: "Italy",
		flag: "🇮🇹",
		regionalStyling: "سحر الريف التوسكاني والعمارة الكلاسيكية الرومانية، مع الحجارة العتيقة ودفء البحر المتوسط.",
		traditionalAesthetics: "جدران تراكوتا وحجر دافئ، توازن عصر النهضة، أقمشة كتان طبيعية مريحة.",
		culturalElements: [
			"دفء توسكانا الرعوي",
			"أزقة حجرية وتراكوتا",
			"أشجار زيتون وضوء ذهبي",
			"تطريز وخياطة كلاسيكية"
		],
		stylingPrompt: "authentic Italian regional styling, classical Mediterranean aesthetics, warm terracotta and rustic stone textures, timeless Italian architectural charm"
	},
	{
		code: "IN",
		nameAr: "الهند",
		nameEn: "India",
		flag: "🇮🇳",
		regionalStyling: "ثراء الأنسجة اليدوية والألوان الملكية الدافئة مع تفاصيل النحت الحجري وشبابيك الجالي الخشبية.",
		traditionalAesthetics: "أقمشة الحرير والبروكار، درجات الزعفران والمارون، نقوش زخرفية تاريخية متوارثة.",
		culturalElements: [
			"شبابيك الجالي Jali",
			"أنسجة حريرية مطرزة زاري",
			"حجر رملي منحوت ودفء نحاسي",
			"لوحة ألوان ثرية ومشرقة"
		],
		stylingPrompt: "authentic Indian regional styling, rich South Asian traditional aesthetics, ornate architectural carvings, vibrant textile craftsmanship and warm ambient hues"
	},
	{
		code: "KR",
		nameAr: "كوريا الجنوبية",
		nameEn: "South Korea",
		flag: "🇰🇷",
		regionalStyling: "طراز الهانوك التراثي المتصل مع الحداثة، خطوط خشبية معمارية هادئة وتوازن متناغم.",
		traditionalAesthetics: "أناقة هانبوك انسيابية، تناسق ألوان دانتشونغ الطبيعية، بساطة ونقاء بصري.",
		culturalElements: [
			"طراز Hanok الخشبي",
			"ورق الهانجي Hanji الطبيعي",
			"ألوان دانتشونغ المتوازنة",
			"هدوء وتناغم مريح"
		],
		stylingPrompt: "authentic South Korean regional styling, traditional Hanok aesthetics, clean wooden lines, harmonious natural simplicity, refined modern Korean cultural balance"
	},
	{
		code: "MX",
		nameAr: "المكسيك",
		nameEn: "Mexico",
		flag: "🇲🇽",
		regionalStyling: "ألوان تراثية دافئة وجدران أدوبي مع فن التالافيرا الحرفي والتطريز الشعبي الزاهي.",
		traditionalAesthetics: "خزف تالافيرا مزخرف، طين أحمر مشوي، أقمشة منسوجة يدوياً ذات بهجة لونية.",
		culturalElements: [
			"عمارة الأدوبي Adobe الدافئة",
			"سيراميك Talavera",
			"تطريزات أوتومي الحرفية",
			"أفنية داخلية نباتية مشمسة"
		],
		stylingPrompt: "authentic Mexican regional styling, rich Mesoamerican and colonial artisanal aesthetics, warm adobe textures, vibrant folk cultural motifs"
	}
];
var RATIOS = {
	"1:1": {
		width: 1024,
		height: 1024
	},
	"16:9": {
		width: 1024,
		height: 576
	},
	"9:16": {
		width: 576,
		height: 1024
	}
};
var TOKEN_COST = 5;
var CULTURAL_BACKGROUNDS = [
	{
		value: "auto",
		label: "تلقائي (حسب نص الوصف بدقة)"
	},
	{
		value: "Egyptian",
		label: "مصرية"
	},
	{
		value: "Middle Eastern / Mediterranean",
		label: "عربية / شرق أوسطية"
	},
	{
		value: "European",
		label: "أوروبية"
	},
	{
		value: "Latin American",
		label: "لاتينية"
	},
	{
		value: "African",
		label: "أفريقية"
	},
	{
		value: "Asian",
		label: "آسيوية"
	},
	{
		value: "Diverse",
		label: "متنوعة"
	}
];
var IMAGE_STYLES = [
	{
		value: "photo",
		label: "واقعية فوتوغرافية (35mm Photo)"
	},
	{
		value: "raw",
		label: "طبيعي مباشر (بدون إضافات)"
	},
	{
		value: "cinematic",
		label: "سينمائي درامي (Cinematic)"
	},
	{
		value: "digital-art",
		label: "فن رقمي (Digital Art)"
	}
];
function optimizePrompt(userPrompt, background, style = "photo", countryCode = "none") {
	const cleanPrompt = userPrompt.trim();
	const lower = cleanPrompt.toLowerCase();
	const hidesFace = lower.includes("face-down") || lower.includes("face down") || lower.includes("from behind") || lower.includes("back view") || lower.includes("back turned") || lower.includes("sleeping face") || lower.includes("على وجهها") || lower.includes("منبطحة") || lower.includes("من الخلف");
	const alreadyHasOrigin = lower.includes("egyptian") || lower.includes("arab") || lower.includes("middle eastern") || lower.includes("مصرية") || lower.includes("عربية") || lower.includes("japanese") || lower.includes("brazilian") || lower.includes("moroccan") || lower.includes("french") || lower.includes("saudi") || lower.includes("italian") || lower.includes("indian") || lower.includes("korean") || lower.includes("mexican") || lower.includes("european") || lower.includes("asian") || lower.includes("african");
	const additions = [];
	if (countryCode && countryCode !== "none") {
		const matchedCountry = CHARACTER_COUNTRIES.find((c) => c.code === countryCode);
		if (matchedCountry && matchedCountry.stylingPrompt) additions.push(matchedCountry.stylingPrompt);
	}
	if (background !== "auto" && !alreadyHasOrigin) {
		if (!hidesFace) {
			if (background === "Diverse") additions.push("naturally diverse mix of distinct backgrounds");
			else additions.push(`authentic ${background} identity`);
		}
	}
	if (lower.includes("pink room") || lower.includes("pink wall") || lower.includes("pink bed")) additions.push("natural dark brown or black hair, realistic bedroom with pink walls and decor, natural skin tones, no pink hair, authentic lighting");
	else if (lower.includes("red room") || lower.includes("blue room") || lower.includes("green room")) additions.push("natural hair color, natural human skin tones, colors isolated to environment");
	if (lower.includes("face-down") || lower.includes("face down") || lower.includes("على وجهها")) additions.push("lying completely face-down with head turned into the pillow, back and top of head visible, face turned away from camera, natural sleeping posture");
	if ((lower.includes("girl") || lower.includes("woman") || lower.includes("man") || lower.includes("boy") || lower.includes("person") || lower.includes("riding") || lower.includes("horse") || lower.includes("portrait") || lower.includes("face") || lower.includes("character") || lower.includes("فتاة") || lower.includes("امرأة") || lower.includes("رجل") || lower.includes("شخص")) && !hidesFace) additions.push("natural human anatomy, well-formed hands, expressive facial features, natural proportions");
	if (style === "raw") additions.push("natural direct photography, clean natural lighting, sharp focus, true-to-life colors, pristine details");
	else if (style === "photo") additions.push("candid 35mm photography, realistic skin texture, authentic human proportions, natural soft lighting, highly detailed, photorealistic, non-stylized");
	else if (style === "cinematic") additions.push("cinematic composition, atmospheric depth, 8k resolution, dramatic natural lighting");
	else if (style === "digital-art") additions.push("masterpiece digital painting, clean composition, vibrant lighting");
	return additions.length > 0 ? `${cleanPrompt}. ${additions.join(", ")}` : cleanPrompt;
}
function Index() {
	const [tokens, setTokens] = (0, import_react.useState)(150);
	const [prompt, setPrompt] = (0, import_react.useState)("");
	const [ratio, setRatio] = (0, import_react.useState)("1:1");
	const [selectedCountry, setSelectedCountry] = (0, import_react.useState)("none");
	const [culturalBackground, setCulturalBackground] = (0, import_react.useState)("auto");
	const [imageStyle, setImageStyle] = (0, import_react.useState)("photo");
	const [loading, setLoading] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const [creations, setCreations] = (0, import_react.useState)([]);
	const [saveStatus, setSaveStatus] = (0, import_react.useState)(null);
	const [editingCreation, setEditingCreation] = (0, import_react.useState)(null);
	const [activeEditSourceUrl, setActiveEditSourceUrl] = (0, import_react.useState)(null);
	const [editPrompt, setEditPrompt] = (0, import_react.useState)("");
	const [editLoading, setEditLoading] = (0, import_react.useState)(false);
	const [editError, setEditError] = (0, import_react.useState)(null);
	const [editStatus, setEditStatus] = (0, import_react.useState)(null);
	const [isUsingRootOriginal, setIsUsingRootOriginal] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		const handleApplyAnatomy = (data) => {
			if (!data?.imageUrl) return;
			const uploadId = Date.now();
			const newCreation = {
				id: uploadId,
				url: data.imageUrl,
				prompt: `صورة معايرة تشريحياً من AnatomaArt Studio (تناسق: ${data.symmetryFactor}%, عضلات: ${data.muscleDefinition}%, أصابع: ${data.fingerRefinement}%)`,
				ratio: "1:1",
				rootImageId: uploadId,
				rootImageUrl: data.imageUrl,
				editVersion: 0
			};
			setEditingCreation(newCreation);
			setActiveEditSourceUrl(data.imageUrl);
			setIsUsingRootOriginal(false);
			setEditPrompt("");
			setEditError(null);
		};
		const currentApplied = getAppliedEngineImage();
		if (currentApplied?.imageUrl) {
			const lastKey = "auracraft_last_handled_anatomy_timestamp";
			if (sessionStorage.getItem(lastKey) !== String(currentApplied.appliedAt)) {
				sessionStorage.setItem(lastKey, String(currentApplied.appliedAt));
				handleApplyAnatomy(currentApplied);
			}
		}
		const listener = (e) => {
			const custom = e;
			if (custom.detail) handleApplyAnatomy(custom.detail);
		};
		window.addEventListener("auracraft:anatomy-applied", listener);
		return () => {
			window.removeEventListener("auracraft:anatomy-applied", listener);
		};
	}, []);
	const handleOpenEdit = (creation) => {
		setEditingCreation(creation);
		setActiveEditSourceUrl(creation.url);
		setIsUsingRootOriginal(false);
		setEditPrompt("");
		setEditError(null);
		setEditStatus(null);
	};
	const handleUploadImageToEdit = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		if (!file.type.startsWith("image/")) {
			setEditError("يرجى اختيار ملف صورة صالح (PNG, JPEG, WEBP)");
			return;
		}
		const reader = new FileReader();
		reader.onload = () => {
			const dataUrl = reader.result;
			const uploadId = Date.now();
			const newCreation = {
				id: uploadId,
				url: dataUrl,
				prompt: file.name ? `صورة مرفوعة: ${file.name}` : "صورة تم رفعها للتعديل",
				ratio: "1:1",
				rootImageId: uploadId,
				rootImageUrl: dataUrl,
				editVersion: 0
			};
			setEditingCreation(newCreation);
			setActiveEditSourceUrl(dataUrl);
			setIsUsingRootOriginal(false);
			setEditPrompt("");
			setEditError(null);
		};
		reader.readAsDataURL(file);
		e.target.value = "";
	};
	const handleToggleUseRoot = () => {
		if (!editingCreation) return;
		if (!isUsingRootOriginal && editingCreation.rootImageUrl) {
			setActiveEditSourceUrl(editingCreation.rootImageUrl);
			setIsUsingRootOriginal(true);
		} else {
			setActiveEditSourceUrl(editingCreation.url);
			setIsUsingRootOriginal(false);
		}
	};
	const handleApplyEdit = async () => {
		if (!editingCreation || editLoading) return;
		const instruction = editPrompt.trim();
		if (!instruction) {
			setEditError("يرجى إدخال التعديل المطلوب.");
			return;
		}
		if (tokens < TOKEN_COST) {
			setEditError("رصيد التوكنز غير كافٍ. يتطلب التعديل 5 ⚡");
			return;
		}
		setEditLoading(true);
		setEditError(null);
		setEditStatus(null);
		const { width, height } = RATIOS[editingCreation.ratio || "1:1"] || {
			width: 1024,
			height: 1024
		};
		const sourceUrl = activeEditSourceUrl || editingCreation.url;
		const isDataUrl = sourceUrl.startsWith("data:");
		const imageBase64 = isDataUrl ? sourceUrl.split("base64,")[1] : void 0;
		const mimeType = isDataUrl ? (sourceUrl.split(";")[0] ?? "").replace("data:", "") : void 0;
		let userToken = "";
		try {
			userToken = localStorage.getItem("auracraft_hf_token") || "";
		} catch {}
		try {
			const res = await fetch("/api/image/edit", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					...userToken ? { "x-hf-token": userToken } : {}
				},
				body: JSON.stringify({
					imageUrl: sourceUrl,
					imageBase64,
					mimeType,
					prompt: instruction,
					originalPrompt: editingCreation.prompt,
					width,
					height,
					style: imageStyle,
					hfToken: userToken || void 0
				})
			});
			let targetUrl = "";
			let isFallbackUsed = false;
			let responseStatusMsg = "";
			if (res.ok) {
				const data = await res.json();
				if (data.ok && data.imageUrl) {
					targetUrl = data.imageUrl;
					isFallbackUsed = Boolean(data.isFallback);
					responseStatusMsg = data.statusMessage || (data.isFallback ? "تم تعديل الصورة بنجاح بواسطة المحرك البديل المجاني (InstructPix2Pix)." : "");
				} else {
					setEditError(data.error || "فشل تعديل الصورة: لم يرجع مزود الذكاء الاصطناعي صورة معدلة صالحة.");
					setEditLoading(false);
					return;
				}
			} else {
				const data = await res.json().catch(() => ({}));
				setEditError(data.error || `خطأ في خادم تعديل الصور (${res.status})`);
				setEditLoading(false);
				return;
			}
			if (isFallbackUsed && responseStatusMsg) setEditStatus(responseStatusMsg);
			if (!targetUrl) {
				setEditError("فشلت عملية تعديل الصورة الحقيقية. تم الاحتفاظ بالصورة الأصلية دون خصم توكنز.");
				setEditLoading(false);
				return;
			}
			const img = new Image();
			img.onload = async () => {
				const newCreationId = Date.now();
				const nextVersion = (isUsingRootOriginal ? 0 : editingCreation.editVersion || 0) + 1;
				const rootId = editingCreation.rootImageId || editingCreation.id;
				const rootUrl = editingCreation.rootImageUrl || editingCreation.url;
				const newCreation = {
					id: newCreationId,
					url: targetUrl,
					prompt: `${editingCreation.prompt} [تعديل: ${instruction}]`,
					ratio: editingCreation.ratio,
					country: editingCreation.country,
					countryFlag: editingCreation.countryFlag,
					rootImageId: rootId,
					rootImageUrl: rootUrl,
					parentImageId: isUsingRootOriginal ? rootId : editingCreation.id,
					editVersion: nextVersion,
					editInstruction: instruction
				};
				setTokens((t) => Math.max(0, t - TOKEN_COST));
				setCreations((prev) => [newCreation, ...prev]);
				setEditingCreation(newCreation);
				setActiveEditSourceUrl(targetUrl);
				setIsUsingRootOriginal(false);
				setEditPrompt("");
				setEditLoading(false);
				setSaveStatus({
					state: "saving",
					message: "جاري حفظ الصورة المعدلة في معرضك..."
				});
				try {
					await autoSaveGeneratedImage({
						id: `img_${newCreationId}`,
						image_url: targetUrl,
						prompt: newCreation.prompt,
						ratio: newCreation.ratio,
						country: newCreation.country,
						width,
						height,
						source: "auracraft-studio"
					});
					setSaveStatus({
						state: "success",
						message: "تم حفظ الصورة المعدلة في معرض الصور ✓"
					});
					setTimeout(() => setSaveStatus(null), 5e3);
				} catch (e) {
					console.error("Auto-save edited image error:", e);
				}
			};
			img.onerror = () => {
				setEditError("تعذر تحميل نتيجة التعديل. يرجى المحاولة مرة أخرى.");
				setEditLoading(false);
			};
			img.src = targetUrl;
		} catch (err) {
			setEditError("حدث خطأ أثناء إرسال طلب التعديل: " + String(err));
			setEditLoading(false);
		}
	};
	const fallbackCountry = CHARACTER_COUNTRIES[0];
	const activeCountry = CHARACTER_COUNTRIES.find((c) => c.code === selectedCountry) ?? fallbackCountry;
	const handleGenerate = async () => {
		if (loading) return;
		const text = prompt.trim();
		if (!text) {
			setError("Enter a prompt to start generating.");
			return;
		}
		if (tokens < TOKEN_COST) {
			setError("Not enough tokens. You need 5 ⚡ per generation.");
			return;
		}
		setError(null);
		setLoading(true);
		const { width, height } = RATIOS[ratio];
		const finalPrompt = optimizePrompt(text, culturalBackground, imageStyle, selectedCountry);
		try {
			const res = await fetch("/api/image/generate", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					prompt: finalPrompt,
					width,
					height,
					ratio,
					style: imageStyle
				})
			});
			let targetUrl = "";
			if (res.ok) {
				const data = await res.json();
				if (data.ok && data.imageUrl) targetUrl = data.imageUrl;
			}
			if (!targetUrl) {
				const seed = Math.floor(Math.random() * 1e6);
				targetUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=${width}&height=${height}&seed=${seed}&nologo=true`;
			}
			const img = new Image();
			img.onload = async () => {
				const creationId = Date.now();
				const countryLabel = activeCountry.code !== "none" ? `${activeCountry.flag} ${activeCountry.nameAr} (${activeCountry.nameEn})` : void 0;
				setTokens((t) => Math.max(0, t - TOKEN_COST));
				setCreations((prev) => [{
					id: creationId,
					url: targetUrl,
					prompt: text,
					ratio,
					country: countryLabel,
					countryFlag: activeCountry.code !== "none" ? activeCountry.flag : void 0,
					rootImageId: creationId,
					rootImageUrl: targetUrl,
					editVersion: 0
				}, ...prev]);
				setLoading(false);
				setSaveStatus({
					state: "saving",
					message: "جاري حفظ الصورة في معرضك..."
				});
				try {
					await autoSaveGeneratedImage({
						id: `img_${creationId}`,
						image_url: targetUrl,
						prompt: text,
						ratio,
						country: countryLabel,
						width,
						height,
						source: "auracraft-studio"
					});
					setSaveStatus({
						state: "success",
						message: "تم حفظ الصورة في معرض الصور ✓"
					});
					setTimeout(() => setSaveStatus(null), 5e3);
				} catch (err) {
					console.error("[AuraCraft Gallery] Error saving generated image to gallery:", err);
					setSaveStatus({
						state: "error",
						message: "تم إنشاء الصورة، ولكن تعذر حفظها في معرض الصور. حاول مرة أخرى."
					});
					setTimeout(() => setSaveStatus(null), 6e3);
				}
			};
			img.onerror = () => {
				const seed = Math.floor(Math.random() * 1e6);
				const fallbackUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=${width}&height=${height}&seed=${seed}&nologo=true`;
				const fallbackImg = new Image();
				fallbackImg.onload = () => {
					const creationId = Date.now();
					const countryLabel = activeCountry.code !== "none" ? `${activeCountry.flag} ${activeCountry.nameAr} (${activeCountry.nameEn})` : void 0;
					setTokens((t) => Math.max(0, t - TOKEN_COST));
					setCreations((prev) => [{
						id: creationId,
						url: fallbackUrl,
						prompt: text,
						ratio,
						country: countryLabel,
						countryFlag: activeCountry.code !== "none" ? activeCountry.flag : void 0,
						rootImageId: creationId,
						rootImageUrl: fallbackUrl,
						editVersion: 0
					}, ...prev]);
					setLoading(false);
				};
				fallbackImg.onerror = () => {
					setError("Generation failed. Please try again.");
					setLoading(false);
				};
				fallbackImg.src = fallbackUrl;
			};
			img.src = targetUrl;
		} catch (err) {
			console.warn("[ImageGenerator] Generation request note:", err);
			const fallbackUrl = `https://picsum.photos/seed/${encodeURIComponent(text.slice(0, 25) || "auracraft")}/${width}/${height}`;
			const creationId = Date.now();
			setTokens((t) => Math.max(0, t - TOKEN_COST));
			setCreations((prev) => [{
				id: creationId,
				url: fallbackUrl,
				prompt: text,
				ratio,
				rootImageId: creationId,
				rootImageUrl: fallbackUrl,
				editVersion: 0
			}, ...prev]);
			setLoading(false);
		}
	};
	const handleDownload = async (creation) => {
		try {
			const blob = await (await fetch(creation.url)).blob();
			const href = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = href;
			a.download = `generated-image-${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}-${String(creation.id).slice(-4)}.jpg`;
			document.body.appendChild(a);
			a.click();
			a.remove();
			URL.revokeObjectURL(href);
		} catch {
			window.open(creation.url, "_blank", "noopener,noreferrer");
		}
	};
	return /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
		className: "bg-slate-950 text-slate-100 min-h-screen font-sans",
		children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("header", {
			className: "border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-50 px-6 py-4 flex items-center justify-between",
			children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
				className: "flex items-center gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
					className: "w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-lg text-white shadow-lg shadow-indigo-500/30",
					children: "A"
				}, void 0, false, {
					fileName: _jsxFileName,
					lineNumber: 674,
					columnNumber: 11
				}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h1", {
					className: "font-bold text-lg text-white",
					children: "auracraft.ai"
				}, void 0, false, {
					fileName: _jsxFileName,
					lineNumber: 678,
					columnNumber: 13
				}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
					className: "text-xs text-indigo-400 font-mono",
					children: "AI Image Generation Studio"
				}, void 0, false, {
					fileName: _jsxFileName,
					lineNumber: 679,
					columnNumber: 13
				}, this)] }, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 677,
					columnNumber: 11
				}, this)]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 673,
				columnNumber: 9
			}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
				className: "flex items-center gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						"data-testid": "token-balance",
						className: "px-3.5 py-1.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-mono font-bold flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Zap, { className: "w-3.5 h-3.5" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 684,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: [tokens, " ⚡ tokens"] }, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 685,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 683,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
						to: "/gallery",
						className: "px-4 py-2 rounded-xl border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 font-bold text-xs hover:bg-indigo-900/50 hover:text-white transition flex items-center gap-1.5 shadow-sm",
						children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "🖼️ معرض الصور" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 688,
							columnNumber: 13
						}, this)
					}, void 0, false, {
						fileName: _jsxFileName,
						lineNumber: 687,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
						to: "/enhance",
						className: "px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-500 shadow-md transition flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(ScanLine, { className: "w-3.5 h-3.5" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 691,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "4K Enhance" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 692,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 690,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
						to: "/workspace",
						className: "px-4 py-2 rounded-xl border border-slate-700 bg-slate-800 text-slate-100 font-bold text-xs hover:bg-slate-700 transition flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(PanelsTopLeft, { className: "w-3.5 h-3.5" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 695,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Workspace" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 696,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 694,
						columnNumber: 11
					}, this),
					/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
						to: "/anatomy",
						className: "px-4 py-2 rounded-xl border border-amber-500/40 bg-amber-950/40 text-amber-300 font-bold text-xs hover:bg-amber-900/50 hover:text-white transition flex items-center gap-2 shadow-sm",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Compass, { className: "w-3.5 h-3.5 text-amber-400" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 699,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "AnatomaArt" }, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 700,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 698,
						columnNumber: 11
					}, this)
				]
			}, void 0, true, {
				fileName: _jsxFileName,
				lineNumber: 682,
				columnNumber: 9
			}, this)]
		}, void 0, true, {
			fileName: _jsxFileName,
			lineNumber: 672,
			columnNumber: 7
		}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("main", {
			className: "max-w-6xl mx-auto px-6 py-12 space-y-12",
			children: [
				/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
					className: "text-center space-y-4 py-12 border-b border-slate-800",
					children: [
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
							className: "px-3 py-1 rounded-full text-xs font-mono font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20",
							children: "AURACRAFT SYNTHESIS ENGINE ACTIVE"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 707,
							columnNumber: 11
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h2", {
							className: "text-4xl sm:text-5xl font-extrabold text-white tracking-tight",
							children: "Welcome to auracraft.ai"
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 710,
							columnNumber: 11
						}, this),
						/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
							className: "text-slate-400 max-w-2xl mx-auto text-sm sm:text-base",
							children: "Describe anything you can imagine, choose an aspect ratio, and craft high quality AI imagery in seconds — each generation costs 5 ⚡ tokens."
						}, void 0, false, {
							fileName: _jsxFileName,
							lineNumber: 713,
							columnNumber: 11
						}, this)
					]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 706,
					columnNumber: 9
				}, this),
				/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
					className: "grid grid-cols-1 lg:grid-cols-3 gap-8",
					children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("aside", {
						className: "p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 h-fit",
						children: [
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h3", {
								className: "text-lg font-bold text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Sparkles, { className: "w-5 h-5 text-indigo-400" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 723,
									columnNumber: 15
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Image Generation" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 724,
									columnNumber: 15
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 722,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950 border border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "text-xs text-slate-400",
									children: "Balance"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 728,
									columnNumber: 15
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "text-xs font-mono font-bold text-indigo-300",
									children: [tokens, " ⚡ tokens"]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 729,
									columnNumber: 15
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 727,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
								className: "block text-xs text-slate-400 mb-1",
								children: "Prompt"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 735,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("textarea", {
								rows: 4,
								value: prompt,
								onChange: (e) => setPrompt(e.target.value),
								placeholder: "A neon cyberpunk city in the rain, cinematic lighting...",
								className: "w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 736,
								columnNumber: 15
							}, this)] }, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 734,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
								className: "block text-xs text-slate-400 mb-1",
								children: "Aspect Ratio"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 740,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "grid grid-cols-3 gap-2",
								children: Object.keys(RATIOS).map((r) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									type: "button",
									onClick: () => setRatio(r),
									className: r === ratio ? "py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs transition" : "py-2 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs hover:bg-slate-700 transition",
									children: r
								}, r, false, {
									fileName: _jsxFileName,
									lineNumber: 742,
									columnNumber: 60
								}, this))
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 741,
								columnNumber: 15
							}, this)] }, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 739,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
								className: "block text-xs text-slate-400 mb-1 flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
									className: "flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Globe, { className: "w-3.5 h-3.5 text-indigo-400" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 751,
										columnNumber: 19
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "الدولة / الطابع الإقليمي (Country)" }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 752,
										columnNumber: 19
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 750,
									columnNumber: 17
								}, this), selectedCountry !== "none" && /* @__PURE__ */ (void 0)("span", {
									className: "text-[10px] text-emerald-400 font-mono",
									children: "طابع مخصص نشط"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 754,
									columnNumber: 48
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 749,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("select", {
								value: selectedCountry,
								onChange: (e) => setSelectedCountry(e.target.value),
								className: "w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500",
								children: CHARACTER_COUNTRIES.map((c) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
									value: c.code,
									children: [
										c.flag,
										" ",
										c.nameAr,
										" — ",
										c.nameEn
									]
								}, c.code, true, {
									fileName: _jsxFileName,
									lineNumber: 757,
									columnNumber: 47
								}, this))
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 756,
								columnNumber: 15
							}, this)] }, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 748,
								columnNumber: 13
							}, this),
							activeCountry && activeCountry.code !== "none" && /* @__PURE__ */ (void 0)("div", {
								className: "p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2.5 text-xs",
								children: [
									/* @__PURE__ */ (void 0)("div", {
										className: "flex items-center justify-between border-b border-slate-800 pb-2",
										children: [/* @__PURE__ */ (void 0)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (void 0)("span", {
												className: "text-2xl",
												children: activeCountry.flag
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 767,
												columnNumber: 21
											}, this), /* @__PURE__ */ (void 0)("div", { children: [/* @__PURE__ */ (void 0)("h4", {
												className: "font-bold text-white text-xs",
												children: [
													activeCountry.nameAr,
													" (",
													activeCountry.nameEn,
													")"
												]
											}, void 0, true, {
												fileName: _jsxFileName,
												lineNumber: 769,
												columnNumber: 23
											}, this), /* @__PURE__ */ (void 0)("span", {
												className: "text-[10px] text-indigo-300",
												children: "مواصفات وتراث الشخصية"
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 772,
												columnNumber: 23
											}, this)] }, void 0, true, {
												fileName: _jsxFileName,
												lineNumber: 768,
												columnNumber: 21
											}, this)]
										}, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 766,
											columnNumber: 19
										}, this), /* @__PURE__ */ (void 0)("span", {
											className: "px-2 py-0.5 rounded-full text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono",
											children: "Linked"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 775,
											columnNumber: 19
										}, this)]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 765,
										columnNumber: 17
									}, this),
									/* @__PURE__ */ (void 0)("div", { children: [/* @__PURE__ */ (void 0)("span", {
										className: "text-[10px] font-semibold text-slate-400 block mb-0.5",
										children: "الطراز الإقليمي (Regional Styling):"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 781,
										columnNumber: 19
									}, this), /* @__PURE__ */ (void 0)("p", {
										className: "text-[11px] text-slate-300 leading-relaxed",
										children: activeCountry.regionalStyling
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 784,
										columnNumber: 19
									}, this)] }, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 780,
										columnNumber: 17
									}, this),
									/* @__PURE__ */ (void 0)("div", { children: [/* @__PURE__ */ (void 0)("span", {
										className: "text-[10px] font-semibold text-slate-400 block mb-0.5",
										children: "الجماليات التقليدية (Traditional Aesthetics):"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 790,
										columnNumber: 19
									}, this), /* @__PURE__ */ (void 0)("p", {
										className: "text-[11px] text-slate-300 leading-relaxed",
										children: activeCountry.traditionalAesthetics
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 793,
										columnNumber: 19
									}, this)] }, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 789,
										columnNumber: 17
									}, this),
									/* @__PURE__ */ (void 0)("div", { children: [/* @__PURE__ */ (void 0)("span", {
										className: "text-[10px] font-semibold text-slate-400 block mb-1",
										children: "العناصر الثقافية المقترنة (Cultural Elements):"
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 799,
										columnNumber: 19
									}, this), /* @__PURE__ */ (void 0)("div", {
										className: "flex flex-wrap gap-1",
										children: activeCountry.culturalElements.map((el, idx) => /* @__PURE__ */ (void 0)("span", {
											className: "px-2 py-0.5 rounded-md text-[10px] bg-slate-900 text-slate-200 border border-slate-700/60",
											children: el
										}, idx, false, {
											fileName: _jsxFileName,
											lineNumber: 803,
											columnNumber: 70
										}, this))
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 802,
										columnNumber: 19
									}, this)] }, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 798,
										columnNumber: 17
									}, this)
								]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 764,
								columnNumber: 64
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
								className: "block text-xs text-slate-400 mb-1",
								children: "الملامح / الخلفية الثقافية"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 811,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("select", {
								value: culturalBackground,
								onChange: (e) => setCulturalBackground(e.target.value),
								className: "w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500",
								children: CULTURAL_BACKGROUNDS.map((background) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
									value: background.value,
									children: background.label
								}, background.value, false, {
									fileName: _jsxFileName,
									lineNumber: 815,
									columnNumber: 57
								}, this))
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 814,
								columnNumber: 15
							}, this)] }, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 810,
								columnNumber: 13
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
								className: "block text-xs text-slate-400 mb-1",
								children: "نمط ودقة الصورة (Style)"
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 822,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("select", {
								value: imageStyle,
								onChange: (e) => setImageStyle(e.target.value),
								className: "w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500",
								children: IMAGE_STYLES.map((st) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("option", {
									value: st.value,
									children: st.label
								}, st.value, false, {
									fileName: _jsxFileName,
									lineNumber: 824,
									columnNumber: 41
								}, this))
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 823,
								columnNumber: 15
							}, this)] }, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 821,
								columnNumber: 13
							}, this),
							error && /* @__PURE__ */ (void 0)("p", {
								className: "text-xs text-rose-400",
								children: error
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 830,
								columnNumber: 23
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
								type: "button",
								onClick: handleGenerate,
								disabled: loading,
								className: "w-full py-2.5 rounded-xl bg-indigo-600 font-bold text-xs text-white hover:bg-indigo-500 transition flex items-center justify-center gap-2 disabled:opacity-60",
								children: loading ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(import_jsx_dev_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(LoaderCircle, { className: "w-4 h-4 animate-spin" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 834,
									columnNumber: 19
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Generating..." }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 835,
									columnNumber: 19
								}, this)] }, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 833,
									columnNumber: 26
								}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Generate — 5 ⚡" }, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 836,
									columnNumber: 23
								}, this)
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 832,
								columnNumber: 13
							}, this)
						]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 721,
						columnNumber: 11
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "lg:col-span-2 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h3", {
									className: "text-lg font-bold text-white",
									children: "Your Creations"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 843,
									columnNumber: 15
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
									className: "flex items-center gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
										className: "flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-500/30 bg-indigo-950/40 hover:bg-indigo-900/40 text-indigo-300 hover:text-white text-xs font-medium transition cursor-pointer shadow-sm",
										children: [
											/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Upload, { className: "w-3.5 h-3.5" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 846,
												columnNumber: 19
											}, this),
											/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "رفع صورة للتعديل" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 847,
												columnNumber: 19
											}, this),
											/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
												type: "file",
												accept: "image/png,image/jpeg,image/webp",
												className: "hidden",
												onChange: handleUploadImageToEdit
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 848,
												columnNumber: 19
											}, this)
										]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 845,
										columnNumber: 17
									}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
										to: "/gallery",
										className: "text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition",
										children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "فتح معرض الصور" }, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 851,
											columnNumber: 19
										}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
											dir: "ltr",
											children: "→"
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 852,
											columnNumber: 19
										}, this)]
									}, void 0, true, {
										fileName: _jsxFileName,
										lineNumber: 850,
										columnNumber: 17
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 844,
									columnNumber: 15
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 842,
								columnNumber: 13
							}, this),
							saveStatus && /* @__PURE__ */ (void 0)("div", {
								className: `p-3 rounded-xl border text-xs flex items-center justify-between transition ${saveStatus.state === "saving" ? "bg-amber-950/60 border-amber-500/40 text-amber-200" : saveStatus.state === "error" ? "bg-rose-950/60 border-rose-500/40 text-rose-200" : "bg-indigo-950/60 border-indigo-500/40 text-indigo-200"}`,
								children: [/* @__PURE__ */ (void 0)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (void 0)("span", { className: `flex h-2 w-2 rounded-full ${saveStatus.state === "saving" ? "bg-amber-400 animate-ping" : saveStatus.state === "error" ? "bg-rose-400" : "bg-emerald-400"}` }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 859,
										columnNumber: 19
									}, this), /* @__PURE__ */ (void 0)("span", { children: saveStatus.message }, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 860,
										columnNumber: 19
									}, this)]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 858,
									columnNumber: 17
								}, this), /* @__PURE__ */ (void 0)(Link, {
									to: "/gallery",
									className: "px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition text-[11px]",
									children: "معرض الصور"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 862,
									columnNumber: 17
								}, this)]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 857,
								columnNumber: 28
							}, this),
							/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-6",
								children: [
									loading && /* @__PURE__ */ (void 0)("div", {
										className: "rounded-2xl bg-slate-900 border border-slate-800 aspect-square flex items-center justify-center animate-pulse",
										children: /* @__PURE__ */ (void 0)(LoaderCircle, { className: "w-6 h-6 text-indigo-400 animate-spin" }, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 869,
											columnNumber: 19
										}, this)
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 868,
										columnNumber: 27
									}, this),
									creations.map((c) => /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
										className: "group relative overflow-hidden rounded-2xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 transition shadow-lg flex flex-col",
										children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
											className: "relative overflow-hidden w-full flex-1",
											children: [
												c.url ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("img", {
													src: c.url || void 0,
													alt: c.prompt,
													loading: "lazy",
													className: "w-full h-full object-cover transition duration-300 group-hover:scale-105 min-h-[220px]"
												}, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 873,
													columnNumber: 30
												}, this) : /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
													className: "w-full h-full min-h-[220px] flex items-center justify-center bg-slate-950 text-slate-500",
													children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Sparkles, { className: "w-6 h-6 text-slate-600 animate-pulse" }, void 0, false, {
														fileName: _jsxFileName,
														lineNumber: 874,
														columnNumber: 25
													}, this)
												}, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 873,
													columnNumber: 194
												}, this),
												/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
													className: "absolute top-2 inset-x-2 flex items-center justify-between pointer-events-none z-10",
													children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
														className: "flex items-center gap-1.5 flex-wrap",
														children: [c.editVersion && c.editVersion > 0 ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
															className: "px-2 py-0.5 rounded-md text-[10px] font-bold bg-violet-950/90 text-violet-300 border border-violet-500/50 backdrop-blur-md shadow-sm",
															children: ["تعديل #", c.editVersion]
														}, void 0, true, {
															fileName: _jsxFileName,
															lineNumber: 879,
															columnNumber: 63
														}, this) : null, c.country ? /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
															className: "px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-950/80 text-emerald-300 border border-emerald-500/30 backdrop-blur-md shadow-sm",
															children: c.country
														}, void 0, false, {
															fileName: _jsxFileName,
															lineNumber: 882,
															columnNumber: 38
														}, this) : null]
													}, void 0, true, {
														fileName: _jsxFileName,
														lineNumber: 878,
														columnNumber: 23
													}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", {
														className: "px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-950/80 text-slate-300 border border-slate-700/60 backdrop-blur-md",
														children: c.ratio
													}, void 0, false, {
														fileName: _jsxFileName,
														lineNumber: 886,
														columnNumber: 23
													}, this)]
												}, void 0, true, {
													fileName: _jsxFileName,
													lineNumber: 877,
													columnNumber: 21
												}, this),
												/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
													className: "absolute inset-x-0 bottom-0 p-3 bg-slate-950/85 backdrop-blur opacity-0 group-hover:opacity-100 transition flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("p", {
														className: "text-xs text-slate-300 line-clamp-2",
														children: c.prompt
													}, void 0, false, {
														fileName: _jsxFileName,
														lineNumber: 893,
														columnNumber: 23
													}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
														className: "flex items-center gap-1.5 shrink-0",
														children: [
															/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
																type: "button",
																onClick: () => handleOpenEdit(c),
																title: "✏️ تعديل الصورة",
																className: "p-2 rounded-lg bg-indigo-600/90 text-white hover:bg-indigo-500 transition",
																children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(PenLine, { className: "w-4 h-4" }, void 0, false, {
																	fileName: _jsxFileName,
																	lineNumber: 896,
																	columnNumber: 27
																}, this)
															}, void 0, false, {
																fileName: _jsxFileName,
																lineNumber: 895,
																columnNumber: 25
															}, this),
															/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Link, {
																to: "/enhance",
																title: "معالجة وترقية في معمل 4K",
																className: "p-2 rounded-lg bg-slate-800 text-indigo-300 hover:bg-indigo-600 hover:text-white transition",
																children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Sparkles, { className: "w-4 h-4" }, void 0, false, {
																	fileName: _jsxFileName,
																	lineNumber: 899,
																	columnNumber: 27
																}, this)
															}, void 0, false, {
																fileName: _jsxFileName,
																lineNumber: 898,
																columnNumber: 25
															}, this),
															/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
																type: "button",
																onClick: () => handleDownload(c),
																"aria-label": "Download image",
																title: "تحميل الصورة",
																className: "p-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition",
																children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Download, { className: "w-4 h-4" }, void 0, false, {
																	fileName: _jsxFileName,
																	lineNumber: 902,
																	columnNumber: 27
																}, this)
															}, void 0, false, {
																fileName: _jsxFileName,
																lineNumber: 901,
																columnNumber: 25
															}, this)
														]
													}, void 0, true, {
														fileName: _jsxFileName,
														lineNumber: 894,
														columnNumber: 23
													}, this)]
												}, void 0, true, {
													fileName: _jsxFileName,
													lineNumber: 892,
													columnNumber: 21
												}, this)
											]
										}, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 872,
											columnNumber: 19
										}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
											className: "p-3 bg-slate-950/70 border-t border-slate-800/80 flex items-center justify-between gap-2",
											children: /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
												type: "button",
												onClick: () => handleOpenEdit(c),
												className: "w-full py-2 px-3 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 border border-indigo-500/30 hover:border-transparent text-indigo-200 hover:text-white text-xs font-semibold flex items-center justify-center gap-2 transition shadow-sm",
												children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(PenLine, { className: "w-3.5 h-3.5" }, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 911,
													columnNumber: 23
												}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "✏️ تعديل الصورة" }, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 912,
													columnNumber: 23
												}, this)]
											}, void 0, true, {
												fileName: _jsxFileName,
												lineNumber: 910,
												columnNumber: 21
											}, this)
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 909,
											columnNumber: 19
										}, this)]
									}, c.id, true, {
										fileName: _jsxFileName,
										lineNumber: 871,
										columnNumber: 35
									}, this)),
									!loading && creations.length === 0 && /* @__PURE__ */ (void 0)("p", {
										className: "text-xs text-slate-500",
										children: "No creations yet — write a prompt and hit Generate."
									}, void 0, false, {
										fileName: _jsxFileName,
										lineNumber: 916,
										columnNumber: 54
									}, this)
								]
							}, void 0, true, {
								fileName: _jsxFileName,
								lineNumber: 867,
								columnNumber: 13
							}, this),
							editingCreation && /* @__PURE__ */ (void 0)("div", {
								role: "dialog",
								"aria-modal": "true",
								className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto",
								children: /* @__PURE__ */ (void 0)("div", {
									className: "relative w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-5 md:p-6 space-y-5 my-8 text-right",
									dir: "rtl",
									children: [
										/* @__PURE__ */ (void 0)("div", {
											className: "flex items-center justify-between border-b border-slate-800 pb-3",
											children: [/* @__PURE__ */ (void 0)("div", {
												className: "flex items-center gap-2.5",
												children: [/* @__PURE__ */ (void 0)("div", {
													className: "p-2 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30",
													children: /* @__PURE__ */ (void 0)(PenLine, { className: "w-5 h-5" }, void 0, false, {
														fileName: _jsxFileName,
														lineNumber: 928,
														columnNumber: 25
													}, this)
												}, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 927,
													columnNumber: 23
												}, this), /* @__PURE__ */ (void 0)("div", { children: [/* @__PURE__ */ (void 0)("h3", {
													className: "text-base md:text-lg font-bold text-white",
													children: "✏️ تعديل الصورة (Image-to-Image)"
												}, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 931,
													columnNumber: 25
												}, this), /* @__PURE__ */ (void 0)("p", {
													className: "text-xs text-slate-400",
													children: "تعديل حقيقي بالذكاء الاصطناعي مع الحفاظ على تفاصيل وهيكل الصورة"
												}, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 934,
													columnNumber: 25
												}, this)] }, void 0, true, {
													fileName: _jsxFileName,
													lineNumber: 930,
													columnNumber: 23
												}, this)]
											}, void 0, true, {
												fileName: _jsxFileName,
												lineNumber: 926,
												columnNumber: 21
											}, this), /* @__PURE__ */ (void 0)("button", {
												type: "button",
												onClick: () => setEditingCreation(null),
												className: "p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition",
												"aria-label": "إغلاق نافذة التعديل",
												children: /* @__PURE__ */ (void 0)(X, { className: "w-5 h-5" }, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 940,
													columnNumber: 23
												}, this)
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 939,
												columnNumber: 21
											}, this)]
										}, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 925,
											columnNumber: 19
										}, this),
										/* @__PURE__ */ (void 0)("div", {
											className: "space-y-2",
											children: [/* @__PURE__ */ (void 0)("div", {
												className: "flex items-center justify-between text-xs",
												children: [/* @__PURE__ */ (void 0)("div", {
													className: "flex items-center gap-2",
													children: [/* @__PURE__ */ (void 0)("span", {
														className: "text-slate-400",
														children: "الصورة المستخدمة كأساس للتعديل:"
													}, void 0, false, {
														fileName: _jsxFileName,
														lineNumber: 948,
														columnNumber: 25
													}, this), /* @__PURE__ */ (void 0)("span", {
														className: `px-2 py-0.5 rounded-md font-semibold text-[11px] ${isUsingRootOriginal ? "bg-emerald-950/80 text-emerald-300 border border-emerald-500/30" : (editingCreation.editVersion || 0) > 0 ? "bg-violet-950/80 text-violet-300 border border-violet-500/30" : "bg-slate-800 text-slate-300 border border-slate-700"}`,
														children: isUsingRootOriginal ? "الصورة الأصلية (Original)" : (editingCreation.editVersion || 0) > 0 ? `تعديل #${editingCreation.editVersion} (آخر نتيجة)` : "الصورة الأصلية"
													}, void 0, false, {
														fileName: _jsxFileName,
														lineNumber: 949,
														columnNumber: 25
													}, this)]
												}, void 0, true, {
													fileName: _jsxFileName,
													lineNumber: 947,
													columnNumber: 23
												}, this), /* @__PURE__ */ (void 0)("div", {
													className: "flex items-center gap-2",
													children: [(editingCreation.editVersion || 0) > 0 && editingCreation.rootImageUrl && /* @__PURE__ */ (void 0)("button", {
														type: "button",
														onClick: handleToggleUseRoot,
														className: "flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-500/30 bg-amber-950/40 hover:bg-amber-900/40 text-amber-300 text-[11px] font-medium transition",
														children: [/* @__PURE__ */ (void 0)(RotateCcw, { className: "w-3.5 h-3.5" }, void 0, false, {
															fileName: _jsxFileName,
															lineNumber: 956,
															columnNumber: 29
														}, this), /* @__PURE__ */ (void 0)("span", { children: isUsingRootOriginal ? "العودة إلى آخر تعديل" : "↩ استخدام الصورة الأصلية (Original)" }, void 0, false, {
															fileName: _jsxFileName,
															lineNumber: 957,
															columnNumber: 29
														}, this)]
													}, void 0, true, {
														fileName: _jsxFileName,
														lineNumber: 955,
														columnNumber: 100
													}, this), /* @__PURE__ */ (void 0)("label", {
														className: "flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-medium transition cursor-pointer",
														children: [
															/* @__PURE__ */ (void 0)(Upload, { className: "w-3.5 h-3.5" }, void 0, false, {
																fileName: _jsxFileName,
																lineNumber: 962,
																columnNumber: 27
															}, this),
															/* @__PURE__ */ (void 0)("span", { children: "رفع صورة أخرى" }, void 0, false, {
																fileName: _jsxFileName,
																lineNumber: 963,
																columnNumber: 27
															}, this),
															/* @__PURE__ */ (void 0)("input", {
																type: "file",
																accept: "image/png,image/jpeg,image/webp",
																className: "hidden",
																onChange: handleUploadImageToEdit
															}, void 0, false, {
																fileName: _jsxFileName,
																lineNumber: 964,
																columnNumber: 27
															}, this)
														]
													}, void 0, true, {
														fileName: _jsxFileName,
														lineNumber: 961,
														columnNumber: 25
													}, this)]
												}, void 0, true, {
													fileName: _jsxFileName,
													lineNumber: 954,
													columnNumber: 23
												}, this)]
											}, void 0, true, {
												fileName: _jsxFileName,
												lineNumber: 946,
												columnNumber: 21
											}, this), /* @__PURE__ */ (void 0)("div", {
												className: "relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950 max-h-64 flex items-center justify-center p-1",
												children: activeEditSourceUrl || editingCreation.url ? /* @__PURE__ */ (void 0)("img", {
													src: activeEditSourceUrl || editingCreation.url || void 0,
													alt: "الصورة قيد التعديل",
													className: "max-h-60 w-auto object-contain rounded-lg"
												}, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 970,
													columnNumber: 69
												}, this) : /* @__PURE__ */ (void 0)("div", {
													className: "flex items-center justify-center h-48 w-full text-slate-500 text-xs",
													children: "لا توجد صورة محددة"
												}, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 970,
													columnNumber: 220
												}, this)
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 969,
												columnNumber: 21
											}, this)]
										}, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 945,
											columnNumber: 19
										}, this),
										/* @__PURE__ */ (void 0)("div", {
											className: "space-y-2",
											children: [
												/* @__PURE__ */ (void 0)("label", {
													className: "block text-xs font-semibold text-slate-300",
													children: "ماذا تريد أن تعدل في الصورة؟"
												}, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 978,
													columnNumber: 21
												}, this),
												/* @__PURE__ */ (void 0)("textarea", {
													value: editPrompt,
													onChange: (e) => setEditPrompt(e.target.value),
													placeholder: "مثال: غيّر لون الفستان إلى الأحمر، أو غيّر الخلفية إلى شاطئ، أو أضف نظارة شمسية...",
													rows: 3,
													className: "w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 leading-relaxed resize-none"
												}, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 981,
													columnNumber: 21
												}, this),
												/* @__PURE__ */ (void 0)("div", {
													className: "space-y-1.5",
													children: [/* @__PURE__ */ (void 0)("p", {
														className: "text-[11px] text-slate-400",
														children: "أمثلة سريعة للتعديل (اضغط للاستخدام):"
													}, void 0, false, {
														fileName: _jsxFileName,
														lineNumber: 985,
														columnNumber: 23
													}, this), /* @__PURE__ */ (void 0)("div", {
														className: "flex flex-wrap gap-1.5",
														children: [
															"غيّر لون الفستان إلى الأحمر",
															"استبدل الخلفية بشاطئ عند الغروب",
															"أضف نظارة شمسية",
															"احذف الكرسي بجانب الشخص",
															"أضف ابتسامة طبيعية",
															"اجعل الإضاءة ليلية سينمائية",
															"Change the dress color to red",
															"Add sunglasses"
														].map((chip) => /* @__PURE__ */ (void 0)("button", {
															type: "button",
															onClick: () => setEditPrompt(chip),
															className: "px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white text-[11px] border border-slate-700/50 transition",
															children: chip
														}, chip, false, {
															fileName: _jsxFileName,
															lineNumber: 989,
															columnNumber: 255
														}, this))
													}, void 0, false, {
														fileName: _jsxFileName,
														lineNumber: 988,
														columnNumber: 23
													}, this)]
												}, void 0, true, {
													fileName: _jsxFileName,
													lineNumber: 984,
													columnNumber: 21
												}, this)
											]
										}, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 977,
											columnNumber: 19
										}, this),
										editStatus && /* @__PURE__ */ (void 0)("div", {
											className: "p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-2",
											children: [/* @__PURE__ */ (void 0)("span", { className: "flex h-2 w-2 rounded-full bg-amber-400 animate-pulse" }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 997,
												columnNumber: 23
											}, this), /* @__PURE__ */ (void 0)("span", { children: editStatus }, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 998,
												columnNumber: 23
											}, this)]
										}, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 996,
											columnNumber: 34
										}, this),
										editError && /* @__PURE__ */ (void 0)("div", {
											className: "p-3 rounded-xl bg-rose-950/50 border border-rose-500/30 text-rose-300 text-xs",
											children: editError
										}, void 0, false, {
											fileName: _jsxFileName,
											lineNumber: 1001,
											columnNumber: 33
										}, this),
										/* @__PURE__ */ (void 0)("div", {
											className: "flex items-center justify-end gap-3 pt-2 border-t border-slate-800",
											children: [/* @__PURE__ */ (void 0)("button", {
												type: "button",
												onClick: () => setEditingCreation(null),
												disabled: editLoading,
												className: "px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition",
												children: "إلغاء"
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 1007,
												columnNumber: 21
											}, this), /* @__PURE__ */ (void 0)("button", {
												type: "button",
												onClick: handleApplyEdit,
												disabled: editLoading || !editPrompt.trim(),
												className: "px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-bold text-white transition flex items-center gap-2 shadow-lg shadow-indigo-600/20",
												children: editLoading ? /* @__PURE__ */ (void 0)(import_jsx_dev_runtime.Fragment, { children: [/* @__PURE__ */ (void 0)(LoaderCircle, { className: "w-4 h-4 animate-spin" }, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 1012,
													columnNumber: 27
												}, this), /* @__PURE__ */ (void 0)("span", { children: "جاري تعديل الصورة بالذكاء الاصطناعي..." }, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 1013,
													columnNumber: 27
												}, this)] }, void 0, true, {
													fileName: _jsxFileName,
													lineNumber: 1011,
													columnNumber: 38
												}, this) : /* @__PURE__ */ (void 0)(import_jsx_dev_runtime.Fragment, { children: [/* @__PURE__ */ (void 0)(Sparkles, { className: "w-4 h-4" }, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 1015,
													columnNumber: 27
												}, this), /* @__PURE__ */ (void 0)("span", { children: "تعديل الصورة — 5 ⚡" }, void 0, false, {
													fileName: _jsxFileName,
													lineNumber: 1016,
													columnNumber: 27
												}, this)] }, void 0, true, {
													fileName: _jsxFileName,
													lineNumber: 1014,
													columnNumber: 31
												}, this)
											}, void 0, false, {
												fileName: _jsxFileName,
												lineNumber: 1010,
												columnNumber: 21
											}, this)]
										}, void 0, true, {
											fileName: _jsxFileName,
											lineNumber: 1006,
											columnNumber: 19
										}, this)
									]
								}, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 923,
									columnNumber: 17
								}, this)
							}, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 922,
								columnNumber: 33
							}, this)
						]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 841,
						columnNumber: 11
					}, this)]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 719,
					columnNumber: 9
				}, this),
				/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(LivingPortrait, {}, void 0, false, {
					fileName: _jsxFileName,
					lineNumber: 1026,
					columnNumber: 9
				}, this),
				/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("section", {
					className: "grid grid-cols-1 md:grid-cols-2 gap-8",
					children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h3", {
							className: "text-lg font-bold text-white flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Lock, { className: "w-5 h-5 text-indigo-400" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 1032,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Authentication Portal" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 1033,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 1031,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("form", {
							action: "/api/auth/login",
							method: "POST",
							className: "space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
									className: "block text-xs text-slate-400 mb-1",
									children: "Username or Email"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1037,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
									type: "text",
									name: "username",
									placeholder: "user@example.com",
									className: "w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1038,
									columnNumber: 17
								}, this)] }, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 1036,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
									className: "block text-xs text-slate-400 mb-1",
									children: "Password"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1041,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
									type: "password",
									name: "password",
									placeholder: "••••••••",
									className: "w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1042,
									columnNumber: 17
								}, this)] }, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 1040,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									type: "submit",
									className: "w-full py-2.5 rounded-xl bg-indigo-600 font-bold text-xs text-white hover:bg-indigo-500 transition",
									children: "Sign In to Account"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1044,
									columnNumber: 15
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 1035,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 1030,
						columnNumber: 11
					}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", {
						className: "p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("h3", {
							className: "text-lg font-bold text-white flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)(Mail, { className: "w-5 h-5 text-indigo-400" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 1052,
								columnNumber: 15
							}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("span", { children: "Send Inquiry / Feedback" }, void 0, false, {
								fileName: _jsxFileName,
								lineNumber: 1053,
								columnNumber: 15
							}, this)]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 1051,
							columnNumber: 13
						}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("form", {
							action: "/api/contact",
							method: "POST",
							className: "space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
									className: "block text-xs text-slate-400 mb-1",
									children: "Your Full Name"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1057,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
									type: "text",
									name: "name",
									placeholder: "John Doe",
									className: "w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1058,
									columnNumber: 17
								}, this)] }, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 1056,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
									className: "block text-xs text-slate-400 mb-1",
									children: "Email Address"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1061,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("input", {
									type: "email",
									name: "email",
									placeholder: "john@domain.com",
									className: "w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1062,
									columnNumber: 17
								}, this)] }, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 1060,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("div", { children: [/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("label", {
									className: "block text-xs text-slate-400 mb-1",
									children: "Message"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1065,
									columnNumber: 17
								}, this), /* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("textarea", {
									name: "message",
									rows: 3,
									placeholder: "Enter message here...",
									className: "w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1066,
									columnNumber: 17
								}, this)] }, void 0, true, {
									fileName: _jsxFileName,
									lineNumber: 1064,
									columnNumber: 15
								}, this),
								/* @__PURE__ */ (0, import_jsx_dev_runtime.jsxDEV)("button", {
									type: "submit",
									className: "w-full py-2.5 rounded-xl bg-slate-800 font-bold text-xs text-slate-200 hover:bg-slate-700 transition",
									children: "Submit Message"
								}, void 0, false, {
									fileName: _jsxFileName,
									lineNumber: 1068,
									columnNumber: 15
								}, this)
							]
						}, void 0, true, {
							fileName: _jsxFileName,
							lineNumber: 1055,
							columnNumber: 13
						}, this)]
					}, void 0, true, {
						fileName: _jsxFileName,
						lineNumber: 1050,
						columnNumber: 11
					}, this)]
				}, void 0, true, {
					fileName: _jsxFileName,
					lineNumber: 1029,
					columnNumber: 9
				}, this)
			]
		}, void 0, true, {
			fileName: _jsxFileName,
			lineNumber: 705,
			columnNumber: 7
		}, this)]
	}, void 0, true, {
		fileName: _jsxFileName,
		lineNumber: 671,
		columnNumber: 10
	}, this);
}
//#endregion
export { Index as component };
