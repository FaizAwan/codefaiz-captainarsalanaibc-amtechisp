/* ==========================================================================
   app.js - Shared UI helpers used by every page:
   toasts, modals (focus trap + Escape), confirm dialogs, sidebar and
   navbar behaviour, notification bell, HTML escaping, and print button.
   ========================================================================== */
(function () {
  /** Escape user content before inserting into HTML (prevents injection). */
  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /** Format PKR amounts, e.g. PKR 2,000 */
  function money(n) {
    return "PKR " + Number(n || 0).toLocaleString("en-PK");
  }

  /** Show a toast. type: success | warning | error | info */
  function toast(message, type = "info") {
    let stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "toast-stack";
      stack.setAttribute("role", "status");
      stack.setAttribute("aria-live", "polite");
      document.body.appendChild(stack);
    }
    const el = document.createElement("div");
    el.className = `toast toast--${type}`;
    el.innerHTML = `<div class="toast__message">${esc(message)}</div>`;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }

  /** Accessible modal with focus trap and Escape to close. Returns controller. */
  function openModal({ title, bodyHtml, footerHtml = "", onOpen }) {
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop is-open";
    backdrop.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal__header">
          <h2 id="modal-title" style="margin:0;font-size:var(--font-size-lg)">${esc(title)}</h2>
          <button type="button" class="modal__close" aria-label="Close dialog" data-close>&times;</button>
        </div>
        <div class="modal__body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal__footer">${footerHtml}</div>` : ""}
      </div>`;
    document.body.appendChild(backdrop);
    const dialog = backdrop.querySelector(".modal");
    const previouslyFocused = document.activeElement;

    function close() {
      backdrop.remove();
      document.removeEventListener("keydown", onKey);
      if (previouslyFocused && previouslyFocused.focus) previouslyFocused.focus();
    }

    function onKey(e) {
      if (e.key === "Escape") close();
      if (e.key === "Tab") trapFocus(e, dialog);
    }

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop || e.target.closest("[data-close]")) close();
    });
    document.addEventListener("keydown", onKey);

    const first = dialog.querySelector("input, select, textarea, button:not([data-close])") || dialog.querySelector("[data-close]");
    if (first) first.focus();
    if (onOpen) onOpen(dialog, close);
    return { dialog, close };
  }

  /** Keep keyboard focus inside a dialog. */
  function trapFocus(e, container) {
    const focusables = container.querySelectorAll("a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex='-1'])");
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /** Confirmation dialog for destructive actions. Resolves true/false. */
  function confirmDialog(message, confirmLabel = "Confirm") {
    return new Promise((resolve) => {
      openModal({
        title: "Please confirm",
        bodyHtml: `<p>${esc(message)}</p>`,
        footerHtml: `
          <button type="button" class="btn btn--outline" data-cancel>Cancel</button>
          <button type="button" class="btn btn--danger" data-ok>${esc(confirmLabel)}</button>`,
        onOpen(dialog, close) {
          dialog.querySelector("[data-cancel]").addEventListener("click", () => { close(); resolve(false); });
          dialog.querySelector("[data-ok]").addEventListener("click", () => { close(); resolve(true); });
        }
      });
    });
  }

  /** Set a button to loading state and restore it afterwards. */
  function setLoading(btn, loading) {
    if (!btn) return;
    btn.classList.toggle("btn--loading", loading);
    btn.disabled = loading;
    btn.setAttribute("aria-busy", loading ? "true" : "false");
  }

  /** Wire the mobile sidebar drawer and profile/notification dropdowns. */
  function initShell() {
    const sidebar = document.querySelector(".sidebar");
    const backdrop = document.querySelector(".sidebar-backdrop");
    const menuBtn = document.querySelector(".menu-toggle");

    function setSidebar(open) {
      if (!sidebar) return;
      sidebar.classList.toggle("is-open", open);
      if (backdrop) backdrop.classList.toggle("is-visible", open);
      if (menuBtn) menuBtn.setAttribute("aria-expanded", String(open));
    }

    if (menuBtn) menuBtn.addEventListener("click", () => setSidebar(!sidebar.classList.contains("is-open")));
    if (backdrop) backdrop.addEventListener("click", () => setSidebar(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setSidebar(false); });

    // Generic dropdown toggling: <button data-dropdown="id"> + <div id="id" class="dropdown">
    document.querySelectorAll("[data-dropdown]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const dd = document.getElementById(btn.dataset.dropdown);
        const open = !dd.classList.contains("is-open");
        document.querySelectorAll(".dropdown.is-open").forEach((d) => d.classList.remove("is-open"));
        dd.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", String(open));
      });
    });
    document.addEventListener("click", () => {
      document.querySelectorAll(".dropdown.is-open").forEach((d) => d.classList.remove("is-open"));
    });

    // Public site mobile nav
    const siteToggle = document.querySelector(".site-nav__toggle");
    const siteNav = document.querySelector(".site-nav");
    if (siteToggle && siteNav) {
      siteToggle.addEventListener("click", () => {
        const open = !siteNav.classList.contains("is-open");
        siteNav.classList.toggle("is-open", open);
        siteToggle.setAttribute("aria-expanded", String(open));
      });
    }
  }

  /** Render the notification bell list and badge count. */
  async function renderNotifications() {
    const list = document.getElementById("notif-list");
    const badge = document.getElementById("notif-count");
    if (!list || !window.DataStore) return;
    const res = await DataStore.getNotifications();
    const unread = res.data.filter((n) => !n.read);
    if (badge) {
      badge.textContent = unread.length;
      badge.style.display = unread.length ? "grid" : "none";
    }
    list.innerHTML = res.data.length
      ? res.data.map((n) => `<a href="#" class="dropdown__item ${n.read ? "" : "dropdown__item--unread"}" data-notif="${esc(n.id)}">${esc(n.text)}</a>`).join("")
      : `<div class="dropdown__item muted">No notifications.</div>`;
    list.querySelectorAll("[data-notif]").forEach((a) => a.addEventListener("click", (e) => e.preventDefault()));
    const markBtn = document.getElementById("notif-mark-read");
    if (markBtn && !markBtn.dataset.bound) {
      markBtn.dataset.bound = "1";
      markBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        await DataStore.markNotificationsRead(res.data.map((n) => n.id));
        toast("Notifications marked as read", "success");
        renderNotifications();
      });
    }
  }

  /** Wire print buttons on module pages. */
  function initPrintButtons() {
    document.querySelectorAll("[data-print]").forEach((btn) => {
      btn.addEventListener("click", () => window.print());
    });
  }

  /** Fill the topbar user chip and sidebar brand from the session. */
  function initUserChip(session) {
    if (!session) return;
    const name = document.getElementById("user-name");
    const role = document.getElementById("user-role");
    const avatar = document.getElementById("user-avatar");
    if (name) name.textContent = session.name;
    if (role) role.textContent = session.roleLabel;
    if (avatar) avatar.textContent = session.name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  }

  /** Simple shared table pagination renderer. */
  function renderPagination(container, meta, onPage) {
    if (!container) return;
    if (!meta || meta.total === 0) { container.innerHTML = ""; return; }
    container.innerHTML = `
      <span>Showing page ${meta.page} of ${meta.totalPages} (${meta.total} records)</span>
      <div class="pagination__controls">
        <button type="button" class="btn btn--outline btn--sm" data-page="${meta.page - 1}" ${meta.page <= 1 ? "disabled" : ""}>Previous</button>
        <button type="button" class="btn btn--outline btn--sm" data-page="${meta.page + 1}" ${meta.page >= meta.totalPages ? "disabled" : ""}>Next</button>
      </div>`;
    container.querySelectorAll("[data-page]").forEach((b) =>
      b.addEventListener("click", () => onPage(Number(b.dataset.page))));
  }

  /** Simple skeleton rows while loading. */
  function tableSkeleton(cols, rows = 5) {
    const row = `<tr>${Array.from({ length: cols }).map(() => `<td><div class="skeleton"></div></td>`).join("")}</tr>`;
    return Array.from({ length: rows }).map(() => row).join("");
  }

  window.App = {
    esc, money, toast, openModal, confirmDialog, setLoading,
    initShell, renderNotifications, initPrintButtons, initUserChip,
    renderPagination, tableSkeleton
  };

  document.addEventListener("DOMContentLoaded", () => {
    initShell();
    initPrintButtons();
  });
})();