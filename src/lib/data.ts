// Lecture et écriture des données du vendeur connecté (la sécurité est appliquée côté base).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import { ACTIVE_STATUSES, dayRange, localDay } from "@/lib/domain";

export type Order = Tables<"orders">;
export type Relay = Tables<"relays">;
export type Product = Tables<"products">;
export type Settlement = Tables<"settlements">;
export type SellerSettings = Tables<"seller_settings">;

export function useRelays() {
  return useQuery({
    queryKey: ["relays"],
    queryFn: async () => {
      const { data, error } = await supabase.from("relays").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function useProducts() {
  return useQuery({
    queryKey: ["products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("seller_settings").select("*").maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useOrdersList(status: string | null) {
  return useQuery({
    queryKey: ["orders", "list", status],
    queryFn: async () => {
      let query = supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(200);
      if (status !== null) query = query.eq("status", status);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

/** Nombre de commandes par statut, calculé dans la base sur toutes les commandes du vendeur. */
export function useStatusCounts() {
  return useQuery({
    queryKey: ["orders", "counts"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("order_status_counts");
      if (error) throw error;
      const counts: Record<string, number> = {};
      let total = 0;
      for (const row of data) {
        counts[row.status] = Number(row.total);
        total += Number(row.total);
      }
      return { counts, total };
    },
  });
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: ["orders", "one", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Commandes créées ou livrées depuis `startIso`, plus toutes celles encore en cours. */
export function useDashboardOrders(startIso: string) {
  return useQuery({
    queryKey: ["orders", "dashboard", startIso],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .or(
          `created_at.gte."${startIso}",delivered_at.gte."${startIso}",status.in.(${ACTIVE_STATUSES.join(",")})`,
        )
        .order("created_at", { ascending: false })
        .order("id")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
}

/** Commandes livrées pendant la journée donnée, plus celles encore chez un livreur ou point relais. */
export function useDayOrders(startIso: string, endIso: string) {
  return useQuery({
    queryKey: ["orders", "day", startIso],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .or(
          `and(delivered_at.gte."${startIso}",delivered_at.lt."${endIso}"),status.eq.en_transit`,
        )
        .order("created_at", { ascending: false })
        .order("id")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
}

export function useSettlements(day: string) {
  return useQuery({
    queryKey: ["settlements", day],
    queryFn: async () => {
      const { data, error } = await supabase.from("settlements").select("*").eq("day", day);
      if (error) throw error;
      return data;
    },
  });
}

function useWrite<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useCreateOrder() {
  return useWrite(async (input: TablesInsert<"orders">) => {
    const { data, error } = await supabase.from("orders").insert(input).select("id").single();
    if (error) throw error;
    return data.id;
  });
}

export function useUpdateOrder() {
  return useWrite(async (input: { id: string; patch: TablesUpdate<"orders"> }) => {
    const { error } = await supabase.from("orders").update(input.patch).eq("id", input.id);
    if (error) throw error;
  });
}

export function useSaveRelay() {
  return useWrite(async (input: TablesInsert<"relays">) => {
    const { error } = await supabase.from("relays").insert(input);
    if (error) throw error;
  });
}

export function useDeleteRelay() {
  return useWrite(async (id: string) => {
    const { error } = await supabase.from("relays").delete().eq("id", id);
    if (error) throw error;
  });
}

export function useSaveProduct() {
  return useWrite(async (input: TablesInsert<"products">) => {
    const { error } = await supabase.from("products").insert(input);
    if (error) throw error;
  });
}

export function useUpdateProduct() {
  return useWrite(async (input: { id: string; patch: TablesUpdate<"products"> }) => {
    const { error } = await supabase.from("products").update(input.patch).eq("id", input.id);
    if (error) throw error;
  });
}

export function useDeleteProduct() {
  return useWrite(async (id: string) => {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) throw error;
  });
}

export function useSaveSettings() {
  return useWrite(async (input: { user_id: string; shop_name: string; dial_code: string; phone: string }) => {
    const { error } = await supabase
      .from("seller_settings")
      .upsert({ ...input, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) throw error;
  });
}

export function useSaveSettlement() {
  return useWrite(async (input: { relay_id: string; day: string; amount_received: number }) => {
    const { error } = await supabase
      .from("settlements")
      .upsert(input, { onConflict: "relay_id,day" });
    if (error) throw error;
  });
}

/** Ventes créées depuis le début de la journée locale donnée. */
export function useDaySales(day: string) {
  return useQuery({
    queryKey: ["orders", "day-sales", day],
    queryFn: async () => {
      const { start } = dayRange(day);
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .gte("created_at", start)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
}

/** Toutes les dettes non réglées (ventes à crédit en attente de paiement). */
export function useDebts() {
  return useQuery({
    queryKey: ["orders", "debts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("payment_method", "credit")
        .eq("credit_settled", false)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
}

/** Marque une dette comme réglée : l'argent est entré dans la caisse. */
export function useSettleDebt() {
  return useWrite(async (id: string) => {
    const { error } = await supabase
      .from("orders")
      .update({ credit_settled: true, amount_collected: null })
      .eq("id", id);
    if (error) throw error;
  });
}

/** Jour local courant, partagé entre les écrans. */
export function today(): string {
  return localDay(new Date());
}
