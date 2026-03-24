import axios from "axios";
import { withRetry } from "../utils/retry.js";

// CoinGecko public API — no key required for free tier
const BASE_URL = "https://api.coingecko.com/api/v3";
const TIMEOUT  = parseInt(process.env.API_TIMEOUT, 10) || 8000;

export const CRYPTO_FALLBACK = {
  fallback: true,
  coins: [],
  message: "Crypto data is temporarily unavailable",
};

/**
 * fetchCrypto
 * Fetches top N coins by market cap from CoinGecko.
 * No API key needed for the free public tier.
 * If CRYPTO_API_KEY is set, it's passed as x_cg_pro_api_key for higher limits.
 *
 * @param {number} limit - number of coins to return (1–20)
 */
export const fetchCrypto = async (limit = 5) => {
  return withRetry(async () => {
    const headers = {};
    if (process.env.CRYPTO_API_KEY) {
      headers["x_cg_pro_api_key"] = process.env.CRYPTO_API_KEY;
    }

    let response;
    try {
      response = await axios.get(`${BASE_URL}/coins/markets`, {
        params: {
          vs_currency: "usd",
          order: "market_cap_desc",
          per_page: Math.min(limit, 20),
          page: 1,
          sparkline: false,
        },
        headers,
        timeout: TIMEOUT,
      });
    } catch (err) {
      if (err.response) {
        const code = err.response.status;
        if (code === 429) throw new Error("Crypto API: Rate limit exceeded — try again later");
        if (code === 401) throw new Error("Crypto API: Invalid API key");
        throw new Error(`Crypto API: HTTP ${code}`);
      }
      if (err.code === "ECONNABORTED") throw new Error(`Crypto API: Timed out after ${TIMEOUT}ms`);
      throw new Error(`Crypto API: ${err.message}`);
    }

    if (!Array.isArray(response.data)) throw new Error("Crypto API: Malformed response");

    return {
      coins: response.data.map(c => ({
        id:            c.id,
        symbol:        c.symbol?.toUpperCase(),
        name:          c.name,
        price:         c.current_price,
        change24h:     c.price_change_percentage_24h,
        marketCap:     c.market_cap,
        volume24h:     c.total_volume,
        imageUrl:      c.image,
      })),
    };
  });
};
