export default async function handler(req, res) {
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
  const SUPABASE_URL = "https://twnskknrsrvxlaciuubh.supabase.co";
  const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!ADMIN_PASSWORD || !SUPABASE_KEY) {
    return res.status(500).json({ error: "Missing server configuration" });
  }

  const pass = req.headers["x-admin-password"];
  if (!pass || pass !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const headers = {
    "Content-Type": "application/json",
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`
  };

  try {
    // 1. Lấy dữ liệu (Bookings, Services, Attendance, Staff)
    if (req.method === "GET") {
      const type = req.query.type || "bookings";
      if (type === "bookings") {
        const r = await fetch(
          `${SUPABASE_URL}/rest/v1/nail_bookings?select=*&order=booking_date.desc,booking_time.asc&limit=200`,
          { headers }
        );
        return res.status(r.status).json(await r.json());
      }
      if (type === "services") {
        const r = await fetch(
          `${SUPABASE_URL}/rest/v1/nail_services?select=*&order=sort_order.asc`,
          { headers }
        );
        return res.status(r.status).json(await r.json());
      }
      if (type === "attendance") {
        const r = await fetch(
          `${SUPABASE_URL}/rest/v1/nail_attendance?select=*&order=clock_in.desc&limit=300`,
          { headers }
        );
        return res.status(r.status).json(await r.json());
      }
      if (type === "staff") {
        const r = await fetch(
          `${SUPABASE_URL}/rest/v1/nail_staff?select=*&order=id.asc`,
          { headers }
        );
        return res.status(r.status).json(await r.json());
      }
      return res.status(400).json({ error: "Invalid type" });
    }

    // 2. Thêm thợ mới (POST)
    if (req.method === "POST") {
      const { table, payload } = req.body || {};
      if (table !== "nail_staff" || !payload?.name || !payload?.pin_code) {
        return res.status(400).json({ error: "Invalid payload" });
      }
      const r = await fetch(`${SUPABASE_URL}/rest/v1/nail_staff`, {
        method: "POST",
        headers: { ...headers, Prefer: "return=representation" },
        body: JSON.stringify(payload)
      });
      return res.status(r.status).json(await r.json());
    }

    // 3. Cập nhật dữ liệu (PATCH)
    if (req.method === "PATCH") {
      const { table, id, payload } = req.body || {};
      if (!id || !payload || !["nail_bookings", "nail_services", "nail_staff"].includes(table)) {
        return res.status(400).json({ error: "Invalid payload" });
      }
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { ...headers, Prefer: "return=representation" },
        body: JSON.stringify(payload)
      });
      return res.status(r.status).json(await r.json());
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error("Admin API error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
