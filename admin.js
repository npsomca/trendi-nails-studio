let adminPass = sessionStorage.getItem("trendi_admin_pass") || "";
let allBookings = [];
let allServices = [];
let allAttendance = [];
let allStaff = [];
let bookingView = "calendar";

const loginBox = document.getElementById("loginBox");
const adminApp = document.getElementById("adminApp");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const filterDateEl = document.getElementById("filterDate");

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

if (!filterDateEl.value) filterDateEl.value = todayISO();

function downloadCSV(filename, headers, rows) {
  const escapeCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(","))
  ].join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function apiGet(type) {
  const res = await fetch(`/api/admin?type=${type}`, {
    headers: { "x-admin-password": adminPass }
  });
  if (res.status === 401) throw new Error("UNAUTHORIZED");
  if (!res.ok) throw new Error("API_ERROR");
  return res.json();
}

async function apiPost(table, payload) {
  const res = await fetch("/api/admin", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-password": adminPass
    },
    body: JSON.stringify({ table, payload })
  });
  if (!res.ok) throw new Error("CREATE_ERROR");
  return res.json();
}

async function apiPatch(table, id, payload) {
  const res = await fetch("/api/admin", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-admin-password": adminPass
    },
    body: JSON.stringify({ table, id, payload })
  });
  if (!res.ok) throw new Error("UPDATE_ERROR");
  return res.json();
}

async function enterAdmin() {
  try {
    allBookings = await apiGet("bookings");
    allServices = await apiGet("services");
    allAttendance = await apiGet("attendance");
    allStaff = await apiGet("staff");
    loginBox.style.display = "none";
    adminApp.style.display = "block";
    renderDateStrip();
    renderBookings();
    renderServices();
    renderAttendance();
    renderStaff();
  } catch (err) {
    sessionStorage.removeItem("trendi_admin_pass");
    adminPass = "";
    loginBox.style.display = "flex";
    adminApp.style.display = "none";
    loginError.textContent = err.message === "UNAUTHORIZED"
      ? "Wrong password."
      : "Could not load data. Check Vercel env vars.";
  }
}

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  adminPass = document.getElementById("adminPassInput").value.trim();
  sessionStorage.setItem("trendi_admin_pass", adminPass);
  loginError.textContent = "";
  enterAdmin();
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  sessionStorage.removeItem("trendi_admin_pass");
  location.reload();
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// Toggle Calendar / List View
const viewCalBtn = document.getElementById("viewCalendarBtn");
const viewListBtn = document.getElementById("viewListBtn");
const calWrap = document.getElementById("calendarViewWrap");
const listWrap = document.getElementById("listViewWrap");

viewCalBtn.addEventListener("click", () => {
  bookingView = "calendar";
  viewCalBtn.className = "btn btn-sm btn-primary-inline";
  viewListBtn.className = "btn btn-sm btn-outline";
  calWrap.style.display = "block";
  listWrap.style.display = "none";
  renderCalendar();
});

viewListBtn.addEventListener("click", () => {
  bookingView = "list";
  viewListBtn.className = "btn btn-sm btn-primary-inline";
  viewCalBtn.className = "btn btn-sm btn-outline";
  calWrap.style.display = "none";
  listWrap.style.display = "block";
  renderListBookings();
});

// Date Strip (8 days)
function renderDateStrip() {
  const strip = document.getElementById("calDateStrip");
  const selected = filterDateEl.value || todayISO();
  const base = new Date();
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  let html = "";
  for (let i = 0; i < 8; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const active = iso === selected ? "active" : "";
    html += `
      <div class="date-pill ${active}" data-date="${iso}">
        <div class="dp-day">${days[d.getDay()]}</div>
        <div class="dp-num">${d.getDate()}</div>
      </div>
    `;
  }
  strip.innerHTML = html;

  strip.querySelectorAll(".date-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      filterDateEl.value = pill.dataset.date;
      renderDateStrip();
      renderBookings();
    });
  });
}

function getFilteredBookings() {
  const d = filterDateEl.value;
  const st = document.getElementById("filterStatus").value;
  return allBookings.filter((b) => {
    if (d && b.booking_date !== d) return false;
    if (st && b.status !== st) return false;
    return true;
  });
}

function parseHourSlot(timeStr) {
  if (!timeStr) return 9;
  const m = String(timeStr).match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return 9;
  let h = parseInt(m[1], 10);
  const ap = (m[3] || "").toUpperCase();
  if (ap === "PM" && h < 12) h += 12;
  if (ap === "AM" && h === 12) h = 0;
  return h;
}

