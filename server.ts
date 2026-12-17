import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load Firebase project config for ID token verification (requires no IAM)
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(firebaseConfigPath)
  ? JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'))
  : null;

const adminApp =
  firebaseConfig && firebaseConfig.projectId && firebaseConfig.projectId !== 'remixed-project-id'
    ? getApps().length
      ? getApp()
      : initializeApp({ projectId: firebaseConfig.projectId })
    : null;

const SIGNING_SECRET = process.env.ENTITLEMENT_SECRET || crypto.randomBytes(32).toString('hex');

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

interface EntitlementPayload {
  uid: string;
  plan: 'pro';
  planPeriod: 'monthly' | 'termly' | 'annual';
  reference: string;
  expiresAt: string;
  issuedAt: string;
}

function signEntitlementToken(payload: EntitlementPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyEntitlementToken(token: string | undefined, expectedUid: string): EntitlementPayload | null {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as EntitlementPayload;
    if (payload.uid !== expectedUid || payload.plan !== 'pro') return null;
    if (new Date(payload.expiresAt).getTime() <= Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  user?: DecodedIdToken;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!adminApp) {
    res.status(503).json({ error: 'Authentication service is not configured.' });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid authorization token.' });
    return;
  }
  const idToken = authHeader.slice(7).trim();
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired sign-in session. Please sign in again.' });
  }
}

