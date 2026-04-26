import type Database from "better-sqlite3";

export function getAccounts(db: Database.Database) {
  return db
    .prepare(
      `SELECT id, name, account_type, "group", currency, is_default, is_active, is_archived
       FROM accounts
       WHERE is_active = 1 AND is_archived = 0
       ORDER BY name`
    )
    .all();
}

export function getHoldings(db: Database.Database, accountId?: string) {
  const latest = db
    .prepare(
      `SELECT MAX(snapshot_date) as latest_date FROM holdings_snapshots`
    )
    .get() as { latest_date: string } | undefined;

  if (!latest?.latest_date) return [];

  let query = `
    SELECT hs.account_id, a.name AS account_name, hs.snapshot_date, hs.currency,
           hs.positions, hs.cash_balances, hs.cost_basis, hs.net_contribution
    FROM holdings_snapshots hs
    JOIN accounts a ON a.id = hs.account_id
    WHERE hs.snapshot_date = ?`;
  const params: unknown[] = [latest.latest_date];

  if (accountId) {
    query += ` AND hs.account_id = ?`;
    params.push(accountId);
  }

  const rows = db.prepare(query).all(...params) as Array<{
    account_id: string;
    account_name: string;
    snapshot_date: string;
    currency: string;
    positions: string;
    cash_balances: string;
    cost_basis: string;
    net_contribution: string;
  }>;

  return rows.map((row) => ({
    ...row,
    positions: JSON.parse(row.positions),
    cash_balances: JSON.parse(row.cash_balances),
  }));
}

export function getActivities(
  db: Database.Database,
  options: {
    accountId?: string;
    assetId?: string;
    activityType?: string;
    limit?: number;
    startDate?: string;
    endDate?: string;
  } = {}
) {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (options.accountId) {
    conditions.push(`act.account_id = ?`);
    params.push(options.accountId);
  }
  if (options.assetId) {
    conditions.push(`act.asset_id = ?`);
    params.push(options.assetId);
  }
  if (options.activityType) {
    conditions.push(`act.activity_type = ?`);
    params.push(options.activityType.toUpperCase());
  }
  if (options.startDate) {
    conditions.push(`act.activity_date >= ?`);
    params.push(options.startDate);
  }
  if (options.endDate) {
    conditions.push(`act.activity_date <= ?`);
    params.push(options.endDate);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = options.limit || 100;

  return db
    .prepare(
      `SELECT act.id, act.account_id, acc.name AS account_name,
              act.asset_id, ast.display_code AS symbol, ast.name AS asset_name,
              act.activity_type, act.activity_date,
              act.quantity, act.unit_price, act.amount, act.fee, act.currency
       FROM activities act
       LEFT JOIN accounts acc ON acc.id = act.account_id
       LEFT JOIN assets ast ON ast.id = act.asset_id
       ${where}
       ORDER BY act.activity_date DESC
       LIMIT ?`
    )
    .all(...params, limit);
}

export function getAssets(db: Database.Database) {
  return db
    .prepare(
      `SELECT id, kind, name, display_code, quote_mode, quote_ccy,
              instrument_type, instrument_symbol, instrument_exchange_mic,
              instrument_key, is_active
       FROM assets
       WHERE is_active = 1
       ORDER BY display_code`
    )
    .all();
}

export function getPortfolioSummary(db: Database.Database) {
  const latest = db
    .prepare(
      `SELECT valuation_date, total_value, cost_basis, net_contribution,
              base_currency, investment_market_value, cash_balance
       FROM daily_account_valuation
       WHERE account_id = 'TOTAL'
       ORDER BY valuation_date DESC
       LIMIT 1`
    )
    .get() as Record<string, string> | undefined;

  const accounts = db
    .prepare(
      `SELECT dav.account_id, a.name AS account_name, a.account_type, a.currency,
              dav.total_value, dav.cost_basis, dav.investment_market_value, dav.cash_balance
       FROM daily_account_valuation dav
       JOIN accounts a ON a.id = dav.account_id
       WHERE dav.valuation_date = (
         SELECT MAX(valuation_date) FROM daily_account_valuation WHERE account_id = 'TOTAL'
       )
       AND dav.account_id != 'TOTAL'
       ORDER BY CAST(dav.total_value AS REAL) DESC`
    )
    .all();

  return { total: latest || null, accounts };
}

export function getPerformanceHistory(
  db: Database.Database,
  options: { accountId?: string; days?: number } = {}
) {
  const accountId = options.accountId || "TOTAL";
  const days = options.days || 30;

  return db
    .prepare(
      `SELECT valuation_date, total_value, cost_basis, net_contribution,
              investment_market_value, cash_balance, base_currency, fx_rate_to_base
       FROM daily_account_valuation
       WHERE account_id = ?
         AND valuation_date >= date('now', '-' || ? || ' days')
       ORDER BY valuation_date ASC`
    )
    .all(accountId, days);
}

export function getLatestQuotes(db: Database.Database, assetIds?: string[]) {
  if (assetIds && assetIds.length > 0) {
    const placeholders = assetIds.map(() => "?").join(",");
    return db
      .prepare(
        `SELECT q.asset_id, a.display_code AS symbol, a.name AS asset_name,
                q.day, q.close, q.currency, q.source
         FROM quotes q
         JOIN assets a ON a.id = q.asset_id
         WHERE q.asset_id IN (${placeholders})
           AND q.day = (SELECT MAX(q2.day) FROM quotes q2 WHERE q2.asset_id = q.asset_id)
         ORDER BY a.display_code`
      )
      .all(...assetIds);
  }

  return db
    .prepare(
      `SELECT q.asset_id, a.display_code AS symbol, a.name AS asset_name,
              q.day, q.close, q.currency, q.source
       FROM quotes q
       JOIN assets a ON a.id = q.asset_id
       WHERE q.day = (SELECT MAX(q2.day) FROM quotes q2 WHERE q2.asset_id = q.asset_id)
         AND a.is_active = 1
       ORDER BY a.display_code`
    )
    .all();
}

export function getGoals(db: Database.Database) {
  return db
    .prepare(
      `SELECT g.id, g.title, g.description, g.target_amount, g.is_achieved,
              json_group_array(
                json_object(
                  'account_id', ga.account_id,
                  'account_name', a.name,
                  'percent_allocation', ga.percent_allocation
                )
              ) AS allocations
       FROM goals g
       LEFT JOIN goals_allocation ga ON ga.goal_id = g.id
       LEFT JOIN accounts a ON a.id = ga.account_id
       GROUP BY g.id
       ORDER BY g.title`
    )
    .all()
    .map((row: any) => ({
      ...row,
      allocations: JSON.parse(row.allocations).filter(
        (a: any) => a.account_id !== null
      ),
    }));
}
