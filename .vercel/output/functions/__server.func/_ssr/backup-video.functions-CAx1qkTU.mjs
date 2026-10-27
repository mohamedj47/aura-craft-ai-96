import { a as TSS_SERVER_FUNCTION, i as createServerFn } from "./server-DJGyXNBW.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/backup-video.functions-CAx1qkTU.js
var createServerRpc = (serverFnMeta, splitImportFn) => {
	const url = "/_serverFn/" + serverFnMeta.id;
	return Object.assign(splitImportFn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
var startBackupVideo_createServerFn_handler = createServerRpc({
	id: "8afd95a32e11b167ca8a1462cca5b42fe4d7348370428942da45d53ba7ec5d96",
	name: "startBackupVideo",
	filename: "src/lib/backup-video.functions.ts"
}, (opts) => startBackupVideo.__executeServer(opts));
var startBackupVideo = createServerFn({ method: "POST" }).validator((data) => data).handler(startBackupVideo_createServerFn_handler, async ({ data }) => {
	try {
		const { startVideoGeneration } = await import("./ssr.mjs").then((n) => n.i).then((n) => n.t);
		let cleanBase64 = data.image;
		let mimeType = "image/png";
		if (cleanBase64.startsWith("data:")) {
			const parts = cleanBase64.split(",");
			const header = parts[0];
			cleanBase64 = parts[1] || "";
			const m = header?.match(/data:(.*?);/);
			if (m && m[1]) mimeType = m[1];
		}
		const promptWithSpeech = data.speechText ? `${data.prompt || "Talking character portrait animation"}. Spoken dialogue in natural voice: "${data.speechText}". Lip-sync aligned speaking animation.` : data.prompt || "Cinematic character portrait animation";
		const startRes = await startVideoGeneration({
			imageBase64: cleanBase64,
			mimeType,
			prompt: promptWithSpeech,
			durationSeconds: data.duration || 5,
			aspectRatio: data.aspectRatio || "1:1"
		});
		if (!startRes.ok || !startRes.operationName) return {
			ok: false,
			error: startRes.message || startRes.error || "Failed to start video generation"
		};
		return {
			ok: true,
			id: startRes.operationName
		};
	} catch (err) {
		return {
			ok: false,
			error: err?.message || String(err)
		};
	}
});
var checkBackupVideo_createServerFn_handler = createServerRpc({
	id: "c09614e9b214fcebbd7027a60e8bd29c88a34fbb22929925f36bf0c2f7364f63",
	name: "checkBackupVideo",
	filename: "src/lib/backup-video.functions.ts"
}, (opts) => checkBackupVideo.__executeServer(opts));
var checkBackupVideo = createServerFn({ method: "POST" }).validator((data) => data).handler(checkBackupVideo_createServerFn_handler, async ({ data }) => {
	try {
		const { checkVideoStatus, getWanVideoBuffer } = await import("./ssr.mjs").then((n) => n.i).then((n) => n.t);
		const status = await checkVideoStatus(data.id);
		if (status.error) return {
			status: "failed",
			error: status.error
		};
		if (status.done && status.videoUri) {
			const buf = getWanVideoBuffer(data.id);
			if (buf) return {
				status: "completed",
				videoUrl: `data:video/mp4;base64,${buf.toString("base64")}`
			};
			return {
				status: "completed",
				videoUrl: status.videoUri
			};
		}
		return { status: "processing" };
	} catch (err) {
		return {
			status: "failed",
			error: err?.message || String(err)
		};
	}
});
//#endregion
export { checkBackupVideo_createServerFn_handler, startBackupVideo_createServerFn_handler };
