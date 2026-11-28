"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useDropzone } from "react-dropzone";
import { X, UploadCloud, FileText } from "lucide-react";
import { twMerge } from "tailwind-merge";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (file: File) => Promise<void> | void;
}

export function UploadModal({ isOpen, onClose, onUpload }: UploadModalProps) {
  const [isUploading, setIsUploading] = useState(false);

  const onDrop = async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    setIsUploading(true);
    try {
      await onUpload(acceptedFiles[0]);
      onClose();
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

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center lg:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/30 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.18 }}
            className="relative w-full lg:max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-xl lg:rounded-xl bg-popover text-popover-foreground border-t lg:border border-border shadow-lg p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pb-6"
          >
            <div className="lg:hidden h-1 w-9 rounded-full bg-muted-foreground/30 mx-auto mb-4" />

            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 className="text-lg font-bold text-balance">
                  Import CSV or XLSX
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Drop a bank CSV statement or an Excel (.xlsx) workbook.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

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
                    Click to select or drag & drop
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
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
