/* ==========================================================================
   seed.js - Demo dataset. Lives in JavaScript (not JSON) so it works when the
   site is opened directly from disk (file://), where fetch() is blocked.
   Exposes window.SEED_DATA. Dates are generated relative to "today" so the
   demo always shows active and expired connections.
   ========================================================================== */
(function () {
  const DAY = 24 * 60 * 60 * 1000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Helper: ISO date string offset from today (negative = past)
  const d = (offset) => new Date(today.getTime() + offset * DAY).toISOString().slice(0, 10);

  const packages = [
    { id: 1, name: "Basic 10", speed: 10, price: 1500, description: "Light browsing and social media for small households.", periodDays: 30 },
    { id: 2, name: "Standard 20", speed: 20, price: 2000, description: "Smooth HD streaming for families.", periodDays: 30 },
    { id: 3, name: "Plus 35", speed: 35, price: 2800, description: "Remote work and multi-device homes.", periodDays: 30 },
    { id: 4, name: "Pro 50", speed: 50, price: 3500, description: "Gaming and video calls without lag.", periodDays: 30 },
    { id: 5, name: "Ultra 100", speed: 100, price: 5000, description: "Heavy downloads and small offices.", periodDays: 30 },
    { id: 6, name: "Business 200", speed: 200, price: 8500, description: "Dedicated bandwidth for businesses.", periodDays: 30 }
  ];

  const names = [
    ["Ali Raza", "Lahore", "Johar Town"], ["Sana Malik", "Karachi", "Gulshan-e-Iqbal"],
    ["Bilal Ahmed", "Islamabad", "F-10"], ["Hira Khan", "Peshawar", "Hayatabad"],
    ["Usman Tariq", "Rawalpindi", "Satellite Town"], ["Ayesha Noor", "Faisalabad", "Madina Town"],
    ["Hamza Iqbal", "Multan", "Cantt"], ["Zara Sheikh", "Quetta", "Jinnah Road"],
    ["Faisal Qureshi", "Lahore", "DHA Phase 5"], ["Mariam Javed", "Karachi", "North Nazimabad"],
    ["Adnan Yousaf", "Sialkot", "Model Town"], ["Fatima Zahid", "Islamabad", "G-9"],
    ["Omar Farooq", "Hyderabad", "Latifabad"], ["Nimra Aslam", "Gujranwala", "Satellite Town"],
    ["Saad Mehmood", "Lahore", "Gulberg III"], ["Iqra Rashid", "Karachi", "Clifton"],
    ["Danish Ali", "Rawalpindi", "Bahria Town"], ["Komal Shah", "Sargodha", "Civil Lines"],
    ["Talha Rehman", "Bahawalpur", "Model Town"], ["Sadia Kamran", "Abbottabad", "Mandian"],
    ["Waqas Hussain", "Lahore", "Thokar Niaz Baig"], ["Rabia Nadeem", "Karachi", "Malir"],
    ["Imran Latif", "Okara", "Main Bazaar"], ["Maryam Saleem", "Islamabad", "I-8"],
    ["Kashif Abbas", "Mardan", "Takht Bhai"]
  ];

  const subscribers = names.map((n, i) => {
    const pkg = packages[i % packages.length];
    // First 16 active (expiry in future), rest expired (some recently)
    const expiredOffset = i < 16 ? (10 + i * 2) : -(3 + (i - 16) * 4);
    const expiry = d(expiredOffset);
    const connection = d(expiredOffset - 30);
    return {
      id: i + 1,
      name: n[0],
      phone: `03${String(10 + (i % 9))}${String(1000000 + i * 7919).slice(0, 7)}`,
      address: `House ${i + 11}, ${n[2]}, ${n[1]}`,
      city: n[1],
      packageId: pkg.id,
      username: n[0].toLowerCase().replace(/\s+/g, ".") ,
      connectionDate: connection,
      expiryDate: expiry,
      suspended: false
    };
  });

  // Generate unique usernames safely (avoid duplicates)
  const seenUsers = new Set();
  subscribers.forEach((s) => {
    let u = s.username;
    let k = 1;
    while (seenUsers.has(u)) u = s.username + (++k);
    seenUsers.add(u);
    s.username = u;
  });

  // Bills for the first 12 subscribers (current month + previous month)
  const bills = [];
  let billId = 1;
  subscribers.slice(0, 12).forEach((s, i) => {
    const pkg = packages.find((p) => p.id === s.packageId);
    bills.push({
      id: billId++,
      billNumber: `BILL-${String(1000 + billId).padStart(5, "0")}`,
      subscriberId: s.id,
      amount: pkg.price,
      dueDate: d(i % 3 === 0 ? -5 : 8),
      status: i % 3 === 0 ? "Unpaid" : "Paid",
      createdAt: d(-3)
    });
  });

  const payments = bills
    .filter((b) => b.status === "Paid")
    .map((b, i) => ({
      id: i + 1,
      transactionId: `TXN${String(92000 + i * 37).padStart(6, "0")}`,
      subscriberId: b.subscriberId,
      billId: b.id,
      method: ["Cash", "JazzCash", "EasyPaisa", "Bank Transfer", "Card"][i % 5],
      amount: b.amount,
      date: d(-(i % 6) - 1)
    }));

  const complaints = [
    { id: 1, complaintId: "CMP-2001", subscriberId: 2, details: "Internet drops every evening.", date: d(-4), status: "Pending", technician: "" },
    { id: 2, complaintId: "CMP-2002", subscriberId: 5, details: "Slow speed on all devices.", date: d(-2), status: "In Progress", technician: "Tech Ahsan" },
    { id: 3, complaintId: "CMP-2003", subscriberId: 9, details: "No connection since morning.", date: d(-1), status: "Resolved", technician: "Tech Ahsan" }
  ];

  const tenants = [
    { id: "T-1001", businessName: "Swift Net Lahore", owner: "Kamran Shafi", email: "owner@swiftnet.pk", phone: "03001112233", city: "Lahore", address: "Main Boulevard, Gulberg", status: "Active", subscriptionExpiry: d(20), registeredOn: d(-120), blocked: false },
    { id: "T-1002", businessName: "Karachi Fiber Co.", owner: "Naveed Akram", email: "admin@karachifiber.pk", phone: "03212223344", city: "Karachi", address: "Shahrah-e-Faisal", status: "Active", subscriptionExpiry: d(5), registeredOn: d(-200), blocked: false },
    { id: "T-1003", businessName: "Peshawar Link ISP", owner: "Riaz Afridi", email: "info@peshlink.pk", phone: "03459998877", city: "Peshawar", address: "University Road", status: "Expired", subscriptionExpiry: d(-12), registeredOn: d(-300), blocked: false },
    { id: "T-1004", businessName: "Multan Wave", owner: "Tariq Sial", email: "contact@multanwave.pk", phone: "03005556677", city: "Multan", address: "Cantt Area", status: "Active", subscriptionExpiry: d(40), registeredOn: d(-40), blocked: true }
  ];

  const saasPayments = [
    { id: 1, tenantId: "T-1001", method: "EasyPaisa", reference: "EP-771203", amount: 6000, date: d(-30), status: "Approved", reason: "" },
    { id: 2, tenantId: "T-1002", method: "Bank Transfer", reference: "BT-55210", amount: 6000, date: d(-2), status: "Pending", reason: "", receipt: "receipt-karachi.pdf", bankName: "HBL" },
    { id: 3, tenantId: "T-1003", method: "Card", reference: "CARD-****4242", amount: 6000, date: d(-45), status: "Rejected", reason: "Amount mismatch", receipt: "" },
    { id: 4, tenantId: "T-1004", method: "JazzCash", reference: "JC-330018", amount: 6000, date: d(-6), status: "Pending", reason: "" }
  ];

  const plans = [
    { id: "plan-saas-monthly", name: "ISP Management Monthly", price: 6000, features: ["Unlimited subscribers", "Automated billing", "Payment tracking", "Complaint desk", "Expiry notifications", "Printable reports"] }
  ];

  window.SEED_DATA = {
    packages,
    subscribers,
    bills,
    payments,
    complaints,
    tenants,
    saasPayments,
    plans,
    users: [
      { id: "u-staff", role: "staff", username: "staff@demo.pk", password: "staff123", name: "Ahmed Staff", tenantId: "T-1001" },
      { id: "u-tech", role: "technician", username: "tech@demo.pk", password: "tech123", name: "Tech Ahsan", tenantId: "T-1001" },
      { id: "u-sub", role: "subscriber", username: "ali.raza", password: "sub123", name: "Ali Raza", tenantId: "T-1001", subscriberId: 1 },
      { id: "u-admin", role: "superadmin", username: "admin@platform.pk", password: "admin123", name: "Platform Admin", tenantId: null }
    ],
    settings: { businessName: "Swift Net Lahore", ownerName: "Kamran Shafi", email: "owner@swiftnet.pk", phone: "03001112233", address: "Main Boulevard, Gulberg, Lahore", tenantId: "T-1001", logo: "" }
  };
})();