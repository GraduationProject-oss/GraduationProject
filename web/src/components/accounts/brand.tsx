import { Inbox } from "lucide-react";

export function Brand({ light = false, subtitle }: { light?: boolean; subtitle?: string }) {
  return (
    <div className="pf-brand">
      <svg aria-hidden="true" width={light ? 48 : 40} height={light ? 48 : 40} viewBox="0 0 48 48">
        <rect width="48" height="48" rx="13" fill={light ? "white" : "#159A91"} />
        <path d="M24 8.5c-7.2 0-13 5.6-13 12.6C11 30.5 24 40 24 40s13-9.5 13-18.9C37 14.1 31.2 8.5 24 8.5z" fill={light ? "#159A91" : "white"} />
        <path d="M24 15.5v10.5m-5.25-5.25h10.5" stroke={light ? "white" : "#159A91"} strokeWidth="4.8" strokeLinecap="round" />
      </svg>
      <div><strong lang="en">Pharma Finder</strong>{subtitle && <small>{subtitle}</small>}</div>
    </div>
  );
}

export function MapArt() {
  return (
    <svg className="pf-map-art" aria-hidden="true" viewBox="0 0 520 330" preserveAspectRatio="none">
      <rect width="520" height="330" fill="#E4EFED" />
      {[[26, 16, 62, 40], [156, 13, 42, 46], [26, 112, 57, 26], [239, 109, 42, 30],
        [42, 244, 52, 26], [244, 231, 32, 40], [457, 20, 52, 40], [457, 238, 52, 33]]
        .map(([x, y, width, height]) => <rect key={x + ":" + y} {...{ x, y, width, height }} rx="4" fill="#D9E7E4" />)}
      <path d="M165 185h24a9 9 0 0 1 9 9v12h-42v-12a9 9 0 0 1 9-9Zm296-66h40a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8h-40a8 8 0 0 1-8-8v-24a8 8 0 0 1 8-8Z" fill="#CFE7D6" />
      <path d="M333-10C291 99 406 181 354 340" stroke="#BCD9E4" strokeWidth="26" fill="none" />
      <path d="m0 284 520 13M218 0l11 330M0 152l286 13M26 43l286-3" stroke="white" strokeWidth="5" strokeLinecap="round" />
      <path d="m0 73 520 26M0 218l520-20M114 0l26 330M447 0l-21 330" stroke="white" strokeWidth="10" />
    </svg>
  );
}

export function MapPin({ navy = false }: { navy?: boolean }) {
  return (
    <svg aria-hidden="true" width="32" height="40" viewBox="0 0 32 40">
      <path d="M16 1.5C8 1.5 1.5 7.8 1.5 15.6 1.5 26.2 16 38.5 16 38.5s14.5-12.3 14.5-22.9C30.5 7.8 24 1.5 16 1.5z" fill={navy ? "#123B50" : "#159A91"} stroke="white" strokeWidth="2" />
      <path d="M16 10v11m-5.5-5.5h11" stroke="white" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function SignInArtwork() {
  return (
    <aside className="pf-auth-art">
      <svg className="pf-auth-rings" aria-hidden="true" viewBox="0 0 900 900" fill="none">
        {[448, 330, 210].map((r) => <circle key={r} cx="450" cy="450" r={r} stroke="#159A91" strokeOpacity=".22" strokeWidth="2" />)}
      </svg>
      <Brand light subtitle="لوحة الصيدليات والإدارة · سوهاج" />
      <div className="pf-auth-illustration" aria-hidden="true">
        <div className="pf-auth-map">
          <MapArt />
          {[18, 55, 86].map((left) => <span key={left} className="pf-auth-pin" style={{ left: left + "%", top: "22%" }}><MapPin /></span>)}
          <span className="pf-map-me" />
          <span className="pf-auth-pin pf-auth-pin-label" style={{ left: "70%", top: "50%" }}><small>صيدلية النور</small><MapPin navy /></span>
        </div>
        <div className="pf-auth-example pf-auth-count"><small>ردودك النهارده</small><div>12 <span className="pf-chip pf-chip-good">5 اختاروك</span></div></div>
        <div className="pf-auth-example pf-auth-request">
          <div className="flex items-center gap-3"><span className="pf-example-icon"><Inbox size={18} /></span>
            <div>طلب جديد: <bdi>Panadol Extra</bdi><small>على بعد 650 م · مع صورة روشتة</small></div>
          </div>
          <div className="mt-3 flex gap-1.5"><span className="pf-example-action">الدواء متوفر</span><span className="pf-example-action pf-example-outline">غير متوفر</span></div>
        </div>
      </div>
      <div className="pf-auth-caption">
        <h2>رُد على طلبات المرضى القريبين في ثواني</h2>
        <p>كل طلب بيوصلك لحظيًا، تحدد مدة الحجز بضغطة، وتتابع العروض اللي المرضى اختاروها.</p>
      </div>
    </aside>
  );
}
