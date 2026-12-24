"use client";

import { Card } from "../../components/Card";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "../../components/AppShell";
import { CashewImport } from "../../components/CashewImport";
import { UploadModal } from "../../components/UploadModal";
import { importWorkbookToDB, uploadStatement, type ImportMapping } from "../../api";

export default function ImportPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");

  const upload = async (file: File, mapping?: ImportMapping) => {
    setMessage("");
    if (file.name.toLowerCase().endsWith(".csv")) {
      const res = await uploadStatement(file, mapping);
      await queryClient.invalidateQueries();
      return res;
    }
    const res = await importWorkbookToDB(file);
    setMessage(`Imported ${res.months_imported ?? 0} months and ${res.plans_imported ?? 0} savings goals.`);
    await queryClient.invalidateQueries();
  };

  return (
    <AppShell title="Import data" subtitle="Bring what you already track">
      <div className="max-w-xl space-y-4">
        <Card className="space-y-4">
          <h2 className="text-base font-bold">From Cashew</h2>
          <CashewImport />
        </Card>
        <Card className="space-y-3">
          <h2 className="text-base font-bold">From a bank or Excel</h2>
          <p className="text-sm text-muted-foreground">
            The budget workbook (.xlsx) adds whole months, so it feeds the forecast. A bank statement (.csv) is only listed under
            Transactions; it does not change your months or the forecast.
          </p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="h-11 lg:h-9 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
          >
            Choose a CSV or Excel file
          </button>
          {message && (
            <p role="status" className="text-sm text-primary">
              {message}
            </p>
          )}
        </Card>
      </div>
      <UploadModal isOpen={open} onClose={() => setOpen(false)} onUpload={upload} />
    </AppShell>
  );
}
