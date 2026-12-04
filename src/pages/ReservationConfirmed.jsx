/**
 * Alaska Offroad Expedition — universal reservation confirmation.
 *
 * This page deliberately does not infer payment status from
 * query parameters. All reservation types see the same confirmation message.
 * Payment-specific details belong in the booking receipt and follow-up.
 */
export default function ReservationConfirmed() {
  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-8 text-neutral-100">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-orange-500/20 bg-neutral-900 shadow-2xl">
        <header className="bg-gradient-to-r from-orange-950/70 via-neutral-900 to-neutral-900 px-6 py-12 text-center md:px-12">
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-orange-400">
            Alaska Offroad Expedition
          </p>
          <div aria-hidden="true" className="mx-auto mt-6 flex h-16 w-16 items-center justify-center rounded-full border border-orange-400/50 bg-orange-500/10 text-4xl font-bold text-orange-300">
            ✓
          </div>
          <h1 className="mt-5 text-4xl font-extrabold text-white md:text-5xl">
            Reservation Complete!
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-neutral-200">
            Thank you for booking your Alaska adventure with Alaska Offroad Expedition!
          </p>
          <p className="mx-auto mt-3 max-w-2xl leading-7 text-neutral-300">
            Your reservation has been received. We’ll follow up with your trip details,
            preparation information, and any remaining steps before your adventure.
          </p>
        </header>

        <div className="space-y-6 p-6 md:p-12">
          <section className="rounded-2xl border border-white/10 bg-neutral-800/70 p-6">
            <h2 className="text-xl font-bold text-white">What Happens Next</h2>
            <p className="mt-2 leading-7 text-neutral-300">
              Keep an eye on your email for your reservation information and details
              about getting ready for your Alaska experience.
            </p>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <NextItem text="Reservation details and booking summary" />
              <NextItem text="Trip itinerary and schedule information" />
              <NextItem text="Waivers and guest information, if required" />
              <NextItem text="Packing and preparation recommendations" />
              <NextItem text="Arrival and meeting instructions" />
              <NextItem text="Any outstanding arrangements, if applicable" />
            </div>
          </section>

          <section className="rounded-2xl border border-orange-500/30 bg-orange-950/40 p-6">
            <h2 className="text-xl font-bold text-orange-300">
              Questions About Your Reservation?
            </h2>
            <p className="mt-2 text-neutral-200">
              We’re happy to help. Call, text, or email us.
            </p>
            <a
              href="tel:+19074067901"
              className="mt-4 block text-2xl font-extrabold text-white hover:text-orange-200"
            >
              907-406-7901
            </a>
            <a
              href="mailto:cooper@alaskaoffroadexpedition.com"
              className="mt-1 block text-neutral-300 hover:text-white"
            >
              cooper@alaskaoffroadexpedition.com
            </a>
          </section>

          <nav aria-label="Next steps" className="flex flex-wrap justify-center gap-4 pt-2">
            <a
              href="/"
              className="rounded-xl bg-orange-500 px-7 py-3 font-bold text-white transition hover:bg-orange-400"
            >
              Return Home
            </a>
            <a
              href="/shop"
              className="rounded-xl border border-white/20 px-7 py-3 font-bold text-white transition hover:bg-white/10"
            >
              Shop Merch
            </a>
            <a
              href="/#faq"
              className="rounded-xl border border-white/20 px-7 py-3 font-bold text-white transition hover:bg-white/10"
            >
              FAQ
            </a>
          </nav>
        </div>
      </div>
    </main>
  );
}

function NextItem({ text }) {
  return (
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className="text-xl font-bold text-orange-500">✓</span>
      <span className="pt-0.5 text-neutral-200">{text}</span>
    </div>
  );
}
