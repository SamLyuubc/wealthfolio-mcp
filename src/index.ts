#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { openDatabase } from "./db.js";
import {
  getAccounts,
  getActivities,
  getAssets,
  getGoals,
  getHoldings,
  getLatestQuotes,
  getPerformanceHistory,
  getPortfolioSummary,
} from "./queries.js";

const db = openDatabase(process.env.WEALTHFOLIO_DB_PATH);

const server = new McpServer({
  name: "wealthfolio-mcp",
  version: "0.1.0",
});

server.tool("get_accounts", "List all active Wealthfolio accounts", {}, () => {
  const accounts = getAccounts(db);
  return { content: [{ type: "text", text: JSON.stringify(accounts, null, 2) }] };
});

server.tool(
  "get_portfolio_summary",
  "Get current portfolio summary: total value, cost basis, and per-account breakdown",
  {},
  () => {
    const summary = getPortfolioSummary(db);
    return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
  }
);

server.tool(
  "get_holdings",
  "Get current holdings (positions and cash) for all accounts or a specific account",
  { account_id: z.string().optional().describe("Filter by account ID") },
  ({ account_id }) => {
    const holdings = getHoldings(db, account_id);
    return { content: [{ type: "text", text: JSON.stringify(holdings, null, 2) }] };
  }
);

server.tool(
  "get_activities",
  "Get transaction history (buys, sells, dividends, deposits, etc.)",
  {
    account_id: z.string().optional().describe("Filter by account ID"),
    asset_id: z.string().optional().describe("Filter by asset ID"),
    activity_type: z
      .string()
      .optional()
      .describe(
        "Filter by type: BUY, SELL, DIVIDEND, INTEREST, DEPOSIT, WITHDRAWAL, TRANSFER_IN, TRANSFER_OUT, FEE, TAX, SPLIT"
      ),
    start_date: z.string().optional().describe("Start date (YYYY-MM-DD)"),
    end_date: z.string().optional().describe("End date (YYYY-MM-DD)"),
    limit: z.number().optional().describe("Max results (default 100)"),
  },
  ({ account_id, asset_id, activity_type, start_date, end_date, limit }) => {
    const activities = getActivities(db, {
      accountId: account_id,
      assetId: asset_id,
      activityType: activity_type,
      startDate: start_date,
      endDate: end_date,
      limit,
    });
    return { content: [{ type: "text", text: JSON.stringify(activities, null, 2) }] };
  }
);

server.tool("get_assets", "List all active assets (stocks, ETFs, crypto, etc.)", {}, () => {
  const assets = getAssets(db);
  return { content: [{ type: "text", text: JSON.stringify(assets, null, 2) }] };
});

server.tool(
  "get_performance_history",
  "Get daily portfolio valuation history over a time period",
  {
    account_id: z.string().optional().describe("Account ID (default: TOTAL for whole portfolio)"),
    days: z.number().optional().describe("Number of days to look back (default: 30)"),
  },
  ({ account_id, days }) => {
    const history = getPerformanceHistory(db, {
      accountId: account_id,
      days,
    });
    return { content: [{ type: "text", text: JSON.stringify(history, null, 2) }] };
  }
);

server.tool(
  "get_quotes",
  "Get latest price quotes for assets",
  {
    asset_ids: z
      .array(z.string())
      .optional()
      .describe("Specific asset IDs (omit for all active assets)"),
  },
  ({ asset_ids }) => {
    const quotes = getLatestQuotes(db, asset_ids);
    return { content: [{ type: "text", text: JSON.stringify(quotes, null, 2) }] };
  }
);

server.tool("get_goals", "Get financial goals and their account allocations", {}, () => {
  const goals = getGoals(db);
  return { content: [{ type: "text", text: JSON.stringify(goals, null, 2) }] };
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
