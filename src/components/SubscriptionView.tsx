import React, { useState } from 'react';
import { Check, CheckCircle2, CreditCard, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';

const PLANS = [
  { id: 'monthly' as const, label: 'Monthly Pass', priceGhs: 25, desc: '30 days full Pro access' },
  { id: 'termly' as const, label: 'SHS / JHS Termly', priceGhs: 65, desc: '120 days (Full School Term)' },
  { id: 'annual' as const, label: 'Annual Candidate', priceGhs: 180, desc: '365 days (Exam Cycle)' },
];

export const SubscriptionView: React.FC = () => {
  const { user, profile, isPro, saveProfile, getIdToken } = useAuth();
  const [planPeriod, setPlanPeriod] = useState<'monthly' | 'termly' | 'annual'>('termly');
  const [provider, setProvider] = useState<'sandbox_momo' | 'paystack_momo' | 'hubtel_momo'>('sandbox_momo');
  const [network, setNetwork] = useState('MTN MoMo');
  const [phone, setPhone] = useState('');
  const [paystackRef, setPaystackRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('Please sign in first to subscribe.');
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);

    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/subscriptions/activate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          planPeriod,
          provider,
          network,
          phone,
          reference: paystackRef,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        proEntitlementToken?: string;
        expiresAt?: string;
        reference?: string;
        amountGhs?: number;
        phoneLast4?: string;
        error?: string;
      };

      if (!res.ok || !data.success || !data.proEntitlementToken) {
        throw new Error(data.error || 'Subscription verification failed.');
      }

      // Persist verified payment & signed entitlement to Firestore
      const payId = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await setDoc(doc(db, 'payments', payId), {
        id: payId,
        uid: user.uid,
        email: user.email || '',
        provider,
        network,
        phoneLast4: data.phoneLast4 || '0000',
        amountGhs: data.amountGhs || 65,
        planPeriod,
        reference: data.reference || payId,
        status: 'verified',
        createdAt: serverTimestamp(),
      });

      await saveProfile({
        subscriptionPlan: 'pro',
        subscriptionExpiresAt: data.expiresAt,
        proEntitlementToken: data.proEntitlementToken,
      });

      setSuccess(`ExamPilot Pro activated! Reference: ${data.reference}`);
      setPhone('');
      setPaystackRef('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to activate subscription.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    if (!user) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/subscriptions/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          proEntitlementToken: profile?.proEntitlementToken,
        }),
      });
      const data = (await res.json()) as {
        restored?: boolean;
        expiresAt?: string;
        proEntitlementToken?: string;
        error?: string;
      };
      if (!res.ok || !data.restored || !data.proEntitlementToken) {
        throw new Error(data.error || 'No restorable Pro subscription found.');
      }
      await saveProfile({
        subscriptionPlan: 'pro',
        subscriptionExpiresAt: data.expiresAt,
        proEntitlementToken: data.proEntitlementToken,
      });
      setSuccess('Pro subscription restored and verified on server.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928]">
            Subscription Status
          </p>
          <h2 className="mt-1 text-xl font-bold text-[#102A43] dark:text-white">
            {isPro ? 'ExamPilot Pro (Server Verified)' : 'ExamPilot Free Plan'}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isPro && profile?.subscriptionExpiresAt
              ? `Valid until ${new Date(profile.subscriptionExpiresAt).toLocaleDateString()}`
              : 'Online past questions, topic practice, and cloud progress sync included.'}
          </p>
        </div>

        <button
          type="button"
          disabled={busy || !user}
          onClick={handleRestore}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:border-[#1261B5]"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Restore Purchases
        </button>
      </section>

      {/* Plan Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6">
          <h3 className="text-lg font-bold text-[#102A43] dark:text-white">Free Plan</h3>
          <p className="mt-1 text-2xl font-extrabold text-[#102A43] dark:text-white tabular-nums">
            GH₵ 0 <span className="text-xs font-normal text-slate-500">/ forever</span>
          </p>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            {[
              'Online BECE & WASSCE past questions',
              'Core & Elective programme filtering',
              'Topic, year-based & full mock practice',
              'Instant answer feedback & sound effects',
              'Basic performance reports & Google cloud sync',
            ].map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928] shrink-0 mt-0.5" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl bg-[#102A43] text-white border border-[#1261B5] p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-[#FFC928]">ExamPilot Pro</h3>
            <span className="text-xs font-semibold text-blue-200">Mobile Money Ready</span>
          </div>
          <p className="mt-1 text-2xl font-extrabold tabular-nums">
            From GH₵ 25 <span className="text-xs font-normal text-blue-200">/ month</span>
          </p>
          <ul className="mt-4 space-y-2.5 text-sm text-blue-50">
            {[
              'Everything in Free Plan',
              'Downloadable subject, topic & full paper offline packs',
              'Offline mock examinations & local IndexedDB sync',
              'Server-secured ExamPilot AI Tutor on every question',
              'Advanced weak-topic mastery & revision insights',
            ].map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#FFC928] shrink-0 mt-0.5" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Mobile Money Checkout */}
      <form
        onSubmit={handleActivate}
        className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <Smartphone className="w-5 h-5 text-[#1261B5] dark:text-[#FFC928]" />
          <h3 className="text-lg font-bold text-[#102A43] dark:text-white">
            Upgrade or Renew with Ghana Mobile Money
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {PLANS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPlanPeriod(p.id)}
              className={`p-4 rounded-xl border text-left transition-colors ${
                planPeriod === p.id
                  ? 'border-[#1261B5] bg-[#EAF3FF] dark:bg-[#1261B5]/25'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="text-sm font-bold text-[#102A43] dark:text-white">{p.label}</div>
              <div className="text-xl font-extrabold text-[#1261B5] dark:text-[#FFC928] tabular-nums mt-1">
                GH₵ {p.priceGhs}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{p.desc}</div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Payment Gateway</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as typeof provider)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3 py-2.5 text-sm"
            >
              <option value="sandbox_momo">Ghana MoMo Direct Verification</option>
              <option value="paystack_momo">Paystack Mobile Money / Card</option>
              <option value="hubtel_momo">Hubtel Mobile Money</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Mobile Money Network</label>
            <select
              value={network}
              onChange={(e) => setNetwork(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3 py-2.5 text-sm"
            >
              <option value="MTN MoMo">MTN Mobile Money</option>
              <option value="Telecel Cash">Telecel Cash</option>
              <option value="AT Money">AT Money</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              {provider === 'paystack_momo' ? 'Paystack Reference or Phone' : 'Mobile Money Number'}
            </label>
            {provider === 'paystack_momo' ? (
              <input
                type="text"
                value={paystackRef}
                onChange={(e) => setPaystackRef(e.target.value)}
                placeholder="Paystack ref (e.g. T123456)"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3 py-2.5 text-sm"
              />
            ) : (
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="024 123 4567"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3 py-2.5 text-sm tabular-nums"
              />
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {success}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928]" />
            Subscription entitlements are cryptographically verified by the ExamPilot server.
          </span>
          <button
            type="submit"
            disabled={busy || !user}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#FFC928] hover:bg-[#f2bd1e] text-[#102A43] text-sm font-bold transition-colors disabled:opacity-50"
          >
            <CreditCard className="w-4 h-4" />
            {busy ? 'Verifying Payment...' : `Pay GH₵ ${PLANS.find((p) => p.id === planPeriod)?.priceGhs} & Activate Pro`}
          </button>
        </div>
      </form>
    </div>
  );
};
