/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

const app = express();
const PORT = 3000;

// Set up JSON parsing with larger limit for images
app.use(express.json({ limit: "15mb" }));

// Initialize Gemini API
let ai: GoogleGenAI | null = null;
try {
  if (process.env.GEMINI_API_KEY) {
    ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
} catch (e) {
  console.warn("Could not initialize Gemini API", e);
}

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

const FALLBACK_PRICES: Record<string, { price: number; name: string }> = {
  "TATAMOTORS.NS": { price: 955.40, name: "Tata Motors Limited" },
  "RELIANCE.NS": { price: 2912.80, name: "Reliance Industries Limited" },
  "SBIN.NS": { price: 825.10, name: "State Bank of India" },
  "HDFCBANK.NS": { price: 1612.30, name: "HDFC Bank Limited" },
  "TCS.NS": { price: 3855.90, name: "Tata Consultancy Services Limited" },
  "INFY.NS": { price: 1475.25, name: "Infosys Limited" },
  "ITC.NS": { price: 432.15, name: "ITC Limited" },
  "ICICIBANK.NS": { price: 1120.50, name: "ICICI Bank Limited" },
  "BHARTIARTL.NS": { price: 1395.00, name: "Bharti Airtel Limited" },
  "AXISBANK.NS": { price: 1115.40, name: "Axis Bank Limited" },
  "TATASTEEL.NS": { price: 162.20, name: "Tata Steel Limited" },
  "LT.NS": { price: 3450.00, name: "Larsen & Toubro Limited" },
  "KOTAKBANK.NS": { price: 1715.00, name: "Kotak Mahindra Bank Limited" }
};

// Returns a live price simulation or yahoo finance live quote
app.get("/api/live-price", async (req, res) => {
  const tickerQuery = (req.query.ticker as string || "").trim().toUpperCase();
  if (!tickerQuery) {
    return res.status(400).json({ error: "Ticker parameter is required" });
  }

  // Find canonical symbol
  let symbol = COMMON_MAPPINGS[tickerQuery] || tickerQuery;
  
  // If symbolic ticker is passed without suffix, default to `.NS` if it looks like an Indian stock (no dot exists in it)
  if (!symbol.includes(".") && /^[A-Z&_-]+$/.test(symbol)) {
    symbol = `${symbol}.NS`;
  }

  try {
    // Attempt Yahoo Finance API request (no key required, returns real time rates)
    const encodedSymbol = encodeURIComponent(symbol);
    const yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodedSymbol}`;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const yahooRes = await fetch(yahooUrl, { 
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      }
    });
    
    clearTimeout(timeoutId);

    if (yahooRes.ok) {
      const data = (await yahooRes.json()) as any;
      const meta = data?.chart?.result?.[0]?.meta;
      if (meta && typeof meta.regularMarketPrice === "number") {
        const realPrice = meta.regularMarketPrice;
        const name = meta.shortName || meta.longName || symbol.split(".")[0];
        
        return res.json({
          ticker: symbol,
          price: realPrice,
          name: name,
          currency: meta.currency || "INR",
          source: "yahoo-finance"
        });
      }
    }
  } catch (err) {
    console.warn(`Yahoo fetch failed for ${symbol}, switching to offline simulated ticking model.`, err);
  }

  // Fallback engine: lookup in local mock or generate a realistic pseudorandom drift price based on ticker letters
  const normalizedKey = symbol.toUpperCase();
  const foundGroup = FALLBACK_PRICES[normalizedKey] || FALLBACK_PRICES[normalizedKey + ".NS"];
  
  let basePrice = 250; 
  let companyName = `${symbol.split(".")[0]} Enterprise`;

  if (foundGroup) {
    basePrice = foundGroup.price;
    companyName = foundGroup.name;
  } else {
    // Deterministic base price based on ticker character values
    let hashSum = 0;
    for (let charIdx = 0; charIdx < symbol.length; charIdx++) {
      hashSum += symbol.charCodeAt(charIdx);
    }
    basePrice = 10 + (hashSum % 1500) + (hashSum % 10) * 0.25;
  }

  // Introduce tiny real-time ticks (+/- 0.1% change based on minute-seconds) to simulate high-fidelity live activity
  const now = new Date();
  const minutesAngle = now.getMinutes() + now.getSeconds() / 60;
  const driftFactor = Math.sin(minutesAngle * 0.4) * 0.002; // maximum 0.2% drift up/down
  const finalPrice = Math.round(basePrice * (1 + driftFactor) * 100) / 100;

  return res.json({
    ticker: symbol,
    price: finalPrice,
    name: companyName,
    currency: "INR",
    source: "live-simulator"
  });
});

app.post("/api/parse-portfolio-screenshot", async (req, res) => {
  if (!ai) {
    return res.status(500).json({ error: "Gemini API key is not configured." });
  }

  try {
    const { base64Data, mimeType } = req.body;
    if (!base64Data || !mimeType) {
      return res.status(400).json({ error: "Missing image data" });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType: mimeType,
            },
          },
          {
            text: "Extract ALL stock holdings from this screenshot. For each holding, extract the ticker symbol, company name (if visible), quantity of shares, current average purchase price, and current market price. Ignore empty ones. Return an array under the 'holdings' property.",
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            holdings: {
              type: Type.ARRAY,
              description: "Array of stock holdings extracted from the screenshot",
              items: {
                type: Type.OBJECT,
                properties: {
                  ticker: {
                    type: Type.STRING,
                    description: "The stock ticker symbol",
                  },
                  name: {
                    type: Type.STRING,
                    description: "The company name (optional)",
                  },
                  quantity: {
                    type: Type.NUMBER,
                    description: "The number of shares currently held",
                  },
                  averagePrice: {
                    type: Type.NUMBER,
                    description: "The average cost price of the shares",
                  },
                  marketPrice: {
                    type: Type.NUMBER,
                    description: "The current market price (LTP) of the stock if available",
                  },
                },
                required: ["ticker", "quantity", "averagePrice"],
              },
            },
          },
          required: ["holdings"],
        },
      },
    });

    const text = response.text?.trim() || "{\"holdings\":[]}";
    const data = JSON.parse(text);
    return res.json(data);
  } catch (error) {
    console.error("Error parsing portfolio screenshot:", error);
    return res.status(500).json({ error: "Failed to parse portfolio screenshot" });
  }
});

// Start server initialization with build environment configuration
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Express API Server] Running on http://localhost:${PORT}`);
  });
}

startServer();