function renderCalendar() {
  const wrap = document.getElementById("calendarGridWrap");
  const filtered = getFilteredBookings();

  const staffNames = allStaff.filter((s) => s.is_active).map((s) => s.name);
  const bookingTechs = filtered.map((b) => b.technician).filter(Boolean);
  const columns = Array.from(new Set([...staffNames, ...bookingTechs]));
  if (!columns.length) columns.push("Any Technician");

  const hours = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
  const formatHour = (h) => (h === 12 ? "12 PM" : h > 12 ? `${h - 12} PM` : `${h} AM`);

  const thead = `
    <thead>
      <tr>
        <th style="width:76px;">Time</th>
        ${columns.map((col) => {
          const cnt = filtered.filter((b) => (b.technician || "Any Technician") === col).length;
          return `<th><span class="cal-staff-badge">${col}${cnt ? `<span class="cal-count">${cnt}</span>` : ""}</span></th>`;
        }).join("")}
      </tr>
    </thead>
  `;

  const tbody = `
    <tbody>
      ${hours.map((h) => `
        <tr>
          <td class="cal-time-col">${formatHour(h)}</td>
          ${columns.map((col) => {
            const items = filtered.filter((b) => (b.technician || "Any Technician") === col && parseHourSlot(b.booking_time) === h);
            return `
              <td class="cal-cell">
                ${items.map((b) => `
                  <div class="cal-event status-${b.status}">
                    <strong>${b.customer_name}</strong>
                    <div>${b.booking_time} · ${b.service}</div>
                  </div>
                `).join("")}
              </td>
            `;
          }).join("")}
        </tr>
      `).join("")}
    </tbody>
  `;

  wrap.innerHTML = `<table class="cal-table">${thead}${tbody}</table>`;
}

