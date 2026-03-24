import axios from "axios";
import { withRetry } from "../utils/retry.js";

const BASE_URL = "https://api.openweathermap.org/data/2.5";
const TIMEOUT  = parseInt(process.env.API_TIMEOUT, 10) || 8000;

export const WEATHER_FALLBACK = {
  fallback: true, city: "Unknown", country: "N/A", temperature: null,
  feelsLike: null, humidity: null, condition: "Unavailable",
  description: "Weather data is temporarily unavailable",
  icon: null, windSpeed: null, visibility: null, sunrise: null, sunset: null,
};

export const fetchWeather = async (city = "London") => {
  const apiKey = process.env.WEATHER_API_KEY;
  if (!apiKey || apiKey === "your_openweathermap_key_here")
    throw new Error("WEATHER_API_KEY is not configured in .env");

  return withRetry(async () => {
    let response;
    try {
      response = await axios.get(`${BASE_URL}/weather`, {
        params: { q: city, appid: apiKey, units: "metric" },
        timeout: TIMEOUT,
      });
      if (typeof response.data === "string" && response.data.trim().startsWith("<!DOCTYPE"))
        throw new Error("Received HTML instead of JSON from Weather API");
    } catch (err) {
      if (err.response) {
        const code = err.response.status;
        const msg  = err.response.data?.message || err.message;
        if (code === 401) throw new Error("Weather API: Invalid API key");
        if (code === 404) throw new Error(`Weather API: City "${city}" not found`);
        if (code === 429) throw new Error("Weather API: Rate limit exceeded");
        throw new Error(`Weather API: HTTP ${code} — ${msg}`);
      }
      if (err.code === "ECONNABORTED") throw new Error(`Weather API: Timed out after ${TIMEOUT}ms`);
      throw new Error(`Weather API: ${err.message}`);
    }
    const d = response.data;
    if (!d?.main || !d?.weather?.[0]) throw new Error("Weather API: Malformed response");
    return {
      city: d.name, country: d.sys.country,
      temperature: d.main.temp, feelsLike: d.main.feels_like, humidity: d.main.humidity,
      condition: d.weather[0].main, description: d.weather[0].description,
      icon: `https://openweathermap.org/img/wn/${d.weather[0].icon}@2x.png`,
      windSpeed: d.wind.speed, visibility: d.visibility,
      sunrise: d.sys.sunrise, sunset: d.sys.sunset,
    };
  });
};
