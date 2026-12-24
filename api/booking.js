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

  if (!name || !phone || !email || !date || !time) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const RESEND_API_KEY = process.env.RESEND_API_KEY;
  const OWNER_EMAIL = process.env.OWNER_EMAIL; // Email chị của bạn (chủ tiệm)

  if (!RESEND_API_KEY || !OWNER_EMAIL) {
    return res.status(500).json({ error: "Server email config missing" });
  }

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; color: #2a211f; line-height: 1.6;">
      <h2 style="color: #b3786b; margin-bottom: 8px;">New Booking — Trendi Nails Studio</h2>
      <p><strong>Location:</strong> ${location}</p>
      <p><strong>Service:</strong> ${service}</p>
      <p><strong>Technician:</strong> ${technician}</p>
      <p><strong>Date & Time:</strong> ${date} at ${time}</p>
      <hr style="border: none; border-top: 1px solid #eadfd9; margin: 16px 0;" />
      <p><strong>Customer:</strong> ${name}</p>
      <p><strong>Phone:</strong> ${phone}</p>
      <p><strong>Email:</strong> ${email}</p>
      <p><strong>Booking Language:</strong> ${language}</p>
    </div>
  `;

  try {
    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: "Trendi Nails Booking <onboarding@resend.dev>",
        to: [OWNER_EMAIL],
        reply_to: email,
        subject: `[New Booking] ${name} — ${date} ${time} (${location})`,
        html: htmlContent
      })
    });

    if (!emailRes.ok) {
      const errText = await emailRes.text();
      return res.status(502).json({ error: "Email send failed", detail: errText });
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
