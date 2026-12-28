"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import type { PaginationMeta } from "@/lib/pagination";

interface PaginationBarProps {
  pagination: PaginationMeta;
  onPageChange: (nextPage: number) => void;
  disabled?: boolean;
}

export function PaginationBar({
  pagination,
  onPageChange,
  disabled = false,
}: PaginationBarProps) {
  const { t } = useI18n();
  const { total, page, pageSize, totalPages, hasPrev, hasNext } = pagination;
  if (total === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div className="flex flex-col gap-2 pt-3 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-600">
      <span>
        {t("pageShowing")} <strong>{start}–{end}</strong> {t("pageOf")}{" "}
        <strong>{total}</strong>
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || !hasPrev}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          {t("pagePrev")}
        </button>
        <span className="px-2 font-medium text-navy-900">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={disabled || !hasNext}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t("pageNext")}
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
