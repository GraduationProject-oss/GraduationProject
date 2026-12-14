"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { AccountQuery, Page } from "@/lib/api/types";
import { Field } from "./fields";

/** Cursor-paged list state shared by the account and request tables. */
export function useAccountList<T, Q extends { cursor?: string; status?: string } = AccountQuery>(read: (query: Q) => Promise<Page<T>>) {
  const [query, setQuery] = useState<Q>({} as Q);
  const [page, setPage] = useState<Page<T>>();
  const [history, setHistory] = useState<(string | undefined)[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(true);

  useEffect(() => {
    let ignore = false;
    read(query).then((result) => { if (!ignore) setPage(result); })
      .catch(() => { if (!ignore) setError(true); })
      .finally(() => { if (!ignore) setPending(false); });
    return () => { ignore = true; };
  }, [query, read, refresh]);

  function reload(first = false) {
    setError(false);
    setPending(true);
    if (first) {
      setQuery((value) => ({ ...value, cursor: undefined }));
      setHistory([]);
    }
    setRefresh((n) => n + 1);
  }

  function filter(filters: Partial<Q>) {
    setError(false);
    setPending(true);
    setHistory([]);
    setQuery((value) => ({ ...value, ...filters, cursor: undefined }));
  }

  return {
    page, error, pending, query, status: query.status as AccountQuery["status"], hasPrevious: history.length > 0, reload, filter,
    next: () => {
      if (!page?.pageInfo.nextCursor) return;
      setPending(true);
      setHistory([...history, query.cursor]);
      setQuery({ ...query, cursor: page.pageInfo.nextCursor });
    },
    previous: () => {
      setPending(true);
      setQuery({ ...query, cursor: history.at(-1) });
      setHistory(history.slice(0, -1));
    },
  };
}

export function AccountFilters({ placeholder, status, filter }: {
  placeholder: string; status?: AccountQuery["status"]; filter: (filters: AccountQuery) => void;
}) {
  const options = [[undefined, "الكل"], ["ACTIVE", "نشطة"], ["SUSPENDED", "موقوفة"]] as const;

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    filter({ q: String(new FormData(event.currentTarget).get("q")).trim() || undefined });
  }

  return <div className="pf-account-filters">
    <form className="pf-account-search" role="search" onSubmit={search}>
      <Field name="q" label="البحث" icon={Search} type="search" placeholder={placeholder} maxLength={100} />
      <button className="pf-btn pf-btn-outline" type="submit">بحث</button>
    </form>
    <div className="pf-account-tabs" aria-label="تصفية حسب الحالة">
      {options.map(([value, label]) => <button type="button" key={label} aria-pressed={status === value}
        onClick={() => filter({ status: value })}>{label}</button>)}
    </div>
  </div>;
}

export function AccountPager({ count, next, previous, onNext, onPrevious, pending, noun = "حساب" }: {
  noun?: string;
  count: number; next?: boolean; previous: boolean; onNext: () => void; onPrevious: () => void; pending: boolean;
}) {
  return <footer className="pf-table-footer">
    <span>{count ? "عرض " + count + " " + noun + " في الصفحة" : "مفيش نتائج"}</span>
    {(next || previous) && <div>
      <button type="button" className="pf-icon-button" aria-label="الصفحة السابقة" onClick={onPrevious} disabled={!previous || pending}><ChevronRight size={16} /></button>
      <button type="button" className="pf-icon-button" aria-label="الصفحة التالية" onClick={onNext} disabled={!next || pending}><ChevronLeft size={16} /></button>
    </div>}
  </footer>;
}

export function AccountName({ name, secondary }: { name?: string; secondary?: string | null }) {
  return <div className="pf-account-name"><span className="pf-table-avatar">{name?.replace(/^صيدلية /, "").slice(0, 2)}</span>
    <div><strong>{name ?? "—"}</strong>{secondary && <small dir="auto">{secondary}</small>}</div>
  </div>;
}
