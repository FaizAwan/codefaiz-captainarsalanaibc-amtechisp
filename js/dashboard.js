/* ==========================================================================
   dashboard.js - Role-aware dashboard. Shows staff/technician overview or
   the subscriber's own connection view depending on the session role.
   Charts are plain inline SVG (no library) for speed and accessibility.
   ========================================================================== */
(function () {
  const session = Auth.guard();
  if (!session) return;

  const esc = App.esc;
  const money = App.money;

  /** Simple bar-line chart rendered as SVG with an accessible text summary. */
  function revenueChart(points) {
    const w = 600, h = 240, pad = 36;
    const max = Math.max(1, ...points.map((p) => p.value));
    const step = (w - pad * 2) / Math.max(1, points.length - 1);
    const coords = points.map((p, i) => ({
      x: pad + i * step,
      y: h - pad - (p.value / max) * (h - pad * 2),
      label: p.label,
      value: p.value
    }));
    const line = coords.map((c, i) => `${i ? "L" : "M"}${c.x},${c.y}`).join(" ");
    const area = `${line} L${coords[coords.length - 1].x},${h - pad} L${coords[0].x},${h - pad} Z`;
    const summary = points.map((p) => `${p.label}: ${money(p.value)}`).join(", ");
    return `
      <figure style="margin:0">
        <svg viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="rev-title rev-desc">
          <title id="rev-title">Monthly revenue trend</title>
          <desc id="rev-desc">${esc(summary)}</desc>
          <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="#cbd5e1"/>
          <path d="${area}" fill="#1565c0" opacity="0.12"/>
          <path d="${line}" fill="none" stroke="#1565c0" stroke-width="3" stroke-linejoin="round"/>
          ${coords.map((c) => `
            <circle cx="${c.x}" cy="${c.y}" r="5" fill="#1565c0"/>
            <text x="${c.x}" y="${h - 12}" text-anchor="middle" font-size="13" fill="#475569">${esc(c.label)}</text>
            <text x="${c.x}" y="${c.y - 12}" text-anchor="middle" font-size="12" fill="#0b1f3a">${esc(Math.round(c.value / 1000))}k</text>`).join("")}
        </svg>
        <figcaption class="chart-summary">${esc(summary)}</figcaption>
      </figure>`;
  }

  /** Donut chart for subscriber status distribution. */
  function donutChart(counts) {
    const entries = [
      ["Active", counts.Active, "#15803d"],
      ["Expired", counts.Expired, "#b91c1c"],
      ["Suspended", counts.Suspended, "#c2410c"]
    ];
    const total = entries.reduce((s, e) => s + e[1], 0) || 1;
    const r = 60, c = 2 * Math.PI * r;
    let offset = 0;
    const segs = entries.map(([label, val, color]) => {
      const len = (val / total) * c;
      const seg = `<circle r="${r}" cx="90" cy="90" fill="none" stroke="${color}" stroke-width="28"
        stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 90 90)"/>`;
      offset += len;
      return seg;
    }).join("");
    const summary = entries.map(([l, v]) => `${l} ${v}`).join(", ");
    return `
      <figure style="margin:0;display:flex;gap:var(--space-5);align-items:center;flex-wrap:wrap">
        <svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-labelledby="donut-title donut-desc">
          <title id="donut-title">Subscriber status distribution</title>
          <desc id="donut-desc">${esc(summary)}</desc>
          ${segs}
          <text x="90" y="96" text-anchor="middle" font-size="22" font-weight="700" fill="#0b1f3a">${total}</text>
        </svg>
        <figcaption>
          <div class="status-legend" style="flex-direction:column;gap:8px">
            ${entries.map(([l, v, col]) => `<span><span class="status-legend__dot" style="background:${col}"></span>${l}: <strong>${v}</strong></span>`).join("")}
          </div>
        </figcaption>
      </figure>`;
  }

  /* ---------- Staff / technician dashboard ---------- */
  async function renderStaff() {
    const root = document.getElementById("dash-root");
    root.innerHTML = `
      <div class="page-header">
        <div>
          <h1>Welcome back, ${esc(session.name)}</h1>
          <p class="page-header__desc">Here is what is happening with your ISP today.</p>
        </div>
        <div class="quick-actions no-print" role="group" aria-label="Quick actions">
          <a class="btn btn--primary" href="subscribers.html?new=1">Add Subscriber</a>
          <a class="btn btn--outline" href="bills.html?generate=1">Generate Bills</a>
          <a class="btn btn--outline" href="payments.html?new=1">Record Payment</a>
          <a class="btn btn--outline" href="complaints.html?new=1">Log Complaint</a>
        </div>
      </div>
      <section aria-labelledby="stats-h" class="section-stack">
        <h2 id="stats-h" class="sr-only">Key statistics</h2>
        <div class="stat-grid" id="stat-grid"><div class="spinner" role="status" aria-label="Loading"></div></div>
      </section>
      <div class="dashboard-grid">
        <section class="card" aria-labelledby="rev-h">
          <h2 id="rev-h" class="card__title">Monthly revenue trend</h2>
          <div class="chart-box" id="rev-chart"><div class="spinner"></div></div>
        </section>
        <section class="card" aria-labelledby="donut-h">
          <h2 id="donut-h" class="card__title">Subscriber status</h2>
          <div id="donut-chart"><div class="spinner"></div></div>
        </section>
      </div>
      <div class="dashboard-grid dashboard-grid--equal">
        <section class="card" aria-labelledby="pay-h">
          <h2 id="pay-h" class="card__title">Recent payments</h2>
          <div class="table-wrap"><table class="table table--stack"><thead><tr><th>Transaction</th><th>Subscriber</th><th>Method</th><th>Amount</th><th>Date</th></tr></thead><tbody id="recent-pay"></tbody></table></div>
        </section>
        <section class="card" aria-labelledby="sub-h">
          <h2 id="sub-h" class="card__title">Recent subscribers</h2>
          <div class="table-wrap"><table class="table table--stack"><thead><tr><th>Name</th><th>Package</th><th>Expiry</th><th>Status</th></tr></thead><tbody id="recent-sub"></tbody></table></div>
        </section>
      </div>
      <section class="card" style="margin-top:var(--space-5)" aria-labelledby="exp-h">
        <h2 id="exp-h" class="card__title">Expired and expiring connections</h2>
        <div class="grid-3" id="expiry-cards"></div>
      </section>`;

    const [stats, trend, counts, payments, subs, alerts] = await Promise.all([
      DataStore.getStats(),
      DataStore.getRevenueTrend(),
      DataStore.getSubscriberStatusCounts(),
      DataStore.getRecentPayments(5),
      DataStore.getRecentSubscribers(5),
      DataStore.getExpiryAlerts()
    ]);

    const s = stats.data;
    const cards = [
      ["Total Subscribers", s.totalSubscribers, "users", "subscribers.html", "All registered"],
      ["Active Subscribers", s.activeSubscribers, "check", "subscribers.html?status=Active", "Connection live"],
      ["Expired Subscribers", s.expiredSubscribers, "alert", "subscribers.html?status=Expired", "Needs renewal"],
      ["Total Packages", s.totalPackages, "box", "packages.html", "Plans offered"],
      ["Monthly Revenue", money(s.monthlyRevenue), "credit", "payments.html", "This month"],
      ["Pending Payments", s.pendingPayments, "clock", "super-admin.html#approvals", "Awaiting review"],
      ["Unpaid Bills", s.unpaidBills, "file", "bills.html?status=Unpaid", "Open invoices"],
      ["Open Complaints", s.openComplaints, "alert", "complaints.html", "Not yet resolved"]
    ];
    const extraIcons = { check: '<path d="M20 6L9 17l-5-5"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>' };
    document.getElementById("stat-grid").innerHTML = cards.map(([label, value, ic, href, trend2]) => `
      <a class="stat-card" href="${href}" style="color:inherit">
        <div class="stat-card__head">
          <span class="stat-card__label">${label}</span>
          <span class="stat-card__icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${Auth.ICONS[ic] || extraIcons[ic] || ""}</svg></span>
        </div>
        <span class="stat-card__value">${esc(value)}</span>
        <span class="stat-card__trend stat-card__trend--up">${esc(trend2)}</span>
      </a>`).join("");

    document.getElementById("rev-chart").innerHTML = revenueChart(trend.data);
    document.getElementById("donut-chart").innerHTML = donutChart(counts.data);

    document.getElementById("recent-pay").innerHTML = payments.data.map((p) => `
      <tr><td data-label="Transaction">${esc(p.transactionId)}</td><td data-label="Subscriber">${esc(p.subscriberName)}</td>
      <td data-label="Method">${esc(p.method)}</td><td data-label="Amount">${money(p.amount)}</td><td data-label="Date">${esc(p.date)}</td></tr>`).join("")
      || `<tr><td colspan="5" class="muted">No payments yet.</td></tr>`;

    document.getElementById("recent-sub").innerHTML = subs.data.map((x) => `
      <tr><td data-label="Name">${esc(x.name)}</td><td data-label="Package">${esc(x.packageName)}</td>
      <td data-label="Expiry">${esc(x.expiryDate)}</td>
      <td data-label="Status"><span class="badge ${x.status === "Active" ? "badge--success" : "badge--danger"}">${x.status}</span></td></tr>`).join("");

    document.getElementById("expiry-cards").innerHTML = alerts.data.length
      ? alerts.data.map((x) => {
          const overdue = x.daysLeft < 0 ? `${Math.abs(x.daysLeft)} days overdue` : `${x.daysLeft} days left`;
          return `
          <article class="card expired-card" aria-label="${esc(x.name)} connection">
            <h3 style="margin-bottom:4px">${esc(x.name)}</h3>
            <p class="expired-card__meta">${esc(x.packageName)} &middot; ${esc(x.city)}</p>
            <p class="expired-card__meta">Expiry: ${esc(x.expiryDate)} &middot; ${overdue}</p>
            <span class="badge ${x.status === "Active" ? "badge--warning" : "badge--danger"}">${x.status}</span>
          </article>`;
        }).join("")
      : `<p class="muted">No connections expiring in the next 7 days.</p>`;
  }

  /* ---------- Subscriber dashboard ---------- */
  async function renderSubscriber() {
    const root = document.getElementById("dash-root");
    root.innerHTML = `<div class="spinner" role="status" aria-label="Loading"></div>`;
    const [me, bills, payments, complaints] = await Promise.all([
      DataStore.getMySubscriber(session.subscriberId),
      DataStore.listMyBills(session.subscriberId),
      DataStore.listMyPayments(session.subscriberId),
      DataStore.listMyComplaints(session.subscriberId)
    ]);
    if (!me.success) { root.innerHTML = `<div class="alert alert--danger">${esc(me.message)}</div>`; return; }
    const sub = me.data;
    const unpaid = bills.data.filter((b) => b.status !== "Paid");
    const days = Math.round((new Date(sub.expiryDate) - new Date()) / 86400000);

    root.innerHTML = `
      <div class="page-header">
        <div>
          <h1>Hello, ${esc(session.name)}</h1>
          <p class="page-header__desc">Your internet connection at a glance.</p>
        </div>
        <a class="btn btn--primary" href="complaints.html?new=1">Raise a Complaint</a>
      </div>
      ${sub.status === "Expired" ? `<div class="alert alert--danger" role="alert">Your connection expired on ${esc(sub.expiryDate)}. Please pay your outstanding bill to reactivate.</div>` : ""}
      <div class="stat-grid">
        <article class="stat-card"><span class="stat-card__label">Connection status</span>
          <span class="stat-card__value"><span class="badge ${sub.status === "Active" ? "badge--success" : "badge--danger"}">${sub.status}</span></span></article>
        <article class="stat-card"><span class="stat-card__label">Package</span>
          <span class="stat-card__value">${esc(sub.packageName)}</span><span class="stat-card__trend">${money(sub.price)} / month</span></article>
        <article class="stat-card"><span class="stat-card__label">Expiry</span>
          <span class="stat-card__value">${esc(sub.expiryDate)}</span><span class="stat-card__trend">${days >= 0 ? days + " days remaining" : Math.abs(days) + " days overdue"}</span></article>
        <article class="stat-card"><span class="stat-card__label">Unpaid bills</span>
          <span class="stat-card__value">${unpaid.length}</span><a href="bills.html">View bills</a></article>
      </div>
      <div class="grid-2">
        <section class="card"><h2 class="card__title">Connection details</h2>
          <dl class="kv-list"><dt>Username</dt><dd>${esc(sub.username)}</dd><dt>Address</dt><dd>${esc(sub.address)}</dd>
          <dt>Phone</dt><dd>${esc(sub.phone)}</dd><dt>Connected since</dt><dd>${esc(sub.connectionDate)}</dd></dl></section>
        <section class="card"><h2 class="card__title">Recent complaints</h2>
          <ul class="timeline">${complaints.data.slice(0, 3).map((c) => `
            <li class="timeline__item"><strong>${esc(c.complaintId)}</strong> &middot; ${esc(c.details)}
            <span class="badge badge--info">${esc(c.status)}</span></li>`).join("") || `<li class="muted">No complaints.</li>`}</ul></section>
      </div>
      <section class="card" style="margin-top:var(--space-5)"><h2 class="card__title">Payment history</h2>
        <div class="table-wrap"><table class="table table--stack"><thead><tr><th>Transaction</th><th>Method</th><th>Amount</th><th>Date</th></tr></thead><tbody>
        ${payments.data.map((p) => `<tr><td data-label="Transaction">${esc(p.transactionId)}</td><td data-label="Method">${esc(p.method)}</td>
          <td data-label="Amount">${money(p.amount)}</td><td data-label="Date">${esc(p.date)}</td></tr>`).join("") || `<tr><td colspan="4" class="muted">No payments yet.</td></tr>`}
        </tbody></table></div></section>`;
  }

  /* ---------- Entry point ---------- */
  document.addEventListener("DOMContentLoaded", async () => {
    Auth.renderSidebar(session);
    App.initUserChip(session);
    Auth.showFlash();
    App.renderNotifications();
    if (session.role === "subscriber") await renderSubscriber();
    else await renderStaff();
  });
})();