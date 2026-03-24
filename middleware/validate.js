const NEWS_CATEGORIES = ["business","entertainment","general","health","science","sports","technology"];

export const validateDataQuery = (req, res, next) => {
  const { city, country, category, limit, page } = req.query;

  if (city !== undefined) {
    const c = city.trim();
    if (c.length < 2 || c.length > 100)
      return res.status(400).json({ status:"error", message:"'city' must be 2–100 characters." });
    if (/^\d+$/.test(c))
      return res.status(400).json({ status:"error", message:"'city' cannot be purely numeric." });
  }
  if (country !== undefined && !/^[a-zA-Z]{2}$/.test(country))
    return res.status(400).json({ status:"error", message:"'country' must be a 2-letter ISO code (e.g. 'us')." });

  if (category !== undefined && category !== "" && !NEWS_CATEGORIES.includes(category.toLowerCase()))
    return res.status(400).json({ status:"error", message:`'category' must be one of: ${NEWS_CATEGORIES.join(", ")}.` });

  if (limit !== undefined) {
    const n = parseInt(limit, 10);
    if (isNaN(n) || n < 1 || n > 20)
      return res.status(400).json({ status:"error", message:"'limit' must be between 1 and 20." });
  }
  if (page !== undefined) {
    const n = parseInt(page, 10);
    if (isNaN(n) || n < 1)
      return res.status(400).json({ status:"error", message:"'page' must be ≥ 1." });
  }
  next();
};

export const validateSignup = (req, res, next) => {
  const { name, email, password } = req.body;
  if (!name || name.trim().length < 2)
    return res.status(400).json({ status:"error", message:"Name must be at least 2 characters." });
  if (!email || !/^\S+@\S+\.\S+$/.test(email))
    return res.status(400).json({ status:"error", message:"Valid email required." });
  if (!password || password.length < 6)
    return res.status(400).json({ status:"error", message:"Password must be at least 6 characters." });
  next();
};
