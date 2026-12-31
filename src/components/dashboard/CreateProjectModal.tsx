"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CreateProjectForm } from "@/components/dashboard/CreateProjectForm";
import type { BackendProject } from "@/types/project";

interface CreateProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (project: BackendProject) => void;
}

export function CreateProjectModal({
  open,
  onClose,
  onCreated,
}: CreateProjectModalProps) {
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleSuccess = (created: BackendProject) => {
    onCreated?.(created);
    onClose();
    router.push(`/dashboard/projects/${encodeURIComponent(created.id)}`);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-project-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="glass-panel relative z-10 w-full max-w-lg overflow-hidden rounded-xl shadow-[0_24px_90px_rgba(0,0,0,0.85)]"
          >
            <div
              aria-hidden="true"
              className="h-[1px] w-full bg-gradient-to-r from-[#e839a8]/60 via-[#8b5cf6]/60 to-[#22d3ee]/60"
            />

            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <div>
                <h2
                  id="create-project-modal-title"
                  className="font-[family-name:var(--font-display)] text-[15px] font-medium text-[#f4f4f8]"
                >
                  Create New Project
                </h2>
                <p className="mt-0.5 text-[12px] text-[#83869b]">
                  Create a BriefGenix project and open its dedicated workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-md p-1.5 text-[#83869b] hover:bg-white/[0.05] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5">
              <CreateProjectForm onSuccess={handleSuccess} onCancel={onClose} />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
