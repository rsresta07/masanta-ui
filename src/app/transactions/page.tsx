"use client";

import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, UploadCloud, Trash2, Search } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { TransactionModal } from "../../components/TransactionModal";
import { UploadModal } from "../../components/UploadModal";
import {
  addSingleTransaction,
  deleteTransaction,
  getTransactions,
  importWorkbookToDB,
  importXlsxFile,
  uploadStatement,
  type Transaction,
} from "../../api";
import { formatNPR } from "../../lib/format";

export default function TransactionsPage() {
  const queryClient = useQueryClient();
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");

  const {
    data: transactions = [],
    isLoading,
    refetch,
  } = useQuery<Transaction[]>({
    queryKey: ["transactions"],
    queryFn: getTransactions,
    retry: false,
  });

  const categories = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((tx) => set.add(tx.category_name));
    return ["ALL", ...Array.from(set).sort()];
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      const matchesCat =
        selectedCategory === "ALL" || tx.category_name === selectedCategory;
      const matchesQuery =
        !q ||
        tx.description.toLowerCase().includes(q) ||
        tx.category_name.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [transactions, search, selectedCategory]);

  const { totalExpenses, topCategory } = useMemo(() => {
    let total = 0;
    const categoryTotals: Record<string, number> = {};

    filtered.forEach((tx) => {
      total += tx.amount;
      categoryTotals[tx.category_name] =
        (categoryTotals[tx.category_name] || 0) + tx.amount;
    });

    const entries = Object.entries(categoryTotals);
    const top =
      entries.length > 0
        ? entries.reduce((prev, cur) => (cur[1] > prev[1] ? cur : prev))[0]
        : "None";

    return { totalExpenses: total, topCategory: top };
  }, [filtered]);

  const handleManualSubmit = async (data: {
    description: string;
    amount: number;
    date: string;
  }) => {
    await addSingleTransaction(data);
    await refetch();
  };

  const handleFileUpload = async (file: File) => {
    if (file.name.toLowerCase().endsWith(".xlsx")) {
      await Promise.all([importXlsxFile(file), importWorkbookToDB(file)]);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["xlsx-prediction"] }),
        queryClient.invalidateQueries({ queryKey: ["budget-workspace"] }),
      ]);
    } else {
      await uploadStatement(file);
    }
    await refetch();
  };

  const handleDelete = async (id: string) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Delete this transaction?")
    ) {
      return;
    }
    await deleteTransaction(id);
    await refetch();
  };

  const actions = (
    <>
      <button
        type="button"
        onClick={() => setIsUploadOpen(true)}
        className="flex items-center gap-2 h-11 lg:h-9 px-3.5 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
      >
        <UploadCloud className="size-4" />
        <span>Import CSV / XLSX</span>
      </button>
      <button
        type="button"
        onClick={() => setIsManualOpen(true)}
        className="flex items-center gap-2 h-11 lg:h-9 px-3.5 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
      >
        <Plus className="size-4" />
        <span>Add Transaction</span>
      </button>
    </>
  );

  return (
    <AppShell
      title="Transactions"
      subtitle="Categorized bank statements and manual entries"
      actions={actions}
    >
      <div className="space-y-8">
        {/* Inline Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-3 gap-6 pb-6 border-b border-border">
          <div>
            <p className="text-xs text-muted-foreground">Total Expenses</p>
            <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
              {formatNPR(totalExpenses)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Top Category</p>
            <p className="text-xl lg:text-2xl font-bold text-primary mt-1 truncate">
              {topCategory}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Transactions</p>
            <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
              {filtered.length}
            </p>
          </div>
        </section>

        {/* Filter Controls */}
        <section className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search description or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 lg:h-9 pl-9 pr-3 rounded-md bg-background border border-input text-base lg:text-sm"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm text-foreground"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "ALL" ? "All Categories" : cat}
              </option>
            ))}
          </select>
        </section>

        {/* Full Transaction List */}
        {isLoading ? (
          <div className="h-64 rounded-md bg-muted animate-pulse" />
        ) : (
          <section className="space-y-3">
            <h2 className="text-base font-bold text-foreground">
              Entries ({filtered.length})
            </h2>

            {filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6">
                No matching transactions found.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {filtered.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between min-h-14 py-3 gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground capitalize truncate">
                        {tx.description.toLowerCase()}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {tx.category_name} • {tx.date}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-mono tabular-nums font-bold text-foreground">
                        {formatNPR(tx.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(tx.id)}
                        aria-label={`Delete ${tx.description}`}
                        className="flex items-center justify-center min-h-11 min-w-11 lg:min-h-8 lg:min-w-8 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUpload={handleFileUpload}
      />
      <TransactionModal
        isOpen={isManualOpen}
        onClose={() => setIsManualOpen(false)}
        onSubmit={handleManualSubmit}
      />
    </AppShell>
  );
}
