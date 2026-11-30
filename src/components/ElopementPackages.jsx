import { elopementPackages } from "../data/elopementPackages";

/**
 * Inquiry-only preview. Never send these concepts into paid checkout.
 * Donna must approve coverage, deliverables, pricing and photography rights.
 */
export default function ElopementPackages() {
  return (
    <section id="glacier-elopements" className="min-h-screen bg-neutral-950 px-4 py-8 text-white">
      <div className="mx-auto mb-6 flex max-w-7xl items-center justify-between gap-3">
        <a href="/" className="inline-flex items-center gap-2 text-sm font-bold text-neutral-300 hover:text-white">← Back to Alaska Offroad Expedition</a>
        <a href="/#contact" className="rounded-xl border border-orange-400/50 bg-orange-500/10 px-4 py-2 text-sm font-bold text-orange-200">Contact Your Guide</a>
      </div>
      <div className="mx-auto max-w-7xl">
      <div className="overflow-hidden rounded-3xl border border-white/20 bg-neutral-900/60">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="relative min-h-[290px] bg-neutral-950">
            {/* Existing expedition imagery. Replace with Donna-approved real photos before launch. */}
            <img src={elopementPackages[0]?.image || "/images/excursions/winterknik.jpg"} alt="Knik Glacier expedition scenery in winter" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
          </div>
          <div className="self-center p-6 sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-300">Alaska winter elopements</p>
            <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">Say “I do” beyond the ordinary.</h2>
            <p className="mt-4 leading-7 text-neutral-300">Make the journey part of your story. Travel toward Knik Glacier in one of our expedition-ready Jeeps and capture your day surrounded by Alaska's winter landscape, with photography coordinated through a local professional.</p>
            <p className="mt-3 text-xs text-neutral-400">All plans depend on weather, trail safety, and photographer availability. Ceremony officiant and legal paperwork are not included unless specifically arranged.</p>
          </div>
        </div>
        <div className="grid gap-4 border-t border-white/15 p-5 md:grid-cols-3 sm:p-8">
          {elopementPackages.map(pkg => (
            <article key={pkg.id} className="flex flex-col rounded-2xl border border-white/20 bg-neutral-950/80 p-5">
              {pkg.image && <img src={pkg.image} alt={pkg.name} loading="lazy" className="mb-4 h-36 w-full rounded-xl object-cover" />}
              <h3 className="text-xl font-bold">{pkg.name}</h3>
              <p className="mt-2 text-sm text-orange-200">{pkg.tagline}</p>
              <p className="mt-4 flex-1 text-sm leading-6 text-neutral-300">{pkg.summary}</p>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-neutral-400">Price by custom quote</p>
              <a href="/#contact" className="mt-4 rounded-xl border border-orange-400/50 bg-orange-500/10 px-4 py-3 text-center text-sm font-bold text-orange-200 hover:bg-orange-500/20">Inquire About Dates</a>
            </article>
          ))}
        </div>
      </div>
      <p className="mt-6 text-center text-xs text-neutral-400">These are inquiry-only package concepts. Photography details, available dates and final pricing are confirmed with our partner before booking.</p>
      </div>
    </section>
  );
}
