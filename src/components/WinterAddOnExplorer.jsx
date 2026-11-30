import { useState } from "react";
import { getWinterExplorerGroups } from "../data/winterExplorer";

/** Step 1: winter activity → Step 2: tour type → Step 3: matching tours. */
export default function WinterAddOnExplorer({ items, renderCard }) {
  const [categoryId, setCategoryId] = useState("");
  const [typeId, setTypeId] = useState("");
  const groups = getWinterExplorerGroups(items);
  const selectedGroup = groups.find(group => group.id === categoryId);
  const selectedType = selectedGroup?.types.find(type => type.id === typeId);

  return (
    <div className="space-y-4 rounded-2xl border border-white/20 bg-neutral-900/70 p-4 sm:p-6">
      <div>
        <label htmlFor="winter-interest" className="mb-2 block text-sm font-extrabold text-white">
          Step 1 — Choose a winter activity
        </label>
        <select id="winter-interest" value={categoryId}
          onChange={event => { setCategoryId(event.target.value); setTypeId(""); }}
          className="w-full rounded-xl border border-orange-400/40 bg-neutral-800 px-4 py-3 text-white focus:border-orange-400">
          <option value="">Choose a winter adventure...</option>
          {groups.map(group => <option key={group.id} value={group.id}>{group.title}</option>)}
        </select>
      </div>

      {selectedGroup && (
        <div>
          <label htmlFor="winter-type" className="mb-2 block text-sm font-extrabold text-white">
            Step 2 — Choose your tour type
          </label>
          <select id="winter-type" value={typeId} onChange={event => setTypeId(event.target.value)}
            className="w-full rounded-xl border border-orange-400/40 bg-neutral-800 px-4 py-3 text-white focus:border-orange-400">
            <option value="">Choose a tour type...</option>
            {selectedGroup.types.map(type => <option key={type.id} value={type.id}>{type.title} ({type.items.length})</option>)}
          </select>
        </div>
      )}

      {selectedType && (
        <div aria-live="polite">
          <h4 className="mb-3 text-sm font-extrabold text-orange-300">Step 3 — Explore {selectedType.title}</h4>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {selectedType.items.map(renderCard)}
          </div>
          <p className="mt-4 text-xs text-neutral-400">You can change either menu without removing activities already selected for your trip. Tour availability and final partner pricing are subject to confirmation.</p>
        </div>
      )}
      {!groups.length && <p className="text-sm text-neutral-400">No winter add-ons match the selected dates. Try different travel dates or contact your guide.</p>}
    </div>
  );
}
