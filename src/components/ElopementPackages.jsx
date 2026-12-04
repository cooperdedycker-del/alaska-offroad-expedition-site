// AOE_PHOTO_DEPOSIT_V1 — local-only safe patch.
import { elopementPackages } from "../data/elopementPackages";

/**
 * AOE glacier elopement page.
 * Package descriptions, availability, and image paths come from the master
 * add-on catalog through the elopementPackages adapter. Edit individual package
 * photographs in src/data/addOnCatalog.js rather than in this component.
 * The hero photo is page-specific, not an excursion listing.
 *
 * Photography options use a $500 reservation deposit; specific coverage and availability remain subject to photographer confirmation.
 */
const HERO_IMAGE = "/images/elopements/hero-say-i-do.webp";
const LEVELS = ["01 / INTIMATE", "02 / ADVENTURE", "03 / CUSTOM EXPEDITION"];

export default function ElopementPackages() {
  return (
    <section
      id="glacier-elopements"
      className="min-h-screen bg-neutral-950 px-4 py-8 text-white sm:py-12"
    >
      <div className="mx-auto max-w-7xl">
        <nav className="mb-6 flex flex-wrap items-center justify-between gap-3" aria-label="Elopement navigation">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-neutral-300 transition hover:text-white"
          >
            <span aria-hidden="true">←</span> Back to Alaska Offroad Expedition
          </a>
          <a
            href="/#contact"
            className="rounded-xl border border-orange-400/50 bg-orange-500/10 px-4 py-2 text-sm font-bold text-orange-200 transition hover:bg-orange-500/20"
          >
            Contact Your Guide
          </a>
        </nav>

        {/* HERO — separate image from the three selectable package photos. */}
        <div className="overflow-hidden rounded-3xl border border-white/15 bg-neutral-900 shadow-2xl shadow-black/20">
          <div className="grid lg:grid-cols-2">
            <div className="relative min-h-[300px] overflow-hidden sm:min-h-[400px] lg:min-h-[470px]">
              <img
                src={HERO_IMAGE}
                alt="A couple walking together by Alaska's blue glacier ice with expedition Jeeps in the background"
                className="absolute inset-0 h-full w-full object-cover object-center"
                fetchPriority="high"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/20 to-transparent" aria-hidden="true" />
            </div>
            <div className="flex flex-col justify-center p-7 sm:p-10 lg:p-12">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-300">
                Knik Glacier · Alaska Winter Elopements
              </p>
              <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                Say “I do” beyond the ordinary.
              </h1>
              <p className="mt-5 text-base leading-8 text-neutral-300">
                Make the journey part of your story. Head toward Knik Glacier in an
                expedition-ready AOE Jeep and celebrate surrounded by Alaska's winter
                landscape. Photography can be coordinated with our local professional partner.
              </p>
              <p className="mt-4 text-sm leading-6 text-neutral-400">
                Choose the level of experience that fits your day. Every package is
                planned around conditions, safety, your priorities, and photographer availability.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href="#elopement-experiences"
                  className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-extrabold text-neutral-950 transition hover:bg-orange-400"
                >
                  Explore the Experiences
                </a>
                <a
                  href="/#contact"
                  className="rounded-xl border border-white/25 px-5 py-3 text-sm font-bold text-white transition hover:border-white/60"
                >
                  Reserve Your Photography
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* PACKAGE TIERS — image fields are shared with Trip Builder and Homepage. */}
        <div id="elopement-experiences" className="scroll-mt-24 pt-12 sm:pt-16">
          <div className="mb-7 max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-300">
              Three ways to make it yours
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Find your glacier experience.
            </h2>
            <p className="mt-3 leading-7 text-neutral-300">
              From an intimate ceremony to a complete Alaska itinerary, each option
              builds on the expedition experience. A $500 deposit secures your photography request. Final coverage, availability, and balance are confirmed after booking.
            </p>
          </div>

          {elopementPackages.length > 0 ? (
            <div className="grid gap-6 lg:grid-cols-3">
              {elopementPackages.map((pkg, index) => (
                <article
                  key={pkg.id}
                  className="flex h-full flex-col overflow-hidden rounded-2xl border border-white/15 bg-neutral-900/80 shadow-lg shadow-black/20"
                >
                  <div className="relative h-56 overflow-hidden sm:h-64 lg:h-56 xl:h-64">
                    <img
                      src={pkg.image || HERO_IMAGE}
                      alt={`${pkg.name}: a couple at an Alaska glacier with expedition Jeeps`}
                      className="h-full w-full object-cover object-center"
                      loading="lazy"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-neutral-950/70 to-transparent" aria-hidden="true" />
                    <span className="absolute bottom-4 left-4 rounded-full border border-white/30 bg-neutral-950/65 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.15em] text-white backdrop-blur-sm">
                      {LEVELS[index] || "CUSTOM EXPERIENCE"}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <h3 className="text-2xl font-extrabold leading-snug">{pkg.name}</h3>
                    {pkg.tagline && (
                      <p className="mt-2 text-sm font-semibold text-orange-200">{pkg.tagline}</p>
                    )}
                    {pkg.summary && (
                      <p className="mt-4 text-sm leading-7 text-neutral-300">{pkg.summary}</p>
                    )}

                    {Array.isArray(pkg.includesAOE) && pkg.includesAOE.length > 0 && (
                      <div className="mt-6 border-t border-white/15 pt-5">
                        <p className="text-xs font-bold uppercase tracking-[0.12em] text-neutral-300">
                          Expedition highlights
                        </p>
                        <ul className="mt-3 space-y-3 text-sm leading-6 text-neutral-300">
                          {pkg.includesAOE.map((feature, featureIndex) => (
                            <li key={`${pkg.id}-feature-${featureIndex}`} className="flex items-start gap-3">
                              <span className="mt-[2px] shrink-0 font-bold text-orange-300" aria-hidden="true">✓</span>
                              <span>{feature}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {pkg.photographyProposal && (
                      <div className="mt-5 rounded-xl border border-orange-400/20 bg-orange-400/5 p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-orange-200">
                          Proposed photography
                        </p>
                        <p className="mt-2 text-sm leading-6 text-neutral-300">
                          {pkg.photographyProposal}
                        </p>
                      </div>
                    )}

                    <div className="mt-auto pt-6">
                      <p className="mb-4 text-xs font-bold uppercase tracking-wide text-neutral-400">
                        $500 photography deposit to reserve
                      </p>
                      <a
                        href={`/plan-your-trip?photography=${encodeURIComponent(pkg.id)}`}
                        className="block rounded-xl border border-orange-400/50 bg-orange-500/10 px-4 py-3 text-center text-sm font-extrabold text-orange-200 transition hover:border-orange-300 hover:bg-orange-500/20"
                      >
                        Reserve With $500 Photo Deposit
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/15 bg-neutral-900 p-8 text-center text-neutral-300">
              Our glacier elopement experiences are being updated. Please contact us for availability.
            </div>
          )}
        </div>

        <div className="mx-auto mt-9 max-w-5xl border-t border-white/10 pt-6 text-center text-xs leading-6 text-neutral-400">
          A $500 photography deposit is collected when you reserve through the Trip Builder. Photographer coverage, deliverables,
          usage permissions, dates, and final prices require confirmation. Glacier access
          depends on conditions and trail safety. Ceremony officiant and legal paperwork
          are not included unless arranged. Images illustrate the experience and may not
          represent actual tour conditions.
        </div>
      </div>
    </section>
  );
}
