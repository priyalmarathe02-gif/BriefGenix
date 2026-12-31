"use client";

import { Check, Edit2, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";

interface EditableStringListSectionProps {
  id: string;
  title: string;
  subtitle?: string;
  items: string[];
  emptyPlaceholder?: string;
  addPlaceholder?: string;
  accent?: "cyan" | "violet" | "fuchsia" | "slate";
  onChange: (nextItems: string[]) => void;
}

export function EditableStringListSection({
  id,
  title,
  subtitle,
  items,
  emptyPlaceholder = "Not specified",
  addPlaceholder = "Add an explicit item...",
  accent = "slate",
  onChange,
}: EditableStringListSectionProps) {
  const [draftNew, setDraftNew] = useState("");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState("");

  const dotClass =
    accent === "cyan"
      ? "bg-cyan-400"
      : accent === "violet"
        ? "bg-violet-400"
        : accent === "fuchsia"
          ? "bg-[#e839a8]"
          : "bg-[#8b8e9f]";

  const handleAdd = () => {
    const cleaned = draftNew.trim();
    if (!cleaned) return;
    onChange([...items, cleaned]);
    setDraftNew("");
  };

  const handleStartEdit = (idx: number) => {
    setEditingIndex(idx);
    setEditingValue(items[idx] ?? "");
  };

  const handleSaveEdit = () => {
    if (editingIndex === null) return;
    const cleaned = editingValue.trim();
    if (!cleaned) return;
    onChange(items.map((item, idx) => (idx === editingIndex ? cleaned : item)));
    setEditingIndex(null);
    setEditingValue("");
  };

  const handleRemove = (idx: number) => {
    if (editingIndex === idx) {
      setEditingIndex(null);
      setEditingValue("");
    }
    onChange(items.filter((_, itemIdx) => itemIdx !== idx));
  };

  return (
    <section
      id={id}
      aria-label={title}
      className="rounded-xl border border-white/[0.08] bg-[#06060b] p-5 space-y-3.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
            <h3 className="text-[13.5px] font-medium text-[#f4f4f8]">{title}</h3>
          </div>
          {subtitle && (
            <p className="mt-0.5 text-[12px] text-[#7a7e93]">{subtitle}</p>
          )}
        </div>
        <span className="font-mono text-[10.5px] text-[#6e7287]">
          {items.length} {items.length === 1 ? "item" : "items"}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-white/[0.08] bg-white/[0.015] px-4 py-3 font-mono text-[11.5px] text-[#7a7e93]">
          {emptyPlaceholder}
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item, idx) => (
            <li
              key={`${id}-${idx}`}
              className="group flex items-start justify-between gap-2.5 rounded-lg border border-white/[0.07] bg-[#040409] px-3.5 py-2.5 transition-colors hover:border-white/[0.13]"
            >
              {editingIndex === idx ? (
                <div className="flex flex-1 items-center gap-2">
                  <input
                    type="text"
                    value={editingValue}
                    onChange={(e) => setEditingValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveEdit();
                      } else if (e.key === "Escape") {
                        setEditingIndex(null);
                      }
                    }}
                    className="flex-1 rounded-md border border-violet-400/50 bg-[#07070d] px-2.5 py-1 text-[12.5px] text-[#f4f4f8] outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    aria-label="Apply edit"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-cyan-400/35 bg-cyan-400/10 text-cyan-200 hover:bg-cyan-400/20 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingIndex(null)}
                    aria-label="Cancel edit"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.1] text-[#8b8e9f] hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <span className="flex-1 text-[12.5px] leading-[1.55] text-[#d3d5e2]">
                    {item}
                  </span>
                  <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(idx)}
                      aria-label={`Edit item in ${title}`}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/[0.08] bg-white/[0.02] text-[#8b8e9f] hover:text-white cursor-pointer"
                    >
                      <Edit2 className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(idx)}
                      aria-label={`Remove item from ${title}`}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/[0.08] bg-white/[0.02] text-[#8b8e9f] hover:border-fuchsia-400/40 hover:text-fuchsia-300 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-2 pt-1">
        <input
          id={`${id}-add-input`}
          type="text"
          value={draftNew}
          onChange={(e) => setDraftNew(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={addPlaceholder}
          className="h-8 flex-1 rounded-lg border border-white/[0.08] bg-[#040409] px-3 text-[12.5px] text-[#f4f4f8] placeholder-[#5e6175] outline-none transition-colors focus:border-violet-400/50"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!draftNew.trim()}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 text-[12px] text-[#e4e5ef] transition-colors hover:border-violet-400/45 hover:text-white disabled:opacity-40 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add</span>
        </button>
      </div>
    </section>
  );
}
