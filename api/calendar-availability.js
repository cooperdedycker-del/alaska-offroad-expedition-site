import { google } from "googleapis";

const ALASKA_TIME_ZONE = "America/Anchorage";
const MONTHS_AHEAD = 24;

// Google Calendar FreeBusy rejects overly long single requests. Keep each
// request safely below one month while retaining the full 24-month horizon.
const QUERY_CHUNK_DAYS = 28;
const MAX_CONCURRENT_QUERIES = 6;
const DAY_MS = 24 * 60 * 60 * 1000;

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
  return new Date(Date.UTC(
    year, month, Math.min(date.getUTCDate(), lastDay),
    date.getUTCHours(), date.getUTCMinutes(),
    date.getUTCSeconds(), date.getUTCMilliseconds()
  ));
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }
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
    // Check the full two-year horizon plus two days so the final Alaska date
    // is covered despite Google FreeBusy's exclusive end time.
    const horizonEnd = addUtcMonthsClamped(now, MONTHS_AHEAD);
    horizonEnd.setUTCDate(horizonEnd.getUTCDate() + 2);

    // Adjacent, nonoverlapping ranges (each <= 28 days). No dates are skipped.
    const rangesToQuery = [];
    for (let startMs = now.getTime(); startMs < horizonEnd.getTime();) {
      const endMs = Math.min(startMs + QUERY_CHUNK_DAYS * DAY_MS, horizonEnd.getTime());
      rangesToQuery.push({ start: new Date(startMs), end: new Date(endMs) });
      startMs = endMs;
    }

    const busy = [];
    // Limited parallelism avoids a long sequence of requests but also avoids
    // flooding Google Calendar with all 27+ requests simultaneously.
    for (let i = 0; i < rangesToQuery.length; i += MAX_CONCURRENT_QUERIES) {
      const batch = rangesToQuery.slice(i, i + MAX_CONCURRENT_QUERIES);
      const responses = await Promise.all(batch.map(({ start, end }) =>
        calendar.freebusy.query({
          requestBody: {
            timeMin: start.toISOString(),
            timeMax: end.toISOString(),
            timeZone: ALASKA_TIME_ZONE,
            items: [{ id: calendarId }],
          },
        })
      ));

      for (const response of responses) {
        const calendarData = response.data.calendars?.[calendarId];
        // Never represent unchecked dates as bookable.
        if (!calendarData || calendarData.errors?.length) {
          throw new Error("Google Calendar could not verify the full booking horizon.");
        }
        for (const item of calendarData.busy || []) {
          if (item.start && item.end) {
            busy.push({ start: item.start, end: item.end });
          }
        }
      }
    }

    const blockedDateSet = new Set();
    for (const range of busy) {
      const start = getAlaskaDateString(range.start);
      const end = getAlaskaDateString(new Date(new Date(range.end).getTime() - 1));
      getDatesBetween(start, end).forEach(date => blockedDateSet.add(date));
    }

    return res.status(200).json({
      monthsChecked: MONTHS_AHEAD,
      chunksChecked: rangesToQuery.length,
      checkedThrough: getAlaskaDateString(horizonEnd),
      busy,
      blockedDates: [...blockedDateSet].sort(),
    });
  } catch (error) {
    console.error("Calendar availability error:", error);
    return res.status(500).json({ error: "Failed to fetch calendar availability." });
  }
}
