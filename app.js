let currentLang = "en";
let selectedLocation = "Location 1 - Downtown";
let selectedTech = "Any Technician";

const langSelect = document.getElementById("langSelect");
const dateInput = document.getElementById("bookingDate");
const form = document.getElementById("bookingForm");
const submitBtn = document.getElementById("submitBtn");
const statusMsg = document.getElementById("statusMsg");

// Mặc định ngày đặt là hôm nay
dateInput.valueAsDate = new Date();

function applyLanguage(lang) {
  currentLang = lang;
  const dict = window.I18N[lang] || window.I18N.en;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (dict[key]) el.textContent = dict[key];
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (dict[key]) el.setAttribute("placeholder", dict[key]);
  });
}

langSelect.addEventListener("change", (e) => applyLanguage(e.target.value));

// Xử lý chọn pill (Chi nhánh & Thợ)
function bindPillGroup(groupId, onSelect) {
  const group = document.getElementById(groupId);
  group.querySelectorAll(".pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      group.querySelectorAll(".pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      onSelect(btn.getAttribute("data-value"));
    });
  });
}

bindPillGroup("locationGroup", (val) => (selectedLocation = val));
bindPillGroup("techGroup", (val) => (selectedTech = val));

// Gửi đơn đặt lịch về Vercel Serverless API
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (document.getElementById("websiteTrap").value) return; // chống spam

  const dict = window.I18N[currentLang];
  submitBtn.disabled = true;
  statusMsg.className = "status-msg";
  statusMsg.textContent = dict.msg_sending;

  const payload = {
    location: selectedLocation,
    service: document.getElementById("serviceSelect").value,
    technician: selectedTech,
    date: dateInput.value,
    time: document.getElementById("bookingTime").value,
    name: document.getElementById("custName").value.trim(),
    phone: document.getElementById("custPhone").value.trim(),
    email: document.getElementById("custEmail").value.trim(),
    language: currentLang.toUpperCase()
  };

  try {
    const res = await fetch("/api/booking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error("API error");
    statusMsg.className = "status-msg success";
    statusMsg.textContent = dict.msg_ok;
    form.reset();
    dateInput.valueAsDate = new Date();
  } catch (err) {
    statusMsg.className = "status-msg error";
    statusMsg.textContent = dict.msg_err;
  } finally {
    submitBtn.disabled = false;
  }
});
