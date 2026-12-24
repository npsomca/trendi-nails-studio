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
    // 1. Lấy dữ liệu (Bookings + Services)
    if (req.method === "GET") {
      const type = req.query.type || "bookings";
      if (type === "bookings") {
        const r = await fetch(
          `${SUPABASE_URL}/rest/v1/nail_bookings?select=*&order=booking_date.desc,booking_time.asc&limit=200`,
          { headers }
        );
        const data = await r.json();
        return res.status(r.status).json(data);
      }
      if (type === "services") {
        const r = await fetch(
          `${SUPABASE_URL}/rest/v1/nail_services?select=*&order=sort_order.asc`,
          { headers }
        );
        const data = await r.json();
        return res.status(r.status).json(data);
       }

      //hàm này thêm sau, không ổn thì xóa đi
      if (type === "attendance") {
        const r = await fetch(
          `${SUPABASE_URL}/rest/v1/nail_attendance?select=*&order=clock_in.desc&limit=300`,
          { headers }
        );
        const data = await r.json();
        return res.status(r.status).json(data);
      }
      
      return res.status(400).json({ error: "Invalid type" });
    }

    // 2. Cập nhật trạng thái booking hoặc sửa giá dịch vụ
    if (req.method === "PATCH") {
      const { table, id, payload } = req.body || {};
      if (!id || !payload || !["nail_bookings", "nail_services"].includes(table)) {
        return res.status(400).json({ error: "Invalid payload" });
      }

      const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { ...headers, Prefer: "return=representation" },
        body: JSON.stringify(payload)
      });
      const data = await r.json();
      return res.status(r.status).json(data);
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error("Admin API error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
