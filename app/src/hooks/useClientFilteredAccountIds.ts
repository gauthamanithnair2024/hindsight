import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSelectedClientTag } from "@/contexts/SelectedClientTagContext";

/**
 * Returns account IDs filtered by selected client tag.
 * - When no client selected: returns null (meaning "all accounts" - caller uses full query).
 * - When client selected: returns account IDs that have that tag via account_tags.
 */
export function useClientFilteredAccountIds(): {
  filteredAccountIds: string[] | null;
  isLoading: boolean;
} {
  const { user } = useAuth();
  const { selectedClientTagId } = useSelectedClientTag();

  const { data: accountIds = null, isLoading } = useQuery({
    queryKey: ["client-filtered-account-ids", user?.id, selectedClientTagId],
    queryFn: async (): Promise<string[] | null> => {
      if (!user?.id || !selectedClientTagId) return null;

      const { data, error } = await supabase
        .from("account_tags")
        .select("account_id")
        .eq("tag_id", selectedClientTagId);

      if (error) throw error;

      // Only return accounts owned by this user (via social_accounts.client_id = user.id)
      const ids = (data || []).map((r) => r.account_id);
      if (ids.length === 0) return [];

      const { data: owned, error: accountsError } = await supabase
        .from("social_accounts")
        .select("id")
        .in("id", ids)
        .eq("client_id", user.id);

      if (accountsError) throw accountsError;
      return (owned || []).map((r) => r.id);
    },
    enabled: !!user?.id && !!selectedClientTagId,
  });

  return {
    filteredAccountIds: selectedClientTagId ? (accountIds ?? []) : null,
    isLoading: !!selectedClientTagId && isLoading,
  };
}
