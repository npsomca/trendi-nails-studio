const SUPABASE_URL = "https://twnskknrsrvxlaciuubh.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hKkNLnOeNDddA0f0iudroA__ezcU4MV";

let currentLang = "en";
let selectedLocation = "Peninsula Village (120-15355 24 Ave, White Rock, BC)";
let selectedTech = "Any Technician";
let servicesData = [];

const langSelect = document.getElementById("langSelect");
const dateInput = document.getElementById("bookingDate");
const form = document.getElementById("bookingForm");
const submitBtn = document.getElementById("submitBtn");
const statusMsg = document.getElementById("statusMsg");

// Mặc định ngày đặt là hôm nay
dateInput.valueAsDate = new Date();

// Chuyển đổi 6 ngôn ngữ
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

  renderAllServices(lang);
}

langSelect.addEventListener("change", (e) => applyLanguage(e.target.value));

// Xử lý chọn pill (Chi nhánh & Thợ)
function bindPillGroup(groupId, onSelect) {
  const group = document.getElementById(groupId);
  if (!group) return;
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

// Tải bảng giá từ Supabase (bảng nail_services)
async function loadServicesFromSupabase() {
  try {
    const url = `${SUPABASE_URL}/rest/v1/nail_services?is_active=eq.true&order=sort_order.asc`;
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`
      }
    });

    if (!res.ok) throw new Error("Supabase fetch error");
    servicesData = await res.json();
    renderAllServices(currentLang);
  } catch (err) {
    console.error("Không tải được bảng giá từ Supabase:", err);
  }
}

// Đổ dữ liệu dịch vụ vào 3 nơi trên trang
function renderAllServices(lang) {
  if (!servicesData.length) return;
  const nameKey = `name_${lang}`;

  // Gom nhóm theo category
  const grouped = {};
  servicesData.forEach((s) => {
    if (!grouped[s.category]) grouped[s.category] = [];
    grouped[s.category].push(s);
  });

  // 1. Đổ vào 4 thẻ Popular Services
  const popularGrid = document.getElementById("popularServicesGrid");
  if (popularGrid) {
    popularGrid.innerHTML = servicesData
      .filter((s) => s.popular === true)
      .map((s) => {
        const name = s[nameKey] || s.name_en;
        const priceText = s.price_secondary
          ? `${s.price_primary} · ${s.price_secondary}`
          : s.price_primary;
        const imgTag = s.image_url
          ? `<img src="${s.image_url}" alt="${name}" class="service-thumb" />`
          : "";
        return `
          <div class="service-mini-card">
            ${imgTag}
            <strong>${name}</strong>
            <span>${priceText}</span>
          </div>
        `;
      })
      .join("");
  }

  // 2. Đổ vào dropdown Bước 2 (có phân nhóm <optgroup>)
  const select = document.getElementById("serviceSelect");
  if (select) {
    select.innerHTML = Object.entries(grouped)
      .map(([cat, items]) => {
        const options = items
          .map((s) => {
            const name = s[nameKey] || s.name_en;
            const suffix = s.price_secondary
              ? `(${s.price_primary} / ${s.price_secondary})`
              : `(${s.price_primary})`;
            const label = `${name} ${suffix}`;
            return `<option value="${cat} - ${label}">${label}</option>`;
          })
          .join("");
        return `<optgroup label="${cat}">${options}</optgroup>`;
      })
      .join("");
  }

  // 3. Đổ vào khu vực Bảng giá đầy đủ (.pricing-grid)
  const pricingGrid = document.querySelector(".pricing-grid");
  if (pricingGrid) {
    pricingGrid.innerHTML = Object.entries(grouped)
      .map(([cat, items]) => {
        const hasTwoCols = items.some((s) => s.price_secondary !== null && s.price_secondary !== "");
        let col1 = "Price";
        let col2 = "";
        if (hasTwoCols) {
          if (cat === "Eyelash Extensions") {
            col1 = "Full Set";
            col2 = "Fill";
          } else {
            col1 = "Colour";
            col2 = "French";
          }
        }

        const thead = hasTwoCols
          ? `<thead><tr><th>Service</th><th>${col1}</th><th>${col2}</th></tr></thead>`
          : `<thead><tr><th>Service</th><th>${col1}</th></tr></thead>`;

        const tbody = items
          .map((s) => {
            const name = s[nameKey] || s.name_en;
            if (hasTwoCols) {
              return `<tr><td>${name}</td><td>${s.price_primary}</td><td>${s.price_secondary || "-"}</td></tr>`;
            }
            return `<tr><td>${name}</td><td>${s.price_primary}</td></tr>`;
          })
          .join("");

        return `
          <div class="price-card">
            <h3>${cat}</h3>
            <table class="price-table">
              ${thead}
              <tbody>${tbody}</tbody>
            </table>
          </div>
        `;
      })
      .join("");
  }
}

// Gửi đơn đặt lịch về Vercel Serverless API
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (document.getElementById("websiteTrap").value) return;

  const dict = window.I18N[currentLang] || window.I18N.en;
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

// Khởi chạy tải bảng giá khi mở trang
loadServicesFromSupabase();
