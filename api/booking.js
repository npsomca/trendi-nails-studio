export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const {
    location,
    service,
    technician,
    date,
    time,
    name,
    phone,
    email,
    language
  } = req.body || {};

  if (!service || !date || !time || !name || !phone) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const SUPABASE_URL = "https://twnskknrsrvxlaciuubh.supabase.co";
  const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  const RESEND_API_KEY = process.env.RESEND_API_KEY;
  const OWNER_EMAIL = process.env.OWNER_EMAIL;

  try {
    // 1. Lưu lịch hẹn vào bảng nail_bookings trên Supabase
    if (SUPABASE_KEY) {
      const sbRes = await fetch(`${SUPABASE_URL}/rest/v1/nail_bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          Prefer: "return=minimal"
        },
        body: JSON.stringify({
          location: location || "Peninsula Village (120-15355 24 Ave, White Rock, BC)",
          service,
          technician: technician || "Any Technician",
          booking_date: date,
          booking_time: time,
          customer_name: name,
          customer_phone: phone,
          customer_email: email || null,
          language: language || "EN",
          status: "pending"
        })
      });

      if (!sbRes.ok) {
        const errText = await sbRes.text();
        console.error("Supabase insert error:", errText);
      }
    }

    // 2. Gửi email thông báo qua Resend
    if (RESEND_API_KEY && OWNER_EMAIL) {
      const mailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`
        },
        body: JSON.stringify({
          from: "Trendi Nails Studio <onboarding@resend.dev>",
          to: [OWNER_EMAIL],
          subject: `[New Booking] ${name} - ${date} ${time}`,
          html: `
            <h2>New Booking - Trendi Nails Studio</h2>
            <p><strong>Location:</strong> ${location}</p>
            <p><strong>Service:</strong> ${service}</p>
            <p><strong>Technician:</strong> ${technician}</p>
            <p><strong>Date &amp; Time:</strong> ${date} at ${time}</p>
            <hr />
            <p><strong>Customer:</strong> ${name}</p>
            <p><strong>Phone:</strong> ${phone}</p>
            <p><strong>Email:</strong> ${email || "N/A"}</p>
            <p><strong>Language:</strong> ${language || "EN"}</p>
          `
        })
      });

      if (!mailRes.ok) {
        const errMail = await mailRes.text();
        console.error("Resend error:", errMail);
        return res.status(500).json({ error: "Email delivery failed" });
      }
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Booking API error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
