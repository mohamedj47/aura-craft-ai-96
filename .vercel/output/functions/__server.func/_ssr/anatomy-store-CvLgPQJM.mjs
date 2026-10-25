//#region node_modules/.nitro/vite/services/ssr/assets/anatomy-store-CvLgPQJM.js
var ANATOMY_SOURCE_KEY = "auracraft_anatomy_source_image";
var ANATOMY_APPLIED_KEY = "auracraft_anatomy_applied_engine_image";
var memorySourceImage = "";
var memoryAppliedData = null;
/**
* Validates whether a given string is a usable, non-broken image source
*/
function isValidImageSource(src) {
	if (!src || typeof src !== "string") return false;
	const trimmed = src.trim();
	if (trimmed.length === 0) return false;
	if (trimmed === "undefined" || trimmed === "null" || trimmed === "[object Object]") return false;
	if (trimmed.startsWith("data:image/")) return true;
	if (trimmed.startsWith("blob:")) return true;
	if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return true;
	if (trimmed.startsWith("/")) return true;
	return false;
}
/**
* Returns the currently active source image in AnatomaArt Studio.
* Returns empty string if no valid source image has been selected yet.
*/
function getSourceAnatomyImage() {
	if (typeof window !== "undefined") try {
		const stored = sessionStorage.getItem(ANATOMY_SOURCE_KEY) || localStorage.getItem(ANATOMY_SOURCE_KEY);
		if (stored) {
			if (isValidImageSource(stored)) {
				memorySourceImage = stored;
				return stored;
			} else try {
				sessionStorage.removeItem(ANATOMY_SOURCE_KEY);
				localStorage.removeItem(ANATOMY_SOURCE_KEY);
			} catch {}
		}
	} catch {}
	return isValidImageSource(memorySourceImage) ? memorySourceImage : "";
}
/**
* Saves the active AnatomaArt Studio source image without touching the Generation Engine.
*/
function setSourceAnatomyImage(imageUrl) {
	if (!isValidImageSource(imageUrl)) {
		if (!imageUrl) {
			memorySourceImage = "";
			if (typeof window !== "undefined") try {
				sessionStorage.removeItem(ANATOMY_SOURCE_KEY);
				localStorage.removeItem(ANATOMY_SOURCE_KEY);
			} catch {}
		}
		return;
	}
	memorySourceImage = imageUrl;
	if (typeof window !== "undefined") {
		try {
			sessionStorage.setItem(ANATOMY_SOURCE_KEY, imageUrl);
		} catch {}
		try {
			localStorage.setItem(ANATOMY_SOURCE_KEY, imageUrl);
		} catch {}
	}
}
/**
* Retrieves the image and calibration data applied to the Generation Engine.
*/
function getAppliedEngineImage() {
	if (memoryAppliedData) return memoryAppliedData;
	if (typeof window !== "undefined") try {
		const raw = sessionStorage.getItem(ANATOMY_APPLIED_KEY) || localStorage.getItem(ANATOMY_APPLIED_KEY);
		if (raw) {
			memoryAppliedData = JSON.parse(raw);
			return memoryAppliedData;
		}
	} catch {}
	return null;
}
/**
* Copies/references the AnatomaArt Studio image to the Generation Engine input.
* CRITICAL: This is a COPY/REFERENCE operation and must NEVER clear or reset the source image.
*/
function setAppliedEngineImage(data) {
	memoryAppliedData = data;
	if (typeof window !== "undefined") {
		try {
			const serialized = JSON.stringify(data);
			sessionStorage.setItem(ANATOMY_APPLIED_KEY, serialized);
			localStorage.setItem(ANATOMY_APPLIED_KEY, serialized);
		} catch {}
		window.dispatchEvent(new CustomEvent("auracraft:anatomy-applied", { detail: data }));
	}
}
//#endregion
export { setSourceAnatomyImage as a, setAppliedEngineImage as i, getSourceAnatomyImage as n, isValidImageSource as r, getAppliedEngineImage as t };
