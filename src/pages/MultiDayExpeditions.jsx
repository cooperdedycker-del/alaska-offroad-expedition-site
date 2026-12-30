import { useEffect, useRef, useState } from "react";
import { buildLeadPayload, campaignHref } from "../data/leadCapture.mjs";

const initialForm = { name: "", email: "", phone: "", timing: "", duration: "", groupSize: "", interest: "", notes: "", website: "" };
const field = "mt-2 w-full rounded-xl border border-white/20 bg-neutral-950 px-4 py-3 text-base text-white outline-none focus:border-orange-400 focus:ring-1 focus:ring-orange-400";
const action = "inline-flex min-h-12 items-center justify-center rounded-xl bg-orange-500 px-5 py-3 text-center font-extrabold text-white transition hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-300";

export default function MultiDayExpeditions() {
  const [form, setForm] = useState(initialForm);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const sending = useRef(false);
  const search = typeof window === "undefined" ? "" : window.location.search;
  const planHref = campaignHref("/plan-your-trip", search);

  useEffect(() => {
    const previous = document.title;
    document.title = "Custom Multi-Day Alaska Jeep Expeditions | Alaska Offroad Expedition";
    const description = document.createElement("meta");
    description.name = "description";
    description.content = "Plan a multi-day guided off-road vacation in Alaska. Explore remote mountain trails, glaciers and more in expedition-ready Jeeps with your local guide.";
    const existing = document.querySelector('meta[name="description"]');
    const previousDescription = existing?.content;
    if (existing) existing.content = description.content;
    else document.head.appendChild(description);
    return () => {
      document.title = previous;
      if (existing) existing.content = previousDescription || "";
      else description.remove();
    };
  }, []);

  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  async function submit(event) {
    event.preventDefault();
    if (sending.current || status === "success") return;
    if (!form.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError("Please enter your name and a valid email address.");
      return;
    }
    sending.current = true;
    setStatus("loading");
    setError("");
    try {
      const response = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildLeadPayload(form, search)),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error("Unable to send your request. Please try again or email cooper@alaskaoffroadexpedition.com.");
      setStatus("success");
      // Existing GA4 setup: log only aggregate event labels, never the form values.
      try { window.gtag?.("event", "generate_lead", { form_name: "multi_day_expedition", lead_type: "expedition_inquiry" }); } catch {}
    } catch (err) {
      setStatus("error");
      setError(err.message || "Unable to send your request. Please try again.");
    } finally {
      sending.current = false;
    }
  }

  const options = [
    { key: "timing", label: "When would you like to visit?", choices: ["Summer (June–September)", "Winter (October–May)", "Still deciding"] },
    { key: "duration", label: "How long would you like to explore?", choices: ["3–4 days", "5–7 days", "8–10 days", "More than 10 days", "Still deciding"] },
    { key: "groupSize", label: "How many guests?", choices: ["1 guest", "2 guests", "3–4 guests", "5 or more guests", "Still deciding"] },
    { key: "interest", label: "What's your ideal adventure?", choices: ["Drive a Jeep with a guide", "Ride with a guide", "A mix of off-road exploring and partner excursions", "Camping and remote trails", "Lodge-based adventures", "Open to suggestions"] },
  ];

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <a href="/" className="flex min-w-0 items-center gap-3 font-bold">
            <img src="/images/Newlogo.png" alt="" className="h-10 w-10 shrink-0 object-contain" />
            <span className="text-sm sm:text-base">Alaska Offroad Expedition</span>
          </a>
          <a href={planHref} className="shrink-0 text-sm font-semibold text-orange-300 hover:text-white">Trip Builder →</a>
        </div>
      </header>
      <main>
        <section className="relative overflow-hidden border-b border-white/10">
          <img src="/images/guidedday1.png" alt="Alaska off-road adventure" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/75 to-black/35" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-9 px-4 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:py-20">
            <div className="max-w-2xl">
              <p className="font-bold uppercase tracking-widest text-orange-300">Custom multi-day expeditions</p>
              <h1 className="mt-4 text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">Experience the Alaska most visitors never see.</h1>
              <p className="mt-5 text-lg leading-relaxed text-neutral-100">Go beyond the highway with a local guide. Explore remote trails, glaciers and mountain valleys, then build your Alaska vacation around the places and activities you want to experience.</p>
              <ul className="mt-6 space-y-3 text-base text-neutral-100">
                <li>• Drive an expedition-ready Jeep or ride with your guide.</li>
                <li>• Choose camping, lodging and seasonal experiences.</li>
                <li>• Get a custom itinerary tailored to your group.</li>
              </ul>
              <div className="mt-7 flex flex-wrap gap-3">
                <a href="#inquiry" className={action}>Plan my expedition</a>
                <a href={planHref} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/40 bg-black/30 px-5 py-3 font-semibold hover:bg-white/10">Explore the Trip Builder</a>
              </div>
            </div>
            <section id="inquiry" aria-labelledby="inquiry-title" className="scroll-mt-6 rounded-3xl border border-orange-400/30 bg-neutral-900 p-5 shadow-2xl sm:p-8">
              {status === "success" ? (
                <div role="status" className="space-y-5">
                  <h2 id="inquiry-title" className="text-3xl font-extrabold text-orange-300">Your request is in!</h2>
                  <p className="leading-relaxed text-neutral-200">Our team will contact you by email to discuss your expedition. No dates are held and no payment was collected.</p>
                  <a href={planHref} className={action}>Continue planning in the Trip Builder →</a>
                </div>
              ) : (
                <>
                  <h2 id="inquiry-title" className="text-2xl font-extrabold sm:text-3xl">Let's plan your Alaska trip.</h2>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-300">Tell us a little about your ideal vacation. You don't need exact dates yet.</p>
                  <form onSubmit={submit} className="mt-6 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="text-sm font-semibold">Full name<input required maxLength={100} autoComplete="name" value={form.name} onChange={e => update("name", e.target.value)} className={field} /></label>
                      <label className="text-sm font-semibold">Email address<input required maxLength={254} type="email" autoComplete="email" value={form.email} onChange={e => update("email", e.target.value)} className={field} /></label>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {options.map(({ key, label, choices }) => (
                        <label key={key} className="text-sm font-semibold">{label}<select value={form[key]} onChange={e => update(key, e.target.value)} className={field}>
                          <option value="">Select an option</option>
                          {choices.map(choice => <option key={choice} value={choice}>{choice}</option>)}
                        </select></label>
                      ))}
                    </div>
                    <label className="block text-sm font-semibold">Phone (optional)<input type="tel" maxLength={40} autoComplete="tel" value={form.phone} onChange={e => update("phone", e.target.value)} className={field} /></label>
                    <label className="block text-sm font-semibold">Anything else? (optional)<textarea rows={2} maxLength={1500} placeholder="Dates, must-see places or questions..." value={form.notes} onChange={e => update("notes", e.target.value)} className={field} /></label>
                    <div aria-hidden="true" className="hidden"><label>Website<input type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={e => update("website", e.target.value)} /></label></div>
                    {error && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
                    <button type="submit" disabled={status === "loading"} className={action + " w-full disabled:opacity-50"}>{status === "loading" ? "Sending your request…" : "Request my trip plan →"}</button>
                    <p className="text-xs leading-relaxed text-neutral-400">By submitting, you're asking AOE to contact you about this trip. There is no commitment, payment or reservation.</p>
                  </form>
                </>
              )}
            </section>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-8 sm:py-16">
          <h2 className="text-3xl font-extrabold sm:text-4xl">Two seasons, endless possibilities.</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {[
              { title: "Summer adventures", image: "/images/guidedday1.png", alt: "Summer off-road trails in Alaska", description: "Remote mountain routes, overlanding, camping and the option to add fishing, flightseeing or other local experiences." },
              { title: "Winter adventures", image: "/images/excursions/winterknik.jpg", alt: "Knik Glacier in winter", description: "Explore winter landscapes and Knik Glacier when conditions allow, with options for snowmachine rides, northern lights and more." },
            ].map(item => (
              <article key={item.title} className="overflow-hidden rounded-2xl border border-white/15 bg-neutral-900">
                <img src={item.image} alt={item.alt} loading="lazy" className="aspect-[16/9] w-full object-cover" />
                <div className="p-6">
                  <h3 className="text-2xl font-extrabold">{item.title}</h3>
                  <p className="mt-2 leading-relaxed text-neutral-300">{item.description}</p>
                </div>
              </article>
            ))}
          </div>
          <div className="mt-8 text-center">
            <a href="#inquiry" className={action}>Talk to your guide about a multi-day expedition</a>
          </div>
        </section>
      </main>
      <footer className="border-t border-white/10 px-4 py-6 text-center text-sm text-neutral-300">
        <a className="hover:text-white" href="mailto:cooper@alaskaoffroadexpedition.com">cooper@alaskaoffroadexpedition.com</a>
        <span aria-hidden="true"> · </span>
        <a className="hover:text-white" href="tel:9074067901">907-406-7901</a>
      </footer>
    </div>
  );
}
