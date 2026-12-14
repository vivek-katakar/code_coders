import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Loader2, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { authApi } from '../lib/api.ts';

interface AuthModalProps {
  initialMode?: 'login' | 'register';
  onBackToLanding: () => void;
  onSuccess: () => void;
}

export function AuthModal({ initialMode = 'login', onBackToLanding, onSuccess }: AuthModalProps) {
  const { signInGoogle, loginWithEmail, registerWithEmail } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [issuedRecoveryCode, setIssuedRecoveryCode] = useState<string | null>(null);
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await signInGoogle();
      onSuccess();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in could not complete. Please allow popups and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await loginWithEmail({ email, password });
        onSuccess();
      } else if (mode === 'register') {
        await registerWithEmail({ email, password, fullName });
        onSuccess();
      } else if (mode === 'forgot') {
        if (resetStep === 'request') {
          const res = await authApi.forgotPassword(email);
          setNotice(res.message);
          if (res.recoveryCode) {
            setIssuedRecoveryCode(res.recoveryCode);
            setResetCode(res.recoveryCode);
          }
          setResetStep('confirm');
        } else {
          const res = await authApi.resetPassword({
            email,
            resetCode,
            newPassword,
          });
          setNotice(res.message);
          setMode('login');
          setResetStep('request');
          setPassword('');
          setNewPassword('');
          setIssuedRecoveryCode(null);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050814] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to BriefReady
          </button>
          <span className="font-display text-base font-bold text-white">BriefReady</span>
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-slate-800 bg-[#0A1022] p-7 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-white">
            {mode === 'login'
              ? 'Sign in to BriefReady'
              : mode === 'register'
                ? 'Create your workspace'
                : 'Reset your password'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            {mode === 'login'
              ? 'Access your saved project briefs, risk audits, and scope history.'
              : mode === 'register'
                ? 'Analyze client requests and build risk-free TBC briefs in seconds.'
                : 'Generate a one-time recovery code to set a new password.'}
          </p>

          {mode !== 'forgot' && (
            <div className="mt-6">
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleSignIn}
                className="flex w-full items-center justify-center gap-3 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:border-cyan-500/60 hover:bg-slate-800/80 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
                Continue with Google
              </button>

              <div className="my-6 flex items-center gap-3 text-xs text-slate-500">
                <div className="h-px flex-1 bg-slate-800" />
                <span>or continue with email</span>
                <div className="h-px flex-1 bg-slate-800" />
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          {notice && (
            <div className="mt-4 rounded-lg border border-cyan-500/40 bg-cyan-950/30 px-4 py-3 text-xs text-cyan-100">
              <p>{notice}</p>
              {issuedRecoveryCode && (
                <p className="mt-1.5 font-mono text-cyan-300">
                  Recovery Code: <strong>{issuedRecoveryCode}</strong>
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300">
                  Full Name
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg border border-slate-700 bg-[#050814] py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300">
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@studio.com"
                  className="w-full rounded-lg border border-slate-700 bg-[#050814] py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setResetStep('request');
                        setError(null);
                        setNotice(null);
                      }}
                      className="text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-lg border border-slate-700 bg-[#050814] py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode === 'forgot' && resetStep === 'confirm' && (
              <>
                <div>
                  <label htmlFor="reset-code" className="block text-xs font-medium text-slate-300">
                    Recovery Code
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="reset-code"
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="8-character recovery code"
                      className="w-full rounded-lg border border-slate-700 bg-[#050814] py-2.5 pl-10 pr-3 font-mono text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="new-password"
                    className="block text-xs font-medium text-slate-300"
                  >
                    New Password
                  </label>
                  <div className="relative mt-1.5">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="new-password"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full rounded-lg border border-slate-700 bg-[#050814] py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : resetStep === 'request'
                    ? 'Generate Recovery Code'
                    : 'Confirm New Password'}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-800 pt-5 text-center text-xs text-slate-400">
            {mode === 'login' ? (
              <>
                New to BriefReady?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                    setNotice(null);
                  }}
                  className="font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setNotice(null);
                  }}
                  className="font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
