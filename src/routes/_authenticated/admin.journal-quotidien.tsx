import { createFileRoute } from "@tanstack/react-router";
import { JournalPage } from "@/components/acc/journal-page";

export const Route = createFileRoute("/_authenticated/admin/journal-quotidien")({
  component: JournalPage,
});
