import { useMemo, useState } from "react";
import { getSummerExplorerGroups } from "../data/summerExplorer";
import { getWinterExplorerGroups } from "../data/winterExplorer";

/**
 * Shared category-first excursion browser for homepage and standalone day trips.
 * No category or tour-type dropdowns. Cards are supplied by the parent so
 * pricing, selection, and checkout behavior stay exactly where they are today.
 */
export default function SimpleCategoryExplorer({ season, items = [], renderCard, autoSelectFirst = false }) {
  const [choice, setChoice] = useState({ season: "", category: "" });
  const groups = useMemo(() => {
    const classified = season === "summer"
      ? getSummerExplorerGroups(items)
      : getWinterExplorerGroups(items);
    return classified.map((group) => ({
      id: group.id,
      title: group.title,
      items: [...new Map(group.types.flatMap((type) => type.items.map((item) => [item.id, item]))).values()],
    })).filter((group) => group.items.length > 0);
  }, [season, items]);

  const chosenId = choice.season === season ? choice.category : "";
  const activeId = chosenId || (autoSelectFirst ? groups[0]?.id : "");
  const activeGroup = groups.find((group) => group.id === activeId);

  if (!groups.length) {
    return <p className="rounded-xl border border-white/15 bg-neutral-950 p-5 text-sm text-neutral-300">No listed excursions match this season. Contact us to plan a custom experience.</p>;
  }

  return (
    <div className="space-y-6" data-aoe-category-cards="true">
      <div>
        <h3 className="text-lg font-extrabold text-white">Choose an adventure category</h3>
        <p className="mt-1 text-sm text-neutral-400">Select a category to see the experiences available.</p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={`${season} excursion categories`}>
          {groups.map((group) => (
            <button
              key={group.id}
              type="button"
              onClick={() => setChoice({ season, category: group.id })}
              aria-pressed={activeId === group.id}
              className={`rounded-xl border px-4 py-3 text-left text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 ${activeId === group.id ? "border-orange-400 bg-orange-500/15 text-orange-200" : "border-white/20 bg-neutral-900 text-white hover:border-orange-400/70 hover:bg-white/5"}`}
            >
              {group.title}
              <span className={`ml-2 text-xs ${activeId === group.id ? "text-orange-200" : "text-neutral-400"}`}>{group.items.length}</span>
            </button>
          ))}
        </div>
      </div>

      {activeGroup ? (
        <div aria-live="polite" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-white/15 pb-3">
            <h4 className="text-xl font-extrabold text-white">{activeGroup.title}</h4>
            <span className="text-sm text-neutral-400">{activeGroup.items.length} {activeGroup.items.length === 1 ? "experience" : "experiences"}</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {activeGroup.items.map((item) => renderCard(item))}
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-white/15 bg-neutral-950/60 p-4 text-sm text-neutral-300">Choose a category above to explore your options.</p>
      )}
    </div>
  );
}
