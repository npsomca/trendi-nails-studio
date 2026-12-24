const pinInput = document.getElementById("pinInput");
const statusMsg = document.getElementById("statusMsg");
const liveClock = document.getElementById("liveClock");
const recentList = document.getElementById("recentList");
const clockInBtn = document.getElementById("clockInBtn");
const clockOutBtn = document.getElementById("clockOutBtn");

// Đồng hồ chạy trực tiếp theo giờ thiết bị
function updateClock() {
  liveClock.textContent = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}
setInterval(updateClock, 1000);
updateClock();

// Bàn phím số
document.querySelectorAll(".key[data-num]").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (pinInput.value.length < 4) {
      pinInput.value += btn.dataset.num;
    }
  });
});

document.getElementById("clearBtn").addEventListener("click", () => {
  pinInput.value = "";
  statusMsg.textContent = "";
});

document.getElementById("backBtn").addEventListener("click", () => {
  pinInput.value = pinInput.value.slice(0, -1);
});

async function submitAttendance(action) {
  const pin = pinInput.value.trim();
  if (pin.length !== 4) {
    statusMsg.className = "status-msg err";
    statusMsg.textContent = "Please enter 4-digit PIN.";
    return;
  }

  clockInBtn.disabled = true;
  clockOutBtn.disabled = true;
  statusMsg.className = "status-msg";
  statusMsg.textContent = "Processing...";

  try {
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin, action })
    });
    const data = await res.json();

    if (!res.ok) {
      statusMsg.className = "status-msg err";
      statusMsg.textContent = data.error || "Failed.";
    } else {
      statusMsg.className = "status-msg ok";
      statusMsg.textContent = data.message;
      pinInput.value = "";
      loadRecent();
    }
  } catch (err) {
    statusMsg.className = "status-msg err";
    statusMsg.textContent = "Network error. Try again.";
  } finally {
    clockInBtn.disabled = false;
    clockOutBtn.disabled = false;
  }
}

clockInBtn.addEventListener("click", () => submitAttendance("in"));
clockOutBtn.addEventListener("click", () => submitAttendance("out"));

async function loadRecent() {
  try {
    const res = await fetch("/api/staff");
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) {
      recentList.textContent = "No attendance records yet.";
      return;
    }
    recentList.innerHTML = rows.slice(0, 6).map((r) => {
      const inT = new Date(r.clock_in).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const outT = r.clock_out
        ? `${new Date(r.clock_out).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} (${r.total_hours}h)`
        : "Working...";
      return `<div class="recent-item"><strong>${r.staff_name}</strong><span>${inT} → ${outT}</span></div>`;
    }).join("");
  } catch {
    recentList.textContent = "Could not load activity.";
  }
}

loadRecent();
