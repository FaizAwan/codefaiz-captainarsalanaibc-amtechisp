/* ==========================================================================
   auth.js - Sessions, login/signup, role-based menus and route guards.
   Session lives in localStorage under "isp_session". Logout clears it.
   ========================================================================== */
(function () {
  const SESSION_KEY = "isp_session";

  const ROLE_LABELS = {
    staff: "Staff",
    technician: "Technician",
    subscriber: "Subscriber",
    superadmin: "Super Admin"
  };

  // Which pages each role may open (file names, relative to the project root)
  const ROLE_PAGES = {
    staff: ["dashboard.html", "subscribers.html", "packages.html", "bills.html", "payments.html", "complaints.html", "settings.html"],
    technician: ["dashboard.html", "complaints.html", "subscribers.html", "settings.html"],
    subscriber: ["dashboard.html", "complaints.html", "bills.html", "payments.html", "settings.html"],
    superadmin: ["super-admin.html", "tenants.html", "settings.html"]
  };

  // Sidebar links per role (label, page, icon key)
  const ROLE_MENUS = {
    staff: [
      ["Dashboard", "dashboard.html", "home"],
      ["Subscribers", "subscribers.html", "users"],
      ["Packages", "packages.html", "box"],
      ["Bills", "bills.html", "file"],
      ["Payments", "payments.html", "credit"],
      ["Complaints", "complaints.html", "alert"],
      ["Business Profile", "settings.html", "settings"]
    ],
    technician: [
      ["Dashboard", "dashboard.html", "home"],
      ["Assigned Complaints", "complaints.html", "alert"],
      ["Subscriber Details", "subscribers.html", "users"],
      ["Settings", "settings.html", "settings"]
    ],
    subscriber: [
      ["My Dashboard", "dashboard.html", "home"],
      ["My Bills", "bills.html", "file"],
      ["Payment History", "payments.html", "credit"],
      ["My Complaints", "complaints.html", "alert"],
      ["Settings", "settings.html", "settings"]
    ],
    superadmin: [
      ["Platform Dashboard", "super-admin.html", "home"],
      ["Tenants", "tenants.html", "users"],
      ["Plans & Approvals", "super-admin.html#approvals", "credit"],
      ["Settings", "settings.html", "settings"]
    ]
  };

  const ICONS = {
    home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    credit: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'
  };

  function icon(name) {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false">${ICONS[name] || ""}</svg>`;
  }

  /* ---------- Session ---------- */
  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { return null; }
  }

  function setSession(user) {
    const session = {
      id: user.id,
      role: user.role,
      roleLabel: ROLE_LABELS[user.role],
      name: user.name,
      username: user.username,
      tenantId: user.tenantId || null,
      subscriberId: user.subscriberId || null,
      loginAt: new Date().toISOString()
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    window.location.href = "login.html";
  }

  /** Home page for each role. */
  function homeFor(role) {
    return role === "superadmin" ? "super-admin.html" : "dashboard.html";
  }

  /** Current page file name, e.g. "bills.html". */
  function currentPage() {
    const p = window.location.pathname.split("/").pop();
    return p || "index.html";
  }

  /**
   * Route guard: call on every protected page.
   * Redirects to login if no session, or to the role's home with a toast
   * if the page is outside the role's permissions.
   */
  function guard() {
    const session = getSession();
    const page = currentPage();
    if (!session) {
      window.location.replace("login.html?next=" + encodeURIComponent(page));
      return null;
    }
    const allowed = ROLE_PAGES[session.role] || [];
    if (!allowed.includes(page)) {
      sessionStorage.setItem("isp_flash", "You do not have access to that page. Redirected to your dashboard.");
      window.location.replace(homeFor(session.role));
      return null;
    }
    return session;
  }

  /** Show any flash message set by a redirect. */
  function showFlash() {
    const msg = sessionStorage.getItem("isp_flash");
    if (msg && window.App) {
      sessionStorage.removeItem("isp_flash");
      App.toast(msg, "warning");
    }
  }

  /** Build the sidebar menu for the session role. */
  function renderSidebar(session) {
    const nav = document.getElementById("sidebar-nav");
    if (!nav) return;
    const page = currentPage();
    nav.innerHTML = (ROLE_MENUS[session.role] || []).map(([label, href, ic]) => {
      const file = href.split("#")[0];
      const current = file === page ? ' aria-current="page"' : "";
      return `<li><a class="sidebar__link" href="${href}"${current}>${icon(ic)}<span>${label}</span></a></li>`;
    }).join("");
  }

  /** Attach logout buttons (any element with data-logout). */
  function bindLogout() {
    document.querySelectorAll("[data-logout]").forEach((b) => b.addEventListener("click", logout));
  }

  /** Toggle password visibility on any .input-group with a toggle button. */
  function bindPasswordToggles() {
    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.getElementById(btn.dataset.togglePassword);
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
        btn.setAttribute("aria-pressed", String(show));
      });
    });
  }

  /** Validate a form field and show an inline error. Returns true if valid. */
  function setFieldError(input, message) {
    const err = document.getElementById(input.id + "-error");
    input.setAttribute("aria-invalid", message ? "true" : "false");
    if (err) err.textContent = message || "";
    return !message;
  }

  /* ---------- Login page ---------- */
  function initLogin() {
    const form = document.getElementById("login-form");
    if (!form) return;
    const roleTabs = form.querySelectorAll("[data-role-tab]");
    const roleHint = document.getElementById("role-hint");
    const hints = {
      staff: "Staff: manage subscribers, bills, payments and complaints.",
      technician: "Technician: handle assigned complaints.",
      subscriber: "Subscriber: view your connection, bills and complaints.",
      superadmin: "Super Admin: manage tenants and SaaS subscriptions."
    };
    let activeRole = "staff";

    const demos = {
      staff: ["staff@demo.pk", "staff123"],
      technician: ["tech@demo.pk", "tech123"],
      subscriber: ["ali.raza", "sub123"],
      superadmin: ["admin@platform.pk", "admin123"]
    };

    function selectRole(role) {
      activeRole = role;
      roleTabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.roleTab === role)));
      roleHint.textContent = hints[role];
    }

    roleTabs.forEach((t) => t.addEventListener("click", () => selectRole(t.dataset.roleTab)));

    document.querySelectorAll("[data-fill-demo]").forEach((b) => {
      b.addEventListener("click", () => {
        const role = b.dataset.fillDemo;
        selectRole(role);
        document.getElementById("login-username").value = demos[role][0];
        document.getElementById("login-password").value = demos[role][1];
        App.toast(`Demo ${ROLE_LABELS[role]} credentials filled`, "info");
      });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const userEl = document.getElementById("login-username");
      const passEl = document.getElementById("login-password");
      const btn = form.querySelector("button[type=submit]");
      let valid = true;
      valid &= setFieldError(userEl, userEl.value.trim() ? "" : "Enter your email or username.");
      valid &= setFieldError(passEl, passEl.value.length >= 6 ? "" : "Password must be at least 6 characters.");
      if (!valid) return;

      App.setLoading(btn, true);
      const res = await DataStore.findUser(userEl.value.trim(), passEl.value);
      App.setLoading(btn, false);

      if (!res.success) {
        App.toast(res.message, "error");
        return;
      }
      if (res.data.role !== activeRole) {
        App.toast(`This account is a ${ROLE_LABELS[res.data.role]} account. Choose that role tab.`, "warning");
        selectRole(res.data.role);
        return;
      }
      // Blocked tenant check
      if (res.data.tenantId) {
        const t = await DataStore.getTenant(res.data.tenantId);
        if (t.success && t.data.blocked) {
          App.toast("This business workspace is blocked. Please contact platform support.", "error");
          return;
        }
      }
      setSession(res.data);
      App.toast("Welcome back, " + res.data.name, "success");
      const next = new URLSearchParams(location.search).get("next");
      setTimeout(() => {
        window.location.href = next && ROLE_PAGES[res.data.role].includes(next) ? next : homeFor(res.data.role);
      }, 400);
    });

    bindPasswordToggles();
  }

  /* ---------- Signup page ---------- */
  function initSignup() {
    const form = document.getElementById("signup-form");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fields = {
        businessName: document.getElementById("su-business"),
        owner: document.getElementById("su-owner"),
        email: document.getElementById("su-email"),
        phone: document.getElementById("su-phone"),
        city: document.getElementById("su-city"),
        password: document.getElementById("su-password"),
        plan: document.getElementById("su-plan")
      };
      const rules = {
        businessName: (v) => v.trim().length >= 3 ? "" : "Business name must be at least 3 characters.",
        owner: (v) => v.trim().length >= 3 ? "" : "Enter the owner's full name.",
        email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "Enter a valid email address.",
        phone: (v) => /^03\d{9}$/.test(v.replace(/[-\s]/g, "")) ? "" : "Use format 03XXXXXXXXX.",
        city: (v) => v.trim() ? "" : "City is required.",
        password: (v) => v.length >= 8 ? "" : "Password must be at least 8 characters.",
        plan: (v) => v ? "" : "Select a plan."
      };
      let valid = true;
      Object.entries(fields).forEach(([key, el]) => {
        valid &= setFieldError(el, rules[key](el.value));
      });
      if (!valid) return;

      const btn = form.querySelector("button[type=submit]");
      App.setLoading(btn, true);
      const res = await DataStore.registerTenant({
        businessName: fields.businessName.value.trim(),
        owner: fields.owner.value.trim(),
        email: fields.email.value.trim().toLowerCase(),
        phone: fields.phone.value.replace(/[-\s]/g, ""),
        city: fields.city.value.trim(),
        password: fields.password.value,
        plan: fields.plan.value
      });
      App.setLoading(btn, false);

      if (!res.success) {
        App.toast(res.message, "error");
        return;
      }
      App.toast("Workspace created. Sign in with your email and password.", "success");
      setTimeout(() => (window.location.href = "login.html"), 900);
    });

    bindPasswordToggles();
  }

  window.Auth = {
    ROLE_LABELS, ROLE_PAGES, ROLE_MENUS, ICONS, icon,
    getSession, setSession, logout, guard, showFlash, homeFor,
    renderSidebar, bindLogout, bindPasswordToggles, setFieldError,
    initLogin, initSignup, currentPage
  };

  document.addEventListener("DOMContentLoaded", () => {
    initLogin();
    initSignup();
    bindLogout();
  });
})();