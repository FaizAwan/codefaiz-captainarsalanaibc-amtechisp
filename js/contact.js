/* ==========================================================================
   contact.js - Validates the public contact form and saves the message to
   localStorage through DataStore.createContactMessage().
   ========================================================================== */
(function () {
  const form = document.getElementById("contact-form");
  if (!form) return;

  const rules = {
    "c-name": (v) => v.trim().length >= 2 ? "" : "Enter your name (at least 2 characters).",
    "c-email": (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? "" : "Enter a valid email address.",
    "c-phone": (v) => /^03\d{9}$/.test(v.replace(/[-\s]/g, "")) ? "" : "Use format 03XXXXXXXXX.",
    "c-subject": (v) => v.trim().length >= 3 ? "" : "Subject must be at least 3 characters.",
    "c-message": (v) => v.trim().length >= 10 ? "" : "Message must be at least 10 characters."
  };

  // Validate on blur so users see problems early
  Object.keys(rules).forEach((id) => {
    const el = document.getElementById(id);
    el.addEventListener("blur", () => Auth.setFieldError(el, rules[id](el.value)));
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    let valid = true;
    Object.keys(rules).forEach((id) => {
      const el = document.getElementById(id);
      valid = Auth.setFieldError(el, rules[id](el.value)) && valid;
    });
    if (!valid) {
      document.querySelector("[aria-invalid='true']").focus();
      return;
    }

    const btn = form.querySelector("button[type=submit]");
    App.setLoading(btn, true);
    const res = await DataStore.createContactMessage({
      name: document.getElementById("c-name").value.trim(),
      email: document.getElementById("c-email").value.trim(),
      phone: document.getElementById("c-phone").value.replace(/[-\s]/g, ""),
      subject: document.getElementById("c-subject").value.trim(),
      message: document.getElementById("c-message").value.trim()
    });
    App.setLoading(btn, false);

    if (res.success) {
      App.toast("Thank you! Your message has been sent.", "success");
      form.reset();
    } else {
      App.toast(res.message, "error");
    }
  });
})();