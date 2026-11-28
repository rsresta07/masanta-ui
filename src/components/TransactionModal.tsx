"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Plus } from "lucide-react";

const QUICK_DESCRIPTIONS = [
  "Groceries",
  "Lunch",
  "Coffee",
  "Fuel",
  "Internet",
  "Rent",
];

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    description: string;
    amount: number;
    date: string;
  }) => Promise<void>;
}

export function TransactionModal({
  isOpen,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const handleClose = () => {
    setError("");
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = description.trim();
    const parsedAmount = parseFloat(amount);

    if (!trimmed) {
      setError("Description is required.");
      return;
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }

    const effectiveDate = date || new Date().toISOString().split("T")[0];
    setError("");
    setIsSubmitting(true);
    try {
      await onSubmit({
        description: trimmed,
        amount: parsedAmount,
        date: effectiveDate,
      });
      setDescription("");
      setAmount("");
      setDate("");
      onClose();
    } catch {
      setError("Could not save transaction. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center lg:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/30 backdrop-blur-xs"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-tx-title"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.18 }}
            className="relative w-full lg:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-xl lg:rounded-xl bg-popover text-popover-foreground border-t lg:border border-border shadow-lg p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pb-6"
          >
            <div className="lg:hidden h-1 w-9 rounded-full bg-muted-foreground/30 mx-auto mb-4" />

            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 id="add-tx-title" className="text-lg font-bold text-balance">
                  Add Transaction
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Automatically categorized by NLP on save.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close"
                className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="tx-desc"
                  className="block text-xs text-muted-foreground mb-1"
                >
                  Description
                </label>
                <input
                  id="tx-desc"
                  type="text"
                  autoFocus
                  required
                  placeholder="e.g. Groceries at Bhatbhateni"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {QUICK_DESCRIPTIONS.map((label) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setDescription(label)}
                      className="px-2.5 py-1 rounded-sm bg-secondary text-secondary-foreground text-xs font-medium hover:opacity-80 transition cursor-pointer"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="tx-amount"
                    className="block text-xs text-muted-foreground mb-1"
                  >
                    Amount (NPR)
                  </label>
                  <input
                    id="tx-amount"
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    placeholder="1500.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="tx-date"
                      className="text-xs text-muted-foreground"
                    >
                      Date
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDate(new Date().toISOString().split("T")[0])
                      }
                      className="text-xs font-medium text-primary hover:opacity-80 cursor-pointer"
                    >
                      Today
                    </button>
                  </div>
                  <input
                    id="tx-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              {error && <p className="text-xs text-destructive">{error}</p>}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClose}
                  className="h-11 lg:h-10 px-4 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 h-11 lg:h-10 flex items-center justify-center gap-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 active:scale-[0.99] transition cursor-pointer disabled:opacity-50"
                >
                  <Plus className="size-4" />
                  <span>{isSubmitting ? "Saving..." : "Save Transaction"}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
