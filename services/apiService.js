import { fetchWeather, WEATHER_FALLBACK } from "./weatherService.js";
import { fetchNews,    NEWS_FALLBACK    } from "./newsService.js";

/**
 * aggregateData — runs weather + news concurrently via Promise.allSettled.
 * One failure never blocks the other.
 *
 * To add a 3rd API: add one object to the tasks array. Nothing else changes.
 */
export const aggregateData = async ({
  city          = process.env.DEFAULT_CITY     || "London",
  country       = process.env.DEFAULT_COUNTRY  || "us",
  category      = "",
  limit         = 8,
  page          = 1,
  nextPageToken = null,
} = {}) => {

  const tasks = [
    { key: "weather", fn: () => fetchWeather(city),                          fallback: WEATHER_FALLBACK },
    { key: "news",    fn: () => fetchNews({ country, category, limit, page, nextPageToken }), fallback: NEWS_FALLBACK },
  ];

  const settled = await Promise.allSettled(tasks.map(t => t.fn()));

  const data   = {};
  const errors = [];

  settled.forEach((result, i) => {
    const { key, fallback } = tasks[i];
    if (result.status === "fulfilled") {
      data[key] = result.value;
    } else {
      errors.push({ api: key, reason: result.reason?.message ?? "Unknown error" });
      data[key] = fallback;
    }
  });

  let status = "SUCCESS";
  if (errors.length === tasks.length) status = "FAIL";
  else if (errors.length > 0)         status = "PARTIAL";

  return { status, data, errors };
};
