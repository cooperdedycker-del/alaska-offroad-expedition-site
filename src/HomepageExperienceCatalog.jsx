import { useEffect, useState } from "react";
import ExperienceDetailsModal from "./components/ExperienceDetailsModal";
import ExcursionListingCard from "./components/ExcursionListingCard";
import { getWinterExplorerGroups } from "./data/winterExplorer";
import { getSummerExplorerGroups } from "./data/summerExplorer";
import { experiences, getPartnerPriceInfo } from "./data/experiences";
import { photographyAddOns } from "./data/photographyChoices.js";
import { getAddOnCategoryIds } from "./data/addOnCategories";

/**
 * Homepage experience browser: season buttons -> category buttons -> visual tour cards.
 * Same catalog and same card design as Trip Builder. No nested dropdowns.
 * Pricing continues to come from the existing shared pricing logic.
 */
/**
 * Homepage-only experience browser. Every season initially shows ALL tours.
 * Filter tabs narrow the visible cards, without removing other tours or changing
 * pricing, selection, or the Trip Builder's own category selection behavior.
 */
function AllFirstExperienceBrowser({ season, items = [], renderCard }) {
  const [filterId, setFilterId] = useState("all");
  const groups = season === "winter"
    ? getWinterExplorerGroups(items)
    : getSummerExplorerGroups(items);

  const categories = groups.map((group) => ({
    id: group.id,
    title: group.title,
    items: [...new Map(
      group.types.flatMap((type) => type.items.map((item) => [item.id, item]))
    ).values()],
  })).filter((group) => group.items.length > 0);

  // All must be first, and always include every available listing for this season.
  const uniqueItems = [...new Map(items.map((item) => [item.id, item])).values()];
  const selected = categories.find((group) => group.id === filterId);
  const visibleItems = selected ? selected.items : uniqueItems;
  const activeLabel = selected?.title || "All Experiences";

  return (
    <div className="space-y-5" data-aoe-all-first-browser={season}>
      <div>
        <h3 className="text-xl font-extrabold text-white">Browse {season === "winter" ? "Winter Adventures" : "Summer & Year-Round Adventures"}</h3>
        <p className="mt-1 text-sm leading-6 text-neutral-300">
          All experiences are shown below. Scroll through them, or select a tab to see only that kind of adventure.
        </p>
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label={`${season} experience filters`}>
          <button
            type="button"
            role="tab"
            aria-selected={filterId === "all" || !selected}
            onClick={() => setFilterId("all")}
            className={`rounded-xl border px-4 py-3 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 ${filterId === "all" || !selected ? "border-orange-400 bg-orange-500/20 text-orange-200" : "border-white/25 bg-neutral-900 text-white hover:border-orange-400/70 hover:bg-white/5"}`}
          >
            All Experiences <span className="ml-1 text-xs opacity-75">({uniqueItems.length})</span>
          </button>
          {categories.map((group) => (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={filterId === group.id}
              onClick={() => setFilterId(group.id)}
              className={`rounded-xl border px-4 py-3 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 ${filterId === group.id ? "border-orange-400 bg-orange-500/20 text-orange-200" : "border-white/25 bg-neutral-900 text-white hover:border-orange-400/70 hover:bg-white/5"}`}
            >
              {group.title} <span className="ml-1 text-xs opacity-75">({group.items.length})</span>
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" aria-live="polite" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-white/15 pb-3">
          <h4 className="text-lg font-extrabold text-white">{activeLabel}</h4>
          <span className="text-sm text-neutral-400">{visibleItems.length} {visibleItems.length === 1 ? "experience" : "experiences"}</span>
        </div>
        {visibleItems.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleItems.map((item) => renderCard(item))}
          </div>
        ) : (
          <p className="rounded-xl border border-white/20 p-4 text-sm text-neutral-300">No experiences are currently listed in this category.</p>
        )}
      </div>
    </div>
  );
}

export default function HomepageExperienceCatalog() {
  const [detailExperience, setDetailExperience] = useState(null);
  const [section, setSection] = useState("");

  const visible = experiences.filter((item) =>
    item.id &&
    item.category !== "partner-information" &&
    item.category !== "photography" &&
    item.operator !== "AOE" &&
    item.active !== false
  );
  const winterItems = visible.filter((item) => item.season !== "summer");
  const summerItems = visible.filter((item) =>
    item.season !== "winter" && !getAddOnCategoryIds(item, "summer").includes("snow")
  );

  const sections = [
    { id: "winter", title: "Winter Adventures", description: "Snowmachining, winter UTV tours, and cold-weather experiences", count: winterItems.length },
    { id: "summer", title: "Summer & Year-Round", description: "Fishing, helicopter tours, UTVs, and more Alaska adventures", count: summerItems.length },
    ...(photographyAddOns.length ? [{ id: "photography", title: "Professional Photography", description: "Elopements, proposals, and professional adventure photos", count: photographyAddOns.length }] : []),
  ];

  const activeSection = sections.some((group) => group.id === section) ? section : "";

  // Move the visitor to the revealed choices after they select a square.
  useEffect(() => {
    if (!activeSection) return;
    document.getElementById("selected-experience-options")?.scrollIntoView({
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  }, [activeSection]);

  function renderExperienceCard(item) {
    const info = getPartnerPriceInfo(item);
    const unitName = info?.unitLabel ?? {
      perPerson: "person", perVehicle: "vehicle", perCharter: "charter", perNight: "night",
    }[info?.unit];
    const price = info
      ? `From $${info.customerPrice.toLocaleString("en-US")}${unitName ? `/${unitName}` : ""} · estimated`
      : "Price available on request";

    return (
      <ExcursionListingCard
        key={item.id}
        item={item}
        priceLabel={price}
        onViewDetails={() => setDetailExperience(item)}
        selectHref={`/plan-your-trip?experience=${encodeURIComponent(item.id)}`}
        selectLabel="Plan this experience"
      />
    );
  }

  return (
    <section id="excursions" className="mx-auto max-w-7xl scroll-mt-40 px-4 py-14">
      <div className="rounded-3xl border border-white/25 bg-neutral-900/30 p-4 shadow-xl sm:p-8 lg:p-10">
        <div className="mb-7 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">Discover more of Alaska</p>
          <h2 className="mt-3 text-3xl font-extrabold uppercase tracking-wide text-white sm:text-4xl lg:text-5xl">Add-On Experiences</h2>
          <p className="mx-auto mt-3 max-w-3xl text-sm leading-6 text-neutral-300">
            Browse adventures by season and category. Choose the experiences you love and we'll help coordinate the details with our local partners.
          </p>
        </div>

        <div className="mb-5 text-center" id="experience-category-prompt">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-orange-300">Step 1 · Choose a category</p>
          <h3 className="mt-2 text-xl font-extrabold text-white sm:text-2xl">Select an experience category below</h3>
          <p className="mt-1 text-sm text-neutral-300">Click a square to see available experiences and tour details.</p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4" role="group" aria-label="Select an experience category">
          {sections.map((group) => {
            const chosen = activeSection === group.id;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => setSection(group.id)}
                aria-pressed={chosen}
                aria-controls="selected-experience-options"
                aria-describedby="experience-category-prompt"
                className={`group relative flex aspect-square w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 p-6 text-center shadow-lg transition-all duration-200 hover:-translate-y-1 hover:border-orange-400 hover:shadow-orange-500/15 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-orange-300 sm:p-4 lg:p-6 ${chosen ? "border-orange-400 bg-gradient-to-br from-orange-500/25 via-orange-500/10 to-neutral-900 ring-2 ring-orange-400/50" : "border-white/30 bg-gradient-to-br from-neutral-800 to-neutral-950 text-white"}`}
              >
                <span className={`absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-full border-2 ${chosen ? "border-orange-400 bg-orange-500 text-black" : "border-white/50 bg-neutral-950/70"}`} aria-hidden="true">
                  {chosen && <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5L20 7" /></svg>}
                </span>
                <span className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border sm:mb-3 lg:mb-5 ${chosen ? "border-orange-300/60 bg-orange-500/20 text-orange-200" : "border-white/20 bg-white/5 text-white"}`} aria-hidden="true">
                  {group.id === "winter" ? (
                    <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07 19.07 4.93" /><path d="m9 5 3 3 3-3M9 19l3-3 3 3M5 9l3 3-3 3M19 9l-3 3 3 3" /></svg>
                  ) : group.id === "summer" ? (
                    <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m2 20 6-9 4 5 3-4 7 8H2Z" /><path d="M12 2a4 4 0 0 0-4 4M12 2a4 4 0 0 1 4 4M12 2v-1M6 6H5M19 6h-1" /></svg>
                  ) : (
                    <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h4l2-3h6l2 3h4v13H3V7Z" /><circle cx="12" cy="13" r="4" /><path d="M18 10h.01" /></svg>
                  )}
                </span>
                <span className="text-xl font-extrabold leading-tight text-white sm:text-base lg:text-xl">{group.title}</span>
                <span className="mt-3 max-w-[20rem] text-sm leading-5 text-neutral-300 sm:text-xs lg:text-sm">{group.description}</span>
                <span className={`mt-5 inline-flex min-h-10 items-center justify-center rounded-lg border px-4 py-2 text-xs font-extrabold uppercase tracking-wider sm:mt-3 lg:mt-5 ${chosen ? "border-orange-400 bg-orange-500 text-black" : "border-orange-400/70 bg-orange-500/15 text-orange-200 group-hover:bg-orange-500/30"}`}>
                  {chosen ? "✓ Selected" : "Select category →"}
                </span>
              </button>
            );
          })}
        </div>

        <div id="selected-experience-options" className="mt-7 scroll-mt-24 border-t border-white/10 pt-7" aria-live="polite">
          {!activeSection && (
            <p className="rounded-xl border border-dashed border-orange-400/40 bg-orange-500/5 px-4 py-5 text-center text-sm font-semibold text-orange-200">
              ↑ Select one of the three squares above to explore its available experiences.
            </p>
          )}
          {activeSection === "winter" && (
            <AllFirstExperienceBrowser key="winter" season="winter" items={winterItems} renderCard={renderExperienceCard} />
          )}
          {activeSection === "summer" && (
            <AllFirstExperienceBrowser key="summer" season="summer" items={summerItems} renderCard={renderExperienceCard} />
          )}
          {activeSection === "photography" && (
            <div className="space-y-5">
              <div className="text-center">
                <h3 className="text-2xl font-extrabold text-white">Add professional photography to your adventure</h3>
                <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-neutral-300">
                  Elopements, surprise proposals, or professional photos of your Jeep expedition and Alaska scenery.
                  A $500 photography deposit is collected when booking and credited toward the final photography price.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {photographyAddOns.map(item => (
                  <article key={item.id} className="flex h-full flex-col overflow-hidden rounded-xl border border-white/20 bg-neutral-950">
                    {item.image && <img src={item.image} alt="" loading="lazy" className="aspect-video w-full object-cover" />}
                    <div className="flex flex-1 flex-col p-5">
                      <h4 className="text-lg font-extrabold text-white">{item.name}</h4>
                      <p className="mt-2 flex-1 text-sm leading-6 text-neutral-300">{item.description}</p>
                      <p className="mt-3 text-xs text-neutral-400">Photographer availability, final price, and locations subject to confirmation.</p>
                      <a href={`/plan-your-trip?photography=${encodeURIComponent(item.id)}`}
                        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg border border-orange-400/70 bg-orange-500/15 px-4 py-3 text-sm font-bold text-orange-200 hover:bg-orange-500/25">
                        Add to my trip →
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>

        <p className="mt-8 text-center text-xs leading-5 text-neutral-400">Partner dates, activities, and final pricing are subject to confirmation. Standalone transfers may be priced separately.</p>
      </div>
      <ExperienceDetailsModal experience={detailExperience} onClose={() => setDetailExperience(null)} />
    </section>
  );
}
