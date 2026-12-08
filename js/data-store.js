/* ==========================================================================
   data-store.js - THE SERVICE LAYER.
   Every page talks to data only through this file. Each method is async and
   returns a JSON-shaped response: { success, data, message, meta }.

   To connect a real backend later (Django REST + PostgreSQL), replace the
   bodies of these methods with fetch('/api/subscribers/') calls. The UI
   pages do not need to change.
   ========================================================================== */
(function () {
  const STORAGE_KEY = "isp_saas_db_v1";
  const NETWORK_DELAY = 350; // ms, simulates network latency so loaders show

  const wait = (ms = NETWORK_DELAY) => new Promise((r) => setTimeout(r, ms));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const ok = (data, message = "OK", meta) => ({ success: true, data, message, meta });
  const fail = (message, data = null) => ({ success: false, data, message });

  /* ---------- Persistence ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* corrupt data: fall through to seed */ }
    return seedDb();
  }

  function save(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  function seedDb() {
    const db = clone(window.SEED_DATA);
    db.contacts = [];
    db.notifications = [];
    db.nextIds = {};
    save(db);
    return db;
  }

  let db = load();

  function nextId(table) {
    const list = db[table] || [];
    const max = list.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
    return max + 1;
  }

  /* ---------- Helpers ---------- */
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

  function computeSubscriberStatus(s) {
    return s.expiryDate >= todayStr() && !s.suspended ? "Active" : "Expired";
  }

  function computeBillStatus(b) {
    if (b.status === "Unpaid" && b.dueDate < todayStr()) return "Overdue";
    return b.status;
  }

  function enrichSubscriber(s) {
    const pkg = db.packages.find((p) => p.id === s.packageId);
    return { ...s, status: computeSubscriberStatus(s), packageName: pkg ? pkg.name : "—", price: pkg ? pkg.price : 0 };
  }

  function enrichBill(b) {
    const sub = db.subscribers.find((s) => s.id === b.subscriberId);
    return { ...b, status: computeBillStatus(b), subscriberName: sub ? sub.name : "Unknown" };
  }

  function enrichPayment(p) {
    const sub = db.subscribers.find((s) => s.id === p.subscriberId);
    return { ...p, subscriberName: sub ? sub.name : "Unknown" };
  }

  function enrichComplaint(c) {
    const sub = db.subscribers.find((s) => s.id === c.subscriberId);
    return { ...c, subscriberName: sub ? sub.name : "Unknown" };
  }

  function paginate(list, page = 1, pageSize = 10) {
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize;
    return {
      items: list.slice(start, start + pageSize),
      meta: { page: safePage, pageSize, total, totalPages }
    };
  }

  function matchSearch(obj, q) {
    if (!q) return true;
    const needle = q.toLowerCase();
    return Object.values(obj).some((v) => String(v ?? "").toLowerCase().includes(needle));
  }

  /* ---------- Public API ---------- */
  const DataStore = {
    /** Reset the whole database back to the seed data. */
    async resetDemo() {
      await wait(200);
      db = seedDb();
      return ok(null, "Demo data restored");
    },

    /* ----- Packages ----- */
    async listPackages({ search = "" } = {}) {
      await wait();
      const list = db.packages
        .filter((p) => matchSearch(p, search))
        .map((p) => ({ ...p, subscriberCount: db.subscribers.filter((s) => s.packageId === p.id).length }));
      return ok(list, "Packages loaded");
    },
    async getPackage(id) {
      await wait(150);
      const p = db.packages.find((x) => x.id === Number(id));
      return p ? ok(clone(p)) : fail("Package not found");
    },
    async createPackage(payload) {
      await wait();
      const rec = { id: nextId("packages"), ...payload };
      db.packages.push(rec);
      save(db);
      return ok(rec, "Package created");
    },
    async updatePackage(id, payload) {
      await wait();
      const i = db.packages.findIndex((x) => x.id === Number(id));
      if (i < 0) return fail("Package not found");
      db.packages[i] = { ...db.packages[i], ...payload };
      save(db);
      return ok(db.packages[i], "Package updated");
    },
    async deletePackage(id) {
      await wait();
      if (db.subscribers.some((s) => s.packageId === Number(id))) {
        return fail("This package is assigned to subscribers. Move them first.");
      }
      db.packages = db.packages.filter((x) => x.id !== Number(id));
      save(db);
      return ok(null, "Package deleted");
    },

    /* ----- Subscribers ----- */
    async listSubscribers({ search = "", status = "", packageId = "", page = 1, pageSize = 10 } = {}) {
      await wait();
      let list = db.subscribers.map(enrichSubscriber);
      list = list.filter((s) => matchSearch(s, search));
      if (status) list = list.filter((s) => s.status === status);
      if (packageId) list = list.filter((s) => String(s.packageId) === String(packageId));
      const { items, meta } = paginate(list, page, pageSize);
      return ok(items, "Subscribers loaded", meta);
    },
    async getSubscriber(id) {
      await wait(150);
      const s = db.subscribers.find((x) => x.id === Number(id));
      return s ? ok(enrichSubscriber(s)) : fail("Subscriber not found");
    },
    async createSubscriber(payload) {
      await wait();
      if (db.subscribers.some((s) => s.username === payload.username)) return fail("Username already exists");
      const rec = { id: nextId("subscribers"), suspended: false, ...payload };
      db.subscribers.push(rec);
      save(db);
      return ok(enrichSubscriber(rec), "Subscriber added");
    },
    async updateSubscriber(id, payload) {
      await wait();
      if (db.subscribers.some((s) => s.username === payload.username && s.id !== Number(id))) {
        return fail("Username already exists");
      }
      const i = db.subscribers.findIndex((x) => x.id === Number(id));
      if (i < 0) return fail("Subscriber not found");
      db.subscribers[i] = { ...db.subscribers[i], ...payload };
      save(db);
      return ok(enrichSubscriber(db.subscribers[i]), "Subscriber updated");
    },
    async deleteSubscriber(id) {
      await wait();
      db.subscribers = db.subscribers.filter((x) => x.id !== Number(id));
      save(db);
      return ok(null, "Subscriber deleted");
    },
    /** Renew: extend expiry by package period and create a bill. */
    async renewSubscriber(id) {
      await wait();
      const s = db.subscribers.find((x) => x.id === Number(id));
      if (!s) return fail("Subscriber not found");
      const pkg = db.packages.find((p) => p.id === s.packageId);
      const base = s.expiryDate > todayStr() ? s.expiryDate : todayStr();
      const newExpiry = new Date(new Date(base).getTime() + (pkg?.periodDays || 30) * 86400000).toISOString().slice(0, 10);
      s.expiryDate = newExpiry;
      s.suspended = false;
      db.bills.push({
        id: nextId("bills"),
        billNumber: nextBillNumber(),
        subscriberId: s.id,
        amount: pkg?.price || 0,
        dueDate: newExpiry,
        status: "Unpaid",
        createdAt: todayStr()
      });
      save(db);
      return ok(enrichSubscriber(s), "Connection renewed and bill created");
    },
    async setSubscriberSuspended(id, suspended) {
      await wait();
      const s = db.subscribers.find((x) => x.id === Number(id));
      if (!s) return fail("Subscriber not found");
      s.suspended = suspended;
      save(db);
      return ok(enrichSubscriber(s), suspended ? "Connection suspended" : "Connection activated");
    },

    /* ----- Bills ----- */
    async listBills({ search = "", status = "", page = 1, pageSize = 10 } = {}) {
      await wait();
      let list = db.bills.map(enrichBill).filter((b) => matchSearch(b, search));
      if (status) list = list.filter((b) => b.status === status);
      const { items, meta } = paginate(list, page, pageSize);
      return ok(items, "Bills loaded", meta);
    },
    async createBill(payload) {
      await wait();
      const rec = { id: nextId("bills"), billNumber: nextBillNumber(), status: "Unpaid", createdAt: todayStr(), ...payload };
      db.bills.push(rec);
      save(db);
      return ok(enrichBill(rec), "Bill created");
    },
    async updateBill(id, payload) {
      await wait();
      const i = db.bills.findIndex((x) => x.id === Number(id));
      if (i < 0) return fail("Bill not found");
      db.bills[i] = { ...db.bills[i], ...payload };
      save(db);
      return ok(enrichBill(db.bills[i]), "Bill updated");
    },
    async deleteBill(id) {
      await wait();
      db.bills = db.bills.filter((x) => x.id !== Number(id));
      save(db);
      return ok(null, "Bill deleted");
    },
    /** One bill per active subscriber for the current month, skipping duplicates. */
    async generateMonthlyBills() {
      await wait();
      const month = todayStr().slice(0, 7);
      let created = 0;
      let skipped = 0;
      db.subscribers.forEach((s) => {
        if (computeSubscriberStatus(s) !== "Active") return;
        const exists = db.bills.some((b) => b.subscriberId === s.id && b.dueDate.startsWith(month));
        if (exists) { skipped++; return; }
        const pkg = db.packages.find((p) => p.id === s.packageId);
        db.bills.push({
          id: nextId("bills"),
          billNumber: nextBillNumber(),
          subscriberId: s.id,
          amount: pkg?.price || 0,
          dueDate: `${month}-28`,
          status: "Unpaid",
          createdAt: todayStr()
        });
        created++;
      });
      save(db);
      return ok({ created, skipped }, `${created} bills created, ${skipped} skipped`);
    },

    /* ----- Payments ----- */
    async listPayments({ search = "", method = "", page = 1, pageSize = 10 } = {}) {
      await wait();
      let list = db.payments.map(enrichPayment).filter((p) => matchSearch(p, search));
      if (method) list = list.filter((p) => p.method === method);
      list.sort((a, b) => (a.date < b.date ? 1 : -1));
      const { items, meta } = paginate(list, page, pageSize);
      return ok(items, "Payments loaded", meta);
    },
    /** Adding a payment marks the linked bill Paid if the amount covers it. */
    async createPayment(payload) {
      await wait();
      if (db.payments.some((p) => p.transactionId === payload.transactionId)) {
        return fail("Transaction ID already exists");
      }
      const rec = { id: nextId("payments"), ...payload };
      db.payments.push(rec);
      if (payload.billId) {
        const bill = db.bills.find((b) => b.id === Number(payload.billId));
        if (bill && Number(payload.amount) >= bill.amount) bill.status = "Paid";
      }
      save(db);
      return ok(enrichPayment(rec), "Payment recorded");
    },
    async deletePayment(id) {
      await wait();
      db.payments = db.payments.filter((x) => x.id !== Number(id));
      save(db);
      return ok(null, "Payment deleted");
    },

    /* ----- Complaints ----- */
    async listComplaints({ search = "", status = "", page = 1, pageSize = 10, technician = "" } = {}) {
      await wait();
      let list = db.complaints.map(enrichComplaint).filter((c) => matchSearch(c, search));
      if (status) list = list.filter((c) => c.status === status);
      if (technician) list = list.filter((c) => c.technician === technician);
      const { items, meta } = paginate(list, page, pageSize);
      return ok(items, "Complaints loaded", meta);
    },
    async createComplaint(payload) {
      await wait();
      const rec = {
        id: nextId("complaints"),
        complaintId: `CMP-${2000 + nextId("complaints")}`,
        date: todayStr(),
        status: "Pending",
        technician: "",
        ...payload
      };
      db.complaints.push(rec);
      save(db);
      return ok(enrichComplaint(rec), "Complaint logged");
    },
    async updateComplaint(id, payload) {
      await wait();
      const i = db.complaints.findIndex((x) => x.id === Number(id));
      if (i < 0) return fail("Complaint not found");
      db.complaints[i] = { ...db.complaints[i], ...payload };
      save(db);
      return ok(enrichComplaint(db.complaints[i]), "Complaint updated");
    },
    async deleteComplaint(id) {
      await wait();
      db.complaints = db.complaints.filter((x) => x.id !== Number(id));
      save(db);
      return ok(null, "Complaint deleted");
    },

    /* ----- Dashboard statistics (computed from stored data) ----- */
    async getStats() {
      await wait(200);
      const subs = db.subscribers.map(enrichSubscriber);
      const bills = db.bills.map(enrichBill);
      const month = todayStr().slice(0, 7);
      const monthlyRevenue = db.payments
        .filter((p) => p.date.startsWith(month))
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);
      return ok({
        totalSubscribers: subs.length,
        activeSubscribers: subs.filter((s) => s.status === "Active").length,
        expiredSubscribers: subs.filter((s) => s.status === "Expired").length,
        totalPackages: db.packages.length,
        monthlyRevenue,
        pendingPayments: db.saasPayments.filter((p) => p.status === "Pending").length,
        unpaidBills: bills.filter((b) => b.status !== "Paid").length,
        openComplaints: db.complaints.filter((c) => c.status !== "Resolved").length
      }, "Stats computed");
    },
    /** Last 6 months revenue for the line chart. */
    async getRevenueTrend() {
      await wait(150);
      const out = [];
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = dt.toISOString().slice(0, 7);
        const label = dt.toLocaleString("en", { month: "short" });
        const value = db.payments.filter((p) => p.date.startsWith(key)).reduce((s, p) => s + Number(p.amount), 0);
        out.push({ label, value });
      }
      return ok(out);
    },
    async getSubscriberStatusCounts() {
      await wait(120);
      const subs = db.subscribers.map(enrichSubscriber);
      return ok({
        Active: subs.filter((s) => s.status === "Active").length,
        Expired: subs.filter((s) => s.status === "Expired").length,
        Suspended: db.subscribers.filter((s) => s.suspended).length
      });
    },
    async getExpiryAlerts() {
      await wait(150);
      const t = todayStr();
      const list = db.subscribers.map(enrichSubscriber).filter((s) => {
        const days = daysBetween(t, s.expiryDate);
        return days <= 7; // expiring within 7 days or already expired
      });
      return ok(list.map((s) => ({ ...s, daysLeft: daysBetween(t, s.expiryDate) })));
    },
    async getRecentPayments(limit = 5) {
      await wait(120);
      return ok(db.payments.map(enrichPayment).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, limit));
    },
    async getRecentSubscribers(limit = 5) {
      await wait(120);
      return ok(db.subscribers.map(enrichSubscriber).slice(-limit).reverse());
    },

    /* ----- Notifications ----- */
    async getNotifications() {
      await wait(100);
      const t = todayStr();
      const alerts = db.subscribers.map(enrichSubscriber).filter((s) => daysBetween(t, s.expiryDate) <= 7).map((s) => ({
        id: `exp-${s.id}`,
        text: s.status === "Expired"
          ? `${s.name} connection expired on ${s.expiryDate}`
          : `${s.name} expires on ${s.expiryDate}`,
        kind: s.status === "Expired" ? "danger" : "warning"
      }));
      const read = db.notifications || [];
      return ok(alerts.map((a) => ({ ...a, read: read.includes(a.id) })));
    },
    async markNotificationsRead(ids) {
      await wait(80);
      db.notifications = Array.from(new Set([...(db.notifications || []), ...ids]));
      save(db);
      return ok(null, "Marked as read");
    },

    /* ----- Tenants (super admin) ----- */
    async listTenants({ search = "", status = "" } = {}) {
      await wait();
      let list = db.tenants.filter((t) => matchSearch(t, search));
      if (status) list = list.filter((t) => t.status === status);
      return ok(list, "Tenants loaded");
    },
    async getTenant(id) {
      await wait(150);
      const t = db.tenants.find((x) => x.id === id);
      return t ? ok(clone(t)) : fail("Tenant not found");
    },
    async updateTenant(id, payload) {
      await wait();
      const i = db.tenants.findIndex((x) => x.id === id);
      if (i < 0) return fail("Tenant not found");
      db.tenants[i] = { ...db.tenants[i], ...payload };
      save(db);
      return ok(db.tenants[i], "Tenant updated");
    },
    async setTenantBlocked(id, blocked) {
      await wait();
      const t = db.tenants.find((x) => x.id === id);
      if (!t) return fail("Tenant not found");
      t.blocked = blocked;
      save(db);
      return ok(t, blocked ? "Tenant blocked" : "Tenant unblocked");
    },
    async registerTenant(payload) {
      await wait(600);
      if (db.tenants.some((t) => t.email === payload.email)) return fail("An account with this email already exists");
      const id = `T-${1000 + db.tenants.length + 1}`;
      const rec = {
        id,
        businessName: payload.businessName,
        owner: payload.owner,
        email: payload.email,
        phone: payload.phone,
        city: payload.city,
        address: "",
        status: "Pending",
        subscriptionExpiry: todayStr(),
        registeredOn: todayStr(),
        blocked: false,
        plan: payload.plan
      };
      db.tenants.push(rec);
      db.users = db.users || [];
      db.users.push({
        id: `u-${id}`, role: "staff", username: payload.email, password: payload.password,
        name: payload.owner, tenantId: id
      });
      save(db);
      return ok(rec, "Workspace created. Awaiting activation.");
    },
    async listSaasPayments({ status = "", method = "", tenantId = "" } = {}) {
      await wait();
      let list = db.saasPayments.slice();
      if (status) list = list.filter((p) => p.status === status);
      if (method) list = list.filter((p) => p.method === method);
      if (tenantId) list = list.filter((p) => p.tenantId === tenantId);
      return ok(list.map((p) => ({ ...p, tenantName: (db.tenants.find((t) => t.id === p.tenantId) || {}).businessName || "—" })));
    },
    async createSaasPayment(payload) {
      await wait(500);
      const rec = { id: nextId("saasPayments"), status: "Pending", reason: "", date: todayStr(), ...payload };
      db.saasPayments.push(rec);
      save(db);
      return ok(rec, "Payment submitted for review");
    },
    /** Approving extends the tenant's subscription by 30 days. */
    async reviewSaasPayment(id, decision, reason = "") {
      await wait();
      const p = db.saasPayments.find((x) => x.id === Number(id));
      if (!p) return fail("Payment not found");
      p.status = decision;
      p.reason = reason;
      if (decision === "Approved") {
        const t = db.tenants.find((x) => x.id === p.tenantId);
        if (t) {
          const base = t.subscriptionExpiry > todayStr() ? t.subscriptionExpiry : todayStr();
          t.subscriptionExpiry = new Date(new Date(base).getTime() + 30 * 86400000).toISOString().slice(0, 10);
          t.status = "Active";
        }
      }
      save(db);
      return ok(p, decision === "Approved" ? "Payment approved, subscription extended" : "Payment rejected");
    },
    async listPlans() {
      await wait(120);
      return ok(clone(db.plans));
    },
    async updatePlan(id, payload) {
      await wait();
      const i = db.plans.findIndex((p) => p.id === id);
      if (i < 0) return fail("Plan not found");
      db.plans[i] = { ...db.plans[i], ...payload };
      save(db);
      return ok(db.plans[i], "Plan updated");
    },

    /* ----- Business profile (tenant) ----- */
    async getSettings() {
      await wait(120);
      return ok(clone(db.settings));
    },
    async updateSettings(payload) {
      await wait();
      db.settings = { ...db.settings, ...payload };
      save(db);
      return ok(db.settings, "Business profile saved");
    },

    /* ----- Contact messages ----- */
    async createContactMessage(payload) {
      await wait(500);
      db.contacts = db.contacts || [];
      db.contacts.push({ id: db.contacts.length + 1, ...payload, date: todayStr() });
      save(db);
      return ok(null, "Message sent");
    },

    /* ----- Subscriber self-service helpers ----- */
    async getMySubscriber(subscriberId) {
      await wait(150);
      const s = db.subscribers.find((x) => x.id === Number(subscriberId));
      return s ? ok(enrichSubscriber(s)) : fail("Subscriber profile not found");
    },
    async listMyBills(subscriberId) {
      await wait();
      return ok(db.bills.filter((b) => b.subscriberId === Number(subscriberId)).map(enrichBill));
    },
    async listMyPayments(subscriberId) {
      await wait();
      return ok(db.payments.filter((p) => p.subscriberId === Number(subscriberId)).map(enrichPayment));
    },
    async listMyComplaints(subscriberId) {
      await wait();
      return ok(db.complaints.filter((c) => c.subscriberId === Number(subscriberId)).map(enrichComplaint));
    },
    /** Simulated pay: marks bill Paid and records a payment. */
    async payBill(billId, method) {
      await wait(700);
      const b = db.bills.find((x) => x.id === Number(billId));
      if (!b) return fail("Bill not found");
      b.status = "Paid";
      db.payments.push({
        id: nextId("payments"),
        transactionId: `TXN${Date.now().toString().slice(-7)}`,
        subscriberId: b.subscriberId,
        billId: b.id,
        method,
        amount: b.amount,
        date: todayStr()
      });
      save(db);
      return ok(null, "Payment successful (simulated)");
    },

    /* ----- Users (auth lookup) ----- */
    async findUser(username, password) {
      await wait(500);
      const u = (db.users || []).find((x) => x.username.toLowerCase() === String(username).toLowerCase() && x.password === password);
      return u ? ok(clone(u), "Signed in") : fail("Invalid username or password");
    }
  };

  function nextBillNumber() {
    const n = db.bills.reduce((m, b) => {
      const num = parseInt(String(b.billNumber || "").replace(/\D/g, ""), 10) || 0;
      return Math.max(m, num);
    }, 1000) + 1;
    return `BILL-${String(n).padStart(5, "0")}`;
  }

  window.DataStore = DataStore;
})();