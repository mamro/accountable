import { useQuery } from "@tanstack/react-query";
import type { SearchResults } from "../lib/search";
import { api } from "./client";

/** Each text has its own query, so an answer for text that has since changed is never shown. */
export const useSearch = (text: string) =>
  useQuery({
    queryKey: ["search", text],
    queryFn: () => api.get<SearchResults>(`/search?q=${encodeURIComponent(text)}`),
    enabled: text !== "",
    retry: false,
    staleTime: 0,
  });
