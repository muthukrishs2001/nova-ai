const nodemailer = require("nodemailer");

const sendIntruderAlert = async ({ username, ipAddress, deviceInfo, photoBase64 }) => {
  try {
    if (!process.env.OWNER_EMAIL || !process.env.OWNER_EMAIL_PASS) return;

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.OWNER_EMAIL,
        pass: process.env.OWNER_EMAIL_PASS,
      },
    });

    const attachments = [];
    if (photoBase64 && photoBase64.startsWith("data:image")) {
      attachments.push({
        filename: `intruder_${Date.now()}.jpg`,
        content: photoBase64.split("base64,")[1],
        encoding: "base64",
      });
    }

    await transporter.sendMail({
      from: `"N.O.V.A. Security Core" <${process.env.OWNER_EMAIL}>`,
      to: process.env.OWNER_EMAIL,
      subject: `🚨 SECURITY BREACH ALERT: Unauthorized Access Attempt`,
      html: `
        <h2 style="color:#ff2a2a;">N.O.V.A. Intruder Detection System</h2>
        <p><b>Target Username:</b> ${username || "Unknown"}</p>
        <p><b>IP Address:</b> ${ipAddress}</p>
        <p><b>Device Info:</b> ${deviceInfo}</p>
        <p><b>Time:</b> ${new Date().toLocaleString()}</p>
        <p>Front-camera capture is attached below (if permitted by device).</p>
      `,
      attachments,
    });
  } catch (err) {
    console.error("Mailer Error:", err.message);
  }
};

module.exports = { sendIntruderAlert };

