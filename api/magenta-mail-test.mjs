/**
 * Safe internal-only SMTP smoke test for Magenta.
 * No arbitrary recipient, message text or attachment is accepted from the browser.
 * SMTP credentials exist ONLY in Vercel server-side environment variables.
 */
import nodemailer from "nodemailer";

const TEST_TO = "magent@012.net.il";
const FROM = "roni@magentap.co.il";
// Firebase web API keys are public client configuration, not secrets.
// The Firebase lookup endpoint verifies the caller's Firebase ID token.
const FIREBASE_API_KEY = "AIzaSyCZjaEIDt5r1qw8uAezdPn3L2hwB9o9L9A";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

async function checkCaller(token) {
  const response = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(FIREBASE_API_KEY),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      signal: AbortSignal.timeout(12000),
    },
  );
  if (!response.ok) return null;
  const data = await response.json();
  const account = data?.users?.[0];
  if (!account?.localId || !account?.emailVerified) return null;
  return account;
}

export async function POST(request) {
  if (!process.env.MAGENTA_AUTH_EMAIL || !process.env.MAGENTA_SMTP_PASSWORD) {
    return json({ error: "חיבור הדואר עדיין לא הוגדר ב־Vercel." }, 503);
  }

  const bearer = request.headers.get("authorization") || "";
  if (!/^Bearer\s+[^\s]+$/i.test(bearer)) {
    return json({ error: "יש להתחבר לחשבון Google ב־SIDURIM." }, 401);
  }

  let account;
  try {
    account = await checkCaller(bearer.replace(/^Bearer\s+/i, ""));
  } catch {
    return json({ error: "לא ניתן כרגע לאמת את חשבון Google." }, 503);
  }
  if (!account) return json({ error: "אימות המשתמש נכשל." }, 401);
  if (account.email.toLowerCase() !== process.env.MAGENTA_AUTH_EMAIL.trim().toLowerCase()) {
    return json({ error: "לחשבון זה אין הרשאה לשליחת בדיקה." }, 403);
  }

  const transport = nodemailer.createTransport({
    host: process.env.MAGENTA_SMTP_HOST || "mail.magentap.co.il",
    port: 465,
    secure: true,
    auth: {
      user: FROM,
      pass: process.env.MAGENTA_SMTP_PASSWORD,
    },
    connectionTimeout: 15000,
    greetingTimeout: 12000,
    socketTimeout: 20000,
    tls: { minVersion: "TLSv1.2" },
  });

  try {
    const result = await transport.sendMail({
      from: '"מגנטה" <' + FROM + '>',
      to: TEST_TO,
      subject: "בדיקת חיבור SMTP של מגנטה ל־SIDURIM",
      text: "זוהי הודעת בדיקה פנימית בלבד. אם היא הגיעה לתיבת 012, החיבור מ־SIDURIM אל שרת LiveDNS הצליח.",
      html: '<div dir="rtl" style="font-family:Arial,sans-serif"><h2>בדיקת דואר – מגנטה</h2><p>זוהי הודעת בדיקה פנימית בלבד.</p><p>החיבור מ־SIDURIM אל LiveDNS פעל בהצלחה.</p></div>',
    });
    if (!result.accepted?.some(address => address.toLowerCase() === TEST_TO)) {
      return json({ error: "שרת הדואר לא אישר את הנמען של הודעת הבדיקה." }, 502);
    }
    return json({ ok: true, message: "הודעת הבדיקה התקבלה לשליחה בשרת הדואר." });
  } catch (error) {
    // No passwords, tokens, recipient lists or raw SMTP trace in logs.
    console.error("Magenta test SMTP error code:", String(error?.code || "unknown").slice(0, 80));
    return json({ error: "השליחה דרך שרת LiveDNS נכשלה. יש לבדוק את פרטי SMTP ואת יומני Vercel." }, 502);
  } finally {
    transport.close();
  }
}
