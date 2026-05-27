import type { VercelRequest, VercelResponse } from "@vercel/node";

const COMMON_MAPPINGS: Record<string, string> = {
  "TATA MOTORS": "TMPV.NS",
  "TATAMOTORS": "TMPV.NS",
  "RELIANCE": "RELIANCE.NS",
  "SBI": "SBIN.NS",
  "SBIN": "SBIN.NS",
  "HDFC": "HDFCBANK.NS",
  "HDFCBANK": "HDFCBANK.NS",
  "TCS": "TCS.NS",
  "INFOSYS": "INFY.NS",
  "INFY": "INFY.NS",
  "ITC": "ITC.NS",
  "WIPRO": "WIPRO.NS",
  "ICICI": "ICICIBANK.NS",
  "ICICIBANK": "ICICIBANK.NS",
  "BHARTI": "BHARTIARTL.NS",
  "AIRTEL": "BHARTIARTL.NS",
  "AXIS": "AXISBANK.NS",
  "AXISBANK": "AXISBANK.NS",
  "TATASTEEL": "TATASTEEL.NS",
  "L&T": "LT.NS",
  "LT": "LT.NS",
  "KOTAK": "KOTAKBANK.NS",
  "KOTAKBANK": "KOTAKBANK.NS"
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Allow CORS
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS,PATCH,DELETE,POST,PUT");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
  );

  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }

  let ticker = (req.query.symbol || req.query.ticker || req.body?.symbol || req.body?.ticker) as string || "";
  ticker = ticker.trim().toUpperCase();

  if (!ticker) {
    return res.status(400).json({ error: "Symbol or ticker parameter is required" });
  }

  // Find canonical symbol
  let symbol = COMMON_MAPPINGS[ticker] || ticker;
  
  // If symbolic ticker is passed without suffix, default to `.NS` if it looks like an Indian stock (no dot exists in it)
  if (!symbol.includes(".") && /^[A-Z&_-]+$/.test(symbol)) {
    symbol = `${symbol}.NS`;
  }

  try {
    const encodedSymbol = encodeURIComponent(symbol);
    const yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodedSymbol}`;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const yahooRes = await fetch(yahooUrl, { 
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      }
    });
    
    clearTimeout(timeoutId);

    if (!yahooRes.ok) {
      throw new Error(`Yahoo Finance responded with status ${yahooRes.status}`);
    }

    const data = (await yahooRes.json()) as any;
    const meta = data?.chart?.result?.[0]?.meta;

    if (!meta || typeof meta.regularMarketPrice !== "number") {
      throw new Error(`Could not find market price for symbol: ${symbol}`);
    }

    const livePrice = meta.regularMarketPrice;
    const previousClose = meta.previousClose || meta.chartPreviousClose || livePrice;
    const dayChange = livePrice - previousClose;
    const dayChangePercent = previousClose !== 0 ? (dayChange / previousClose) * 100 : 0;
    const name = meta.shortName || meta.longName || symbol.split(".")[0];
    const lastUpdated = meta.regularMarketTime 
      ? new Date(meta.regularMarketTime * 1000).toISOString() 
      : new Date().toISOString();

    return res.status(200).json({
      ticker: symbol,
      symbol: symbol,
      livePrice: livePrice,
      price: livePrice, // fallback to ensure compatibility with existing components
      previousClose: previousClose,
      dayChange: Number(dayChange.toFixed(2)),
      dayChangePercent: Number(dayChangePercent.toFixed(2)),
      lastUpdated: lastUpdated,
      name: name, // fallback to ensure compatibility
      currency: meta.currency || "INR",
      source: "yahoo-finance"
    });

  } catch (err: any) {
    console.error(`Error resolving live ticker price for ${symbol}:`, err);
    return res.status(502).json({
      error: "Failed to fetch live stock price data",
      message: err.message || "An external error occurred.",
      ticker: symbol
    });
  }
}
