// Compatibility adapter. Edit Donna's offerings ONLY in addOnCatalog.js.
import { photographyAddOns } from "./addOnCatalog.js";
export const elopementPackages = photographyAddOns.map(p => ({
  id:p.id, name:p.name, tagline:p.tagline, photographyProposal:p.photographyProposal,
  summary:p.description, includesAOE:p.includesAOE || [], status:p.status, image:p.image
}));
