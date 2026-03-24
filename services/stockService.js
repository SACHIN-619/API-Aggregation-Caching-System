import axios from "axios";
import { withRetry } from "../utils/retry.js";

// Alpha Vantage — free tier at https://www.alphavantage.co/support/#api-key
const BASE_URL = "https://www.alphavantage.co/query";
const TIMEOUT  = parseInt(process.env.API_TIMEOUT, 10) || 8000;

// Default symbols shown when no override is given
const DEFAULT_SYMBOLS = ["AAPL", "GOOGL", "MSFT", "AMZN", "TSLA"];

export const STOCK_FALLBACK = {
  fallback: true,
  note: "Stock data requires a free Alpha Vantage API key (STOCK_API_KEY in .env). Get one at alphavantage.co",
  stocks: [],
};

/**
 * fetchStocks
 * Fetches latest quote for the given symbols.
 * Alpha Vantage free tier: 25 requests/day, 5/min.
 *
 * @param {string[]} symbols - array of ticker symbols e.g. ["AAPL","MSFT"]
 */
export const fetchStocks = async (symbols = DEFAULT_SYMBOLS) => {
  const apiKey = process.env.STOCK_API_KEY;

  // Graceful degradation: if no key, return a helpful fallback (not an error)
  if (!apiKey) {
    return {
      ...STOCK_FALLBACK,
      message: "STOCK_API_KEY not configured. Add a free key from alphavantage.co to .env",
    };
  }

  const topSymbols = symbols.slice(0, 5);  // limit: free tier rate limits

  const results = await Promise.allSettled(
    topSymbols.map(symbol =>
      withRetry(async () => {
        let res;
        try {
          res = await axios.get(BASE_URL, {
            params: { function: "GLOBAL_QUOTE", symbol, apikey: apiKey },
            timeout: TIMEOUT,
          });
        } catch (err) {
          if (err.code === "ECONNABORTED") throw new Error(`Stock API: Timed out for ${symbol}`);
          throw new Error(`Stock API: ${err.message}`);
        }

        const quote = res.data?.["Global Quote"];
        if (!quote || !quote["05. price"]) {
          // Alpha Vantage returns empty object on bad symbol — skip gracefully
          return null;
        }

        return {
          symbol:        quote["01. symbol"],
          price:         parseFloat(quote["05. price"]),
          change:        parseFloat(quote["09. change"]),
          changePercent: quote["10. change percent"],
          volume:        parseInt(quote["06. volume"], 10),
          latestDay:     quote["07. latest trading day"],
        };
      }, 1, 300)  // only 1 retry for stocks — rate limit is tight
    )
  );

  const stocks = results
    .filter(r => r.status === "fulfilled" && r.value !== null)
    .map(r => r.value);

  return { stocks };
};
