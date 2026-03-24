import axios from "axios";
import { withRetry } from "../utils/retry.js";

// ip-api.com — free, no key needed, 100 req/min
const BASE_URL = "http://ip-api.com/json";
const TIMEOUT  = parseInt(process.env.API_TIMEOUT, 10) || 8000;

export const LOCATION_FALLBACK = {
  fallback: true,
  message: "Location data is temporarily unavailable",
  city: null, country: null, timezone: null, isp: null, lat: null, lon: null,
};

/**
 * fetchLocation
 * Looks up geolocation info for a given IP (or the caller's IP if blank).
 * ip-api.com free tier: no key needed, 100 req/min from same IP.
 *
 * @param {string} ip - IPv4/IPv6 address, or "" to detect caller's IP
 */
export const fetchLocation = async (ip = "") => {
  return withRetry(async () => {
    const url = ip ? `${BASE_URL}/${ip}` : BASE_URL;
    let response;
    try {
      response = await axios.get(url, {
        params: { fields: "status,message,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,query" },
        timeout: TIMEOUT,
      });
    } catch (err) {
      if (err.code === "ECONNABORTED") throw new Error(`Location API: Timed out after ${TIMEOUT}ms`);
      throw new Error(`Location API: ${err.message}`);
    }

    const d = response.data;
    if (d.status === "fail") throw new Error(`Location API: ${d.message || "Lookup failed"}`);

    return {
      ip:         d.query,
      city:       d.city,
      region:     d.regionName,
      country:    d.country,
      countryCode: d.countryCode,
      zip:        d.zip,
      lat:        d.lat,
      lon:        d.lon,
      timezone:   d.timezone,
      isp:        d.isp,
    };
  });
};
