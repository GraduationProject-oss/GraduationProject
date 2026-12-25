"use client";

import { TableLoading } from "@/components/ui/loading";

import { Ban, Check, Mail, Plus, RefreshCw, TriangleAlert, User } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState, type FormEvent } from "react";
import { AccountFilters, AccountName, AccountPager, useAccountList } from "@/components/accounts/account-list";
import { Field, StatusChip } from "@/components/accounts/fields";
import { DashboardActions, useDashboardUser } from "@/components/layout/dashboard-shell";
import { api, errorText } from "@/lib/api";
import type { AdminInvitation, AdminRole, AdminTeamRow } from "@/lib/api/types";

const roles: Record<AdminRole, string> = { SUPER_ADMIN: "مشرف عام", ADMIN: "مدير", SUPPORT: "دعم فني" };
const roleOptions = Object.entries(roles).map(([value, label]) => <option key={value} value={value}>{label}</option>);

export default function AdminsPage() {
  const user = useDashboardUser();
  if (user && user.adminRole !== "SUPER_ADMIN") {
    return <div className="pf-panel" role="alert">إدارة الفريق متاحة للمشرف العام بس.</div>;
  }
  return user ? <Team ownId={user.id} /> : null;
}

function Team({ ownId }: { ownId: string }) {
  const list = useAccountList(api.admins);
  const [creating, setCreating] = useState(false);
  const [suspending, setSuspending] = useState<AdminTeamRow>();
  const [working, setWorking] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean }>();

  const invited = (name: string, { status }: AdminInvitation) => setNote(status === "SENT"
    ? { text: "تم إرسال رابط اختيار كلمة المرور إلى " + name + ". الرابط صالح 24 ساعة." }
    : { error: true, text: "الحساب موجود، بس تعذّر إرسال البريد إلى " + name + ". ابعت الرابط تاني من صف الحساب." });

  async function run(action: () => Promise<void>) {
    setWorking(true);
    setNote(undefined);
    try {
      await action();
    } catch (err) {
      setNote({ error: true, text: errorText(err, "تعذّر تنفيذ الإجراء. حاول تاني.") });
    } finally {
      setWorking(false);
      setSuspending(undefined);
      list.reload();
    }
  }
  const update = (row: AdminTeamRow, change: { role?: AdminRole; isActive?: boolean }) => run(async () => {
    await api.updateAdmin(row.id, change);
    setNote({ text: "تم تحديث حساب " + row.fullName + "." });
  });

  return <div className="pf-accounts-page">
    <Dialog.Root open={creating} onOpenChange={setCreating}>
      <DashboardActions>
        <Dialog.Trigger asChild><button className="pf-btn pf-btn-primary"><Plus size={18} /> إضافة عضو</button></Dialog.Trigger>
      </DashboardActions>
      {creating && <CreateDialog onSuccess={(name, invitation) => { invited(name, invitation); setCreating(false); list.reload(true); }} />}
    </Dialog.Root>
    <AccountFilters placeholder="ابحث بالاسم أو البريد…" status={list.status} filter={list.filter} />
    {note && <div role={note.error ? "alert" : "status"} className={"pf-note " + (note.error ? "pf-note-error" : "pf-note-success")}>
      {note.error ? <TriangleAlert size={18} /> : <Check size={18} />}{note.text}</div>}
    {list.error ? <div role="alert" className="pf-note pf-note-error">تعذّر تحميل الفريق. <button className="pf-link" onClick={() => list.reload()}>إعادة المحاولة</button></div>
      : <div className="pf-table-card" aria-busy={list.pending}>
        <div className="pf-table-scroll">
          <table className="pf-table"><thead><tr><th>العضو</th><th>الصلاحية</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>
            {!list.page && list.pending && <TableLoading columns={4} />}
            {!list.pending && list.page?.data.length === 0 && <tr><td colSpan={4} className="pf-table-empty">مفيش حسابات مطابقة للبحث.</td></tr>}
            {list.page?.data.map((row) => <tr key={row.id}>
              <td><AccountName name={row.fullName} secondary={row.email} /></td>
              <td>{row.id === ownId ? roles[row.role] : <select className="pf-role-select" aria-label={"صلاحية " + row.fullName} value={row.role}
                disabled={working} onChange={(event) => update(row, { role: event.target.value as AdminRole })}>{roleOptions}</select>}</td>
              <td><StatusChip tone={row.isActive ? "good" : "bad"}>{row.isActive ? "نشط" : "موقوف"}</StatusChip></td>
              <td>{row.id === ownId ? <small>حسابك الحالي</small> : <div className="pf-row-actions">
                {row.isActive && <button type="button" className="pf-btn pf-btn-soft" disabled={working}
                  aria-label={"إرسال رابط كلمة المرور إلى " + row.fullName}
                  onClick={() => run(async () => invited(row.fullName, await api.inviteAdmin(row.id)))}><Mail size={14} />إرسال رابط كلمة المرور</button>}
                <button type="button" disabled={working} className={row.isActive ? "pf-btn pf-btn-danger" : "pf-btn pf-btn-soft"}
                  aria-label={(row.isActive ? "إيقاف " : "تفعيل ") + row.fullName}
                  onClick={() => row.isActive ? setSuspending(row) : update(row, { isActive: true })}>
                  {row.isActive ? <Ban size={14} /> : <RefreshCw size={14} />}{row.isActive ? "إيقاف" : "تفعيل"}</button>
              </div>}</td>
            </tr>)}
          </tbody></table>
        </div>
        <AccountPager count={list.page?.data.length ?? 0} next={list.page?.pageInfo.hasMore} previous={list.hasPrevious}
          onNext={list.next} onPrevious={list.previous} pending={list.pending} />
      </div>}
    <Dialog.Root open={Boolean(suspending)} onOpenChange={(open) => { if (!open && !working) setSuspending(undefined); }}>
      {suspending && <Dialog.Portal><Dialog.Overlay className="pf-drawer-overlay" />
        <Dialog.Content className="pf-confirm">
          <Dialog.Title>إيقاف حساب {suspending.fullName}</Dialog.Title>
          <Dialog.Description>هيخرج من اللوحة فورًا ومش هيقدر يدخل لحد ما تفعّله تاني.</Dialog.Description>
          <div className="pf-row-actions">
            <button className="pf-btn pf-btn-danger" disabled={working} onClick={() => update(suspending, { isActive: false })}>{working ? "جاري الحفظ…" : "إيقاف الحساب"}</button>
            <Dialog.Close asChild><button className="pf-btn pf-btn-outline" disabled={working}>إلغاء</button></Dialog.Close>
          </div>
        </Dialog.Content></Dialog.Portal>}
    </Dialog.Root>
  </div>;
}

