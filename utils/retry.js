export const withRetry = async (fn, retries = 2, baseDelay = 500) => {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try { return await fn(); }
    catch (err) {
      lastError = err;
      if (attempt < retries) {
        const delay = Math.round(baseDelay * Math.pow(2, attempt) * (0.8 + Math.random() * 0.4));
        console.warn(`⚠️ Retry ${attempt + 1}/${retries}: ${err.message} — waiting ${delay}ms`);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
  throw lastError;
};
