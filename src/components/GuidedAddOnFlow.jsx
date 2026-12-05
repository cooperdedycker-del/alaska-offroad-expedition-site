// AOE_SHARED_STEP2_EXCURSIONS_V3
// AOE_SUMMER_STEP2_OFFROAD_INCLUDED_V2
// AOE_SUMMER_STEP2_OFFROAD_INCLUDED_V1
// AOE_PHOTO_DEPOSIT_V1 — local-only safe patch.
import { useMemo, useState } from "react";
import { getSummerExplorerGroups } from "../data/summerExplorer";
import { getWinterExplorerGroups } from "../data/winterExplorer";
import ExcursionListingCard from "./ExcursionListingCard";

/**
 * Multi-day only: one question at a time. Existing parent still owns prices,
 * selected excursions, capacity, quote requirements and checkout.
 */
export default function GuidedAddOnFlow({
  season,
  items = [],
  selectedIds = [],
  maxAddOns = 0,
  onToggle,
  onViewDetails,
  getPriceLabel,
  photographyItems = [],
  selectedPhotographyId = "",
  onPhotographyToggle,
  onFinish,
}) {
  const isSummer = true; // Shared presentation only; actual excursion groups remain season-filtered.
  const excursionImage = items.find(item => item.category === "helicopter" && item.image)?.image || items.find(item => item.image)?.image;
  const [path, setPath] = useState(() => selectedIds.length ? "explore" : "");
  const [categoryId, setCategoryId] = useState("");
  const [nextChoice, setNextChoice] = useState(() => selectedIds.length ? "ask" : "choose");
  const [photoChoice, setPhotoChoice] = useState(() => selectedPhotographyId ? "yes" : "");
  const groups = useMemo(() => {
    const source = season === "summer" ? getSummerExplorerGroups(items) : getWinterExplorerGroups(items);
    return source.map(group => ({
      id: group.id,
      title: group.title,
      items: [...new Map(group.types.flatMap(type => type.items.map(item => [item.id, item]))).values()],
    })).filter(group => group.items.length > 0);
  }, [season, items]);

  const selectedSet = new Set(selectedIds);
  const selectedTours = selectedIds.map(id => items.find(item => item.id === id)).filter(Boolean);
  const remaining = Math.max(0, maxAddOns - selectedTours.length);
  const selectedGroup = groups.find(group => group.id === categoryId);
  const availableGroups = groups.filter(group => group.items.some(item => !selectedSet.has(item.id)));
  const availableTours = selectedGroup?.items.filter(item => !selectedSet.has(item.id)) || [];
  const canChoose = remaining > 0 && availableGroups.length > 0;
  const pickingTours = path === "explore" && canChoose && nextChoice === "choose";
  const readyForPhotography = (isSummer && !path) || path === "wheeling" || (path === "explore" && (!canChoose || nextChoice === "done"));

  // Display all three photography types directly. No extra type/category step.
  const shownPhotos = [
    "donna-knik-ultimate",
    "donna-knik-adventure",
    "donna-knik-intimate",
  ].map(id => photographyItems.find(item => item.id === id)).filter(Boolean);

  function chooseWheeling() {
    // Optional partner tours are removed; included expedition and Knik remain.
    selectedTours.forEach(tour => onToggle(tour.id));
    setPath(isSummer ? "" : "wheeling");
    setCategoryId("");
    setNextChoice("done");
  }
  function chooseTour(id) {
    if (selectedSet.has(id) || remaining <= 0) return;
    onToggle(id);
    setCategoryId("");
    setNextChoice("ask");
  }
  function removeTour(id) {
    onToggle(id);
    if (nextChoice === "done") setNextChoice("ask");
  }

  const photographyPanel = photographyItems.length > 0 ? (
    <div className="rounded-2xl border border-white/15 bg-neutral-950/75 p-4 sm:p-5">
              <h3 className="text-lg font-extrabold text-white">Would you like to add professional photography?</h3>
              <p className="mt-1 text-sm text-neutral-400">Optional; doesn't use another adventure day. A $500 deposit secures your photography request at checkout.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={() => setPhotoChoice("yes")} aria-pressed={photoChoice === "yes"} className={`rounded-xl border px-5 py-3 text-sm font-semibold ${photoChoice === "yes" ? "border-orange-400 bg-orange-500/15 text-orange-200" : "border-white/30 text-white"}`}>Yes, explore options</button>
                <button type="button" onClick={() => { if (selectedPhotographyId) onPhotographyToggle?.(selectedPhotographyId); setPhotoChoice("no"); }} aria-pressed={photoChoice === "no"} className={`rounded-xl border px-5 py-3 text-sm font-semibold ${photoChoice === "no" ? "border-orange-400 bg-orange-500/15 text-orange-200" : "border-white/30 text-white"}`}>No thanks</button>
              </div>
              {photoChoice === "yes" && (
                <div className="mt-5 space-y-4">
                  <h4 className="text-base font-bold text-white">Choose your photography experience</h4>
                  <div className="grid gap-3 md:grid-cols-3">
                    {shownPhotos.map(item => (
                      <button type="button" key={item.id}
                        onClick={() => onPhotographyToggle?.(item.id)}
                        aria-pressed={selectedPhotographyId === item.id}
                        className={`overflow-hidden rounded-xl border text-left transition hover:border-orange-400 ${selectedPhotographyId === item.id ? "border-orange-400 bg-orange-500/15" : "border-white/20 bg-neutral-900"}`}>
                        {item.image && <img src={item.image} alt="" loading="lazy" className="h-36 w-full object-cover" />}
                        <span className="block p-4">
                          <strong className="block text-base text-white">{item.name}</strong>
                          <span className="mt-2 block text-sm leading-6 text-neutral-300">{item.description}</span>
                          <span className="mt-3 block text-xs font-bold text-orange-200">{selectedPhotographyId === item.id ? "✓ Selected — click to remove" : "Add with $500 deposit"}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                  {selectedPhotographyId && <p className="text-xs font-bold text-orange-200">Your $500 photography deposit is collected at checkout and credited toward the final photography price. Final coverage and photographer availability must be confirmed.</p>}
                </div>
              )}
            </div>
  ) : null;

  return (
    <>
    {photographyPanel && (
      <details  className="mt-5 rounded-2xl border border-white/15 bg-neutral-900/35 p-4">
        <summary className="cursor-pointer text-base font-extrabold text-white">Add Professional Photography (Optional)</summary>
        <p className="mt-2 text-sm text-neutral-400">Capture your Alaska adventure with a professional photographer. No additional adventure day required.</p>
        <div className="mt-3">{photographyPanel}</div>
      </details>
    )}
    <section className="mt-6 space-y-5 rounded-3xl border border-orange-400/25 bg-neutral-900/35 p-4 sm:p-6" aria-label="Choose add-on excursions">
      <div>
        <h2 className="text-2xl font-extrabold text-white sm:text-3xl">{isSummer ? "Want to add more adventure?" : "Would you like to add other Alaska excursions along the way, or just go wheeling?"}</h2>
        {isSummer && <p className="mt-2 text-sm text-neutral-300">Add local Alaska excursions to your off-road expedition. We’ll incorporate them into your itinerary along the way.</p>}
      </div>

      {/* QUESTION 1: compact choices, deliberately no photos */}
      {!isSummer && !path && (
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={chooseWheeling} className="rounded-2xl border border-white/25 bg-neutral-950 p-5 text-left hover:border-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400">
            <span className="block text-lg font-extrabold text-white">{isSummer ? "Off-Road Expedition Only" : "Just go wheeling"}</span>
            <span className="mt-2 block text-sm text-neutral-300">{isSummer ? "Hit the trails, camp in the backcountry and explore Alaska. No additional excursions needed." : "Spend your available days exploring Alaska in our Jeeps."}</span>
            <span className="mt-4 block text-sm font-bold text-orange-300">{isSummer ? "Keep It Off-Road →" : "Choose wheeling →"}</span>
          </button>
          <button type="button" onClick={() => { setPath("explore"); setNextChoice("choose"); }} className="rounded-2xl border border-white/25 bg-neutral-950 p-5 text-left hover:border-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400">
            <span className="block text-lg font-extrabold text-white">{isSummer ? "Off-Road + Excursions" : "Explore other Alaska excursions"}</span>
            <span className="mt-2 block text-sm text-neutral-300">{isSummer ? "The same off-road adventure, with additional Alaska experiences built into your trip." : "Browse excursions available during your trip."}</span>
            <span className="mt-4 block text-sm font-bold text-orange-300">{isSummer ? "Explore Add-Ons →" : "Explore excursions →"}</span>
          </button>
        </div>
      )}

      {isSummer && !path && (
        canChoose ? (
          <button type="button" onClick={() => { setPath("explore"); setNextChoice("choose"); }} className="flex w-full flex-col gap-4 rounded-2xl border border-white/25 bg-neutral-950 p-4 text-left transition hover:border-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 sm:flex-row sm:items-center sm:p-5">
            {excursionImage && <img src={excursionImage} alt="Optional local Alaska excursion" loading="lazy" className="aspect-video w-full rounded-xl object-cover sm:w-2/5" />}
            <span className="flex-1">
              <span className="block text-lg font-extrabold text-white">Explore Local Excursions</span>
              <span className="mt-2 block text-sm text-neutral-300">Discover additional Alaska experiences to add to your off-road itinerary.</span>
              <span className="mt-4 block text-sm font-bold text-orange-300">Explore Add-Ons →</span>
            </span>
          </button>
        ) : (
          <p className="rounded-xl border border-white/15 bg-neutral-950/80 p-4 text-sm text-neutral-300">No additional excursions are available for these dates. Your off-road expedition is included.</p>
        )
      )}

      {path && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="font-semibold text-white">{isSummer ? (path === "wheeling" ? "✓ Off-road expedition only" : "✓ Off-road expedition + optional excursions") : (path === "wheeling" ? "✓ Wheeling only" : "✓ Add-on excursions")}</p>
            <button type="button" onClick={() => { if (isSummer) { if (selectedTours.length && !window.confirm("Remove all selected local excursions? Your off-road expedition will remain included.")) return; chooseWheeling(); } else { setPath(""); setCategoryId(""); setNextChoice("choose"); } }} className="rounded-lg border border-white/30 px-3 py-2 text-xs font-bold text-orange-200 hover:bg-white/10">{isSummer ? (selectedTours.length ? "Remove all excursions" : "Close excursions") : "Change my answer"}</button>
          </div>

          {path === "wheeling" && <p className="rounded-xl border border-white/15 bg-neutral-950/80 p-4 text-sm text-neutral-300">{isSummer ? "Your itinerary will focus on guided off-road trails, camping and exploring Alaska." : "Your available days will be focused on guided Jeep wheeling."}</p>}

          {path === "explore" && (
            <div className="space-y-5">
              {selectedTours.length > 0 && (
                <div className="rounded-xl border border-orange-400/25 bg-orange-500/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-white">Your selected excursions</h3>
                    <p className="text-xs text-orange-200">{selectedTours.length} of {maxAddOns} {isSummer ? "optional excursion days" : "optional adventure days"}</p>
                  </div>
                  <div className="mt-3 space-y-2">
                    {selectedTours.map((tour, index) => (
                      <div key={tour.id} className="flex items-center justify-between gap-4 rounded-lg bg-neutral-950 p-3">
                        <p className="text-sm text-white"><span className="mr-2 font-bold text-orange-300">{index + 1}.</span>{tour.name}</p>
                        <button type="button" onClick={() => removeTour(tour.id)} className="shrink-0 text-xs font-bold text-orange-200 hover:underline">Remove</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {nextChoice === "ask" && canChoose && (
                <div className="rounded-xl border border-white/20 bg-neutral-950 p-4">
                  <h3 className="text-lg font-extrabold text-white">Would you like to add another excursion?</h3>
                  <p className="mt-1 text-sm text-neutral-400">You have {remaining} optional {isSummer ? "excursion" : "adventure"} {remaining === 1 ? "day" : "days"} remaining.</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button type="button" onClick={() => setNextChoice("choose")} className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black hover:bg-orange-400">Yes, show me more</button>
                    <button type="button" onClick={() => setNextChoice("done")} className="rounded-xl border border-white/30 px-5 py-3 text-sm font-bold text-white hover:bg-white/10">No, I'm finished</button>
                  </div>
                </div>
              )}

              {pickingTours && (
                <div className="rounded-2xl border border-white/15 bg-neutral-950/75 p-4 sm:p-5">
                  <h3 className="text-lg font-extrabold text-white">
                    {selectedTours.length ? `Choose your next excursion (${remaining} days left)` : "Choose an excursion category"}
                  </h3>
                  <p className="mt-1 text-sm text-neutral-400">Select a category to see its available experiences.</p>
                  <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Choose excursion category">
                    {availableGroups.map(group => (
                      <button key={group.id} type="button" onClick={() => setCategoryId(group.id)} aria-pressed={categoryId === group.id}
                        className={`rounded-xl border px-4 py-3 text-left text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 ${categoryId === group.id ? "border-orange-400 bg-orange-500/15 text-orange-200" : "border-white/25 bg-neutral-900 text-white hover:border-orange-400/70"}`}>
                        {group.title} <span className="ml-1 text-xs opacity-70">{group.items.filter(item => !selectedSet.has(item.id)).length}</span>
                      </button>
                    ))}
                  </div>
                  {selectedGroup ? (
                    <div className="mt-6" aria-live="polite">
                      <h4 className="mb-4 border-b border-white/15 pb-3 text-xl font-extrabold text-white">{selectedGroup.title}</h4>
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {availableTours.map(tour => (
                          <ExcursionListingCard key={tour.id} item={tour} priceLabel={getPriceLabel?.(tour)} onViewDetails={() => onViewDetails?.(tour)}
                            onSelect={() => chooseTour(tour.id)} selectLabel="Add to my trip" />
                        ))}
                      </div>
                      {availableTours.length === 0 && <p className="mt-3 text-sm text-neutral-400">No more tours in this category. Choose another one.</p>}
                    </div>
                  ) : (
                    <p className="mt-5 text-sm text-neutral-400">Choose a category above to view excursion photos and details.</p>
                  )}
                  <button type="button" onClick={() => { setNextChoice("done"); setCategoryId(""); }} className="mt-5 text-sm font-bold text-orange-200 hover:underline">No more excursions — continue →</button>
                </div>
              )}

              {!canChoose && <p className="rounded-xl border border-white/15 bg-neutral-950 p-4 text-sm text-neutral-300">{remaining === 0 ? (isSummer ? "All optional excursion slots are filled. Your off-road expedition is included." : "All optional adventure days have been assigned.") : "No additional excursions are listed for this season."}</p>}
            </div>
          )}

          {!isSummer && photographyPanel}

          {readyForPhotography && (
            <button type="button" onClick={onFinish} className="w-full rounded-xl bg-orange-500 px-6 py-4 text-sm font-extrabold text-black hover:bg-orange-400 sm:w-auto">Continue with my trip →</button>
          )}
        </div>
      )}
    </section>

    </>
  );
}
