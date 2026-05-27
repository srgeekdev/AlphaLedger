import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GoogleGenAI, Type } from "@google/genai";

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

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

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
    return res.status(200).json(data);
  } catch (error: any) {
    console.error("Error parsing portfolio screenshot in serverless handler:", error);
    return res.status(500).json({ error: "Failed to parse portfolio screenshot", message: error.message });
  }
}
