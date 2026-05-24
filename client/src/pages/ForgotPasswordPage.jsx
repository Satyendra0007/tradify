import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, ArrowRight, Loader2, AlertCircle, Lock, Eye, EyeOff, CheckCircle2, RefreshCw } from 'lucide-react';
import tradafyLogo from '../assets/Tradafy_logo_comparison_on_navy_backdrops-3-removebg-preview.png';
import { forgotPassword, verifyResetOtp, resetPassword } from '../lib/authService';

const CODE_LENGTH = 6;
const RESEND_COOLDOWN = 60; // seconds

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  
  // Flow State: 1 = Phone, 2 = OTP, 3 = New Password, 4 = Success
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Step 1 State
  const [phone, setPhone] = useState('');
  
  // Step 2 State
  const [digits, setDigits] = useState(Array(CODE_LENGTH).fill(''));
  const [countdown, setCountdown] = useState(0);
  const inputRefs = useRef([]);
  
  // Step 3 State
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP Countdown timer
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  // ─── Step 1: Request OTP ───────────────────────────────────────────────────
  const handlePhoneSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!phone.trim()) {
      setError('Please enter your phone number.');
      return;
    }
    setError('');
    setIsLoading(true);
    try {
      // Send OTP via backend
      await forgotPassword(phone.trim());
      setStep(2);
      setCountdown(RESEND_COOLDOWN);
    } catch (err) {
      setError(err.message || 'Failed to initiate password reset.');
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Step 2: Verify OTP ────────────────────────────────────────────────────
  const handleDigitChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    setError('');

    if (digit && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
      }
      const next = [...digits];
      next[index] = '';
      setDigits(next);
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH);
    if (text.length > 0) {
      const next = [...text.split(''), ...Array(CODE_LENGTH).fill('')].slice(0, CODE_LENGTH);
      setDigits(next);
      const focusIdx = Math.min(text.length, CODE_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      e.preventDefault();
    }
  };

  const handleVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    const code = digits.join('');
    if (code.length < CODE_LENGTH) {
      setError('Please enter the complete 6-digit code.');
      return;
    }
    setError('');
    setIsLoading(true);
    try {
      const token = await verifyResetOtp(phone.trim(), code);
      setResetToken(token);
      setStep(3);
    } catch (err) {
      setError(err.message || 'Invalid OTP. Please try again.');
      setDigits(Array(CODE_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Step 3: Reset Password ────────────────────────────────────────────────
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      await resetPassword(resetToken, newPassword);
      setStep(4);
    } catch (err) {
      setError(err.message || 'Failed to reset password.');
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Render Helpers ────────────────────────────────────────────────────────
  const maskedPhone = phone
    ? phone.slice(0, 3) + '•'.repeat(Math.max(0, phone.length - 5)) + phone.slice(-2)
    : '';

  return (
    <div className="min-h-screen overflow-y-auto bg-[radial-gradient(circle_at_top_left,rgba(236,181,58,0.18),transparent_18%),radial-gradient(circle_at_bottom_right,rgba(30,64,175,0.16),transparent_22%),linear-gradient(180deg,#eff4fb_0%,#f8fafc_42%,#edf3fb_100%)] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        
        {/* Success State */}
        {step === 4 ? (
          <div className="rounded-[38px] border border-slate-200 bg-white p-10 text-center shadow-[0_32px_100px_rgba(15,23,42,0.08)]">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-100 text-green-600">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h2 className="text-3xl font-bold text-slate-900">Password Reset</h2>
            <p className="mt-4 text-slate-600">
              Your password has been successfully updated.
            </p>
            <button
              onClick={() => navigate('/login')}
              className="mt-8 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0c1f38] px-4 py-4 text-sm font-bold text-white shadow-[0_10px_20px_rgba(12,31,56,0.2)] transition hover:bg-[#153a66]"
            >
              Return to Login
            </button>
          </div>
        ) : (
          <div className="rounded-[32px] border border-white/70 bg-white shadow-[0_32px_100px_rgba(15,23,42,0.14)] backdrop-blur-xl p-8 sm:p-10">
            {/* Logo */}
            <button onClick={() => navigate('/login')} className="inline-flex items-center gap-3 mb-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#050E1C] shadow-md">
                <img src={tradafyLogo} alt="Tradafy" className="h-7 w-7 object-contain" />
              </div>
              <span className="text-sm font-black tracking-widest text-[#050E1C] uppercase">TRADAFY</span>
            </button>

            {/* Error Banner */}
            {error && (
              <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5">
                <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
                <p className="text-sm font-medium text-red-700">{error}</p>
              </div>
            )}

            {/* Step 1: Phone */}
            {step === 1 && (
              <>
                <div className="mb-8">
                  <p className="text-sm font-bold uppercase tracking-widest text-[#245c9d]">Password Recovery</p>
                  <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900">Forgot Password?</h1>
                  <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                    Enter your registered phone number. We'll send you a verification code to reset your password.
                  </p>
                </div>
                <form onSubmit={handlePhoneSubmit} className="space-y-5">
                  <label className="block">
                    <span className="mb-2 block text-sm font-bold text-slate-700">Phone Number</span>
                    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 focus-within:border-[#245c9d] focus-within:ring-4 focus-within:ring-[#245c9d]/10 transition-all">
                      <Phone className="h-5 w-5 text-slate-400" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1234567890"
                        className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                        autoComplete="tel"
                        required
                      />
                    </div>
                  </label>
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0c1f38] px-4 py-4 text-sm font-bold text-white shadow-[0_10px_20px_rgba(12,31,56,0.2)] transition hover:bg-[#153a66] disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {isLoading ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : <><ArrowRight className="h-4 w-4" /> Send Verification Code</>}
                    </button>
                  </div>
                </form>
                <div className="mt-8 text-center border-t border-slate-100 pt-6">
                  <button onClick={() => navigate('/login')} className="text-sm font-bold text-[#e5a93d] hover:text-[#c48d2b]">Back to Login</button>
                </div>
              </>
            )}

            {/* Step 2: OTP */}
            {step === 2 && (
              <>
                <div className="mb-8">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#245c9d]">
                    <Phone className="h-7 w-7" />
                  </div>
                  <p className="text-sm font-bold uppercase tracking-widest text-[#245c9d]">Verify Identity</p>
                  <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900">Enter the code</h1>
                  <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                    We sent a 6-digit code to <span className="font-semibold text-slate-700">{maskedPhone}</span>.
                  </p>
                </div>
                <form onSubmit={handleVerifyOtpSubmit}>
                  <div className="mb-8 flex justify-center gap-2.5" onPaste={handlePaste}>
                    {digits.map((digit, i) => (
                      <input
                        key={i}
                        ref={(el) => (inputRefs.current[i] = el)}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleDigitChange(i, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(i, e)}
                        className={`h-14 w-12 rounded-2xl border-2 text-center text-xl font-bold text-slate-900 outline-none transition-all
                          ${digit
                            ? 'border-[#245c9d] bg-[#f0f6ff] shadow-[0_0_0_4px_rgba(36,92,157,0.08)]'
                            : 'border-slate-200 bg-white hover:border-slate-300 focus:border-[#245c9d] focus:bg-[#f0f6ff] focus:shadow-[0_0_0_4px_rgba(36,92,157,0.08)]'
                          }`}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={isLoading || digits.join('').length < CODE_LENGTH}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0c1f38] px-4 py-4 text-sm font-bold text-white shadow-[0_10px_20px_rgba(12,31,56,0.2)] transition hover:bg-[#153a66] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? <><Loader2 className="h-4 w-4 animate-spin" /> Verifying…</> : <><ArrowRight className="h-4 w-4" /> Verify Code</>}
                  </button>
                </form>
                <div className="mt-6 text-center">
                  {countdown > 0 ? (
                    <p className="text-sm text-slate-500">Resend code in <span className="font-bold text-[#245c9d] tabular-nums">{countdown}s</span></p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePhoneSubmit()}
                      disabled={isLoading}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#245c9d] hover:text-[#0c1f38]"
                    >
                      <RefreshCw className="h-4 w-4" /> Didn't receive it? Resend
                    </button>
                  )}
                </div>
                <div className="mt-8 border-t border-slate-100 pt-6 text-center">
                  <button onClick={() => setStep(1)} className="text-sm font-bold text-[#e5a93d] hover:text-[#c48d2b]">Wrong number?</button>
                </div>
              </>
            )}

            {/* Step 3: New Password */}
            {step === 3 && (
              <>
                <div className="mb-8">
                  <p className="text-sm font-bold uppercase tracking-widest text-[#245c9d]">Secure Account</p>
                  <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900">New Password</h1>
                  <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                    Create a new, strong password for your workspace.
                  </p>
                </div>
                <form onSubmit={handleResetPasswordSubmit} className="space-y-5">
                  <label className="block">
                    <span className="mb-2 block text-sm font-bold text-slate-700">New Password</span>
                    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 focus-within:border-[#245c9d] focus-within:ring-4 focus-within:ring-[#245c9d]/10 transition-all">
                      <Lock className="h-5 w-5 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                        required
                        minLength={6}
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="text-slate-400 hover:text-slate-700">
                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-sm font-bold text-slate-700">Confirm Password</span>
                    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 focus-within:border-[#245c9d] focus-within:ring-4 focus-within:ring-[#245c9d]/10 transition-all">
                      <Lock className="h-5 w-5 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm your password"
                        className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                        required
                      />
                    </div>
                  </label>
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0c1f38] px-4 py-4 text-sm font-bold text-white shadow-[0_10px_20px_rgba(12,31,56,0.2)] transition hover:bg-[#153a66] disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {isLoading ? <><Loader2 className="h-4 w-4 animate-spin" /> Updating…</> : <><ArrowRight className="h-4 w-4" /> Set New Password</>}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
