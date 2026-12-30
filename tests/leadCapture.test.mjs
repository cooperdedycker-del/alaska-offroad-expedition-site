import test from "node:test";
import assert from "node:assert/strict";
import { buildLeadPayload, campaignHref, readCampaign, MULTI_DAY_LEAD_SOURCE } from "../src/data/leadCapture.mjs";
test("accept valid campaign labels and reject other data", () => {
  assert.deepEqual(readCampaign("?utm_source=instagram&utm_campaign=summer_2027&utm_content=glacier-reel&email=visitor%40example.com&utm_medium=person%40example.com"), {
    utm_source:"instagram", utm_campaign:"summer_2027", utm_content:"glacier-reel"
  });
});
test("campaign links preserve only validated labels", () => {
  assert.equal(campaignHref("/multi-day-expeditions", "?utm_source=instagram&utm_campaign=summer_2027&name=Jane"), "/multi-day-expeditions?utm_source=instagram&utm_campaign=summer_2027");
  assert.equal(campaignHref("/plan-your-trip?package=one", "?utm_source=facebook"), "/plan-your-trip?package=one&utm_source=facebook");
});
test("guest inquiry does not require exact dates or payment", () => {
  const payload = buildLeadPayload({name:" Guest ", email:" guest@example.com ", phone:"", timing:"", duration:"5–7 days", groupSize:"2 guests", interest:"", notes:"", website:""}, "?utm_source=facebook");
  assert.equal(payload.form.source, MULTI_DAY_LEAD_SOURCE);
  assert.equal(payload.form.name, "Guest");
  assert.equal(payload.form.email, "guest@example.com");
  assert.equal(payload.form.dates, "Flexible / still deciding");
  assert.match(payload.form.message, /no payment collected/);
  assert.deepEqual(payload.form.attribution, {utm_source:"facebook"});
  assert.ok(!("payment" in payload.form));
});
