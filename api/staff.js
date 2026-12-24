export default async function handler(req, res) {
  const SUPABASE_URL = "https://twnskknrsrvxlaciuubh.supabase.co";
  const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!SUPABASE_KEY) {
    return res.status(500).json({ error: "Missing Supabase key" });
  }

  const headers = {
    "Content-Type": "application/json",
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`
  };

  try {
    // POST: Kiểm tra PIN và Check-in hoặc Check-out
    if (req.method === "POST") {
      const { pin, action } = req.body || {};
      if (!pin || !["in", "out"].includes(action)) {
        return res.status(400).json({ error: "Invalid request" });
      }

      // 1. Tìm thợ theo mã PIN
      const sRes = await fetch(
        `${SUPABASE_URL}/rest/v1/nail_staff?pin_code=eq.${encodeURIComponent(pin)}&is_active=eq.true&limit=1`,
        { headers }
      );
      const staffList = await sRes.json();
      if (!Array.isArray(staffList) || !staffList.length) {
        return res.status(401).json({ error: "Invalid PIN code" });
      }
      const staff = staffList[0];

      // 2. Lấy ca đang mở (chưa clock_out) của thợ này
      const openRes = await fetch(
        `${SUPABASE_URL}/rest/v1/nail_attendance?staff_id=eq.${staff.id}&clock_out=is.null&order=clock_in.desc&limit=1`,
        { headers }
      );
      const openShifts = await openRes.json();
      const openShift = Array.isArray(openShifts) && openShifts.length ? openShifts[0] : null;

      if (action === "in") {
        if (openShift) {
          return res.status(400).json({ error: `${staff.name} is already clocked in.` });
        }
        const insRes = await fetch(`${SUPABASE_URL}/rest/v1/nail_attendance`, {
          method: "POST",
          headers: { ...headers, Prefer: "return=representation" },
          body: JSON.stringify({
            staff_id: staff.id,
            staff_name: staff.name,
            clock_in: new Date().toISOString()
          })
        });
        const [row] = await insRes.json();
        return res.status(200).json({ ok: true, message: `Welcome ${staff.name}! Clocked in.`, row });
      }

      if (action === "out") {
        if (!openShift) {
          return res.status(400).json({ error: `${staff.name} has no active shift to clock out.` });
        }
        const now = new Date();
        const inTime = new Date(openShift.clock_in);
        const hours = Math.max(0, (now - inTime) / 3600000);
        const totalHours = Number(hours.toFixed(2));

        const updRes = await fetch(
          `${SUPABASE_URL}/rest/v1/nail_attendance?id=eq.${openShift.id}`,
          {
            method: "PATCH",
            headers: { ...headers, Prefer: "return=representation" },
            body: JSON.stringify({
              clock_out: now.toISOString(),
              total_hours: totalHours
            })
          }
        );
        const [row] = await updRes.json();
        return res.status(200).json({
          ok: true,
          message: `Goodbye ${staff.name}! Total shift: ${totalHours} hrs.`,
          row
        });
      }
    }

    // GET: Lấy danh sách chấm công gần nhất (dùng hiển thị trạng thái ai đang làm)
    if (req.method === "GET") {
      const r = await fetch(
        `${SUPABASE_URL}/rest/v1/nail_attendance?select=staff_name,work_date,clock_in,clock_out,total_hours&order=clock_in.desc&limit=20`,
        { headers }
      );
      const data = await r.json();
      return res.status(r.status).json(data);
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error("Staff API error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
