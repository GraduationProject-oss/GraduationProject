/* Pharma Finder — renders icons, the web / mobile shells, maps and charts for the static screens. */
(function () {
  const ICONS = {
    'search':'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    'bell':'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    'home':'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    'inbox':'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    'clock':'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    'map-pin':'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    'phone':'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    'message-circle':'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    'star':'<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    'star-fill':'<path fill="currentColor" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    'user':'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    'users':'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    'layout-dashboard':'<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    'square-plus':'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 8v8"/><path d="M8 12h8"/>',
    'pill':'<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
    'file-text':'<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    'bar-chart':'<path d="M12 20V10"/><path d="M18 20V4"/><path d="M6 20v-4"/>',
    'sliders':'<path d="M21 4h-7"/><path d="M10 4H3"/><path d="M21 12h-9"/><path d="M8 12H3"/><path d="M21 20h-5"/><path d="M12 20H3"/><path d="M14 2v4"/><path d="M8 10v4"/><path d="M16 18v4"/>',
    'check':'<path d="M20 6 9 17l-5-5"/>',
    'x':'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'chevron-left':'<path d="m15 18-6-6 6-6"/>',
    'chevron-right':'<path d="m9 18 6-6-6-6"/>',
    'chevron-down':'<path d="m6 9 6 6 6-6"/>',
    'camera':'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    'upload':'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    'image':'<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
    'mail':'<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    'lock':'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'eye':'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off':'<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/>',
    'plus':'<path d="M5 12h14"/><path d="M12 5v14"/>',
    'filter':'<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
    'download':'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    'log-out':'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    'alert-triangle':'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    'alert-circle':'<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    'navigation':'<path d="M3 11 22 2l-9 19-2-8-8-2z"/>',
    'more-vertical':'<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',
    'ban':'<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    'shield':'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
    'trending-up':'<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    'trending-down':'<path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
    'calendar':'<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    'refresh':'<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
    'message-square':'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    'edit':'<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    'scan':'<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
    'check-circle':'<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4 12 14.01l-3-3"/>',
    'x-circle':'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    'timer':'<path d="M10 2h4"/><path d="M12 14l3-3"/><circle cx="12" cy="14" r="8"/>',
    'wifi':'<path d="M5 13a10 10 0 0 1 14 0"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 20 0"/><path d="M12 20h.01"/>',
    'battery':'<rect width="16" height="10" x="2" y="7" rx="2"/><path d="M22 11v2"/><path d="M6 11v2"/><path d="M10 11v2"/><path d="M14 11v2"/>',
    'signal':'<path d="M2 20h.01"/><path d="M7 20v-4"/><path d="M12 20v-8"/><path d="M17 20V8"/><path d="M22 4v16"/>',
    'arrow-left':'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    'arrow-right':'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    'locate':'<path d="M2 12h3"/><path d="M19 12h3"/><path d="M12 2v3"/><path d="M12 19v3"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>',
    'trash':'<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    'send':'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    'globe':'<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    'user-check':'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
    'activity':'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    'map':'<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15"/><path d="M15 6v15"/>',
    'smartphone':'<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
    'info':'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    'eye-hide':'<path d="m2 2 20 20"/><path d="M6.7 6.7C3.9 8.4 2 12 2 12s3 7 10 7c1.9 0 3.6-.5 5-1.3"/><path d="M10.6 5.1C11 5 11.5 5 12 5c7 0 10 7 10 7s-.7 1.6-2.1 3.3"/>',
    'key':'<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
    'repeat':'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    'sun':'<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/>',
    'help':'<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    'whatsapp':'<path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21"/><path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/>'
  };
  const icon = (n) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[n] || ICONS['info']) + '</svg>';
  const I = (n, cls) => '<i data-i="' + n + '"' + (cls ? ' class="' + cls + '"' : '') + '></i>';
  const LOGO = (s, light) => '<svg width="' + s + '" height="' + s + '" viewBox="0 0 48 48"><rect width="48" height="48" rx="13" fill="' + (light ? '#FFFFFF' : '#159A91') + '"/><path d="M24 8.5c-7.2 0-13 5.6-13 12.6C11 30.5 24 40 24 40s13-9.5 13-18.9C37 14.1 31.2 8.5 24 8.5z" fill="' + (light ? '#159A91' : '#FFFFFF') + '"/><rect x="21.6" y="14" width="4.8" height="13.5" rx="1.4" fill="' + (light ? '#FFFFFF' : '#159A91') + '"/><rect x="17.25" y="18.35" width="13.5" height="4.8" rx="1.4" fill="' + (light ? '#FFFFFF' : '#159A91') + '"/></svg>';
  window.PF = { LOGO, I };

  const NAVS = {
    admin: [['dashboard','لوحة التحكم','layout-dashboard','admin-dashboard.html'],['users','المستخدمون','users','admin-users.html'],['pharmacies','الصيدليات','square-plus','admin-pharmacies.html'],['requests','طلبات الأدوية','pill','admin-requests.html'],['reviews','التقييمات','star','admin-reviews.html'],['analytics','التحليلات والتقارير','bar-chart','admin-analytics.html'],['notifications','الإشعارات','bell','admin-notifications.html',3],['settings','الإعدادات','sliders','admin-settings.html']],
    pharmacy: [['inbox','الطلبات الواردة','inbox','ph-inbox.html',2],['active','الردود النشطة','clock','ph-active.html'],['history','سجل الطلبات','file-text','ph-history.html'],['profile','الملف ومواعيد العمل','square-plus','ph-profile.html'],['notifications','الإشعارات','bell','ph-notifications.html',3]]
  };
  const ACCOUNTS = { admin: ['أس', 'أحمد سمير', 'مشرف عام'], pharmacy: ['صن', 'صيدلية النور', 'د. محمد عادل'] };

  function sidebar(role, active) {
    let h = '<aside class="sidebar"><div class="brand">' + LOGO(40) + '<div><div class="name">Pharma Finder</div><div class="sub">فارما فايندر · سوهاج</div></div></div>';
    h += '<div style="height:22px"></div><div class="over" style="opacity:.5">' + (role === 'admin' ? 'الإدارة' : 'الصيدلية') + '</div>';
    for (const n of NAVS[role]) h += '<a href="' + n[3] + '" class="nav-item' + (n[0] === active ? ' active' : '') + '">' + I(n[2]) + '<span>' + n[1] + '</span>' + (n[4] ? '<span class="n">' + n[4] + '</span>' : '') + '</a>';
    const ac = ACCOUNTS[role];
    if (role === 'pharmacy') h += '<div class="account" style="margin-top:auto;margin-bottom:8px;background:rgba(21,154,145,.18)"><span class="dotc" style="background:#3DD9B4;width:10px;height:10px"></span><div class="grow"><div class="l13 t-white">تستقبل الطلبات</div><div class="c12 t-white" style="opacity:.64">مفتوحة لحد 11:00 م</div></div><span class="toggle on"></span></div>';
    h += '<div class="account"' + (role === 'pharmacy' ? ' style="margin-top:0"' : '') + '><span class="av">' + ac[0] + '</span><div class="grow"><div class="l14 t-white">' + ac[1] + '</div><div class="c12 t-white" style="opacity:.64">' + ac[2] + '</div></div>' + I('log-out') + '</div></aside>';
    return h;
  }
  function topbar(b, extra) {
    let h = '<header class="topbar"><div><div class="h2">' + b.dataset.title + '</div>' + (b.dataset.sub ? '<div class="c12">' + b.dataset.sub + '</div>' : '') + '</div><div class="grow"></div>';
    if (b.dataset.search !== 'off') h += '<div class="input" style="width:300px">' + I('search') + '<span class="v ph">' + (b.dataset.search || 'ابحث برقم الطلب أو اسم الدواء…') + '</span></div>';
    h += '<span class="icbtn">' + I('bell') + '<span class="dot"></span></span>' + (extra || '') + '</header>';
    return h;
  }
  function statusbar() {
    return '<div class="statusbar"><span>9:41</span><span class="row g6">' + I('signal') + I('wifi') + I('battery', 'bat') + '</span></div>';
  }
  function tabbar(active) {
    const t = (k, l, ic, href) => '<a href="' + href + '" class="tab' + (k === active ? ' on' : '') + '"><span class="ind">' + I(ic) + '</span>' + l + '</a>';
    return '<nav class="tabbar">' + t('home','الرئيسية','home','m04-home.html') + t('requests','طلباتي','file-text','m15-my-requests.html') +
      '<a href="m05-search.html" class="fab"><span class="c">' + I('plus') + '</span>طلب جديد</a>' +
      t('notifications','الإشعارات','bell','m17-notifications.html') + t('profile','حسابي','user','m16-profile.html') + '</nav>';
  }

  // map tiles + pins
  function mapSvg(w, h) {
    let s = '<svg class="tiles" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none"><rect width="' + w + '" height="' + h + '" fill="#E4EFED"/>';
    const blocks = [[.05,.05,.12,.12],[.3,.04,.08,.14],[.05,.34,.11,.08],[.46,.33,.08,.09],[.08,.74,.1,.08],[.47,.7,.06,.12],[.88,.06,.1,.12],[.88,.72,.1,.1]];
    for (const b of blocks) s += '<rect x="' + b[0]*w + '" y="' + b[1]*h + '" width="' + b[2]*w + '" height="' + b[3]*h + '" rx="4" fill="#D9E7E4"/>';
    s += '<rect x="' + w*.3 + '" y="' + h*.56 + '" width="' + w*.08 + '" height="' + h*.09 + '" rx="8" fill="#CFE7D6"/><rect x="' + w*.87 + '" y="' + h*.36 + '" width="' + w*.11 + '" height="' + h*.12 + '" rx="8" fill="#CFE7D6"/>';
    s += '<path d="M' + w*.64 + ' -10 C ' + w*.56 + ' ' + h*.3 + ', ' + w*.78 + ' ' + h*.55 + ', ' + w*.68 + ' ' + (h+10) + '" stroke="#BCD9E4" stroke-width="' + Math.max(16, Math.round(w*.05)) + '" fill="none"/>';
    const sm = [[0,.86,1,.9],[.42,0,.44,1],[0,.46,.55,.5],[.05,.13,.6,.12]], big = [[0,.22,1,.3],[0,.66,1,.6],[.22,0,.27,1],[.86,0,.82,1]];
    for (const r of sm) s += '<path d="M' + r[0]*w + ' ' + r[1]*h + ' L ' + r[2]*w + ' ' + r[3]*h + '" stroke="#FFF" stroke-width="5" stroke-linecap="round"/>';
    for (const r of big) s += '<path d="M' + r[0]*w + ' ' + r[1]*h + ' L ' + r[2]*w + ' ' + r[3]*h + '" stroke="#FFF" stroke-width="10" stroke-linecap="round"/>';
    return s + '</svg>';
  }
  const PIN = (k) => { const c = k === 'sel' ? '#123B50' : (k === 'off' ? '#9DB0B9' : '#159A91'); return '<svg width="32" height="40" viewBox="0 0 32 40"><path d="M16 1.5C8 1.5 1.5 7.8 1.5 15.6 1.5 26.2 16 38.5 16 38.5s14.5-12.3 14.5-22.9C30.5 7.8 24 1.5 16 1.5z" fill="' + c + '" stroke="#FFF" stroke-width="2"/><rect x="14" y="8" width="4" height="13" rx="1" fill="#FFF"/><rect x="9.5" y="12.5" width="13" height="4" rx="1" fill="#FFF"/></svg>'; };
  const ME = '<svg width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="21" fill="#159A91" fill-opacity="0.18"/><circle cx="22" cy="22" r="9" fill="#FFF"/><circle cx="22" cy="22" r="6.5" fill="#123B50"/></svg>';

  // charts
  function lines(o) {
    const w = o.w, h = o.h; let max = 0; o.s.forEach(s => s.v.forEach(v => max = Math.max(max, v))); max *= 1.15;
    let s = '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="display:block;width:100%;height:' + h + 'px" preserveAspectRatio="none">';
    for (let g = 0; g <= 4; g++) { const y = Math.round((h - 1) * g / 4) + .5; s += '<line x1="0" y1="' + y + '" x2="' + w + '" y2="' + y + '" stroke="#E2ECEE" stroke-dasharray="' + (g === 4 ? '0' : '4 4') + '"/>'; }
    for (const sr of o.s) { const st = w / (sr.v.length - 1); const d = 'M' + sr.v.map((v, i) => (i * st).toFixed(1) + ' ' + (h - (v / max) * h).toFixed(1)).join(' L ');
      if (sr.area) s += '<path d="' + d + ' L ' + w + ' ' + h + ' L 0 ' + h + ' Z" fill="' + sr.c + '" fill-opacity="0.12"/>';
      s += '<path d="' + d + '" fill="none" stroke="' + sr.c + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"' + (sr.dash ? ' stroke-dasharray="6 5"' : '') + ' vector-effect="non-scaling-stroke"/>'; }
    return s + '</svg>';
  }
  function bars(o) {
    const w = o.w, h = o.h, max = Math.max(...o.v) * 1.12, n = o.v.length, gap = w / n, bw = Math.min(o.bw || 28, gap * .6);
    let s = '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="display:block;width:100%;height:' + h + 'px" preserveAspectRatio="none">';
    for (let g = 0; g <= 4; g++) { const y = Math.round((h - 1) * g / 4) + .5; s += '<line x1="0" y1="' + y + '" x2="' + w + '" y2="' + y + '" stroke="#E2ECEE" stroke-dasharray="' + (g === 4 ? '0' : '4 4') + '"/>'; }
    o.v.forEach((v, i) => { const bh = Math.max(4, (v / max) * h), x = i * gap + (gap - bw) / 2; s += '<rect x="' + x.toFixed(1) + '" y="' + (h - bh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="' + Math.min(6, bw / 2) + '" fill="' + (i === o.hi ? '#123B50' : (o.c || '#159A91')) + '"/>'; });
    return s + '</svg>';
  }
  function donut(o) {
    const size = o.size, th = o.th || 18, r = (size - th) / 2, cx = size / 2, tot = o.s.reduce((a, x) => a + x[0], 0); let a0 = -Math.PI / 2;
    let s = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">';
    for (const g of o.s) { const a1 = a0 + (g[0] / tot) * Math.PI * 2 - .05; const large = (a1 - a0) > Math.PI ? 1 : 0;
      s += '<path d="M' + (cx + r * Math.cos(a0)).toFixed(2) + ' ' + (cx + r * Math.sin(a0)).toFixed(2) + ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + (cx + r * Math.cos(a1)).toFixed(2) + ' ' + (cx + r * Math.sin(a1)).toFixed(2) + '" stroke="' + g[1] + '" stroke-width="' + th + '" fill="none"/>'; a0 = a1 + .05; }
    return s + '</svg>';
  }
  function ring(o) {
    const size = o.size, th = o.th || 12, r = (size - th) / 2, c = 2 * Math.PI * r;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" style="transform:rotate(-90deg)"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke="' + (o.track || '#E2F4F2') + '" stroke-width="' + th + '" fill="none"/><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke="' + (o.c || '#159A91') + '" stroke-width="' + th + '" fill="none" stroke-linecap="round" stroke-dasharray="' + (c * o.p).toFixed(1) + ' ' + c.toFixed(1) + '"/></svg>';
  }

  function render() {
    const b = document.body;
    if (b.dataset.web) {
      const content = document.getElementById('content');
      const extra = document.getElementById('top-extra');
      const wrap = document.createElement('div'); wrap.className = 'web';
      wrap.innerHTML = sidebar(b.dataset.web, b.dataset.active) + '<div class="main">' + topbar(b, extra ? extra.innerHTML : '') + '</div>';
      content.classList.add('content'); wrap.querySelector('.main').appendChild(content);
      const over = document.getElementById('over'); if (over) { wrap.appendChild(over); over.style.display = 'contents'; }
      b.prepend(wrap);
    }
    if (b.dataset.phone !== undefined) {
      const scr = document.getElementById('screen'); scr.classList.add('screen');
      const ph = document.createElement('div'); ph.className = 'phone ' + (b.dataset.phone || '');
      ph.innerHTML = statusbar(); ph.appendChild(scr);
      if (b.dataset.tab) ph.insertAdjacentHTML('beforeend', tabbar(b.dataset.tab));
      const over = document.getElementById('over'); if (over) { ph.appendChild(over); over.style.display = 'contents'; }
      b.prepend(ph);
    }
    document.querySelectorAll('[data-logo]').forEach(el => { el.innerHTML = LOGO(+el.dataset.logo || 40, el.dataset.light !== undefined); });
    document.querySelectorAll('[data-map]').forEach(el => {
      const w = el.offsetWidth || +el.dataset.w, h = el.offsetHeight || +el.dataset.h; const pins = JSON.parse(el.dataset.map || '[]');
      let s = mapSvg(w, h);
      for (const p of pins) { s += '<span class="pin ' + (p.k === 'me' ? 'me' : '') + '" style="left:' + p.x * 100 + '%;top:' + p.y * 100 + '%">' + (p.k === 'me' ? ME : PIN(p.k)) + '</span>';
        if (p.l) s += '<span class="pin-label ' + (p.k === 'sel' ? 'sel' : '') + '" style="left:' + p.x * 100 + '%;top:calc(' + p.y * 100 + '% - ' + (p.k === 'me' ? 26 : 46) + 'px)">' + p.l + '</span>'; }
      el.insertAdjacentHTML('afterbegin', s);
    });
    document.querySelectorAll('[data-lines]').forEach(el => el.innerHTML = lines(JSON.parse(el.dataset.lines)));
    document.querySelectorAll('[data-bars]').forEach(el => el.innerHTML = bars(JSON.parse(el.dataset.bars)));
    document.querySelectorAll('[data-donut]').forEach(el => el.innerHTML = donut(JSON.parse(el.dataset.donut)));
    document.querySelectorAll('[data-ring]').forEach(el => el.insertAdjacentHTML('afterbegin', ring(JSON.parse(el.dataset.ring))));
    document.querySelectorAll('[data-stars]').forEach(el => { const n = +el.dataset.stars; let s = ''; for (let i = 0; i < 5; i++) s += '<i data-i="star-fill"' + (i < n ? '' : ' class="off"') + '></i>'; el.innerHTML = s; el.classList.add('stars'); });
    document.querySelectorAll('i[data-i]').forEach(el => { el.innerHTML = icon(el.dataset.i); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
})();
