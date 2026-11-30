// Winter categories use the same progressive discovery as the summer add-ons.
// Classify only the experiences passed in, so unavailable dates and inactive
// tours never create empty menus. This does not change prices or reservations.
const WINTER_PATHS = [
  { id: "snowmachine", title: "Snowmachining", types: [
    { id: "trail", title: "Scenic & Backcountry Rides" },
    { id: "fishing", title: "Snowmachine & Ice Fishing" },
  ] },
  { id: "utv", title: "Winter UTV & Side-by-Side", types: [
    { id: "two", title: "Two-Guest UTV Tours" },
    { id: "group", title: "Group UTV Tours" },
    { id: "other", title: "Other Winter UTV Tours" },
  ] },
  { id: "flight", title: "Winter Flightseeing", types: [
    { id: "glacier", title: "Glacier & Mountain Flights" },
    { id: "scenic", title: "Scenic Flightseeing" },
  ] },
  { id: "glacier", title: "Glacier Exploration", types: [
    { id: "climbing", title: "Ice Climbing" },
    { id: "trekking", title: "Glacier Trekking & Hikes" },
  ] },
  { id: "fishing", title: "Winter Fishing", types: [
    { id: "ice", title: "Ice Fishing" },
    { id: "other", title: "Other Guided Fishing" },
  ] },
  { id: "other", title: "Other Winter Experiences", types: [
    { id: "lodging", title: "Lodging & Overnight Stays" },
    { id: "activities", title: "More Alaska Adventures" },
  ] },
];

export function getWinterExplorerPath(item) {
  if (Array.isArray(item?.winterPath) && item.winterPath.length === 2) return item.winterPath;
  const id = String(item?.id || "").toLowerCase();
  const name = String(item?.name || "").toLowerCase();
  const category = String(item?.category || "").toLowerCase();
  const text = `${id} ${name}`;

  if (/utv|side.by.side|atv/.test(text) || ["atv", "utv"].includes(category)) {
    if (/\b(2|two)[ -]?(?:guest|person|passenger)s?\b/.test(text)) return ["utv", "two"];
    if (/\b(5|five)[ -]?(?:guest|person|passenger)s?\b|group|up to 5/.test(text)) return ["utv", "group"];
    return ["utv", "other"];
  }
  if (/snowmachin|snowmobil/.test(text) || ["snowmachine", "snowmobile", "winter"].includes(category)) {
    return ["snowmachine", /ice.fish|frozen.waters|fishing/.test(text) ? "fishing" : "trail"];
  }
  if (["helicopter", "flightseeing", "aviation"].includes(category) || /flightseeing|helicopter tour|scenic flight/.test(text)) {
    return ["flight", /glacier|knik|chugach/.test(text) ? "glacier" : "scenic"];
  }
  if (["glacier", "hiking", "ice-climbing", "climbing"].includes(category) || /glacier trek|ice climb/.test(text)) {
    return ["glacier", /climb|ice.cave/.test(text) ? "climbing" : "trekking"];
  }
  if (category === "fishing" || /ice fishing/.test(text)) return ["fishing", /ice.fish/.test(text) ? "ice" : "other"];
  if (["lodging", "camping", "accommodation"].includes(category) || /lodge|cabin/.test(text)) return ["other", "lodging"];
  return ["other", "activities"];
}

export function getWinterExplorerGroups(items = []) {
  return WINTER_PATHS.map(group => ({
    ...group,
    types: group.types.map(type => ({
      ...type,
      items: items.filter(item => {
        const [groupId, typeId] = getWinterExplorerPath(item);
        return groupId === group.id && typeId === type.id;
      }),
    })).filter(type => type.items.length > 0),
  })).filter(group => group.types.length > 0);
}
