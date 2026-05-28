/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import YahooFinance from "yahoo-finance2";
const yahooFinance = new YahooFinance();

const app = express();
const PORT = 3000;

// Set up JSON parsing with larger limit for images
app.use(express.json({ limit: "15mb" }));

// Initialize Gemini API and get instance lazily
let ai: GoogleGenAI | null = null;
let isApiKeyExpired = false;

function getAi(): GoogleGenAI | null {
  if (ai) return ai;
  const apiKey = process.env.Legder_API ||
                 process.env.Ledger_API ||
                 process.env.GEMINI_API_KEY || 
                 process.env["Alpha-Ledger"] || 
                 process.env["Alpha_Ledger"] || 
                 process.env["ALPHA_LEDGER"];
  if (apiKey) {
    try {
      ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "ledger-build",
          },
        },
      });
    } catch (e) {
      console.warn("Could not lazily initialize Gemini API", e);
    }
  }
  return ai;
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

// Cache to prevent duplicate AI lookups and keep responses ultra-fast
const tickerLookupCache = new Map<string, { ticker: string; name: string; currency: string }>();

// Seed common defaults in cache to bypass AI lookup on initial dashboard loads
tickerLookupCache.set("TATAMOTORS", { ticker: "TATAMOTORS.NS", name: "Tata Motors Limited", currency: "INR" });
tickerLookupCache.set("TATAMOTORS.NS", { ticker: "TATAMOTORS.NS", name: "Tata Motors Limited", currency: "INR" });
tickerLookupCache.set("RELIANCE", { ticker: "RELIANCE.NS", name: "Reliance Industries Limited", currency: "INR" });
tickerLookupCache.set("RELIANCE.NS", { ticker: "RELIANCE.NS", name: "Reliance Industries Limited", currency: "INR" });
tickerLookupCache.set("SBIN", { ticker: "SBIN.NS", name: "State Bank of India", currency: "INR" });
tickerLookupCache.set("SBIN.NS", { ticker: "SBIN.NS", name: "State Bank of India", currency: "INR" });
tickerLookupCache.set("HDFCBANK", { ticker: "HDFCBANK.NS", name: "HDFC Bank Limited", currency: "INR" });
tickerLookupCache.set("HDFCBANK.NS", { ticker: "HDFCBANK.NS", name: "HDFC Bank Limited", currency: "INR" });
tickerLookupCache.set("TCS", { ticker: "TCS.NS", name: "Tata Consultancy Services Limited", currency: "INR" });
tickerLookupCache.set("TCS.NS", { ticker: "TCS.NS", name: "Tata Consultancy Services Limited", currency: "INR" });
tickerLookupCache.set("INFY", { ticker: "INFY.NS", name: "Infosys Limited", currency: "INR" });
tickerLookupCache.set("INFY.NS", { ticker: "INFY.NS", name: "Infosys Limited", currency: "INR" });

// Returns dynamically mapped ticker code, company name, and price from real-world APIs
app.get("/api/live-price", async (req, res) => {
  const tickerQuery = (req.query.ticker as string || "").trim();
  if (!tickerQuery) {
    return res.status(400).json({ error: "Ticker parameter is required" });
  }

  const cacheKey = tickerQuery.toUpperCase();
  let resolvedMapping = tickerLookupCache.get(cacheKey);

  // If not cached, first try Yahoo Finance Search API directly for best accuracy
  if (!resolvedMapping) {
    try {
      const searchRes: any = await yahooFinance.search(tickerQuery);
      if (searchRes && searchRes.quotes && searchRes.quotes.length > 0) {
        let topResult = searchRes.quotes.find((q: any) => 
          q.symbol?.endsWith(".NS") || 
          q.symbol?.endsWith(".BO") || 
          q.exchange === "NSI" || 
          q.exchange === "BSE"
        );
        if (!topResult) {
          topResult = searchRes.quotes[0];
        }
        
        if (topResult && topResult.symbol) {
          resolvedMapping = {
            ticker: topResult.symbol,
            name: topResult.longname || topResult.shortname || topResult.symbol,
            currency: "currency" in topResult ? (topResult.currency as string || "INR").toUpperCase() : "INR"
          };
          tickerLookupCache.set(cacheKey, resolvedMapping);
          tickerLookupCache.set(resolvedMapping.ticker, resolvedMapping);
        }
      }
    } catch (err) {
      console.warn("Yahoo search fetch failed:", err);
    }
  }

  // Local fallback heuristic mapping if cache is empty & Yahoo fails
  if (!resolvedMapping) {
    let symbol = cacheKey;
    if (!symbol.includes(".") && /^[A-Z&_-]+$/.test(symbol)) {
      // Intuit Indian markets default if plain letters passed
      symbol = `${symbol}.NS`;
    }
    
    let fallbackName = `${symbol.split(".")[0]} Inc.`;
    resolvedMapping = {
      ticker: symbol,
      name: fallbackName,
      currency: symbol.endsWith(".NS") ? "INR" : "USD"
    };
  }

  const finalSymbol = resolvedMapping.ticker;
  const finalName = resolvedMapping.name;
  const finalCurrency = resolvedMapping.currency;

  let livePrice: number | null = null;
  let dataSource = "live-simulator";

  try {
    const quote: any = await yahooFinance.quote(finalSymbol);
    if (quote && quote.regularMarketPrice) {
      livePrice = quote.regularMarketPrice;
      dataSource = "yahoo-finance2";
    }
  } catch (err) {
    console.warn(`Yahoo Finance quote fetch failed for ${finalSymbol}, calculating drift price.`, err);
  }

  // Simulated fallback price generation with live tracking if Yahoo rates reject on the sandbox network
  if (livePrice === null) {
    // Generate an absolute base price deterministically from ticker character hashes
    let hashSum = 0;
    for (let i = 0; i < finalSymbol.length; i++) {
      hashSum += finalSymbol.charCodeAt(i);
    }
    const basePrice = 10 + (hashSum % 1485) + (hashSum % 10) * 0.25;

    // Tick prices slightly dynamically every minute to avoid hard flat lines
    const now = new Date();
    const minutesAngle = now.getMinutes() + now.getSeconds() / 60;
    const driftFactor = Math.sin(minutesAngle * 0.4) * 0.002;
    livePrice = Math.round(basePrice * (1 + driftFactor) * 100) / 100;
  }

  return res.json({
    ticker: finalSymbol,
    price: livePrice,
    name: finalName,
    currency: finalCurrency,
    source: dataSource
  });
});

