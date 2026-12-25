"use client";

import { TableLoading } from "@/components/ui/loading";

import { Ban, Check, RefreshCw, TriangleAlert } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { AccountFilters, AccountName, AccountPager, useAccountList } from "@/components/accounts/account-list";
import { StatusChip } from "@/components/accounts/fields";
import { useDashboardUser } from "@/components/layout/dashboard-shell";
import { api, errorText } from "@/lib/api";
import type { AdminUserRow } from "@/lib/api/types";

function date(value?: string | null) {
  return value ? new Date(value).toLocaleDateString("ar-EG", { timeZone: "Africa/Cairo", dateStyle: "medium" }) : "—";
}

export default function UsersPage() {
  const admin = useDashboardUser();
  const canWrite = admin?.adminRole === "ADMIN" || admin?.adminRole === "SUPER_ADMIN";
  const list = useAccountList(api.users);
  const [target, setTarget] = useState<AdminUserRow>();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean }>();

  async function submit() {
    if (!target?.id) return;
    setPending(true);
    setNote(undefined);
    try {
      await api.userStatus(target.id, !target.isActive);
      setNote({ text: (target.isActive ? "تم إيقاف حساب " : "تم تفعيل حساب ") + target.fullName + "." });
      setTarget(undefined);
      list.reload();
    } catch (err) {
      setTarget(undefined);
      setNote({ text: errorText(err, "تعذّر تغيير حالة الحساب. حاول تاني."), error: true });
    } finally {
      setPending(false);
    }
  }

  return <div className="pf-accounts-page">
    <AccountFilters placeholder="ابحث بالاسم أو البريد أو رقم الهاتف…" status={list.status} filter={list.filter} />
    {note && <div role={note.error ? "alert" : "status"} className={note.error ? "pf-note pf-note-error" : "pf-note pf-note-success"}>
      {note.error ? <TriangleAlert size={18} /> : <Check size={18} />}{note.text}
    </div>}
    {list.error ? <div role="alert" className="pf-note pf-note-error">تعذّر تحميل المستخدمين. <button className="pf-link" onClick={() => list.reload()}>إعادة المحاولة</button></div>
      : <div className="pf-table-card" aria-busy={list.pending}>
        <div className="pf-table-scroll">
          <table className="pf-table"><thead><tr>
            <th>المستخدم</th><th>الدور</th><th>رقم الهاتف</th><th>تاريخ التسجيل</th><th>آخر نشاط</th><th>الحالة</th>{canWrite && <th>الإجراءات</th>}
          </tr></thead><tbody>
            {!list.page && list.pending && <TableLoading columns={canWrite ? 7 : 6} />}
            {!list.pending && list.page?.data.length === 0 && <tr><td colSpan={canWrite ? 7 : 6} className="pf-table-empty">مفيش مستخدمين مطابقين للبحث.</td></tr>}
            {list.page?.data.map((row) => <tr key={row.id}>
              <td><AccountName name={row.fullName} secondary={row.email} /></td>
              <td><span className="pf-chip pf-chip-good">مريض</span></td>
              <td><bdi>{row.phone ?? "—"}</bdi></td><td>{date(row.createdAt)}</td><td>{date(row.lastActiveAt)}</td>
              <td><StatusChip tone={row.isActive ? "good" : "bad"}>{row.isActive ? "نشط" : "موقوف"}</StatusChip></td>
              {canWrite && <td><button type="button" onClick={() => setTarget(row)}
                className={row.isActive ? "pf-btn pf-btn-danger" : "pf-btn pf-btn-soft"}>
                {row.isActive ? <Ban size={14} /> : <RefreshCw size={14} />}{row.isActive ? "إيقاف" : "إعادة التفعيل"}
              </button></td>}
            </tr>)}
          </tbody></table>
        </div>
        <AccountPager count={list.page?.data.length ?? 0} next={list.page?.pageInfo.hasMore} previous={list.hasPrevious}
          onNext={list.next} onPrevious={list.previous} pending={list.pending} />
      </div>}
    <Dialog.Root open={Boolean(target)} onOpenChange={(value) => { if (!value && !pending) setTarget(undefined); }}>
      {target && <Dialog.Portal>
        <Dialog.Overlay className="pf-drawer-overlay" />
        <Dialog.Content className="pf-confirm">
          <Dialog.Title>{target.isActive ? "إيقاف حساب المستخدم" : "إعادة تفعيل الحساب"}</Dialog.Title>
          <Dialog.Description>هل أنت متأكد من {target.isActive ? "إيقاف" : "إعادة تفعيل"} حساب {target.fullName}؟</Dialog.Description>
          <div className="pf-row-actions">
            <button className={target.isActive ? "pf-btn pf-btn-danger" : "pf-btn pf-btn-primary"} disabled={pending} onClick={submit}>
              {pending ? "جاري الحفظ…" : target.isActive ? "إيقاف الحساب" : "إعادة التفعيل"}</button>
            <Dialog.Close asChild><button className="pf-btn pf-btn-outline" disabled={pending}>إلغاء</button></Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>}
    </Dialog.Root>
  </div>;
}
