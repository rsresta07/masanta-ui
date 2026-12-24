"use client";

import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, FileText } from "lucide-react";
import { twMerge } from "tailwind-merge";
import {
  errorMessage,
  previewStatement,
  type ImportMapping,
  type ImportPreview,
  type ImportResult,
} from "../api";
import { Sheet } from "./Sheet";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (
    file: File,
    mapping?: ImportMapping,
  ) => Promise<ImportResult | void> | ImportResult | void;
}

const selectClass =
  "w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm";

export function UploadModal({ isOpen, onClose, onUpload }: UploadModalProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [mapping, setMapping] = useState<ImportMapping | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const reset = () => {
    setFile(null);
    setPreview(null);
    setMapping(null);
    setResult(null);
    setError("");
  };
  const close = () => {
    reset();
    onClose();
  };

  const run = async (f: File, m?: ImportMapping) => {
    setIsUploading(true);
    setError("");
    try {
      const res = await onUpload(f, m);
      if (res) {
        setResult(res);
      } else {
        close();
      }
    } catch (e) {
      setError(errorMessage(e, "Could not import the file."));
    } finally {
      setIsUploading(false);
    }
  };

  const onDrop = async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    const f = acceptedFiles[0];
    setError("");
    if (!f.name.toLowerCase().endsWith(".csv")) {
      await run(f);
      return;
    }
    setIsUploading(true);
    try {
      const p = await previewStatement(f);
      setFile(f);
      setPreview(p);
      setMapping(p.mapping);
    } catch (e) {
      setError(errorMessage(e, "Could not read the file."));
    } finally {
      setIsUploading(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "text/csv": [".csv"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [
        ".xlsx",
      ],
    },
    maxFiles: 1,
  });

  const columns = preview?.headers ?? [];
  const mappingInvalid =
    !mapping || mapping.desc_col === mapping.amount_col;

  const colSelect = (
    label: string,
    key: "date_col" | "desc_col" | "amount_col",
    optional = false,
  ) => (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <select
        value={mapping?.[key] ?? -1}
        onChange={(e) =>
          setMapping((m) => (m ? { ...m, [key]: Number(e.target.value) } : m))
        }
        className={selectClass}
      >
        {optional && <option value={-1}>None (use today)</option>}
        {columns.map((h, i) => (
          <option key={i} value={i}>
            {h || `Column ${i + 1}`}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <Sheet
      open={isOpen}
      onClose={close}
      title="Import CSV or Excel"
      subtitle="A bank statement (.csv) or the budget workbook (.xlsx). Rows already imported are skipped."
      className="lg:max-w-lg"
    >
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}

      {result ? (
        <div className="space-y-4">
          <p className="text-sm text-foreground">
            <span className="font-mono tabular-nums font-bold">
              {result.imported_count}
            </span>{" "}
            imported
            {result.duplicate_count > 0 && (
              <>
                ,{" "}
                <span className="font-mono tabular-nums font-bold">
                  {result.duplicate_count}
                </span>{" "}
                already there (skipped)
              </>
            )}
            {result.invalid_count > 0 && (
              <>
                ,{" "}
                <span className="font-mono tabular-nums font-bold">
                  {result.invalid_count}
                </span>{" "}
                unreadable (skipped)
              </>
            )}
            .
          </p>
          <button
            type="button"
            onClick={close}
            className="h-11 lg:h-9 px-4 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
          >
            Done
          </button>
        </div>
      ) : preview && mapping && file ? (
        <div className="space-y-5">
          <p className="text-xs text-muted-foreground">
            {file.name} · {preview.total_rows} rows. Tell us which column
            is which. We remember nothing, so check each time.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {colSelect("Date", "date_col", true)}
            {colSelect("Description", "desc_col")}
            {colSelect("Amount", "amount_col")}
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={mapping.has_header}
              onChange={(e) =>
                setMapping({ ...mapping, has_header: e.target.checked })
              }
              className="size-4 accent-primary"
            />
            First row is a header
          </label>
          <div className="divide-y divide-border text-xs">
            {preview.rows.slice(0, 3).map((r, i) => (
              <p key={i} className="py-1.5 truncate text-muted-foreground">
                <span className="text-foreground">
                  {r[mapping.desc_col] ?? ""}
                </span>
                {" · "}
                <span className="font-mono tabular-nums">
                  {r[mapping.amount_col] ?? ""}
                </span>
                {mapping.date_col >= 0 && (
                  <span className="font-mono tabular-nums">
                    {" · "}
                    {r[mapping.date_col] ?? ""}
                  </span>
                )}
              </p>
            ))}
          </div>
          {mappingInvalid && (
            <p className="text-xs text-destructive">
              Description and amount must be different columns.
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={mappingInvalid || isUploading}
              onClick={() => run(file, mapping)}
              className="h-11 lg:h-9 px-4 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
            >
              {isUploading ? "Importing..." : "Import"}
            </button>
            <button
              type="button"
              onClick={reset}
              className="h-11 lg:h-9 px-4 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent transition cursor-pointer"
            >
              Choose another file
            </button>
          </div>
        </div>
      ) : (
      <div
        {...getRootProps()}
        className={twMerge(
          "flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-border p-8 text-center transition-colors",
          isDragActive && "border-primary bg-primary/5",
          isUploading && "pointer-events-none opacity-60",
        )}
      >
        <input {...getInputProps()} />

        {!isUploading ? (
          <>
            <div className="mb-3 rounded-full bg-muted p-3 text-primary">
              <UploadCloud className="size-6" />
            </div>
            <p className="text-sm font-medium text-foreground">
              Choose a file
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              CSV or XLSX files
            </p>
          </>
        ) : (
          <div className="flex flex-col items-center w-full gap-3">
            <FileText className="size-6 text-primary animate-pulse" />
            <p className="text-sm font-medium text-primary">
              Uploading & categorizing...
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full w-2/3 bg-primary animate-pulse rounded-full" />
            </div>
          </div>
        )}
      </div>
      )}
    </Sheet>
  );
}
