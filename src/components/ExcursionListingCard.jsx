/**
 * One consistent Viator-style excursion card for the homepage and Trip Builder.
 * Provider artwork is shown ENTIRELY (object-contain) so logos and embedded
 * captions are never cut off. Price calculation belongs to the parent.
 * Ratings are shown only when catalog data explicitly confirms verification.
 */
export default function ExcursionListingCard({
  item,
  priceLabel,
  onViewDetails,
  onSelect,
  selectHref,
  selectLabel = "Choose this experience",
  selected = false,
  disabled = false,
}) {
  const image = item?.image || item?.images?.[0];
  const rating = Number(item?.rating);
  const count = Number(item?.reviewCount ?? item?.review_count);
  const hasReviews = item?.ratingVerified === true && Number.isFinite(rating) && rating > 0 && rating <= 5 && Number.isInteger(count) && count > 0;
  const buttonClass = "inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-orange-400/70 bg-orange-500/10 px-3 py-2.5 text-center text-sm font-bold text-orange-200 transition hover:bg-orange-500/20 disabled:cursor-not-allowed disabled:opacity-40";
  const description = item?.description || item?.desc || "Discover this Alaska adventure with one of our local partners.";

  return (
    <article className={`flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-neutral-900 shadow-lg shadow-black/20 transition ${selected ? "border-orange-400 ring-1 ring-orange-400/40" : "border-white/15 hover:border-white/35"}`}>
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-neutral-950">
        {image ? (
          <img src={image} alt={item?.name || "Alaska excursion"} loading="lazy" className="h-full w-full object-contain" />
        ) : (
          <div className="grid h-full place-items-center px-4 text-center text-sm text-neutral-400">Excursion photo coming soon</div>
        )}
        {selected && <span className="absolute right-3 top-3 rounded-full bg-orange-500 px-3 py-1 text-xs font-extrabold text-black">Added to trip</span>}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {item?.operator && <p className="text-[11px] font-bold uppercase tracking-wide text-orange-300">{item.operator}</p>}
        <h3 className="mt-1 text-lg font-extrabold leading-snug text-white">{item?.name}</h3>
        <p className="mt-2 text-sm leading-6 text-neutral-300" style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{description}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-neutral-400">
          {Number(item?.durationHours) > 0 && <span>{item.durationHours}-hour experience</span>}
          {item?.location && <span>{item.location}</span>}
          {hasReviews && <span className="font-semibold text-amber-300">★ {rating.toFixed(1)} ({count.toLocaleString()} reviews)</span>}
        </div>

        <div className="mt-auto pt-4">
          <p className="border-t border-white/10 pt-3 text-sm font-bold text-orange-200">{priceLabel || "Pricing confirmed by your guide"}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {onViewDetails && <button type="button" onClick={onViewDetails} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-white/30 px-3 py-2.5 text-sm font-semibold text-white hover:bg-white/10">View details</button>}
            {selectHref ? (
              <a href={selectHref} className={buttonClass}>{selectLabel}</a>
            ) : onSelect ? (
              <button type="button" onClick={onSelect} disabled={disabled} aria-pressed={selected} className={buttonClass}>{selectLabel}</button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
