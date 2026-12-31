
import { useState } from "react";
import { createBusiness } from "../services/businessService";
import type { Industry } from "../types/business";

interface Props {
  onComplete: (businessId: string) => void;
}

export default function BusinessSetup({ onComplete }: Props) {
  const [businessName, setBusinessName] = useState("");
  const [industry, setIndustry] = useState<Industry>("real_estate");
  const [customIndustry, setCustomIndustry] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const industries: { value: Industry; label: string }[] = [
    { value: "real_estate", label: "Real Estate" },
    { value: "gym", label: "Gym & Fitness" },
    { value: "coaching", label: "Coaching & Education" },
    { value: "construction", label: "Construction" },
    { value: "retail", label: "Retail & Shopping" },
    { value: "consultancy", label: "Consultancy" },
    { value: "healthcare", label: "Healthcare" },
    { value: "other", label: "Other / Custom Industry" }
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!businessName.trim()) {
      setError("Please enter your business name.");
      return;
    }

    if (industry === "other" && !customIndustry.trim()) {
      setError("Please enter your industry.");
      return;
    }

    try {
      setLoading(true);

      const businessId = await createBusiness({
        businessName,
        industry,
        customIndustry,
        currency
      });

      onComplete(businessId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#080b12] text-white flex items-center justify-center p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl bg-[#111722] border border-white/10 rounded-2xl p-8 space-y-6"
      >
        <div>
          <p className="text-blue-400 text-sm font-semibold">
            MERIDIAN BUSINESS SETUP
          </p>
          <h1 className="text-3xl font-bold mt-2">
            Let's set up your business.
          </h1>
          <p className="text-gray-400 mt-2">
            Configure your workspace to get started.
          </p>
        </div>

        <div>
          <label className="block text-sm mb-2">Business Name</label>
          <input
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Enter business name"
            className="w-full bg-[#080b12] border border-white/10 rounded-xl p-3 outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm mb-2">Industry</label>
          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value as Industry)}
            className="w-full bg-[#080b12] border border-white/10 rounded-xl p-3 outline-none"
          >
            {industries.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {industry === "other" && (
          <div>
            <label className="block text-sm mb-2">
              Specify Your Industry
            </label>
            <input
              value={customIndustry}
              onChange={(e) => setCustomIndustry(e.target.value)}
              placeholder="e.g. Event Management"
              className="w-full bg-[#080b12] border border-white/10 rounded-xl p-3 outline-none"
            />
          </div>
        )}

        <div>
          <label className="block text-sm mb-2">Business Currency</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full bg-[#080b12] border border-white/10 rounded-xl p-3 outline-none"
          >
            <option value="INR">INR – Indian Rupee</option>
            <option value="USD">USD – US Dollar</option>
            <option value="EUR">EUR – Euro</option>
            <option value="GBP">GBP – British Pound</option>
            <option value="AED">AED – UAE Dirham</option>
          </select>
        </div>

        {error && (
          <p className="text-red-400 text-sm">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-xl p-3 font-semibold"
        >
          {loading ? "Creating Workspace..." : "Create Business Workspace"}
        </button>
      </form>
    </div>
  );
}
