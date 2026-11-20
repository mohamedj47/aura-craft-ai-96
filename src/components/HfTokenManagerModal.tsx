import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, KeyRound, Loader2, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { fetchZeroGpuPoolQuotaSummary, type QuotaSummaryResult } from "@/lib/episode-helpers";

interface HfTokenManagerModalProps {
  open: boolean;
  onClose: () => void;
  value: string;
  onChange: (nextValue: string) => void;
}

function splitTokens(raw: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of (raw || "").split(/[\s,;]+/)) {
    const clean = part.trim();
    if (clean.length >= 8 && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

function maskToken(tok: string): string {
  if (tok.length <= 10) return "***";
  return `${tok.slice(0, 6)}...${tok.slice(-4)}`;
}

export default function HfTokenManagerModal({
  open,
  onClose,
  value,
  onChange,
}: HfTokenManagerModalProps) {
  const [newTokenInput, setNewTokenInput] = useState("");
  const [bulkMode, setBulkMode] = useState(false);
  const [loadingQuota, setLoadingQuota] = useState(false);
  const [quotaInfo, setQuotaInfo] = useState<QuotaSummaryResult | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const latestValueRef = useRef(value);
  latestValueRef.current = value;

  const tokensList = splitTokens(value);

  const syncStorage = (nextVal: string) => {
    onChange(nextVal);
    try {
      if (nextVal.trim()) {
        localStorage.setItem("auracraft_hf_token", nextVal);
      } else {
        localStorage.removeItem("auracraft_hf_token");
      }
      window.dispatchEvent(new CustomEvent("auracraft:hf-tokens-updated", { detail: nextVal }));
    } catch {
      // ignore storage errors
    }
  };

  const refreshQuota = useCallback(async (tokenOverride?: string) => {
    setLoadingQuota(true);
    try {
      const summary = await fetchZeroGpuPoolQuotaSummary(tokenOverride ?? latestValueRef.current);
      setQuotaInfo(summary);
      return summary;
    } catch {
      setQuotaInfo(null);
      return null;
    } finally {
      setLoadingQuota(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setFeedback(null);
      void refreshQuota(latestValueRef.current);
    }
  }, [open, refreshQuota]);

  if (!open) return null;

  const handleAddToken = async () => {
    const incoming = splitTokens(newTokenInput);
    if (incoming.length === 0) {
      setFeedback({
        ok: false,
        message: "يرجى إدخال مفتاح Hugging Face صالح (يبدأ بـ hf_...)",
      });
      return;
    }

    const merged: string[] = [...tokensList];
    let addedCount = 0;
    for (const tok of incoming) {
      if (!merged.includes(tok)) {
        merged.push(tok);
        addedCount++;
      }
    }

    if (addedCount === 0) {
      setFeedback({
        ok: false,
        message: "هذا المفتاح مضاف بالفعل في القائمة.",
      });
      return;
    }

    const nextValue = merged.join("\n");
    syncStorage(nextValue);
    setNewTokenInput("");
    const summary = await refreshQuota(nextValue);

    if (summary) {
      setFeedback({
        ok: true,
        message: `تمت إضافة المفتاح ✓ إجمالي الحسابات النشطة: ${summary.accountCount} (${summary.remainingSeconds ?? 0} ثانية متاحة)`,
      });
    } else {
      setFeedback({
        ok: true,
        message: `تم حفظ المفتاح الجديد (${merged.length} مفتاح في القائمة).`,
      });
    }
  };

  const handleRemoveSingleToken = async (tokToRemove: string) => {
    const nextList = tokensList.filter((t) => t !== tokToRemove);
    const nextValue = nextList.join("\n");
    syncStorage(nextValue);
    setFeedback(null);
    await refreshQuota(nextValue);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto"
    >
      <div
        dir="rtl"
        className="relative w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-5 md:p-6 space-y-5 my-8 text-right"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/30">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                إدارة وإضافة مفاتيح Hugging Face (HF)
              </h3>
              <p className="text-xs text-slate-400">
                أضف مفتاحاً من أي حساب Hugging Face جديد وسيتم تجميع الرصيد والتبديل التلقائي بين
                الحسابات للصور والفيديو.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Add New Token Section */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          <label className="block text-xs font-bold text-white">
            إضافة مفتاح HF جديد (يُضاف فوق مفاتيحك الحالية بدون مسحها)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              dir="ltr"
              value={newTokenInput}
              onChange={(e) => setNewTokenInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleAddToken();
                }
              }}
              placeholder="hf_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              className="flex-1 px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
            />
            <button
              type="button"
              disabled={loadingQuota || !newTokenInput.trim()}
              onClick={() => void handleAddToken()}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loadingQuota ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>إضافة المفتاح</span>
            </button>
          </div>

          {feedback && (
            <p
              className={`text-xs flex items-center gap-1.5 ${
                feedback.ok ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {feedback.ok && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{feedback.message}</span>
            </p>
          )}
        </div>

        {/* Saved Client Tokens List or Bulk Editor */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              المفاتيح المحفوظة في هذا المتصفح ({tokensList.length})
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setBulkMode((prev) => !prev)}
                className="text-[11px] text-indigo-400 hover:text-indigo-300 transition cursor-pointer"
              >
                {bulkMode ? "عرض كقائمة" : "تحرير كل المفاتيح كنص"}
              </button>
              {tokensList.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    syncStorage("");
                    setFeedback(null);
                    void refreshQuota("");
                  }}
                  className="text-[11px] text-rose-400 hover:text-rose-300 transition cursor-pointer"
                >
                  مسح الكل
                </button>
              )}
            </div>
          </div>

          {bulkMode ? (
            <div className="space-y-2">
              <textarea
                rows={4}
                dir="ltr"
                value={value}
                onChange={(e) => syncStorage(e.target.value)}
                placeholder={"hf_account1_token...\nhf_account2_token..."}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono placeholder-slate-600 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => void refreshQuota(value)}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                حفظ وفحص الرصيد
              </button>
            </div>
          ) : tokensList.length === 0 ? (
            <p className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-500">
              لا توجد مفاتيح مضافة بعد في المتصفح (يعمل النظام الآن بمفاتيح الخادم الافتراضية).
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {tokensList.map((tok, i) => (
                <div
                  key={`${tok.slice(0, 8)}-${i}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                >
                  <div className="flex items-center gap-2 font-mono text-slate-200">
                    <span className="text-[11px] text-slate-500">#{i + 1}</span>
                    <span>{maskToken(tok)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveSingleToken(tok)}
                    title="حذف المفتاح"
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live ZeroGPU Pool & Account Breakdown */}
        <div className="pt-3 border-t border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-300 space-x-2 space-x-reverse">
              <span className="font-bold text-white">رصيد ZeroGPU الإجمالي:</span>
              {quotaInfo ? (
                <span className="font-mono text-emerald-400 font-bold">
                  {quotaInfo.remainingSeconds ?? 0} ثانية ({quotaInfo.accountCount} حساب نشط ·{" "}
                  {quotaInfo.estimated5sScenes ?? 0} فيديو 5 ثوانٍ)
                </span>
              ) : (
                <span className="text-slate-500">جاري الفحص...</span>
              )}
            </div>

            <button
              type="button"
              disabled={loadingQuota}
              onClick={() => void refreshQuota(value)}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 transition flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingQuota ? "animate-spin" : ""}`} />
              <span>تحديث الرصيد</span>
            </button>
          </div>

          {quotaInfo && quotaInfo.accounts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto">
              {quotaInfo.accounts.map((acc, idx) => (
                <div
                  key={`${acc.source}-${acc.masked}-${idx}`}
                  className={`p-2.5 rounded-xl border text-[11px] space-y-1 ${
                    !acc.valid
                      ? "border-rose-500/30 bg-rose-950/20 text-rose-200"
                      : acc.duplicateOfAccount
                        ? "border-amber-500/30 bg-amber-950/20 text-amber-200"
                        : "border-slate-800 bg-slate-950 text-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono">
                    <span className="font-bold text-indigo-300">
                      {acc.accountName ? `@${acc.accountName}` : acc.source}
                    </span>
                    <span className="text-slate-500">{acc.masked}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    {!acc.valid ? (
                      <span className="text-rose-300">مفتاح غير صالح</span>
                    ) : acc.duplicateOfAccount ? (
                      <span className="text-amber-300">مكرر لنفس الحساب (يتقاسم نفس الحصة)</span>
                    ) : (
                      <span className="text-emerald-400">
                        متاح: {acc.remainingSeconds ?? "?"}s / {acc.baseSeconds ?? 300}s
                      </span>
                    )}
                    <span className="text-slate-500">{acc.source}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
