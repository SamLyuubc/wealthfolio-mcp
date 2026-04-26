# wealthfolio-mcp

MCP server for [Wealthfolio](https://github.com/afadil/wealthfolio) — expose your local portfolio data to AI agents via the [Model Context Protocol](https://modelcontextprotocol.io).

Wealthfolio stores all data locally in SQLite. This server reads that database (read-only) and exposes it as MCP tools that any compatible client can use — Claude Code, Claude Desktop, or custom agents.

## Tools

| Tool | Description |
|------|-------------|
| `get_accounts` | List all active accounts |
| `get_portfolio_summary` | Total portfolio value, cost basis, per-account breakdown |
| `get_holdings` | Current positions and cash balances (optionally per account) |
| `get_activities` | Transaction history with filtering (type, date range, account, asset) |
| `get_assets` | All tracked assets (stocks, ETFs, crypto, etc.) |
| `get_performance_history` | Daily valuation history over a time period |
| `get_quotes` | Latest price quotes for assets |
| `get_goals` | Financial goals and account allocations |

## Setup

### Install

```bash
git clone https://github.com/SamLyu/wealthfolio-mcp.git
cd wealthfolio-mcp
npm install
npm run build
```

### Configure for Claude Code

Add to your Claude Code MCP settings (`~/.claude/settings.json`):

```json
{
  "mcpServers": {
    "wealthfolio": {
      "command": "node",
      "args": ["/path/to/wealthfolio-mcp/dist/index.js"]
    }
  }
}
```

### Configure for Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "wealthfolio": {
      "command": "node",
      "args": ["/path/to/wealthfolio-mcp/dist/index.js"]
    }
  }
}
```

### Custom database path

By default the server finds the Wealthfolio database at:

- **macOS**: `~/Library/Application Support/com.teymz.wealthfolio/app.db`
- **Linux**: `~/.local/share/com.teymz.wealthfolio/app.db`
- **Windows**: `%APPDATA%/com.teymz.wealthfolio/app.db`

Override with the `WEALTHFOLIO_DB_PATH` environment variable:

```json
{
  "mcpServers": {
    "wealthfolio": {
      "command": "node",
      "args": ["/path/to/wealthfolio-mcp/dist/index.js"],
      "env": {
        "WEALTHFOLIO_DB_PATH": "/custom/path/to/app.db"
      }
    }
  }
}
```

## Example queries

Once connected, you can ask your AI agent things like:

- "What's my total portfolio value?"
- "Show me my TFSA holdings"
- "What dividends have I received this year?"
- "How has my portfolio performed over the last 90 days?"
- "What's my asset allocation across all accounts?"

## How it works

The server opens the Wealthfolio SQLite database in **read-only** mode. It cannot modify your data. All queries go directly against the local database — no network calls, no API keys, no cloud dependencies.

## Requirements

- Node.js 18+
- Wealthfolio desktop app (with data)

## License

MIT
