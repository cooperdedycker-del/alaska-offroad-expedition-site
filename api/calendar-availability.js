import { google } from "googleapis";

const ALASKA_TIME_ZONE = "America/Anchorage";
const MONTHS_AHEAD = 24;
const QUERY_CHUNK_MONTHS = 3;

function getAlaskaDateString(dateValue) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: ALASKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(new Date(dateValue));
  const part = (type) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function getDatesBetween(startDateString, endDateString) {
  const dates = [];
  const current = new Date(`${startDateString}T00:00:00Z`);
  const end = new Date(`${endDateString}T00:00:00Z`);
  while (current <= end) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}

function addUtcMonthsClamped(date, months) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay),
    date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds()));
}

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  res.setHeader("Cache-Control", "no-store, max-age=0");
  try {
    const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
    const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
    const calendarId = process.env.GOOGLE_CALENDAR_ID;
    if (!clientEmail || !privateKey || !calendarId) {
      return res.status(500).json({ error: "Missing Google Calendar environment variables." });
    }
    const auth = new google.auth.JWT({
      email: clientEmail,
      key: privateKey,
      scopes: ["https://www.googleapis.com/auth/calendar.readonly"],
    });
    await auth.authorize();
    const calendar = google.calendar({ version: "v3", auth });
    const now = new Date();

    // Check a full two-year booking horizon. Extra days ensure the last Alaska
    // calendar date is fully checked even though Google freebusy end is exclusive.
    const rangesToQuery = [];
    for (let i = 0; i < MONTHS_AHEAD; i += QUERY_CHUNK_MONTHS) {
      const start = addUtcMonthsClamped(now, i);
      const end = addUtcMonthsClamped(now, Math.min(i + QUERY_CHUNK_MONTHS, MONTHS_AHEAD));
      if (i + QUERY_CHUNK_MONTHS >= MONTHS_AHEAD) end.setUTCDate(end.getUTCDate() + 2);
      rangesToQuery.push({ start, end });
    }

    const responses = await Promise.all(rangesToQuery.map(({ start, end }) => calendar.freebusy.query({
      requestBody: {
        timeMin: start.toISOString(),
        timeMax: end.toISOString(),
        timeZone: ALASKA_TIME_ZONE,
        items: [{ id: calendarId }],
      },
    })));

    const busy = responses.flatMap(response => {
      const calendarData = response.data.calendars?.[calendarId];
      // Fail closed if Google could not inspect the calendar; never display
      // unverified dates as available.
      if (!calendarData || calendarData.errors?.length) {
        throw new Error("Google Calendar could not verify the full booking horizon.");
      }
      return (calendarData.busy || []).filter(item => item.start && item.end)
        .map(item => ({ start: item.start, end: item.end }));
    });

    const blockedDateSet = new Set();
    for (const range of busy) {
      const start = getAlaskaDateString(range.start);
      // Exclusive end: an event ending at midnight does not block that next day.
      const end = getAlaskaDateString(new Date(new Date(range.end).getTime() - 1));
      getDatesBetween(start, end).forEach(date => blockedDateSet.add(date));
    }

    return res.status(200).json({
      monthsChecked: MONTHS_AHEAD,
      chunksChecked: rangesToQuery.length,
      checkedThrough: getAlaskaDateString(rangesToQuery[rangesToQuery.length - 1].end),
      busy,
      blockedDates: [...blockedDateSet].sort(),
    });
  } catch (error) {
    console.error("Calendar availability error:", error);
    return res.status(500).json({ error: "Failed to fetch calendar availability." });
  }
}
