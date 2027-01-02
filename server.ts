import 'dotenv/config';
import crypto from 'crypto';
import express, { Request, Response } from 'express';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const OTP_SECRET =
  process.env.OTP_SECRET || crypto.randomBytes(32).toString('hex');
const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 45 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_EMAIL_SENDS_PER_WINDOW = 5;
const MAX_IP_SENDS_PER_WINDOW = 15;
const MAX_STORE_ENTRIES = 5000;

interface OtpRecord {
  salt: string;
  hash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const otpStore = new Map<string, OtpRecord>();
const emailRateMap = new Map<string, RateBucket>();
const ipRateMap = new Map<string, RateBucket>();

function pruneExpiredMaps() {
  const now = Date.now();
  if (otpStore.size > MAX_STORE_ENTRIES) {
    for (const [key, val] of otpStore.entries()) {
      if (val.expiresAt <= now) {
        otpStore.delete(key);
      }
    }
  }
  for (const [key, bucket] of emailRateMap.entries()) {
    if (bucket.resetAt <= now) emailRateMap.delete(key);
  }
  for (const [key, bucket] of ipRateMap.entries()) {
    if (bucket.resetAt <= now) ipRateMap.delete(key);
  }
}

function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  if (!email || email.length > 150) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function hashOtp(email: string, code: string, salt: string): string {
  return crypto
    .createHmac('sha256', OTP_SECRET)
    .update(`${email}:${code}:${salt}`)
    .digest('hex');
}

function signVerificationToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + 15 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', OTP_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyVerificationToken(token: unknown, email: string): boolean {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', OTP_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as { email?: string; exp?: number };
    return (
      parsed.email === email &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function checkRateLimit(
  map: Map<string, RateBucket>,
  key: string,
  maxCount: number
): boolean {
  const now = Date.now();
  const current = map.get(key);
  if (!current || current.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (current.count >= maxCount) {
    return false;
  }
  current.count += 1;
  return true;
}

function getEmailProviderConfig() {
  const resendApiKey = (
    process.env.RESEND_API_KEY ||
    process.env.resend_api_key ||
    ''
  ).trim();
  const smtpUser = (
    process.env.SMTP_USER ||
    process.env.smtp_user ||
    ''
  ).trim();
  const smtpPass = (
    process.env.SMTP_PASS ||
    process.env.smtp_pass ||
    ''
  )
    .replace(/\s+/g, '')
    .trim();
  const smtpHost = (
    process.env.SMTP_HOST ||
    process.env.smtp_host ||
    'smtp.gmail.com'
  ).trim();
  const smtpPort = Number(process.env.SMTP_PORT || process.env.smtp_port) || 465;

  return {
    hasResend: Boolean(resendApiKey),
    hasSmtp: Boolean(smtpUser && smtpPass),
    resendApiKey,
    resendFrom:
      (process.env.RESEND_FROM || '').trim() || 'طازج <onboarding@resend.dev>',
    smtpUser,
    smtpPass,
    smtpHost,
    smtpPort,
    smtpFrom: (process.env.SMTP_FROM || '').trim() || `طازج <${smtpUser}>`,
  };
}

async function sendOtpEmail(toEmail: string, code: string): Promise<void> {
  const cfg = getEmailProviderConfig();
  const subject = `رمز التحقق لتأكيد حسابك في طازج: ${code}`;
  const textBody = [
    'أهلاً بك في منصة طازج — نجمع المحلات … نقرب الخيارات.',
    '',
    `رمز التحقق المكون من 6 أرقام هو: ${code}`,
    'صلاحية الرمز: 10 دقائق.',
    '',
    'إذا لم تطلب إنشاء حساب جديد في طازج، يرجى تجاهل هذه الرسالة.',
  ].join('\n');

  const htmlBody = `
    <div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; background:#f8fafc; padding:24px; color:#0f172a;">
      <div style="max-width:460px; margin:0 auto; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0; padding:28px;">
        <h2 style="margin:0 0 8px; color:#047857; font-size:20px;">طازج — نجمع المحلات … نقرب الخيارات</h2>
        <p style="margin:0 0 18px; font-size:14px; color:#475569; line-height:1.7;">
          استخدم رمز التحقق التالي لتأكيد بريدك الإلكتروني وإكمال إنشاء حسابك الجديد:
        </p>
        <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:12px; padding:16px; text-align:center; margin-bottom:18px;">
          <span style="font-size:30px; font-weight:700; letter-spacing:8px; color:#065f46; direction:ltr; display:inline-block;">${code}</span>
        </div>
        <p style="margin:0; font-size:12px; color:#64748b; line-height:1.6;">
          صلاحية هذا الرمز 10 دقائق فقط. لا تشارك هذا الرمز مع أي شخص.
        </p>
      </div>
    </div>
  `;

  if (cfg.hasResend) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: cfg.resendFrom,
        to: [toEmail],
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });

    if (!resp.ok) {
      const detail = await resp.text().catch(() => '');
      throw new Error(`Resend API error (${resp.status}): ${detail.slice(0, 200)}`);
    }
    return;
  }

