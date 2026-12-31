
import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";

interface LoginPageProps {
  onLogin: () => void;
}

export default function LoginPage({ onLogin }: LoginPageProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isRegister) {
        const credential = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );

        await updateProfile(credential.user, {
          displayName: ownerName.trim(),
        });

        await setDoc(doc(db, "users", credential.user.uid), {
          ownerName: ownerName.trim(),
          email: credential.user.email,
          createdAt: serverTimestamp(),
        });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }

      onLogin();
    } catch (err: any) {
      const messages: Record<string, string> = {
        "auth/email-already-in-use": "This email is already registered.",
        "auth/invalid-email": "Please enter a valid email.",
        "auth/weak-password": "Password should be at least 6 characters.",
        "auth/invalid-credential": "Incorrect email or password.",
        "auth/network-request-failed": "Network error. Please try again.",
      };

      setError(
        messages[err.code] ||
        err.message ||
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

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

          <form onSubmit={handleSubmit} className="space-y-5">
            {isRegister && (
              <div>
                <label className="block text-sm mb-2 text-slate-300">
                  Owner name
                </label>
                <input
                  required
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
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
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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

            {error && (
              <p className="text-sm text-red-400">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-3 font-semibold transition"
            >
              {loading
                ? "Please wait..."
                : isRegister
                  ? "Create Account"
                  : "Sign In"}
            </button>
          </form>

          <p className="text-center text-sm text-slate-400 mt-7">
            {isRegister
              ? "Already have an account?"
              : "New to Meridian?"}{" "}
            <button
              onClick={() => {
                setIsRegister(!isRegister);
                setError("");
              }}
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
