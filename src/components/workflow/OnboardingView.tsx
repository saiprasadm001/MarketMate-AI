import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Info, ShieldCheck, Store } from 'lucide-react';
import { useWorkspace } from '@/context/workspaceStore';
import { isFirebaseClientConfigured } from '@/services/firebaseClient';
import { BrandMark } from '../BrandMark';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Field } from '../ui/Field';
import { INPUT_CLASSES } from '../ui/inputStyles';

export function OnboardingView() {
  const { enterDemoMode, signInAndLoad, capabilities, loading, error, clearError } = useWorkspace();
  const [authMode, setAuthMode] = useState<'none' | 'signin' | 'register'>('none');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState('');

  const firebaseReady = isFirebaseClientConfigured() && capabilities.firebaseConfigured;

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    clearError();
    if (!email.trim().includes('@') || password.length < 6) {
      setLocalError('Enter a valid email address and a password of at least 6 characters.');
      return;
    }
    await signInAndLoad(email.trim(), password, authMode === 'register');
  };

  return (
    <div className="min-h-screen bg-[#F7F5F9] text-[#020202] px-5 py-10 sm:py-14">
      <main className="mx-auto max-w-4xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark size={44} />
            <div>
              <p className="text-[24px] font-extrabold leading-none">MarketMate AI</p>
              <p className="mt-1 text-[16px] font-medium text-[#5C5763]">
                Profit-Aware Marketing Studio &amp; Coupon Ledger
              </p>
            </div>
          </div>
          <Badge tone="green" icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}>
            Built for Local Shops
          </Badge>
        </div>

        <section className="space-y-3">
          <h1 className="text-[32px] sm:text-[42px] font-light tracking-tight leading-[1.1] text-[#020202]">
            Will this offer help my shop earn more, and how will I know?
          </h1>
          <p className="max-w-2xl text-[18px] sm:text-[20px] leading-[1.5] text-[#5C5763]">
            Check your real product margins before discounting, create ready-to-share WhatsApp &amp;
            Instagram posts, track coupon sales at your counter, and improve your next offer.
          </p>
        </section>

        {(error || localError) && (
          <div
            role="alert"
            className="rounded-xl border border-[#F49738] bg-[#FDEBD7] px-4 py-3 text-[16px] font-bold leading-[1.5] text-[#020202]"
          >
            {localError || error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card ariaLabel="Try Demo Shop">
            <div className="flex h-full flex-col justify-between gap-6">
              <div className="space-y-3.5">
                <Badge tone="orange">DEMO DATA</Badge>
                <h2 className="text-[22px] sm:text-[24px] font-bold leading-snug">Try Demo Shop</h2>
                <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
                  Explore <strong>Saffron Crumb Bakehouse</strong>—a pre-filled sample café with 4
                  products, margin-checked offers, and sample coupon sales (demo data is not real
                  business performance).
                </p>
                <ul className="space-y-2 text-[16px] leading-[1.5] text-[#020202]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-5 w-5 mt-0.5 shrink-0 text-[#020202]" aria-hidden="true" />
                    <span>See Profit Check flag safe vs loss-making offers</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-5 w-5 mt-0.5 shrink-0 text-[#020202]" aria-hidden="true" />
                    <span>Log a coupon sale, export PNG/QR poster, and test v2 optimizer</span>
                  </li>
                </ul>
              </div>
              <Button
                variant="primary"
                fullWidth
                disabled={loading}
                onClick={() => void enterDemoMode()}
              >
                <span>{loading ? 'Loading Demo Shop...' : 'Try Demo Shop'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </Card>

          <Card ariaLabel="Create My Shop">
            <div className="flex h-full flex-col justify-between gap-6">
              <div className="space-y-3.5">
                <Badge tone="purple">MY SHOP</Badge>
                <h2 className="text-[22px] sm:text-[24px] font-bold leading-snug">Create My Shop</h2>
                <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
                  Sign in or register a merchant account to store your shop profile, products,
                  campaigns, and coupon sales in your own isolated workspace.
                </p>

                {!firebaseReady && (
                  <div className="rounded-xl bg-[#F7F5F9] border border-[#E9E5ED] p-4 text-[15px] leading-[1.5] text-[#5C5763] flex items-start gap-2.5">
                    <Info className="h-5 w-5 mt-0.5 shrink-0 text-[#020202]" aria-hidden="true" />
                    <span>
                      Real account persistence is not configured on this server (Firebase
                      credentials are unset). Use <strong>Try Demo Shop</strong> to test the full
                      workflow, or configure Firebase env variables per the README.
                    </span>
                  </div>
                )}
              </div>

              {firebaseReady && authMode === 'none' && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Button variant="dark" onClick={() => setAuthMode('register')}>
                    <Store className="h-4 w-4" aria-hidden="true" />
                    <span>Create Account</span>
                  </Button>
                  <Button variant="secondary" onClick={() => setAuthMode('signin')}>
                    <span>Sign In</span>
                  </Button>
                </div>
              )}

              {firebaseReady && authMode !== 'none' && (
                <form
                  onSubmit={(e) => void handleAuthSubmit(e)}
                  className="space-y-4 border-t border-[#E9E5ED] pt-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[19px] font-bold">
                      {authMode === 'register' ? 'Create Merchant Account' : 'Sign In to Your Shop'}
                    </h3>
                    <button
                      type="button"
                      className="text-[15px] font-bold underline cursor-pointer"
                      onClick={() =>
                        setAuthMode(authMode === 'register' ? 'signin' : 'register')
                      }
                    >
                      {authMode === 'register' ? 'Have an account? Sign in' : 'New shop? Register'}
                    </button>
                  </div>
                  <Field id="auth-email" label="Email" required>
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      className={INPUT_CLASSES}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </Field>
                  <Field id="auth-password" label="Password" hint="Minimum 6 characters" required>
                    <input
                      id="auth-password"
                      type="password"
                      autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                      className={INPUT_CLASSES}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </Field>
                  <Button type="submit" variant="primary" fullWidth disabled={loading}>
                    {loading
                      ? 'Connecting...'
                      : authMode === 'register'
                        ? 'Create My Shop Account'
                        : 'Sign In'}
                  </Button>
                </form>
              )}
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
