import axios from "axios";
import { withRetry } from "../utils/retry.js";

// NewsData.io API — free tier, supports country + category
const BASE_URL = "https://newsdata.io/api/1";
const TIMEOUT  = parseInt(process.env.API_TIMEOUT, 10) || 8000;

export const NEWS_FALLBACK = {
  fallback: true, totalResults: 0, page: 1, totalPages: 0,
  hasNextPage: false, articles: [], message: "News data is temporarily unavailable",
};

/**
 * fetchNews — supports country, category, limit (size), and cursor-based pagination.
 *
 * NewsData.io free tier uses a `nextPage` token rather than page numbers.
 * We store the token and advance through pages using it.
 *
 * @param {object} opts
 * @param {string}  opts.country  - 2-letter ISO code (e.g. "us")
 * @param {string}  opts.category - e.g. "technology" (optional)
 * @param {number}  opts.limit    - articles per page (1–10 on free tier)
 * @param {number}  opts.page     - logical page number (1-based, tracked via token cache)
 * @param {string}  opts.nextPageToken - raw NewsData.io cursor from previous response
 */
export const fetchNews = async ({
  country       = "us",
  category      = "",
  limit         = 8,
  page          = 1,
  nextPageToken = null,
} = {}) => {
  const apiKey = process.env.NEWS_API_KEY;
  if (!apiKey || apiKey === "your_newsapi_key_here")
    throw new Error("NEWS_API_KEY is not configured in .env");

  // NewsData.io free tier: max size is 10
  const size = Math.min(limit, 10);

  return withRetry(async () => {
    const params = { apikey: apiKey, language: "en", size };
    if (country)       params.country  = country.toLowerCase();
    if (category)      params.category = category.toLowerCase();
    if (nextPageToken) params.page     = nextPageToken;   // cursor-based paging

    let response;
    try {
      response = await axios.get(`${BASE_URL}/latest`, { params, timeout: TIMEOUT });
      if (typeof response.data === "string" && response.data.trim().startsWith("<!DOCTYPE"))
        throw new Error("Received HTML instead of JSON from NewsData API");
    } catch (err) {
      if (err.response) {
        const code = err.response.status;
        const msg  = err.response.data?.message || err.message;
        if (code === 401 || code === 403) throw new Error("NewsData API: Invalid API key");
        if (code === 429) throw new Error("NewsData API: Rate limit exceeded");
        throw new Error(`NewsData API: HTTP ${code} — ${msg}`);
      }
      if (err.code === "ECONNABORTED") throw new Error(`NewsData API: Timed out after ${TIMEOUT}ms`);
      throw new Error(`NewsData API: ${err.message}`);
    }

    const d = response.data;
    if (d.status === "error") throw new Error(`NewsData API: ${d.message || "Unknown error"}`);
    if (!Array.isArray(d.results)) throw new Error("NewsData API: Malformed response");

    const articles = d.results
      .filter(a => a.title)
      .map(a => ({
        title:       a.title,
        description: a.description || null,
        url:         a.link,
        source:      a.source_id || "Unknown",
        publishedAt: a.pubDate,
        imageUrl:    a.image_url || null,
        category:    a.category?.[0] || category || "general",
      }));

    return {
      totalResults:  d.totalResults ?? articles.length,
      page,
      nextPageToken: d.nextPage || null,       // pass back to client for "Load More"
      hasNextPage:   !!d.nextPage,
      articles,
    };
  });
};
