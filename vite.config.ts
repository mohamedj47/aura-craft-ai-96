
// @lovable.dev/vite-tanstack-config already includes the required Vite plugins.
// Do not add duplicate TanStack, React, Tailwind, or path plugins manually.

import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { createLogger } from "vite";

interface WarningObject {
  code?: string;
  message?: string;
}

const shouldIgnoreWarning = (warning: unknown): boolean => {
  if (!warning) return false;

  if (typeof warning === "string") {
    return (
      warning.includes("MODULE_LEVEL_DIRECTIVE") ||
      warning.includes("use client") ||
      warning.includes("may not be preserved")
    );
  }

  const w = warning as WarningObject;

  if (w.code === "MODULE_LEVEL_DIRECTIVE" || w.code === "SOURCEMAP_ERROR") {
    return true;
  }

  const msg = w.message || "";

  return (
    msg.includes("MODULE_LEVEL_DIRECTIVE") ||
    msg.includes("use client") ||
    msg.includes("may not be preserved")
  );
};

const onwarn = (
  warning: unknown,
  defaultHandler: (warning: unknown) => void,
) => {
  if (shouldIgnoreWarning(warning)) return;
  defaultHandler(warning);
};

const onLog = (
  level: string,
  log: unknown,
  defaultHandler: (level: string, log: unknown) => void,
) => {
  if (shouldIgnoreWarning(log)) return;
  defaultHandler(level, log);
};

const bundlerOptions: Record<string, unknown> = {
  onwarn,
  onLog,
};

const customLogger = (() => {
  const logger = createLogger();
  const origWarn = logger.warn.bind(logger);

  logger.warn = (msg, options) => {
    if (shouldIgnoreWarning(msg)) return;
    origWarn(msg, options);
  };

  return logger;
})();

export default defineConfig({
  // Enable Lovable's Nitro integration instead of disabling it.
  // The Lovable configuration supplies the Cloudflare default target.
  nitro: true,

  tanstackStart: {
    client: { entry: "client" },
    server: { entry: "server" },
  },

  vite: {
    customLogger,

    ssr: {
      noExternal: ["tslib"],
    },

    build: {
      rollupOptions: bundlerOptions,
      rolldownOptions: bundlerOptions,
    },

    environments: {
      client: {
        build: {
          rollupOptions: bundlerOptions,
          rolldownOptions: bundlerOptions,
        },
      },

      ssr: {
        build: {
          rollupOptions: bundlerOptions,
          rolldownOptions: bundlerOptions,
        },
      },
    },
  },
});
