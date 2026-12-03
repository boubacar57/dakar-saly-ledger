import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { errorMessage, type Entry } from "@/lib/acc-data";

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["entries"] });
    qc.invalidateQueries({ queryKey: ["accounts"] });
  };
}

export function ReverseButton({ entry, reversedIds }: { entry: Entry; reversedIds: Set<string> }) {
  const invalidate = useInvalidateAll();
  const m = useMutation({
    mutationFn: async (reason: string) => {
      const { error } = await supabase.rpc("reverse_entry", { p_entry: entry.id, p_reason: reason });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Écriture d'annulation créée");
      invalidate();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (entry.reverses_id) return <span className="text-xs text-muted-foreground">Annulation</span>;
  if (reversedIds.has(entry.id)) return <span className="text-xs text-destructive">Annulée</span>;
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={m.isPending}
      onClick={() => {
        const reason = window.prompt("Motif de l'annulation (commande annulée, remboursement, erreur…)");
        if (reason) m.mutate(reason);
      }}
    >
      Annuler
    </Button>
  );
}

export function reversedSet(entries: Entry[]): Set<string> {
  return new Set(entries.map((e) => e.reverses_id).filter((x): x is string => !!x));
}
