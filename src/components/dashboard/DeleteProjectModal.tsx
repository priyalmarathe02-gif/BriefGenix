"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { projectsService } from "@/lib/api/projects";

interface DeleteProjectModalProps {
  open: boolean;
  projectId: string;
  projectName: string;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteProjectModal({
  open,
  projectId,
  projectName,
  onClose,
  onDeleted,
}: DeleteProjectModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, deleting, onClose]);

  const handleConfirmDelete = async () => {
    setErrorMsg(null);
    setDeleting(true);
    const result = await projectsService.deleteProject(projectId);
    setDeleting(false);

    if (result.ok) {
      onDeleted();
      return;
    }

    setErrorMsg(result.error.message);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-project-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              if (!deleting) onClose();
            }}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="glass-panel relative z-10 w-full max-w-md overflow-hidden rounded-xl shadow-[0_24px_90px_rgba(0,0,0,0.85)]"
          >
            <div
              aria-hidden="true"
              className="h-[1px] w-full bg-gradient-to-r from-[#e839a8]/70 via-[#8b5cf6]/50 to-transparent"
            />

            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/[0.08] text-fuchsia-300">
                  <AlertTriangle className="w-3.5 h-3.5" />
                </span>
                <h2
                  id="delete-project-title"
                  className="font-[family-name:var(--font-display)] text-[14.5px] font-medium text-[#f4f4f8]"
                >
                  Delete Project
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!deleting) onClose();
                }}
                aria-label="Close delete confirmation"
                className="rounded-md p-1.5 text-[#83869b] hover:bg-white/[0.05] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <p className="text-[13px] leading-[1.6] text-[#989bae]">
                This will permanently remove{" "}
                <span className="font-medium text-[#f4f4f8]">
                  {projectName}
                </span>{" "}
                along with its client request history, analysis runs, and brief
                revisions from the backend database.
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/[0.08] px-3.5 py-2.5 text-[12px] text-fuchsia-200"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.06] pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  disabled={deleting}
                >
                  Cancel
                </Button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-3.5 text-[12.5px] font-medium leading-none text-fuchsia-100 transition-colors hover:border-fuchsia-400/70 hover:bg-fuchsia-500/25 disabled:opacity-50 cursor-pointer"
                >
                  {deleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>{deleting ? "Deleting..." : "Delete Project"}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