  if (cfg.hasSmtp) {
    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      secure: cfg.smtpPort === 465,
      auth: {
        user: cfg.smtpUser,
        pass: cfg.smtpPass,
      },
    });

    await transporter.sendMail({
      from: cfg.smtpFrom,
      to: toEmail,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return;
  }

  throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/otp/status', (_req: Request, res: Response) => {
    const cfg = getEmailProviderConfig();
    res.json({
      configured: cfg.hasResend || cfg.hasSmtp,
      provider: cfg.hasResend ? 'resend' : cfg.hasSmtp ? 'smtp' : null,
    });
  });

  app.post('/api/otp/send', async (req: Request, res: Response) => {
    pruneExpiredMaps();
    const email = normalizeEmail((req.body as { email?: unknown })?.email);
    if (!isValidEmail(email)) {
      res.status(400).json({
        ok: false,
        error: 'يرجى إدخال بريد إلكتروني صحيح.',
      });
      return;
    }

    const cfg = getEmailProviderConfig();
    if (!cfg.hasResend && !cfg.hasSmtp) {
      res.status(503).json({
        ok: false,
        notConfigured: true,
        error:
          'خادم إرسال أكواد OTP غير مربوط بمزود بريد بعد. يرجى إضافة RESEND_API_KEY أو (SMTP_USER و SMTP_PASS) في إعدادات Secrets.',
      });
      return;
    }

    const existing = otpStore.get(email);
    const now = Date.now();
    if (existing && now - existing.lastSentAt < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil(
        (RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000
      );
      res.status(429).json({
        ok: false,
        retryAfterSeconds: waitSec,
        error: `يرجى الانتظار ${waitSec} ثانية قبل طلب رمز جديد.`,
      });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (
      !checkRateLimit(emailRateMap, email, MAX_EMAIL_SENDS_PER_WINDOW) ||
      !checkRateLimit(ipRateMap, clientIp, MAX_IP_SENDS_PER_WINDOW)
    ) {
      res.status(429).json({
        ok: false,
        error: 'تم تجاوز الحد المسموح لطلبات الرمز مؤقتاً، يرجى المحاولة بعد قليل.',
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashOtp(email, code, salt);

    try {
      await sendOtpEmail(email, code);
      otpStore.set(email, {
        salt,
        hash,
        expiresAt: now + OTP_TTL_MS,
        lastSentAt: now,
        attempts: 0,
      });
      res.json({
        ok: true,
        expiresInSeconds: OTP_TTL_MS / 1000,
        cooldownSeconds: RESEND_COOLDOWN_MS / 1000,
      });
    } catch (err) {
      console.error('Failed to send OTP email:', err);
      res.status(502).json({
        ok: false,
        error:
          'تعذر إرسال رمز التحقق عبر مزود البريد الإلكتروني. تأكد من صحة بيانات الإرسال في Secrets.',
      });
    }
  });

  app.post('/api/otp/verify', (req: Request, res: Response) => {
    pruneExpiredMaps();
    const body = req.body as { email?: unknown; code?: unknown };
    const email = normalizeEmail(body?.email);
    const code = typeof body?.code === 'string' ? body.code.trim() : '';

    if (!isValidEmail(email) || !/^[0-9]{6}$/.test(code)) {
      res.status(400).json({
        ok: false,
        error: 'يرجى إدخال رمز التحقق المكون من 6 أرقام بشكل صحيح.',
      });
      return;
    }

    const record = otpStore.get(email);
    if (!record) {
      res.status(400).json({
        ok: false,
        error: 'لا يوجد رمز تحقق نشط لهذا البريد. اطلب رمزاً جديداً.',
      });
      return;
    }

    if (Date.now() > record.expiresAt) {
      otpStore.delete(email);
      res.status(400).json({
        ok: false,
        error: 'انتهت صلاحية الرمز. يرجى طلب رمز تحقق جديد.',
      });
      return;
    }

    if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
      otpStore.delete(email);
      res.status(429).json({
        ok: false,
        error: 'تم تجاوز عدد المحاولات المسموح به. يرجى طلب رمز جديد.',
      });
      return;
    }

    record.attempts += 1;
    const candidateHash = hashOtp(email, code, record.salt);
    const candBuf = Buffer.from(candidateHash, 'hex');
    const storedBuf = Buffer.from(record.hash, 'hex');

    if (
      candBuf.length !== storedBuf.length ||
      !crypto.timingSafeEqual(candBuf, storedBuf)
    ) {
      const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - record.attempts);
      if (remaining === 0) {
        otpStore.delete(email);
      }
      res.status(400).json({
        ok: false,
        error:
          remaining > 0
            ? `رمز التحقق غير صحيح. المحاولات المتبقية: ${remaining}`
            : 'رمز التحقق غير صحيح وتم إلغاء الرمز. اطلب رمزاً جديداً.',
      });
      return;
    }

    otpStore.delete(email);
    const verificationToken = signVerificationToken(email);
    res.json({
      ok: true,
      verificationToken,
    });
  });

  app.post('/api/otp/validate-token', (req: Request, res: Response) => {
    const body = req.body as { email?: unknown; verificationToken?: unknown };
    const email = normalizeEmail(body?.email);
    const valid = verifyVerificationToken(body?.verificationToken, email);
    res.json({ ok: valid });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tazaj server listening on port ${PORT}`);
  });
}

void startServer();
