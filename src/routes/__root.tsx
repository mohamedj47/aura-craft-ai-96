import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "AuraCraft.ai – Ultimate AI Image Generation & Creative Studio" },
      {
        name: "description",
        content:
          "AuraCraft.ai is an advanced AI creative studio offering state-of-the-art image generation, precise face transfer, 360 character turnarounds, and cinematic storyboarding with uncompromised photographic realism.",
      },
      {
        name: "keywords",
        content:
          "AI image generator, face transfer, AI art studio, text to image, AI video production, AuraCraft, generative AI, neural rendering, cinematic storyboarding",
      },
      { name: "author", content: "AuraCraft AI" },
      {
        name: "robots",
        content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      },
      {
        property: "og:title",
        content: "AuraCraft.ai – Ultimate AI Image Generation & Creative Studio",
      },
      {
        property: "og:description",
        content:
          "Create hyper-realistic AI images, perform precise face swaps, and direct cinematic video stories with AuraCraft.ai.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "AuraCraft.ai" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content: "AuraCraft.ai – Ultimate AI Image Generation & Creative Studio",
      },
      {
        name: "twitter:description",
        content:
          "Create hyper-realistic AI images, perform precise face swaps, and direct cinematic video stories with AuraCraft.ai.",
      },
    ],
    links: [
      {
        rel: "preconnect",
        href: "https://fonts.googleapis.com",
      },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "canonical", href: "https://auracraft.ai" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const schemaJson = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "AuraCraft.ai",
    applicationCategory: "DesignApplication",
    operatingSystem: "All",
    browser: "Requires JavaScript. Supports all modern web browsers.",
    description:
      "Advanced AI creative studio offering state-of-the-art image generation, precise face transfer, 360 character turnarounds, and cinematic storyboarding with uncompromised photographic realism.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    creator: {
      "@type": "Organization",
      name: "AuraCraft AI",
    },
  });

  return (
    <html lang="en">
      <head>
        <HeadContent />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schemaJson }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

import PremiumStudioShell from "../components/PremiumStudioShell";
import { Toaster } from "@/components/ui/sonner";

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <PremiumStudioShell>
        <Outlet />
      </PremiumStudioShell>
      <Toaster position="bottom-right" richColors />
    </QueryClientProvider>
  );
}
