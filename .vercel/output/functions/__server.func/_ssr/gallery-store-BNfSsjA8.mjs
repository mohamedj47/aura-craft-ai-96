import { t as supabase } from "./client-Bh5GMG16.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/gallery-store-BNfSsjA8.js
var DB_NAME = "auracraft_db";
var STORE_NAME = "generated_images";
var VIDEO_STORE_NAME = "generated_videos";
var DB_VERSION = 3;
var STORAGE_BUCKET = "generated-images";
var LOCAL_STORAGE_KEY = "auracraft_cached_images";
var LOCAL_STORAGE_VIDEOS_KEY = "auracraft_cached_videos";
var inFlightSaves = /* @__PURE__ */ new Map();
var recentSavedIdentifiers = /* @__PURE__ */ new Set();
function openDatabase() {
	return new Promise((resolve, reject) => {
		if (typeof window === "undefined" || !window.indexedDB) {
			reject(/* @__PURE__ */ new Error("IndexedDB not available"));
			return;
		}
		const request = window.indexedDB.open(DB_NAME, DB_VERSION);
		request.onupgradeneeded = (event) => {
			const db = event.target.result;
			if (!db.objectStoreNames.contains(STORE_NAME)) {
				const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
				store.createIndex("created_at", "created_at", { unique: false });
				store.createIndex("source", "source", { unique: false });
			}
			if (!db.objectStoreNames.contains(VIDEO_STORE_NAME)) db.createObjectStore(VIDEO_STORE_NAME, { keyPath: "id" }).createIndex("created_at", "created_at", { unique: false });
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}
function dataUrlToBlob(url) {
	try {
		if (!url || !url.startsWith("data:")) return null;
		const parts = url.split(",");
		const mime = parts[0]?.match(/:(.*?);/)?.[1] || "application/octet-stream";
		const bstr = atob(parts[1] || "");
		let n = bstr.length;
		const u8arr = new Uint8Array(n);
		while (n--) u8arr[n] = bstr.charCodeAt(n);
		return new Blob([u8arr], { type: mime });
	} catch {
		return null;
	}
}
async function fetchImageBlob(url) {
	try {
		if (!url) return null;
		if (url.startsWith("data:")) return dataUrlToBlob(url);
		if (url.startsWith("blob:")) {
			const response = await fetch(url);
			if (response.ok) return await response.blob();
			return null;
		}
		const response = await fetch(url, { mode: "cors" });
		if (response.ok) return await response.blob();
		const fallbackRes = await fetch(url);
		if (fallbackRes.ok) return await fallbackRes.blob();
		return null;
	} catch {
		try {
			const fallbackRes = await fetch(url);
			if (fallbackRes.ok) return await fallbackRes.blob();
		} catch {}
		return null;
	}
}
async function fetchVideoBlob(url) {
	try {
		if (!url) return null;
		if (url.startsWith("data:")) return dataUrlToBlob(url);
		const response = await fetch(url);
		if (response.ok) return await response.blob();
		return null;
	} catch {
		return null;
	}
}
function blobToDataUrl(blob) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onloadend = () => resolve(reader.result);
		reader.onerror = reject;
		reader.readAsDataURL(blob);
	});
}
function saveToLocalStorage(record) {
	try {
		const existingRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
		const filtered = (existingRaw ? JSON.parse(existingRaw) : []).filter((item) => item.id !== record.id);
		const itemToStore = { ...record };
		delete itemToStore.local_data_url;
		delete itemToStore.image_blob;
		if (itemToStore.image_url.startsWith("data:") || itemToStore.image_url.startsWith("blob:")) itemToStore.image_url = "";
		filtered.unshift(itemToStore);
		localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered.slice(0, 50)));
	} catch (e) {
		console.warn("LocalStorage save error:", e);
	}
}
function getFromLocalStorage() {
	try {
		const existingRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
		return existingRaw ? JSON.parse(existingRaw) : [];
	} catch {
		return [];
	}
}
/**
* Automatically and permanently saves a generated image to:
* 1. Supabase Storage bucket ("generated-images")
* 2. Supabase Database table ("generated_images")
* 3. Local IndexedDB + localStorage caching for instant access and offline resilience
*
* Implements strict deduplication to prevent double-saving across React re-renders,
* StrictMode double invokes, and rapid user clicks.
*/
async function saveGeneratedImage(params) {
	const dedupKey = params.id || params.image_url;
	if (inFlightSaves.has(dedupKey)) return inFlightSaves.get(dedupKey);
	if (recentSavedIdentifiers.has(dedupKey)) {
		console.debug("[AuraCraft Gallery] Duplicate save skipped for:", dedupKey);
		const existing = getFromLocalStorage().find((item) => item.id === dedupKey || item.image_url === dedupKey);
		if (existing) return existing;
	}
	const executionPromise = (async () => {
		const id = params.id || `img_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
		const created_at = params.created_at || (/* @__PURE__ */ new Date()).toISOString();
		const source = params.source || "generator";
		recentSavedIdentifiers.add(dedupKey);
		recentSavedIdentifiers.add(id);
		let userId = params.user_id || null;
		try {
			const { data: authData } = await supabase.auth.getSession();
			if (authData?.session?.user?.id) userId = authData.session.user.id;
		} catch {}
		let finalUrl = params.image_url;
		let localDataUrl;
		const imageBlob = params.blob || await fetchImageBlob(params.image_url);
		if (imageBlob) try {
			localDataUrl = await blobToDataUrl(imageBlob);
		} catch {}
		try {
			if (imageBlob) {
				const fileName = `${id}.${imageBlob.type === "image/png" ? "png" : "jpg"}`;
				const filePath = `${userId || "public"}/${fileName}`;
				const { data: uploadData, error: uploadError } = await supabase.storage.from(STORAGE_BUCKET).upload(filePath, imageBlob, {
					contentType: imageBlob.type || "image/jpeg",
					upsert: true
				});
				if (uploadError) console.warn("[AuraCraft Storage] Image upload error to bucket:", uploadError);
				else if (uploadData?.path) {
					const { data: publicUrlData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(uploadData.path);
					if (publicUrlData?.publicUrl) finalUrl = publicUrlData.publicUrl;
				}
			}
			const { error: dbError } = await supabase.from("generated_images").upsert({
				id,
				user_id: userId,
				image_url: finalUrl,
				prompt: params.prompt,
				created_at,
				source
			});
			if (dbError) console.warn("[AuraCraft DB] Image record insert error:", dbError);
		} catch (supabaseError) {
			console.warn("[AuraCraft Gallery] Supabase sync issue (will persist locally):", supabaseError);
		}
		const record = {
			id,
			image_url: finalUrl,
			prompt: params.prompt,
			created_at,
			user_id: userId,
			source,
			ratio: params.ratio,
			country: params.country,
			width: params.width,
			height: params.height,
			local_data_url: localDataUrl,
			image_blob: imageBlob || void 0
		};
		try {
			const db = await openDatabase();
			if (db.objectStoreNames.contains(STORE_NAME)) await new Promise((resolve, reject) => {
				const req = db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).put(record);
				req.onsuccess = () => resolve();
				req.onerror = () => reject(req.error);
			});
		} catch (idbErr) {
			console.warn("IndexedDB save error, using localStorage fallback:", idbErr);
		}
		saveToLocalStorage(record);
		if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("auracraft:image-saved", { detail: record }));
		return record;
	})();
	inFlightSaves.set(dedupKey, executionPromise);
	try {
		return await executionPromise;
	} finally {
		inFlightSaves.delete(dedupKey);
	}
}
var autoSaveGeneratedImage = saveGeneratedImage;
/**
* Retrieve all saved images from IndexedDB, localStorage, and Supabase.
*/
async function getGalleryImages() {
	const imagesMap = /* @__PURE__ */ new Map();
	const localList = getFromLocalStorage();
	for (const item of localList) imagesMap.set(item.id, item);
	try {
		const db = await openDatabase();
		if (db.objectStoreNames.contains(STORE_NAME)) {
			const idbList = await new Promise((resolve, reject) => {
				const req = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
				req.onsuccess = () => resolve(req.result || []);
				req.onerror = () => reject(req.error);
			});
			for (const item of idbList) {
				let resolvedBlob = null;
				if (item.image_blob instanceof Blob) resolvedBlob = item.image_blob;
				else if (item.image_blob && item.image_blob.buffer instanceof ArrayBuffer) resolvedBlob = new Blob([item.image_blob.buffer], { type: "image/jpeg" });
				else if (item.image_blob instanceof ArrayBuffer) resolvedBlob = new Blob([item.image_blob], { type: "image/jpeg" });
				if (resolvedBlob && typeof window !== "undefined" && window.URL) {
					item.image_blob = resolvedBlob;
					const freshUrl = URL.createObjectURL(resolvedBlob);
					if (!item.local_data_url) item.local_data_url = freshUrl;
					if (!item.image_url || item.image_url.startsWith("blob:") || item.image_url === "") item.image_url = freshUrl;
				} else if (!item.image_url && item.local_data_url) item.image_url = item.local_data_url;
				imagesMap.set(item.id, item);
			}
		}
	} catch (idbErr) {
		console.warn("IndexedDB read error:", idbErr);
	}
	try {
		let currentUserId = null;
		try {
			const { data: authData } = await supabase.auth.getSession();
			currentUserId = authData?.session?.user?.id || null;
		} catch {}
		let query = supabase.from("generated_images").select("*");
		if (currentUserId) query = query.or(`user_id.eq.${currentUserId},user_id.is.null`);
		const { data: dbRows, error } = await query.order("created_at", { ascending: false });
		if (!error && Array.isArray(dbRows)) for (const row of dbRows) {
			const rowId = row.id;
			if (!imagesMap.has(rowId)) imagesMap.set(rowId, {
				id: rowId,
				image_url: row.image_url,
				prompt: row.prompt,
				created_at: row.created_at,
				user_id: row.user_id,
				source: row.source || "database"
			});
		}
	} catch {}
	let results = Array.from(imagesMap.values());
	try {
		const { data: authData } = await supabase.auth.getSession();
		const activeUserId = authData?.session?.user?.id;
		if (activeUserId) results = results.filter((item) => !item.user_id || item.user_id === activeUserId);
	} catch {}
	results.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
	return results;
}
/**
* Delete an image by ID from local store, Supabase DB table, and Storage bucket.
*/
async function deleteGalleryImage(id) {
	let targetItem = null;
	try {
		const existingRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
		if (existingRaw) {
			const list = JSON.parse(existingRaw);
			targetItem = list.find((i) => i.id === id) || null;
			const filtered = list.filter((i) => i.id !== id);
			localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered));
		}
	} catch {}
	try {
		const db = await openDatabase();
		if (!targetItem) {
			const existing = await new Promise((resolve) => {
				const req = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id);
				req.onsuccess = () => resolve(req.result || null);
				req.onerror = () => resolve(null);
			});
			if (existing) targetItem = existing;
		}
		await new Promise((resolve, reject) => {
			const req = db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).delete(id);
			req.onsuccess = () => resolve();
			req.onerror = () => reject(req.error);
		});
	} catch {}
	try {
		await supabase.from("generated_images").delete().eq("id", id);
		const userIdFolder = targetItem?.user_id || "public";
		const toRemove = [
			`${userIdFolder}/${id}.png`,
			`${userIdFolder}/${id}.jpg`,
			`${id}.png`,
			`${id}.jpg`
		];
		await supabase.storage.from(STORAGE_BUCKET).remove(toRemove);
	} catch {}
	if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("auracraft:image-deleted", { detail: { id } }));
}
/**
* Download a generated image with organized filename and preserved high resolution.
* Example format: generated-image-2026-09-18-001.png
*/
async function downloadGeneratedImage(image, customName) {
	const src = image.local_data_url || image.image_url;
	let fileName = customName;
	if (!fileName) try {
		fileName = `generated-image-${new Date(image.created_at).toISOString().split("T")[0]}-${image.id.replace(/[^a-zA-Z0-9]/g, "").slice(-4) || "001"}.${src.startsWith("data:image/png") || image.source === "enhance-4k" ? "png" : "jpg"}`;
	} catch {
		fileName = `generated-image-${Date.now()}.png`;
	}
	if (image.image_blob instanceof Blob && typeof window !== "undefined" && window.URL) {
		const href = URL.createObjectURL(image.image_blob);
		const a = document.createElement("a");
		a.href = href;
		a.download = fileName;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(href), 1e4);
		return;
	}
	try {
		const blob = await (await fetch(src, { mode: "cors" })).blob();
		const href = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = href;
		a.download = fileName;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(href), 1e3);
	} catch (err) {
		console.warn("Direct blob download failed, falling back to window.open", err);
		window.open(src, "_blank", "noopener,noreferrer");
	}
}
function saveVideoToLocalStorage(record) {
	try {
		const existingRaw = localStorage.getItem(LOCAL_STORAGE_VIDEOS_KEY);
		const filtered = (existingRaw ? JSON.parse(existingRaw) : []).filter((item) => item.id !== record.id);
		const itemToStore = { ...record };
		delete itemToStore.local_data_url;
		delete itemToStore.video_blob;
		if (itemToStore.video_url.startsWith("blob:") || itemToStore.video_url.startsWith("data:")) itemToStore.video_url = "";
		filtered.unshift(itemToStore);
		localStorage.setItem(LOCAL_STORAGE_VIDEOS_KEY, JSON.stringify(filtered.slice(0, 30)));
	} catch (e) {
		console.warn("LocalStorage video save error:", e);
	}
}
function getVideosFromLocalStorage() {
	try {
		const existingRaw = localStorage.getItem(LOCAL_STORAGE_VIDEOS_KEY);
		return existingRaw ? JSON.parse(existingRaw) : [];
	} catch {
		return [];
	}
}
/**
* Automatically saves a generated cinematic video to IndexedDB and LocalStorage,
* with optional Supabase database/bucket sync.
*/
async function autoSaveGeneratedVideo(params) {
	const id = params.id || `vid_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
	const created_at = (/* @__PURE__ */ new Date()).toISOString();
	let videoBlob = params.video_blob;
	if (!videoBlob && params.video_url) try {
		videoBlob = await fetchVideoBlob(params.video_url) || void 0;
	} catch {}
	let activeUrl = params.video_url;
	if (videoBlob && typeof window !== "undefined" && window.URL) {
		if (!activeUrl || activeUrl.startsWith("blob:")) activeUrl = URL.createObjectURL(videoBlob);
	}
	let localDataUrl;
	if (videoBlob && videoBlob.size < 5242880) try {
		localDataUrl = await blobToDataUrl(videoBlob);
	} catch {}
	const record = {
		id,
		video_url: activeUrl,
		source_image_url: params.source_image_url,
		prompt: params.prompt,
		created_at,
		user_id: params.user_id || null,
		duration: params.duration,
		camera_motion: params.camera_motion,
		motion_level: params.motion_level,
		style: params.style,
		aspect_ratio: params.aspect_ratio,
		local_data_url: localDataUrl,
		file_size_bytes: params.file_size_bytes || videoBlob?.size,
		source: "image-to-video",
		video_blob: videoBlob
	};
	try {
		const db = await openDatabase();
		if (db.objectStoreNames.contains(VIDEO_STORE_NAME)) await new Promise((resolve, reject) => {
			const req = db.transaction(VIDEO_STORE_NAME, "readwrite").objectStore(VIDEO_STORE_NAME).put(record);
			req.onsuccess = () => resolve();
			req.onerror = () => reject(req.error);
		});
	} catch (idbErr) {
		console.warn("IndexedDB video save error:", idbErr);
	}
	saveVideoToLocalStorage(record);
	if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("auracraft:video-saved", { detail: record }));
	return record;
}
var saveGeneratedVideo = autoSaveGeneratedVideo;
/**
* Retrieve all saved videos from IndexedDB and localStorage,
* regenerating fresh playable Object URLs for stored video Blobs.
*/
async function getGalleryVideos() {
	const videosMap = /* @__PURE__ */ new Map();
	const localList = getVideosFromLocalStorage();
	for (const item of localList) videosMap.set(item.id, item);
	try {
		const db = await openDatabase();
		if (db.objectStoreNames.contains(VIDEO_STORE_NAME)) {
			const idbList = await new Promise((resolve, reject) => {
				const req = db.transaction(VIDEO_STORE_NAME, "readonly").objectStore(VIDEO_STORE_NAME).getAll();
				req.onsuccess = () => resolve(req.result || []);
				req.onerror = () => reject(req.error);
			});
			for (const item of idbList) {
				let resolvedBlob = null;
				if (item.video_blob instanceof Blob) resolvedBlob = item.video_blob;
				else if (item.video_blob && item.video_blob.buffer instanceof ArrayBuffer) resolvedBlob = new Blob([item.video_blob.buffer], { type: "video/mp4" });
				else if (item.video_blob instanceof ArrayBuffer) resolvedBlob = new Blob([item.video_blob], { type: "video/mp4" });
				if (resolvedBlob && typeof window !== "undefined" && window.URL) {
					item.video_blob = resolvedBlob;
					item.video_url = URL.createObjectURL(resolvedBlob);
				} else if (item.local_data_url) {
					const restoredBlob = dataUrlToBlob(item.local_data_url);
					if (restoredBlob && typeof window !== "undefined" && window.URL) {
						item.video_url = URL.createObjectURL(restoredBlob);
						item.video_blob = restoredBlob;
					} else item.video_url = item.local_data_url;
				}
				videosMap.set(item.id, item);
			}
		}
	} catch (idbErr) {
		console.warn("IndexedDB video read error:", idbErr);
	}
	const results = Array.from(videosMap.values());
	results.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
	return results;
}
/**
* Delete a video from gallery
*/
async function deleteGalleryVideo(id) {
	try {
		const existingRaw = localStorage.getItem(LOCAL_STORAGE_VIDEOS_KEY);
		if (existingRaw) {
			const filtered = JSON.parse(existingRaw).filter((i) => i.id !== id);
			localStorage.setItem(LOCAL_STORAGE_VIDEOS_KEY, JSON.stringify(filtered));
		}
	} catch {}
	try {
		const db = await openDatabase();
		if (db.objectStoreNames.contains(VIDEO_STORE_NAME)) await new Promise((resolve, reject) => {
			const req = db.transaction(VIDEO_STORE_NAME, "readwrite").objectStore(VIDEO_STORE_NAME).delete(id);
			req.onsuccess = () => resolve();
			req.onerror = () => reject(req.error);
		});
	} catch {}
	if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("auracraft:video-deleted", { detail: { id } }));
}
/**
* Download a generated video with clean organized naming
*/
async function downloadGeneratedVideo(video, customName) {
	let fileName = customName;
	if (!fileName) try {
		fileName = `cinematic-video-${new Date(video.created_at).toISOString().split("T")[0]}-${video.id.replace(/[^a-zA-Z0-9]/g, "").slice(-4) || "001"}.${!video.video_url || video.video_url.includes("mp4") || !video.video_url.includes("webm") ? "mp4" : "webm"}`;
	} catch {
		fileName = `cinematic-video-${Date.now()}.mp4`;
	}
	if (video.video_blob instanceof Blob && typeof window !== "undefined" && window.URL) {
		const href = URL.createObjectURL(video.video_blob);
		const a = document.createElement("a");
		a.href = href;
		a.download = fileName;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(href), 1e4);
		return;
	}
	const src = video.local_data_url || video.video_url;
	if (!src) return;
	try {
		const blob = await (await fetch(src)).blob();
		const href = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = href;
		a.download = fileName;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(href), 1e4);
	} catch (err) {
		console.warn("Direct blob download failed, falling back to window.open", err);
		window.open(src, "_blank", "noopener,noreferrer");
	}
}
//#endregion
export { downloadGeneratedVideo as a, saveGeneratedVideo as c, downloadGeneratedImage as i, deleteGalleryImage as n, getGalleryImages as o, deleteGalleryVideo as r, getGalleryVideos as s, autoSaveGeneratedImage as t };
