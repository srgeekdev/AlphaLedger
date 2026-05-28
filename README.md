# Alpha Ledger

A sophisticated investment calculator and portfolio sandbox application. 
Manage multiple stock positions, calculate average prices, determine target averages, and track dynamic paper-trading variations.

## Features

- **Portfolio Sandbox**: Add, update, and sort mock holdings. Track total investments against current portfolio distributions visually.
- **Advanced Target Calculation**: Calculate real-time profit and loss against specific position entry prices, average quantities, and specific ROI targets.
- **Backup & Restore**: Easily backup holdings to CSV files or import them, preserving schema constraints.
- **Dynamic Charting**: Automatically track distribution of investments with dynamic visual charts.

## Prerequisites

- Node.js environment
- **Gemini AI API Key:** Export an API key into your local `.env` environment variables `GEMINI_API_KEY` or `Ledger_API` to unlock AI Screenshot Parsing capabilities.

## Setup Instructions

1. Clone or download the source code
2. Run `npm install` within the project root
3. Create a `.env` file based on `.env.example`
4. Use `npm run dev` to start locally, which serves using `vite` connected to a local backend API
5. Run `npm run build` followed by `npm start` to test the production bundle of the whole application.