function renderListBookings() {
  const tbody = document.getElementById("bookingsBody");
  const filtered = getFilteredBookings();

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#7a6a63;">No bookings found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((b) => `
    <tr>
      <td><strong>${b.booking_date}</strong><br><small>${b.booking_time}</small></td>
      <td>
        <strong>${b.customer_name}</strong><br>
        <a href="tel:${b.customer_phone}" class="phone-link">${b.customer_phone}</a>
      </td>
      <td>${b.service}</td>
      <td>${b.technician}</td>
      <td><span class="badge badge-${b.status}">${b.status}</span></td>
      <td>
        <select class="status-select" data-id="${b.id}">
          <option value="pending" ${b.status === "pending" ? "selected" : ""}>Pending</option>
          <option value="confirmed" ${b.status === "confirmed" ? "selected" : ""}>Confirmed</option>
          <option value="completed" ${b.status === "completed" ? "selected" : ""}>Completed</option>
          <option value="cancelled" ${b.status === "cancelled" ? "selected" : ""}>Cancelled</option>
        </select>
      </td>
    </tr>
  `).join("");

  tbody.querySelectorAll(".status-select").forEach((sel) => {
    sel.addEventListener("change", async (e) => {
      const id = e.target.dataset.id;
      const status = e.target.value;
      await apiPatch("nail_bookings", id, { status });
      const target = allBookings.find((x) => String(x.id) === String(id));
      if (target) target.status = status;
      renderBookings();
    });
  });
}

function renderBookings() {
  renderCalendar();
  renderListBookings();
}

filterDateEl.addEventListener("change", () => {
  renderDateStrip();
  renderBookings();
});
document.getElementById("filterStatus").addEventListener("change", renderBookings);
document.getElementById("refreshBookings").addEventListener("click", async () => {
  allBookings = await apiGet("bookings");
  renderBookings();
});
document.getElementById("exportBookingsBtn").addEventListener("click", () => {
  const rows = getFilteredBookings().map((b) => [
    b.booking_date,
    b.booking_time,
    b.customer_name,
    b.customer_phone,
    b.customer_email || "",
    b.service,
    b.technician,
    b.status,
    b.location || ""
  ]);
  downloadCSV(
    `trendi-bookings-${new Date().toISOString().slice(0, 10)}.csv`,
    ["Date", "Time", "Customer", "Phone", "Email", "Service", "Technician", "Status", "Location"],
    rows
  );
});

// Services
function renderServices() {
  const q = document.getElementById("searchService").value.toLowerCase();
  const tbody = document.getElementById("servicesBody");

  const filtered = allServices.filter((s) =>
    s.name_en.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
  );

  tbody.innerHTML = filtered.map((s) => `
    <tr data-id="${s.id}">
      <td><small>${s.category}</small></td>
      <td><strong>${s.name_en}</strong></td>
      <td><input type="text" class="input input-sm p1" value="${s.price_primary || ""}" /></td>
      <td><input type="text" class="input input-sm p2" value="${s.price_secondary || ""}" /></td>
      <td><input type="checkbox" class="act" ${s.is_active ? "checked" : ""} /></td>
      <td><button class="btn btn-outline btn-sm save-svc">Save</button></td>
    </tr>
  `).join("");

  tbody.querySelectorAll(".save-svc").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const tr = e.target.closest("tr");
      const id = tr.dataset.id;
      const payload = {
        price_primary: tr.querySelector(".p1").value.trim(),
        price_secondary: tr.querySelector(".p2").value.trim() || null,
        is_active: tr.querySelector(".act").checked
      };
      e.target.textContent = "...";
      await apiPatch("nail_services", id, payload);
      e.target.textContent = "Saved!";
      setTimeout(() => (e.target.textContent = "Save"), 1200);
    });
  });
}

document.getElementById("searchService").addEventListener("input", renderServices);
document.getElementById("refreshServices").addEventListener("click", async () => {
  allServices = await apiGet("services");
  renderServices();
});

// Attendance
function getFilteredAttendance() {
  const d = document.getElementById("filterAttDate").value;
  const q = document.getElementById("filterAttStaff").value.toLowerCase().trim();
  return allAttendance.filter((a) => {
    if (d && a.work_date !== d) return false;
    if (q && !(a.staff_name || "").toLowerCase().includes(q)) return false;
    return true;
  });
}

function renderAttendance() {
  const tbody = document.getElementById("attendanceBody");
  const totalEl = document.getElementById("attTotalHours");
  const filtered = getFilteredAttendance();

  const sumHours = filtered.reduce((acc, a) => acc + (Number(a.total_hours) || 0), 0);
  totalEl.textContent = `Total: ${sumHours.toFixed(2)} hrs`;

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#7a6a63;">No attendance records found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((a) => {
    const inTime = new Date(a.clock_in).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const outTime = a.clock_out
      ? new Date(a.clock_out).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : `<span class="badge badge-pending">Working...</span>`;
    const hrs = a.total_hours != null ? `${Number(a.total_hours).toFixed(2)} hrs` : "-";
    return `
      <tr>
        <td><strong>${a.work_date}</strong></td>
        <td><strong>${a.staff_name}</strong></td>
        <td>${inTime}</td>
        <td>${outTime}</td>
        <td><strong>${hrs}</strong></td>
      </tr>
    `;
  }).join("");
}

document.getElementById("filterAttDate").addEventListener("change", renderAttendance);
document.getElementById("filterAttStaff").addEventListener("input", renderAttendance);
document.getElementById("refreshAttendance").addEventListener("click", async () => {
  allAttendance = await apiGet("attendance");
  renderAttendance();
});
document.getElementById("exportAttBtn").addEventListener("click", () => {
  const rows = getFilteredAttendance().map((a) => [
    a.work_date,
    a.staff_name,
    new Date(a.clock_in).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    a.clock_out ? new Date(a.clock_out).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Working",
    a.total_hours != null ? Number(a.total_hours).toFixed(2) : ""
  ]);
  downloadCSV(
    `trendi-attendance-${new Date().toISOString().slice(0, 10)}.csv`,
    ["Date", "Staff", "Clock In", "Clock Out", "Total Hours"],
    rows
  );
});

// Staff
function renderStaff() {
  const tbody = document.getElementById("staffBody");
  if (!allStaff.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#7a6a63;">No staff found.</td></tr>`;
    return;
  }

  tbody.innerHTML = allStaff.map((st) => `
    <tr data-id="${st.id}">
      <td><input type="text" class="input s-name" value="${st.name || ""}" /></td>
      <td><input type="text" class="input input-sm s-pin" maxlength="4" value="${st.pin_code || ""}" /></td>
      <td>
        <select class="input s-role">
          <option value="Technician" ${st.role === "Technician" ? "selected" : ""}>Technician</option>
          <option value="Manager" ${st.role === "Manager" ? "selected" : ""}>Manager</option>
          <option value="Receptionist" ${st.role === "Receptionist" ? "selected" : ""}>Receptionist</option>
        </select>
      </td>
      <td><input type="checkbox" class="s-act" ${st.is_active ? "checked" : ""} /></td>
      <td><button class="btn btn-outline btn-sm save-staff">Save</button></td>
    </tr>
  `).join("");

  tbody.querySelectorAll(".save-staff").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const tr = e.target.closest("tr");
      const id = tr.dataset.id;
      const payload = {
        name: tr.querySelector(".s-name").value.trim(),
        pin_code: tr.querySelector(".s-pin").value.trim(),
        role: tr.querySelector(".s-role").value,
        is_active: tr.querySelector(".s-act").checked
      };
      e.target.textContent = "...";
      await apiPatch("nail_staff", id, payload);
      e.target.textContent = "Saved!";
      setTimeout(() => (e.target.textContent = "Save"), 1200);
    });
  });
}

document.getElementById("addStaffForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("newStaffName").value.trim();
  const pin_code = document.getElementById("newStaffPin").value.trim();
  const role = document.getElementById("newStaffRole").value;
  if (!name || pin_code.length !== 4) {
    alert("Please enter staff name and 4-digit PIN.");
    return;
  }
  await apiPost("nail_staff", { name, pin_code, role, is_active: true });
  e.target.reset();
  allStaff = await apiGet("staff");
  renderStaff();
  renderCalendar();
});

document.getElementById("refreshStaff").addEventListener("click", async () => {
  allStaff = await apiGet("staff");
  renderStaff();
  renderCalendar();
});

if (adminPass) enterAdmin();
