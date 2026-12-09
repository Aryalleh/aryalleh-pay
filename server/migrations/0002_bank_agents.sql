-- 0002: bank agents (Blu deposits) — see docs/API.md §bank agent

-- Bank agents: a phone that reads a bank account (Blu) and posts its incoming deposits here.
CREATE TABLE IF NOT EXISTS card_agents (
    card_id    INTEGER PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT DEFAULT (datetime('now')),
    seen_at    TEXT
);

-- Deposits a bank agent read from a card's account. ext_id is the bank's own id (one row per deposit).
CREATE TABLE IF NOT EXISTS bank_deposits (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id            INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    ext_id             TEXT NOT NULL,
    amount_rials       INTEGER NOT NULL,
    paid_at            TEXT,
    sender_card        TEXT,
    sender_name        TEXT,
    tracking_no        TEXT,
    description        TEXT,
    matched_payment_id INTEGER REFERENCES pending_payments(id),
    forward_status     TEXT DEFAULT 'none',
    forward_response   TEXT,
    received_at        TEXT DEFAULT (datetime('now')),
    UNIQUE(card_id, ext_id)
);
