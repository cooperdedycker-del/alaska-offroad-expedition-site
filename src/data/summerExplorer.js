import { getAddOnCategoryIds } from "./addOnCategories";

// One summer menu, with choices revealed in stages. Only real available
// activities appear in the second step; no unbookable empty choices.
const SUMMER_PATHS = [
  { id: "fishing", title: "Fishing", types: [
    { id: "river", title: "Guided River Fishing" },
    { id: "charter", title: "Charters & Jet Boats" },
    { id: "fly", title: "Fly Fishing" },
  ] },
  { id: "water", title: "River & Water Adventures", types: [
    { id: "float", title: "River Floats & Scenic Rafting" },
    { id: "boat", title: "Jet Boats & Hovercraft" },
    { id: "paddle", title: "Kayaking & Paddling" },
  ] },
  { id: "glacier", title: "Glaciers & Hiking", types: [
    { id: "walk", title: "Glacier Walks & Hiking" },
    { id: "climb", title: "Ice Caves & Ice Climbing" },
    { id: "overnight", title: "Multi-Day Glacier Adventures" },
  ] },
  { id: "offroad", title: "ATV, UTV & Off-Road", types: [
    { id: "utv", title: "UTV & ATV Tours" },
    { id: "enduro", title: "Dirt Bikes & Enduro" },
  ] },
  { id: "air", title: "Flightseeing & Scenic Tours", types: [
    { id: "flight", title: "Helicopter & Flightseeing" },
    { id: "history", title: "History & Scenic Land Tours" },
  ] },
  { id: "stays", title: "Lodging & More", types: [
    { id: "lodging", title: "Lodging & Overnight Stays" },
    { id: "other", title: "Other Alaska Experiences" },
  ] },
];

export function getSummerExplorerPath(item) {
  if (Array.isArray(item?.summerPath) && item.summerPath.length === 2) return item.summerPath;
  const [category] = getAddOnCategoryIds(item, "summer");
  const title = String(item.name || "").toLowerCase();
  if (category === "fishing") {
    return ["fishing", /\bfly\b/.test(title) ? "fly" : /charter|jet boat|spin fishing/.test(title) ? "charter" : "river"];
  }
  if (category === "water") {
    return ["water", /paddle|kayak|canoe/.test(title) ? "paddle" : /hovercraft|jet boat|motor boat/.test(title) ? "boat" : "float"];
  }
  if (category === "glacier") {
    return ["glacier", /three.day|3.day|overnight|camp/.test(title) ? "overnight" : /climb|cave/.test(title) ? "climb" : "walk"];
  }
  if (category === "atv") return ["offroad", /enduro|dirt bike|motorcycle/.test(title) ? "enduro" : "utv"];
  if (category === "helicopter") return ["air", "flight"];
  if (category === "sightseeing") return ["air", "history"];
  if (category === "lodging") return ["stays", "lodging"];
  return ["stays", "other"];
}

export function getSummerExplorerGroups(items) {
  return SUMMER_PATHS.map(group => ({
    ...group,
    types: group.types.map(type => ({
      ...type,
      items: items.filter(item => {
        const [groupId, typeId] = getSummerExplorerPath(item);
        return groupId === group.id && typeId === type.id;
      }),
    })).filter(type => type.items.length > 0),
  })).filter(group => group.types.length > 0);
}
