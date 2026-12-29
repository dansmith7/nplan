import { useQuery } from "@tanstack/react-query";
import { requireSupabase } from "@/lib/supabase";
import { useSupabaseSession } from "@/hooks/use-supabase-session";
import type { PlannerDailyCard } from "@/hooks/use-planner-daily-card";

export function usePlannerDailyCards(from: string, to?: string) {
  const { isConfigured, session } = useSupabaseSession();
  return useQuery({
    queryKey: ["planner", "daily-cards", session?.user.id, from, to],
    enabled: isConfigured && Boolean(session?.user.id),
    staleTime: 30_000,
    queryFn: async () => {
      const query = requireSupabase()
        .from("daily_cards")
        .select(
          "id, day, workout_type, workout_minutes, had_workout, activity_note, had_sex, alcohol_units, cigarettes, ate_junk_food, weight_kg, note"
        )
        .gte("day", from);
      if (to) query.lte("day", to);
      const { data, error } = await query.order("day", { ascending: true })
        .returns<PlannerDailyCard[]>();
      if (error) throw error;
      return data;
    },
  });
}
