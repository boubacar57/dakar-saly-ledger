import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { fetchMe } from "@/lib/acc-data";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    try {
      // Validate the session and prime the same profile/roles query used by every admin page.
      await context.queryClient.ensureQueryData({ queryKey: ["me"], queryFn: fetchMe, staleTime: 60_000 });
    } catch (error) {
      if (error instanceof Error && error.message === "Non connecté") throw redirect({ to: "/auth" });
      throw error;
    }
  },
  component: () => <Outlet />,
});
