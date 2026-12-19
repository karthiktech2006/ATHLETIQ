import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Info } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12 dark:bg-navy-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-navy-800">
        <BrandLogo to="/" size="md" />

        <h1 className="mt-6 font-display text-2xl font-extrabold text-navy dark:text-white">
          Reset Your Password
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-mutedgray">
          Enter your registered email address to request a password reset.
        </p>

        {submitted ? (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-electric/30 bg-electric/10 p-4 text-xs leading-relaxed text-navy dark:text-slate-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-electric dark:text-cyanbrand" />
            <div>
              Password reset email delivery requires an active SMTP/OTP provider
              configured on the backend. In local development, ask an
              administrator to reset your password via Django Admin or{" "}
              <code>manage.py changepassword</code>.
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="reset-email"
                className="block text-sm font-medium text-navy dark:text-slate-200"
              >
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none dark:border-white/15 dark:bg-navy-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-electric px-4 py-3 text-sm font-semibold text-white transition hover:bg-electric-dark"
            >
              Request Reset Instructions
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric hover:underline dark:text-cyanbrand"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
