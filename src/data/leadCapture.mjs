// Keep campaign metadata separate from guest details. Never send PII to analytics.
export const MULTI_DAY_LEAD_SOURCE = "Multi-day expedition inquiry";
const CAMPAIGN_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];

export function readCampaign(search = "") {
  const params = new URLSearchParams(search);
  const campaign = {};
  for (const key of CAMPAIGN_KEYS) {
    const value = (params.get(key) || "").trim().slice(0, 100);
    // Accept campaign labels, not URLs, email addresses, or arbitrary form data.
    if (value && /^[a-z0-9 _.-]+$/i.test(value)) campaign[key] = value;
  }
  return campaign;
}

export function campaignHref(path, search = "") {
  const campaign = new URLSearchParams(readCampaign(search)).toString();
  return campaign ? path + (path.includes("?") ? "&" : "?") + campaign : path;
}

export function buildLeadPayload(values, search = "") {
  return {
    form: {
      source: MULTI_DAY_LEAD_SOURCE,
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      dates: values.timing || "Flexible / still deciding",
      message: [
        "Requested help planning a multi-day Alaska expedition.",
        "Trip length: " + (values.duration || "Still deciding"),
        "Group size: " + (values.groupSize || "Still deciding"),
        "Preferred experience: " + (values.interest || "Open to suggestions"),
        "Notes: " + (values.notes.trim() || "None"),
        "Inquiry only; no dates held and no payment collected.",
      ].join("\n"),
      attribution: readCampaign(search),
      website: values.website || "",
    },
  };
}
