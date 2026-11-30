import { createFileRoute } from "@tanstack/react-router";
import UnifiedControlStudio from "@/components/UnifiedControlStudio";

export const Route = createFileRoute("/control-studio")({
  head: () => ({
    meta: [
      { title: "AuraCraft Control Hub — Cosmic Charcoal Studio" },
      {
        name: "description",
        content:
          "Manage camera optics, lighting presets, structured prompt records, and execution activity in AuraCraft Control Hub.",
      },
      { property: "og:title", content: "AuraCraft Control Hub — Cosmic Charcoal Studio" },
      {
        property: "og:description",
        content:
          "Interactive control dashboard and prompt refinement workspace synced to local storage.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ControlStudioPage,
});

function ControlStudioPage() {
  return <UnifiedControlStudio />;
}
