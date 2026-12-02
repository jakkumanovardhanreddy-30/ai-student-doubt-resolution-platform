import React, { useState } from "react";
import { Key, ExternalLink, CheckCircle2, AlertTriangle, X, ShieldAlert, Eye, EyeOff, Loader2 } from "lucide-react";

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onKeySaved: (newKey: string) => void;
  currentProjectId?: string | null;
}

export default function ApiKeyModal({
  isOpen,
  onClose,
  onKeySaved,
  currentProjectId = "gen-lang-client-0530462466"
}: ApiKeyModalProps) {
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  if (!isOpen) return null;

  const trimmedKey = apiKey.trim();
  const isProjectIdEntered = trimmedKey.startsWith("gen-lang-client-");
  const isValidFormat = trimmedKey.startsWith("AIzaSy") || trimmedKey.startsWith("AQ.") || (trimmedKey.length >= 20 && !isProjectIdEntered);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedKey) {
      setFeedback({ type: "error", message: "Please enter your Gemini API key." });
      return;
    }

    if (isProjectIdEntered) {
      setFeedback({
        type: "error",
        message: `'${trimmedKey}' is your Google Cloud Project ID, not an API Key! API keys start with 'AIzaSy' or 'AQ.'.`
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/config/key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: trimmedKey }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to verify and save API key.");
      }

      setFeedback({
        type: "success",
        message: "API key successfully verified and saved to .env.local!"
      });

      localStorage.setItem("gemini_user_api_key", trimmedKey);
      onKeySaved(trimmedKey);

      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setFeedback({
        type: "error",
        message: err.message || "Could not save API key. Please check your connection."
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full border border-slate-100 overflow-hidden relative">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 p-6 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-white/80 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center backdrop-blur-md">
              <Key className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Configure Gemini API Key</h2>
              <p className="text-xs text-indigo-150 text-white/80">Connect your Google AI Studio account</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Explanation Alert */}
          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200/70 text-amber-900 space-y-2">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wide">
                  Project ID vs. API Key Explained
                </h4>
                <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                  <strong>gen-lang-client-0530462466</strong> is your Google Cloud <em>Project ID</em>, not your API Key.
                  Google requires an API key starting with <strong>AIzaSy...</strong> or <strong>AQ....</strong>
                </p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
              <div className="p-2 bg-red-100/60 rounded-xl border border-red-200 text-red-800">
                <span className="font-semibold block text-red-900">❌ Not an API Key:</span>
                <span className="font-mono text-[10px] break-all">gen-lang-client-...</span>
              </div>
              <div className="p-2 bg-emerald-100/60 rounded-xl border border-emerald-200 text-emerald-800">
                <span className="font-semibold block text-emerald-900">✅ Valid API Key:</span>
                <span className="font-mono text-[10px] break-all">AIzaSy... or AQ....</span>
              </div>
            </div>
          </div>

          {/* Quick Steps */}
          <div className="space-y-2 text-xs text-slate-600">
            <h5 className="font-semibold text-slate-800 flex items-center justify-between">
              <span>How to get your API key (30 seconds):</span>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-indigo-600 font-bold hover:underline"
              >
                Open Google AI Studio
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </h5>
            <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200/60">
              <li>Open <strong>Google AI Studio</strong> using the link above.</li>
              <li>Locate project <strong>{currentProjectId || "gen-lang-client-0530462466"}</strong>.</li>
              <li>Click <strong>Create API key</strong> (or click the copy icon on your existing key).</li>
              <li>Paste the string starting with <strong>AIzaSy...</strong> or <strong>AQ....</strong> below.</li>
            </ol>
          </div>

          {/* Key Form */}
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Gemini API Key
              </label>
              <div className="relative">
                <input
                  type={showKey ? "text" : "password"}
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setFeedback(null);
                  }}
                  placeholder="AIzaSy... or AQ...."
                  className={`w-full text-xs font-mono px-3.5 py-2.5 pr-20 rounded-xl border transition-all outline-none ${
                    isProjectIdEntered
                      ? "border-red-400 bg-red-50/50 focus:ring-2 focus:ring-red-300"
                      : isValidFormat
                      ? "border-emerald-400 bg-emerald-50/40 focus:ring-2 focus:ring-emerald-300"
                      : "border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                  }`}
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
                    title={showKey ? "Hide key" : "Show key"}
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isProjectIdEntered && (
                <p className="text-[11px] text-red-600 mt-1.5 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  This is the Project ID. Please copy the API Key string (starts with AIzaSy or AQ.).
                </p>
              )}

              {isValidFormat && (
                <p className="text-[11px] text-emerald-600 mt-1.5 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Valid Gemini API key format detected.
                </p>
              )}
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                  feedback.type === "success"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-red-50 text-red-800 border border-red-200"
                }`}
              >
                {feedback.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !trimmedKey || isProjectIdEntered}
                className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors shadow-md shadow-indigo-200 flex items-center gap-1.5"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Validating Key...
                  </>
                ) : (
                  "Save & Apply Key"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
