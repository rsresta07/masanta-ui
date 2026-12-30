import { useQueryClient } from "@tanstack/react-query";

/** Everything that shows money; they all follow from entries. */
export function useRefreshMoney() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ["budget-workspace", "transactions", "titles", "recurring", "insights", "allowances", "savings", "networth", "loans", "categories", "tags", "workbook-bucket-categories"].map(
        (key) => queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
}
