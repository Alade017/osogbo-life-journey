import { useQuery } from "@tanstack/react-query";
import { readWorldClock } from "@/lib/simulation-service";

export function useWorldClock() {
  return useQuery({
    queryKey: ["worldClock"],
    queryFn: readWorldClock,
    refetchInterval: 15_000,
    staleTime: 10_000,
    retry: false,
  });
}

/**
 * Real Africa/Lagos time for venue hours, shutters and other opening checks. Falls back to noon
 * until the server clock loads, so venues are not shown as closed by a failed request.
 */
export function useTradingClock() {
  const clock = useWorldClock();
  return {
    hour: clock.data?.hour ?? 12,
    minute: clock.data?.minute ?? 0,
    loaded: clock.isSuccess,
  };
}
