import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SOMUST Admin" },
      { name: "description", content: "Espace administrateur SOMUST et SO ICY." },
      { property: "og:title", content: "SOMUST Admin" },
      { property: "og:description", content: "Espace administrateur SOMUST et SO ICY." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/admin" });
  },
});
