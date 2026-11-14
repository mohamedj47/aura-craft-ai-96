// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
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

const onwarn = (warning: unknown, defaultHandler: (warning: unknown) => void) => {
  if (shouldIgnoreWarning(warning)) {
    return;
  }
  defaultHandler(warning);
};

const onLog = (
  level: string,
  log: unknown,
  defaultHandler: (level: string, log: unknown) => void,
) => {
  if (shouldIgnoreWarning(log)) {
    return;
  }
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
    if (shouldIgnoreWarning(msg)) {
      return;
    }
    origWarn(msg, options);
  };
  return logger;
})();

export default defineConfig({
  nitro: {
    preset: process.env.VERCEL ? "vercel" : undefined,
    node: true,
    minify: true,
    inlineDynamicImports: true,
    vercel: {
      functions: {
        includeFiles: "node_modules/**",
      },
    },
    esbuild: {
      options: {
        target: "esnext",
      },
    },
    externals: {
      inline: ["tslib"],
    },
    rollupConfig: {
      output: {
        inlineDynamicImports: true,
      },
    },
    rolldownConfig: {
      output: {
        codeSplitting: false,
        inlineDynamicImports: true,
      },
    },
  },
  tanstackStart: {
    // Explicit client and server entries in src/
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
