
import { useState } from "react";

interface LoginPageProps {
  onLogin: () => void;
}

export default function LoginPage({ onLogin }: LoginPageProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="min-h-screen bg-[#080d18] flex items-center justify-center p-5 text-white">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 h-14 w-14 rounded-2xl bg-blue-600 flex items-center justify-center text-2xl font-bold shadow-lg shadow-blue-900/40">
            M
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Meridian</h1>
          <p className="text-slate-400 mt-2">
            Your intelligent business workspace
          </p>
        </div>

        <div className="bg-[#111a2b] border border-slate-700/70 rounded-2xl p-7 shadow-2xl">
          <h2 className="text-2xl font-semibold">
            {isRegister ? "Create your account" : "Welcome back"}
          </h2>
          <p className="text-sm text-slate-400 mt-2 mb-7">
            {isRegister
              ? "Create your private business workspace."
              : "Sign in to access your business workspace."}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              alert("Login backend is not connected yet.");
            }}
            className="space-y-5"
          >
            {isRegister && (
              <div>
                <label className="block text-sm mb-2 text-slate-300">
                  Owner name
                </label>
                <input
                  required
                  type="text"
                  placeholder="Your full name"
                  className="w-full rounded-xl bg-[#080f1d] border border-slate-700 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>
            )}

            <div>
              <label className="block text-sm mb-2 text-slate-300">
                Business email
              </label>
              <input
                required
                type="email"
                placeholder="you@company.com"
                className="w-full rounded-xl bg-[#080f1d] border border-slate-700 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm mb-2 text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  required
                  minLength={8}
                  type={showPassword ? "text" : "password"}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-xl bg-[#080f1d] border border-slate-700 px-4 py-3 pr-16 outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-3 text-xs text-blue-400"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-3 font-semibold transition"
            >
              {isRegister ? "Create Account" : "Sign In"}
            </button>
          </form>

          <p className="text-center text-sm text-slate-400 mt-7">
            {isRegister
              ? "Already have an account?"
              : "New to Meridian?"}{" "}
            <button
              onClick={() => setIsRegister(!isRegister)}
              className="text-blue-400 hover:text-blue-300 font-medium"
            >
              {isRegister ? "Sign in" : "Create account"}
            </button>
          </p>
        </div>

        <p className="text-center text-xs text-slate-500 mt-6">
          Secure workspace · Meridian Business AI
        </p>
      </div>
    </div>
  );
}
