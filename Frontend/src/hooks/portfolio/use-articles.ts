import { api } from "#shared";
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchAndParse } from "./_fetch-helper";
import type { Article } from "#shared/schema";
import { QUERY_KEYS } from "#src/lib/query-keys";
import { usePersona } from "../use-persona";

export function useArticles(status?: string) {
  const { isDevMode } = usePersona();

  return useQuery({
    queryKey: [...QUERY_KEYS.articles.list(status), isDevMode],
    queryFn: async () => {
      const articles: Article[] = await fetchAndParse(
        api.articles.list.path + (status ? `?status=${status}` : "") + (isDevMode ? `${status ? "&" : "?"}secret=revealed` : ""),
        api.articles.list.responses[200],
        "Failed to fetch articles"
      );
      return articles;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

export function useInfiniteArticles(status?: string, pageSize: number = 50) {
  const { isDevMode } = usePersona();

  return useInfiniteQuery({
    queryKey: [...QUERY_KEYS.articles.list(status), "infinite", pageSize, isDevMode],
    initialPageParam: 0,
    queryFn: async ({ pageParam = 0 }) => {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      params.set("limit", String(pageSize));
      params.set("offset", String(pageParam));
      if (isDevMode) params.set("secret", "revealed");

      return (await fetchAndParse(
        `${api.articles.list.path}?${params.toString()}`,
        api.articles.list.responses[200],
        "Failed to fetch articles"
      )) as Article[];
    },
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < pageSize) return undefined;
      return allPages.reduce((sum, page) => sum + page.length, 0);
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useArticle(slug: string) {
  return useQuery({
    queryKey: QUERY_KEYS.articles.detail(slug),
    queryFn: () =>
      fetchAndParse(
        api.articles.get.path.replace(":slug", slug),
        api.articles.get.responses[200],
        "Failed to fetch article"
      ),
    enabled: !!slug,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

export function useArticleSearch(query: string) {
  return useQuery<Article[]>({
    queryKey: QUERY_KEYS.articles.search(query),
    queryFn: async () => {
      const { apiFetch } = await import("#src/lib/api-helpers");
      return await apiFetch(`/api/v1/articles/search?q=${encodeURIComponent(query)}`);
    },
    enabled: query.trim().length >= 2,
    placeholderData: (prev) => prev,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}
export function useArticleReactions(slug: string) {
  return useQuery({
    queryKey: QUERY_KEYS.articles.reactions(slug),
    queryFn: async () => {
      const article = await fetchAndParse(
        api.articles.get.path.replace(":slug", slug),
        api.articles.get.responses[200],
        "Failed to fetch reactions"
      );
      return (article as Article).reactions;
    },
    enabled: !!slug,
    staleTime: 1000 * 60, // 1 minute
  });
}

export function useReactToArticle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, emoji }: { id: number; emoji: string }) => {
      const { apiFetch } = await import("#src/lib/api-helpers");
      return await apiFetch(`/api/v1/articles/${id}/react`, {
        method: "POST",
        body: JSON.stringify({ emoji }),
      });
    },
    onSuccess: () => {
      // Invalidate both reactions and the main article query
      queryClient.invalidateQueries({ queryKey: ["adminArticles"] });
    },
  });
}
