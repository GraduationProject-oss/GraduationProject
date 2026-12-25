"use client";

import { TableLoading } from "@/components/ui/loading";

import { Ban, Check, Info, Mail, MapPin, MessageCircle, Phone, Plus, RefreshCw, SquarePlus, Star, TriangleAlert, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState, type FormEvent } from "react";
import { AccountFilters, AccountName, AccountPager, useAccountList } from "@/components/accounts/account-list";
import { Field, StatusChip } from "@/components/accounts/fields";
import { LocationPicker, parsePin, type LocationValue } from "@/components/accounts/location-picker";
import { DashboardActions, useDashboardUser } from "@/components/layout/dashboard-shell";
import { api, ApiClientError, errorText } from "@/lib/api";
import type { AdminPharmacyRow, CredentialsDelivery } from "@/lib/api/types";

export default function PharmaciesPage() {
  const user = useDashboardUser();
  const canWrite = user?.adminRole === "ADMIN" || user?.adminRole === "SUPER_ADMIN";
  const list = useAccountList(api.pharmacies);
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState<string>();
  const [feedback, setFeedback] = useState<{ message: string; problem?: boolean }>();

  function deliveryResult(name: string, delivery?: CredentialsDelivery) {
    const problem = delivery?.status === "FAILED";
    setFeedback({ problem, message: problem
      ? "تعذّر إرسال بيانات الدخول إلى " + name + ". تقدر تعيد المحاولة من صف الصيدلية."
      : "تم إرسال بيانات الدخول إلى " + name + "." });
  }

  async function modify(row: AdminPharmacyRow, action: "resend" | "status") {
    if (!row.id) return;
    setWorking(row.id);
    try {
      if (action === "resend") deliveryResult(row.name ?? "الصيدلية", await api.resendCredentials(row.id));
      else {
        await api.pharmacyStatus(row.id, !row.isActive);
        setFeedback({ message: row.isActive ? "تم إيقاف حساب " + row.name + "." : "تم تفعيل حساب " + row.name + "." });
      }
      list.reload();
    } catch (err) {
      setFeedback({ problem: true, message: errorText(err, "تعذّر تنفيذ الإجراء. حاول تاني.") });
    } finally {
      setWorking(undefined);
    }
  }

  return <div className="pf-accounts-page">
    {canWrite && <Dialog.Root open={open} onOpenChange={setOpen}>
      <DashboardActions>
        <Dialog.Trigger asChild><button className="pf-btn pf-btn-primary"><Plus size={18} /> إنشاء حساب صيدلية</button></Dialog.Trigger>
      </DashboardActions>
      {open && <CreateDrawer onSuccess={(row) => {
        deliveryResult(row.name ?? "الصيدلية", row.credentialsDelivery);
        setOpen(false);
        list.reload(true);
      }} />}
    </Dialog.Root>}
    <AccountFilters placeholder="ابحث باسم الصيدلية أو العنوان…" status={list.status} filter={list.filter} />
    {feedback && <div className={feedback.problem ? "pf-note pf-note-error" : "pf-note pf-note-success"} role={feedback.problem ? "alert" : "status"}>
      {feedback.problem ? <TriangleAlert size={18} /> : <Check size={18} />}{feedback.message}
    </div>}
    {list.error ? <div className="pf-note pf-note-error" role="alert">تعذّر تحميل الصيدليات. <button className="pf-link" onClick={() => list.reload()}>إعادة المحاولة</button></div>
      : <div className="pf-table-card" aria-busy={list.pending}>
        <div className="pf-table-scroll">
          <table className="pf-table">
            <thead><tr><th>الصيدلية</th><th>الهاتف</th><th>الحساب</th><th>التقييم</th><th>إرسال بيانات الدخول</th>{canWrite && <th>الإجراءات</th>}</tr></thead>
            <tbody>
              {list.pending && !list.page && <TableLoading columns={canWrite ? 6 : 5} />}
              {!list.pending && list.page?.data.length === 0 && <tr><td colSpan={canWrite ? 6 : 5} className="pf-table-empty">مفيش صيدليات بتطابق البحث.</td></tr>}
              {list.page?.data.map((row) => <tr key={row.id} data-delivery-failed={row.credentialsDeliveryStatus === "FAILED"}>
                <td><AccountName name={row.name} secondary={row.address || row.email} /></td>
                <td><bdi>{row.phone ?? "—"}</bdi></td>
                <td><StatusChip tone={!row.isActive ? "bad" : row.profileSetupRequired ? "warn" : "good"}>
                  {!row.isActive ? "موقوفة" : row.profileSetupRequired ? "بانتظار الإعداد" : "نشطة"}
                </StatusChip></td>
                <td>{row.reviewCount ? <span className="inline-flex items-center gap-1"><Star size={14} fill="#E5A84B" stroke="#A26920" />{row.rating} <small>({row.reviewCount})</small></span> : <small>لا توجد تقييمات</small>}</td>
                <td><StatusChip tone={row.credentialsDeliveryStatus === "FAILED" ? "bad" : row.credentialsDeliveryStatus === "SENT" ? "good" : "neutral"}>
                  {row.credentialsDeliveryStatus
                    ? { SENT: "تم الإرسال", FAILED: "فشل الإرسال", PENDING: "جاري الإرسال" }[row.credentialsDeliveryStatus]
                    : "لم تُرسل"}
                </StatusChip></td>
                {canWrite && <td><div className="pf-row-actions">
                  {row.isActive && row.mustChangePassword && row.credentialsDeliveryStatus === "FAILED" && (
                    <button className="pf-btn pf-btn-soft" onClick={() => modify(row, "resend")} disabled={Boolean(working)}><RefreshCw size={14} />إعادة الإرسال</button>
                  )}
                  <button className={row.isActive ? "pf-btn pf-btn-danger" : "pf-btn pf-btn-soft"}
                    aria-label={(row.isActive ? "إيقاف " : "تفعيل ") + row.name} onClick={() => modify(row, "status")} disabled={Boolean(working)}>
                    {row.isActive ? <Ban size={14} /> : <RefreshCw size={14} />}{row.isActive ? "إيقاف" : "تفعيل"}
                  </button>
                </div></td>}
              </tr>)}
            </tbody>
          </table>
        </div>
        <AccountPager count={list.page?.data.length ?? 0} next={list.page?.pageInfo.hasMore} previous={list.hasPrevious}
          onNext={list.next} onPrevious={list.previous} pending={list.pending} />
      </div>}
  </div>;
}

