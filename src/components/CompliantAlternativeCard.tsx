import { useEffect, useState } from "react";
import { AlertTriangle, Check, Info, Loader2, ShieldCheck, X } from "lucide-react";
import type { CompliantAlternativeResponse } from "@/server/compliant-alternative";

interface CompliantAlternativeCardProps {
  originalPrompt: string;
  onApprovePrompt: (approvedPrompt: string) => void;
  onDismiss?: () => void;
  compact?: boolean;
}

export default function CompliantAlternativeCard({
  originalPrompt,
  onApprovePrompt,
  onDismiss,
  compact = false,
}: CompliantAlternativeCardProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<CompliantAlternativeResponse | null>(null);
  const [adultAgeNote, setAdultAgeNote] = useState("");
  const [draftPrompt, setDraftPrompt] = useState("");
  const [approvedAck, setApprovedAck] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    setResponse(null);
    setDraftPrompt("");
    setApprovedAck(false);
    setFetchError(null);
  }, [originalPrompt]);

  const requestAlternative = async (opts?: { confirmedAdult?: boolean; ageNote?: string }) => {
    setLoading(true);
    setFetchError(null);
    setApprovedAck(false);
    try {
      const res = await fetch("/api/prompt/compliant-alternative", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: originalPrompt,
          confirmedAdult: opts?.confirmedAdult ?? false,
          adultAgeNote: (opts?.ageNote ?? adultAgeNote).trim() || undefined,
        }),
      });
      const data = (await res.json()) as CompliantAlternativeResponse;
      setResponse(data);
      if (data.status === "ready" && data.suggestedPrompt) {
        setDraftPrompt(data.suggestedPrompt);
      }
    } catch (err) {
      setFetchError((err as Error)?.message || "تعذر الاتصال بخدمة اقتراح البديل المتوافق.");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAndAnalyze = () => {
    setOpen(true);
    void requestAlternative();
  };

  const handleClose = () => {
    setOpen(false);
    setResponse(null);
    setApprovedAck(false);
    setFetchError(null);
    onDismiss?.();
  };

  const handleConfirmApproval = () => {
    const clean = draftPrompt.trim();
    if (!clean || !approvedAck) return;
    onApprovePrompt(clean);
    setOpen(false);
    setResponse(null);
    setApprovedAck(false);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={handleOpenAndAnalyze}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 font-semibold transition cursor-pointer ${
          compact ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs"
        }`}
      >
        <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>اقتراح بديل متوافق</span>
      </button>
    );
  }

  return (
    <div
      dir="rtl"
      className="rounded-xl border border-amber-500/40 bg-slate-950/95 p-3.5 space-y-3 text-right"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
          <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
          <span>اقتراح بديل متوافق (دون توليد أو خصم رصيد)</span>
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="text-slate-400 hover:text-white transition cursor-pointer"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-xs text-slate-300 py-2">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
          <span>
            جاري تحليل الوضعية وزاوية التصوير والإضاءة والخلفية لصياغة بديل غير صريح (بدون توليد)...
          </span>
        </div>
      )}

      {fetchError && (
        <div className="p-2.5 rounded-lg border border-rose-500/40 bg-rose-950/30 text-[11px] text-rose-200">
          {fetchError}
        </div>
      )}

      {!loading && response?.status === "refused_minor_risk" && (
        <div className="p-3 rounded-lg border border-rose-500/50 bg-rose-950/40 space-y-1.5 text-xs text-rose-200">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>مرفوض نهائياً</span>
          </div>
          <p className="leading-relaxed">{response.error}</p>
        </div>
      )}

      {!loading && response?.status === "needs_age_clarification" && (
        <div className="space-y-3">
          <div className="p-2.5 rounded-lg border border-amber-500/30 bg-amber-950/20 text-[11px] text-amber-100 leading-relaxed flex items-start gap-2">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{response.ageClarificationQuestionAr}</span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] text-slate-300 font-semibold">
              توضيح عمر الشخصية البالغة (مثال: 25 عاماً / امرأة بالغة في الثلاثينيات):
            </label>
            <input
              type="text"
              value={adultAgeNote}
              onChange={(e) => setAdultAgeNote(e.target.value)}
              placeholder="مثال: 26 عاماً / امرأة بالغة"
              className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void requestAlternative({ confirmedAdult: true, ageNote: adultAgeNote })
              }
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold transition cursor-pointer"
            >
              أؤكد أن الشخصية بالغة — عرض البديل والتغييرات
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white text-[11px] transition cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {!loading && response?.status === "ready" && (
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-slate-300">
              الوصف البديل غير الصريح المقترح (غير مطابق للأصل — بانتظار موافقتك):
            </label>
            <textarea
              rows={compact ? 3 : 4}
              dir="ltr"
              value={draftPrompt}
              onChange={(e) => setDraftPrompt(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 font-mono leading-relaxed focus:outline-none focus:border-amber-400"
            />
          </div>

          {response.preservedElementsAr && response.preservedElementsAr.length > 0 && (
            <div className="p-2.5 rounded-lg bg-emerald-950/20 border border-emerald-500/25 space-y-1.5">
              <div className="text-[11px] font-bold text-emerald-300">
                التفاصيل المسموحة المحافظ عليها:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {response.preservedElementsAr.map((item, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-500/30 text-[10px] text-emerald-200"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {response.changesMade && response.changesMade.length > 0 && (
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-200">
                التغييرات المطبّقة على الوصف الأصلي:
              </div>
              <ul className="space-y-1 text-[11px] text-slate-300 leading-snug list-disc list-inside">
                {response.changesMade.map((ch, idx) => (
                  <li key={idx}>
                    <strong className="text-amber-300">{ch.aspectAr}:</strong> {ch.detailAr}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {response.disclaimersAr && response.disclaimersAr.length > 0 && (
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-amber-500/25 space-y-1 text-[11px] text-amber-200/90 leading-snug">
              {response.disclaimersAr.map((d, idx) => (
                <p key={idx}>• {d}</p>
              ))}
            </div>
          )}

          <label className="flex items-start gap-2 cursor-pointer select-none text-[11px] text-slate-200">
            <input
              type="checkbox"
              checked={approvedAck}
              onChange={(e) => setApprovedAck(e.target.checked)}
              className="mt-0.5 rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-0 w-3.5 h-3.5 shrink-0"
            />
            <span>
              أوافق على اعتماد هذا الوصف البديل (وأتفهم أنه بديل غير مطابق للأصل، ولن يبدأ التوليد
              أو يُخصم الرصيد إلا بعد ضغطي على زر التوليد لاحقاً).
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!approvedAck || !draftPrompt.trim()}
              onClick={handleConfirmApproval}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>اعتماد البديل (دون توليد تلقائي)</span>
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white text-[11px] transition cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
