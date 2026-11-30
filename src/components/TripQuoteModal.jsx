import { useEffect, useState } from "react";

/** An optional quote request at any point in the booking process.
 * Never holds dates, charges a card, or starts a reservation.
 */
export default function TripQuoteModal({ open, onClose, onSubmit, guestInfo, setGuestInfo, tripSummary }) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    setSent(false);
    setError("");
    const onEscape = (event) => { if (event.key === "Escape" && !sending) onClose(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onEscape);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  if (!open) return null;
  const fields = [
    { key: "name", label: "Full name", type: "text", autoComplete: "name", required: true },
    { key: "email", label: "Email address", type: "email", autoComplete: "email", required: true },
    { key: "phone", label: "Phone number (optional)", type: "tel", autoComplete: "tel", required: false },
  ];
  const change = (key, value) => setGuestInfo((current) => ({ ...current, [key]: value }));
  const send = async (event) => {
    event.preventDefault();
    if (sending || sent) return;
    setError("");
    setSending(true);
    try {
      await onSubmit();
      setSent(true);
    } catch (err) {
      setError(err.message || "Unable to send your request. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div role="presentation" className="fixed inset-0 z-[160] flex items-center justify-center bg-black/85 p-3 sm:p-6" onMouseDown={(event) => { if (!sending && event.target === event.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="trip-quote-title" className="max-h-[95vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-orange-400/40 bg-neutral-900 p-5 text-white shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.15em] text-orange-400">At any stage of your planning</p>
            <h2 id="trip-quote-title" className="mt-2 text-2xl font-extrabold">Get a Custom Trip Quote</h2>
          </div>
          <button type="button" onClick={onClose} disabled={sending} aria-label="Close quote request" className="rounded-lg border border-white/25 px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-50">✕</button>
        </div>
        {sent ? (
          <div role="status" className="mt-6 rounded-xl border border-green-500/40 bg-green-500/10 p-5">
            <h3 className="font-extrabold text-green-200">Your trip details have been sent!</h3>
            <p className="mt-2 text-sm text-neutral-200">We'll review your selections and contact you with a personalized quote. No payment was collected and no dates were held.</p>
            <button type="button" onClick={onClose} className="mt-5 rounded-xl bg-orange-500 px-5 py-3 font-bold text-white">Continue Planning</button>
          </div>
        ) : (
          <form onSubmit={send} className="mt-5 space-y-4">
            <p className="text-sm text-neutral-300">We'll receive everything you've selected so far. You can request a quote now and continue planning afterward.</p>
            <div className="max-h-44 overflow-y-auto rounded-xl border border-white/15 bg-black/30 p-4">
              <h3 className="font-bold text-orange-200">Your selections so far</h3>
              <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-xs leading-5 text-neutral-200">{tripSummary}</pre>
            </div>
            {fields.map((field) => (
              <label key={field.key} className="block text-sm font-semibold">
                {field.label}
                <input type={field.type} autoComplete={field.autoComplete} required={field.required}
                  value={guestInfo[field.key] || ""} onChange={(event) => change(field.key, event.target.value)}
                  className="mt-2 w-full rounded-xl border border-white/20 bg-neutral-800 px-4 py-3 text-white outline-none focus:border-orange-400" />
              </label>
            ))}
            <label className="block text-sm font-semibold">Anything else you'd like us to know?
              <textarea rows={3} value={guestInfo.notes || ""} onChange={(event) => change("notes", event.target.value)}
                placeholder="Preferred trails, experience level, accommodations, timing, questions..."
                className="mt-2 w-full rounded-xl border border-white/20 bg-neutral-800 px-4 py-3 text-white outline-none focus:border-orange-400" />
            </label>
            <p className="text-xs text-neutral-400">This is an inquiry only. It does not reserve dates, confirm partner availability, or initiate a payment.</p>
            {error && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
            <button type="submit" disabled={sending} className="w-full rounded-xl bg-orange-500 px-5 py-3 font-extrabold text-white hover:bg-orange-400 disabled:opacity-50">{sending ? "Sending your details..." : "Send My Trip Details →"}</button>
          </form>
        )}
      </div>
    </div>
  );
}