function CreateDialog({ onSuccess }: { onSuccess: (name: string, invitation: AdminInvitation) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(undefined);
    try {
      const row = await api.createAdmin({ fullName: String(data.get("fullName")).trim(), email: String(data.get("email")).trim(),
        role: data.get("role") as AdminRole });
      onSuccess(row.fullName, row.invitation);
    } catch (err) {
      setError(errorText(err, "تعذّر إنشاء الحساب. حاول تاني."));
      setPending(false);
    }
  }

  return <Dialog.Portal><Dialog.Overlay className="pf-drawer-overlay" />
    <Dialog.Content className="pf-confirm">
      <Dialog.Title>إضافة عضو للفريق</Dialog.Title>
      <Dialog.Description>هيوصله رابط على البريد يختار بيه كلمة المرور.</Dialog.Description>
      <form onSubmit={submit} className="pf-first-password-form">
        <Field label="الاسم" icon={User} name="fullName" required maxLength={100} />
        <Field label="البريد الإلكتروني" icon={Mail} name="email" type="email" dir="ltr" required maxLength={255} />
        <div className="pf-field"><label htmlFor="new-admin-role">الصلاحية</label>
          <select id="new-admin-role" name="role" className="pf-role-select" defaultValue="SUPPORT">{roleOptions}</select>
          <small className="pf-subtle">الدعم الفني بيشوف بس. المدير بيعدّل الحسابات والإعدادات. المشرف العام بيدير الفريق كمان.</small></div>
        {error && <div className="pf-note pf-note-error" role="alert"><TriangleAlert size={17} />{error}</div>}
        <div className="pf-row-actions">
          <button type="submit" className="pf-btn pf-btn-primary" disabled={pending}>{pending ? "جاري الإضافة…" : "إضافة"}</button>
          <Dialog.Close asChild><button type="button" className="pf-btn pf-btn-outline" disabled={pending}>إلغاء</button></Dialog.Close>
        </div>
      </form>
    </Dialog.Content></Dialog.Portal>;
}