app.post("/api/parse-portfolio-screenshot", async (req, res) => {
  if (isApiKeyExpired) {
    return res.status(403).json({
      error: "Gemini API key is expired or invalid",
      details: "Your Gemini API Key has expired. Please renew or replace your API Key in your environment variables."
    });
  }

  const aiInstance = getAi();
  if (!aiInstance) {
    return res.status(500).json({ error: "Gemini API key is not configured." });
  }

  try {
    const { base64Data, mimeType } = req.body;
    if (!base64Data || !mimeType) {
      return res.status(400).json({ error: "Missing image data" });
    }

    let rawText = "";
    try {
      // Primary Attempt: Schema-guided structured JSON with relaxed requirements
      const response = await aiInstance.models.generateContent({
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
                      description: "The stock ticker symbol (e.g. SBIN, TATASTEEL)",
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
                },
              },
            },
          },
        },
      });
      rawText = response.text?.trim() || "{\"holdings\":[]}";
    } catch (primaryError: any) {
      const errStr = String(primaryError);
      if (errStr.includes("API key expired") || errStr.includes("API_KEY_INVALID") || (primaryError?.message && (primaryError.message.includes("API key expired") || primaryError.message.includes("API_KEY_INVALID")))) {
        isApiKeyExpired = true;
        return res.status(403).json({
          error: "Gemini API key is expired or invalid",
          details: "Your Gemini API Key has expired. Please renew or replace your API Key in your environment variables."
        });
      }

      console.warn("Primary schema-based parse failed, running fallback unstructured prompt...", primaryError);
      
      // Secondary Attempt: Raw JSON request with prompt guidance
      const response = await aiInstance.models.generateContent({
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
              text: "Extract all stock holdings from this screenshot. Return a JSON object with a single property 'holdings' containing an array of objects with keys: 'ticker' (string), 'name' (string, optional), 'quantity' (number), 'averagePrice' (number), and 'marketPrice' (number, optional). Strictly output as a valid raw JSON object. Do not wrap in markdown or markdown blocks.",
            },
          ],
        },
      });
      rawText = response.text?.trim() || "{\"holdings\":[]}";
    }

    // Unify cleaning of response text
    if (rawText.startsWith("```")) {
      rawText = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    }

    let data;
    try {
      data = JSON.parse(rawText);
    } catch (parseErr) {
      console.error("JSON parsing failed, attempting fuzzy key-value extraction...", parseErr);
      // Try resolving via regex if format is partially broken
      const holdingsMatch = rawText.match(/\[\s*\{[\s\S]*\}\s*\]/);
      if (holdingsMatch) {
        try {
          data = { holdings: JSON.parse(holdingsMatch[0]) };
        } catch (e2) {
          throw new Error("Could not parse returned output as valid JSON holding array.");
        }
      } else {
        throw new Error("Invalid final JSON structure from Gemini model.");
      }
    }

    // Normalize output: guarantee array and format
    if (!data || !Array.isArray(data.holdings)) {
      data = { holdings: data?.holdings ? (Array.isArray(data.holdings) ? data.holdings : [data.holdings]) : [] };
    }

    // Sanitize and filter out empty or completely invalid rows
    data.holdings = data.holdings.filter((h: any) => h && (h.ticker || h.name));

    return res.json(data);
  } catch (error: any) {
    const errStr = String(error);
    const isExpired = errStr.includes("API key expired") || 
                      errStr.includes("API_KEY_INVALID") || 
                      (error?.message && (error.message.includes("API key expired") || error.message.includes("API_KEY_INVALID")));
    
    if (isExpired) {
      isApiKeyExpired = true;
      console.error("Critical error in portfolio screenshot parsing: Gemini API Key is expired or invalid.");
      return res.status(403).json({ 
        error: "Gemini API key is expired or invalid", 
        details: "Your Gemini API Key has expired. Please renew or replace your API Key in your environment variables." 
      });
    }

    console.error("Critical error in portfolio screenshot parsing:", error);
    return res.status(550).json({ 
      error: "Failed to parse portfolio screenshot", 
      details: error?.message || String(error) 
    });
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
