import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { api } from "#shared";
import { toast } from "#src/hooks/use-toast";
import { QUERY_KEYS } from "#src/lib/query-keys";
import type { Subscriber } from "#shared/schema";

export function useSubscribe() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { email: string; source?: string }) => {
      const { apiFetch } = await import("#src/lib/api-helpers");
      return await apiFetch(api.subscribers.subscribe.path, {
        method: api.subscribers.subscribe.method,
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      toast({ title: "Thanks for subscribing!" });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.subscribers.all });
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: error.message });
    },
  });
}

export function useUnsubscribe() {
  return useMutation({
    mutationFn: async (data: { email: string; token: string }) => {
      const { apiFetch } = await import("#src/lib/api-helpers");
      return await apiFetch(api.subscribers.unsubscribe.path, {
        method: api.subscribers.unsubscribe.method,
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      toast({ title: "Successfully unsubscribed" });
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: error.message });
    },
  });
}

export function useAdminSubscribers() {
  return useQuery({
    queryKey: QUERY_KEYS.subscribers.all,
    queryFn: async () => {
      const { apiFetch } = await import("#src/lib/api-helpers");
      return await apiFetch("/api/v1/subscribers") as Subscriber[];
    },
  });
}
