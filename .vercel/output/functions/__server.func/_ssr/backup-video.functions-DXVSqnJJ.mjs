import { a as TSS_SERVER_FUNCTION, i as createServerFn, o as getServerFnById } from "./server-DJGyXNBW.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/backup-video.functions-DXVSqnJJ.js
var createSsrRpc = (functionId) => {
	const url = "/_serverFn/" + functionId;
	const serverFnMeta = { id: functionId };
	const fn = async (...args) => {
		return (await getServerFnById(functionId, { origin: "server" }))(...args);
	};
	return Object.assign(fn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
var startBackupVideo = createServerFn({ method: "POST" }).validator((data) => data).handler(createSsrRpc("8afd95a32e11b167ca8a1462cca5b42fe4d7348370428942da45d53ba7ec5d96"));
var checkBackupVideo = createServerFn({ method: "POST" }).validator((data) => data).handler(createSsrRpc("c09614e9b214fcebbd7027a60e8bd29c88a34fbb22929925f36bf0c2f7364f63"));
//#endregion
export { startBackupVideo as n, checkBackupVideo as t };
