import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { applyMove } from "../lib/pipeline";
import { todayISO } from "../lib/dates";
import type { DeletePreview } from "../lib/text";
import { api } from "./client";
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DealDetail,
  Meta,
  Organization,
  OrganizationDetail,
} from "./types";

export const useMeta = () =>
  useQuery({ queryKey: ["meta"], queryFn: () => api.get<Meta>("/meta"), staleTime: Infinity });

export const useOrganizations = () =>
  useQuery({
    queryKey: ["organizations"],
    queryFn: () => api.get<Organization[]>("/organizations"),
  });
export const useOrganization = (id: number) =>
  useQuery({
    queryKey: ["organization", id],
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
    retry: false,
  });
export const useContacts = () =>
  useQuery({ queryKey: ["contacts"], queryFn: () => api.get<Contact[]>("/contacts") });
export const useContact = (id: number) =>
  useQuery({
    queryKey: ["contact", id],
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
    retry: false,
  });
export const useDeals = () =>
  useQuery({ queryKey: ["deals"], queryFn: () => api.get<Deal[]>("/deals") });
export const useDeal = (id: number) =>
  useQuery({
    queryKey: ["deal", id],
    queryFn: () => api.get<DealDetail>(`/deals/${id}`),
    retry: false,
  });
export const useDashboard = () =>
  useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/dashboard") });

export type Resource = "organizations" | "contacts" | "deals";

export function useDeletePreview(resource: Resource, id: number) {
  return useQuery({
    queryKey: ["delete-preview", resource, id],
    queryFn: () => api.get<DeletePreview>(`/${resource}/${id}/delete-preview`),
    gcTime: 0,
    staleTime: 0,
  });
}

/** Every change can touch lists, details and the dashboard, so all of them are refreshed. */
function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function useSave<T = unknown>(resource: Resource | "activities") {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: Record<string, unknown> }) =>
      id === undefined
        ? api.post<T>(`/${resource}`, body)
        : api.patch<T>(`/${resource}/${id}`, body),
    onSuccess: refresh,
  });
}

export function useRemove(resource: Resource | "activities") {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/${resource}/${id}`),
    onSuccess: refresh,
  });
}

export function useToggleDone() {
  const refresh = useRefresh();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api.patch<Activity>(`/activities/${id}`, { done }),
    onMutate: async ({ id, done }) => {
      await qc.cancelQueries({ queryKey: ["dashboard"] });
      const previous = qc.getQueryData<Dashboard>(["dashboard"]);
      if (previous && done) {
        qc.setQueryData<Dashboard>(["dashboard"], {
          ...previous,
          follow_ups: previous.follow_ups.filter((f) => f.id !== id),
        });
      }
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(["dashboard"], ctx.previous);
    },
    onSettled: refresh,
  });
}

/** Drag and drop: the board updates at once, then the server is told. A failure puts the card back. */
export function useMoveDeal(onError: (message: string) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, stage, index }: { id: number; stage: string; index: number }) =>
      api.post<Deal[]>(`/deals/${id}/move`, { stage, index }),
    onMutate: async ({ id, stage, index }) => {
      await qc.cancelQueries({ queryKey: ["deals"] });
      const previous = qc.getQueryData<Deal[]>(["deals"]);
      const meta = qc.getQueryData<Meta>(["meta"]);
      if (previous && meta) {
        qc.setQueryData<Deal[]>(
          ["deals"],
          applyMove(previous, id, stage, index, meta.stages, todayISO()),
        );
      }
      return { previous };
    },
    onError: (error, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(["deals"], ctx.previous);
      onError(error instanceof Error ? error.message : "The deal could not be moved.");
    },
    onSettled: () => qc.invalidateQueries(),
  });
}