function CreateDrawer({ onSuccess }: { onSuccess: (row: Awaited<ReturnType<typeof api.createPharmacy>>) => void }) {
  const [pin, setPin] = useState<LocationValue>({ latitude: "", longitude: "" });
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const point = parsePin(pin);
    setError(undefined);
    setFields({});
    if ((point.latitude == null) !== (point.longitude == null)) {
      setFields({ latitude: "اكتب الإحداثيين مع بعض أو سيبهم فاضيين." });
      return;
    }
    setPending(true);
    try {
      const row = await api.createPharmacy({
        name, email: String(data.get("email")), phone: String(data.get("phone")),
        whatsapp: String(data.get("whatsapp")).trim() || null,
        address: String(data.get("address")).trim() || null, ...point,
      });
      onSuccess(row);
    } catch (err) {
      if (err instanceof ApiClientError && err.details) {
        setFields(Object.fromEntries(err.details.map(({ field }) => [field ?? "",
          err.code === "DUPLICATE_IDENTIFIER" ? "مسجّل بالفعل لحساب تاني." : "راجع صيغة البيانات."])));
      }
      setError(errorText(err, "تعذّر إنشاء الحساب. حاول تاني."));
    } finally {
      setPending(false);
    }
  }

  return <Dialog.Portal>
    <Dialog.Overlay className="pf-drawer-overlay" />
    <Dialog.Content className="pf-drawer" onEscapeKeyDown={(event) => { if (pending) event.preventDefault(); }}
      onPointerDownOutside={(event) => { if (pending) event.preventDefault(); }}>
      <header className="pf-drawer-header">
        <span className="pf-example-icon pf-example-teal"><SquarePlus size={20} /></span>
        <div><Dialog.Title>إنشاء حساب صيدلية</Dialog.Title><Dialog.Description>هنرسل للصيدلية بريد فيه رابط الدخول وكلمة مرور مؤقتة.</Dialog.Description></div>
        <Dialog.Close asChild><button className="pf-icon-button" aria-label="إغلاق" disabled={pending}><X size={18} /></button></Dialog.Close>
      </header>
      <form onSubmit={submit} className="pf-drawer-form">
        <div className="pf-drawer-fields">
          <Field label="اسم الصيدلية" icon={SquarePlus} name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={255} error={fields.name} />
          <Field label="البريد الإلكتروني للدخول" icon={Mail} name="email" type="email" required dir="ltr" maxLength={255} error={fields.email} />
          <div className="pf-two-fields">
            <Field label="رقم الهاتف" icon={Phone} name="phone" type="tel" required dir="ltr" maxLength={40} error={fields.phone} />
            <Field label="رقم واتساب" icon={MessageCircle} name="whatsapp" type="tel" placeholder="اختياري" dir="ltr" maxLength={40} error={fields.whatsapp} />
          </div>
          <Field label="العنوان" icon={MapPin} name="address" maxLength={500} />
          <LocationPicker label="الموقع (ممكن للصيدلية تعدّله لاحقًا)" compact value={pin} pinName={name} onChange={setPin} error={fields.latitude} />
          <div className="pf-note"><Info size={17} />الصيدلية بتكمّل بياناتها ومواعيد العمل بعد أول دخول.</div>
          {error && <div className="pf-note pf-note-error" role="alert"><TriangleAlert size={17} />{error}</div>}
        </div>
        <footer className="pf-drawer-footer">
          <button className="pf-btn pf-btn-primary pf-btn-large" type="submit" disabled={pending}><Check size={18} />{pending ? "جاري إنشاء الحساب…" : "إنشاء الحساب"}</button>
          <Dialog.Close asChild><button className="pf-btn pf-btn-outline pf-btn-large" type="button" disabled={pending}>إلغاء</button></Dialog.Close>
        </footer>
      </form>
    </Dialog.Content>
  </Dialog.Portal>;
}