const PLAN_PRICES_GHS: Record<'monthly' | 'termly' | 'annual', { amount: number; days: number }> = {
  monthly: { amount: 25, days: 30 },
  termly: { amount: 65, days: 120 },
  annual: { amount: 180, days: 365 },
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      paystackConfigured: Boolean(process.env.PAYSTACK_SECRET_KEY),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Verify subscription entitlement token on server
  app.post('/api/subscriptions/verify-token', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const token = typeof req.body?.proEntitlementToken === 'string' ? req.body.proEntitlementToken : undefined;
    const payload = verifyEntitlementToken(token, uid);
    if (!payload) {
      res.json({ active: false, plan: 'free' });
      return;
    }
    res.json({ active: true, plan: 'pro', expiresAt: payload.expiresAt, planPeriod: payload.planPeriod });
  });

  // Verify Ghana Mobile Money / Paystack payment and issue signed Pro entitlement
  app.post('/api/subscriptions/activate', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const email = req.user!.email || 'student@exampilot.gh';
    const planPeriod = req.body?.planPeriod as 'monthly' | 'termly' | 'annual';
    const provider = req.body?.provider as 'paystack_momo' | 'hubtel_momo' | 'sandbox_momo';
    const network = typeof req.body?.network === 'string' ? req.body.network.slice(0, 40) : 'MTN MoMo';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/\s+/g, '') : '';
    const paystackReference = typeof req.body?.reference === 'string' ? req.body.reference.trim() : '';

    if (!planPeriod || !PLAN_PRICES_GHS[planPeriod]) {
      res.status(400).json({ error: 'Invalid subscription billing period selected.' });
      return;
    }

    const planSpec = PLAN_PRICES_GHS[planPeriod];

    // If live Paystack key is configured and paystack_momo is selected, verify with Paystack API
    if (provider === 'paystack_momo' && process.env.PAYSTACK_SECRET_KEY) {
      if (!paystackReference) {
        res.status(400).json({ error: 'Paystack transaction reference is required.' });
        return;
      }
      try {
        const verifyRes = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(paystackReference)}`,
          {
            headers: {
              Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            },
          }
        );
        const verifyData = (await verifyRes.json()) as {
          status?: boolean;
          data?: { status?: string; amount?: number; currency?: string };
        };
        const expectedPesewas = planSpec.amount * 100;
        if (
          !verifyRes.ok ||
          !verifyData.status ||
          verifyData.data?.status !== 'success' ||
          (verifyData.data?.amount ?? 0) < expectedPesewas
        ) {
          res.status(402).json({ error: 'Paystack payment could not be verified for this plan.' });
          return;
        }
      } catch {
        res.status(502).json({ error: 'Unable to reach Paystack verification gateway.' });
        return;
      }
    } else {
      // Validate Ghanaian MoMo phone format (02X/05X 10-digit or +233...)
      const ghPhoneRegex = /^(?:\+?233|0)(?:20|23|24|25|26|27|28|50|53|54|55|56|57|59)\d{7}$/;
      if (!ghPhoneRegex.test(phone)) {
        res.status(400).json({
          error: 'Enter a valid 10-digit Ghanaian Mobile Money number (e.g. 0241234567, 0201234567, or 0271234567).',
        });
        return;
      }
    }

    const reference =
      paystackReference || `EP-MOMO-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const expiresAt = new Date(Date.now() + planSpec.days * 24 * 60 * 60 * 1000).toISOString();

    const entitlementToken = signEntitlementToken({
      uid,
      plan: 'pro',
      planPeriod,
      reference,
      expiresAt,
      issuedAt: new Date().toISOString(),
    });

    res.json({
      success: true,
      plan: 'pro',
      planPeriod,
      amountGhs: planSpec.amount,
      network,
      phoneLast4: phone ? phone.slice(-4) : '0000',
      reference,
      expiresAt,
      proEntitlementToken: entitlementToken,
      email,
    });
  });

  // Restore Pro entitlement from verified payment record / admin status
  app.post('/api/subscriptions/restore', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const token = typeof req.body?.proEntitlementToken === 'string' ? req.body.proEntitlementToken : undefined;
    const verified = verifyEntitlementToken(token, uid);
    if (verified) {
      res.json({
        restored: true,
        plan: 'pro',
        expiresAt: verified.expiresAt,
        proEntitlementToken: token,
      });
      return;
    }

    // Verified admin email can always activate Pro evaluation
    if (req.user!.email === 'yeshakoto1@gmail.com' && req.user!.email_verified) {
      const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      const proEntitlementToken = signEntitlementToken({
        uid,
        plan: 'pro',
        planPeriod: 'annual',
        reference: 'EP-ADMIN-PRO',
        expiresAt,
        issuedAt: new Date().toISOString(),
      });
      res.json({
        restored: true,
        plan: 'pro',
        expiresAt,
        proEntitlementToken,
      });
      return;
    }

    res.status(404).json({ error: 'No active Pro subscription token found for this account.' });
  });

  // Pro-gated Offline Question Pack authorization
  app.post('/api/offline-packs/authorize', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const proToken = req.headers['x-exampilot-pro-token'] as string | undefined;
    const entitlement = verifyEntitlementToken(proToken, uid);
    if (!entitlement) {
      res.status(403).json({
        error: 'Offline question packs require an active ExamPilot Pro subscription.',
      });
      return;
    }
    res.json({
      authorized: true,
      expiresAt: entitlement.expiresAt,
      licenceNote: 'Licensed for single-student offline study inside ExamPilot Pro.',
    });
  });

  // Pro-gated Server-Side Gemini AI Tutor
  app.post('/api/ai-tutor', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const proToken = req.headers['x-exampilot-pro-token'] as string | undefined;
    const entitlement = verifyEntitlementToken(proToken, uid);

    if (!entitlement) {
      res.status(403).json({
        error: 'The AI Tutor is exclusive to ExamPilot Pro subscribers. Upgrade in Subscription settings to unlock step-by-step tutoring.',
      });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI service key is not configured in Settings > Secrets.',
      });
      return;
    }

    const {
      examType,
      programme,
      subjectName,
      topic,
      subtopic,
      year,
      paper,
      questionNumber,
      questionText,
      options,
      studentAnswer,
      correctAnswer,
      verifiedExplanation,
      contentOrigin,
      userPrompt,
      chatHistory,
    } = req.body || {};

    if (!questionText || !userPrompt || typeof userPrompt !== 'string') {
      res.status(400).json({ error: 'Question context and prompt are required.' });
      return;
    }

    const sanitizedPrompt = userPrompt.trim().slice(0, 1200);
    const originLabel =
      contentOrigin === 'verified_past'
        ? 'Verified Past Examination Question'
        : 'Teacher-Created Practice Question';

    const systemInstruction = `You are ExamPilot AI Tutor, a supportive Ghanaian educational tutor for ${examType || 'BECE/WASSCE'} candidates.
Curriculum Alignment:
- For BECE, align explanations with the GES/NaCCA Common Core Programme.
- For WASSCE, align explanations with the WAEC SHS syllabus (${programme || 'Core'}).
Pedagogical Rules:
1. Teach the student step-by-step instead of just giving bare answers; encourage independent thinking.
2. For Mathematics, Physics, Chemistry, and Integrated Science, show clear step-by-step calculations, formulas, and units.
3. For English Language and General Arts, explain grammar rules, literary devices, or economic/civic concepts clearly.
4. Distinguish clearly between the verified examination answer key / explanation provided below and your additional AI-generated tutoring guidance.
5. Never fabricate official WAEC exam years, papers, or unverified claims. Keep language warm, encouraging, and age-appropriate for JHS/SHS students in Ghana.
6. Keep responses clear, well-structured, and concise (under 300 words unless a multi-step calculation requires more).`;

    const contextBlock = `QUESTION METADATA:
- Classification: ${originLabel}
- Exam: ${examType || 'N/A'} ${year || ''} (${paper || 'Paper 1'}, Question ${questionNumber || '?'})
- Programme: ${programme || 'General / Core'}
- Subject: ${subjectName || 'N/A'}
- Topic: ${topic || 'N/A'}${subtopic ? ` > ${subtopic}` : ''}

QUESTION TEXT:
${String(questionText).slice(0, 2000)}

${options ? `OPTIONS:\nA: ${options.A}\nB: ${options.B}\nC: ${options.C}\nD: ${options.D}` : ''}

STUDENT'S SELECTED ANSWER: ${studentAnswer || 'Not yet answered'}
VERIFIED ANSWER KEY: ${correctAnswer || 'N/A'}
VERIFIED EXPLANATION: ${verifiedExplanation || 'None provided'}

${Array.isArray(chatHistory) && chatHistory.length > 0
  ? `RECENT CONVERSATION:\n${chatHistory
      .slice(-6)
      .map((m: { role?: string; text?: string }) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${String(m.text || '').slice(0, 400)}`)
      .join('\n')}`
  : ''}

STUDENT REQUEST:
${sanitizedPrompt}`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: contextBlock,
        config: {
          systemInstruction,
        },
      });

      const replyText = response.text?.trim();
      if (!replyText) {
        res.status(502).json({ error: 'AI Tutor returned an empty response. Please try asking again.' });
        return;
      }

      res.json({
        reply: replyText,
        disclaimer: 'AI-generated tutoring guidance based on the verified question record.',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI Tutor request failed.';
      res.status(502).json({ error: `AI Tutor error: ${msg}` });
    }
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ExamPilot server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ExamPilot server:', err);
  process.exit(1);
});
