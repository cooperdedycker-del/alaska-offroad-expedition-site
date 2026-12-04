// Alaska Offroad Expedition — three photography choices for the trip builder and homepage.
// Keep the original addOnCatalog.js unchanged. It still owns every partner excursion.
// Preserve these photography IDs so existing selections and checkout references remain valid.
import { photographyAddOns as catalogPhotography } from "./addOnCatalog.js";

const UPDATES = {
  "donna-knik-intimate": {
    name: "Elopement Photography",
    tagline: "An unforgettable Alaska setting for your wedding day.",
    description:
      "Exchange vows surrounded by Alaska's glaciers and mountains, with professional photos of your ceremony, portraits, and the adventure you share together.",
    photographyProposal:
      "Wedding ceremony and couple portraits tailored to your plans; final coverage and availability confirmed with our photography partner.",
    image: "/images/elopements/intimate-elopement.webp",
    includesAOE: [
      "Guided Jeep expedition and scenic backcountry photo stops",
      "Glacier and mountain locations when conditions allow",
      "Elopement and portrait planning with our photography partner",
    ],
  },
  "donna-knik-adventure": {
    name: "Proposal Photography",
    tagline: "Capture the moment you pop the question.",
    description:
      "Planning a surprise proposal in Alaska? Have a professional photographer capture the big moment, the reaction, and beautiful portraits together afterward.",
    photographyProposal:
      "Proposal-day photography and couple portraits; timing, location, and coverage coordinated in advance.",
    image: "/images/elopements/proposal-photography.webp",
    includesAOE: [
      "Guided Jeep adventure with scenic photo stops",
      "Assistance planning a memorable proposal location",
      "Professional proposal and couple portraits subject to availability",
    ],
  },
  "donna-knik-ultimate": {
    name: "Professional Adventure Photography",
    tagline: "Fun, professional photos of your Alaska expedition.",
    description:
      "Bring home incredible photos of Jeep wheeling, Alaska's mountains and glaciers, and the real fun of your trip. Great for friends, couples, families, and adventure groups.",
    photographyProposal:
      "Professional action, group, scenic, and candid photography tailored to your expedition.",
    image: "/images/guidedday1.png",
    includesAOE: [
      "Guided Jeep expedition in Alaska's backcountry",
      "Photo stops at scenic locations where safe and accessible",
      "Professional group, Jeep, action, and landscape photography",
    ],
  },
};

export const photographyAddOns = catalogPhotography.map((item) => ({
  ...item,
  ...(UPDATES[item.id] || {}),
  // The deposit is applied to photography independently of the expedition deposit.
  photographyDepositDollars: 500,
}));
