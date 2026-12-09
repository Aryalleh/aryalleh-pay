-- 0004: bank logins set by a service (e.g. a Hamyar university in its own panel) for the server bank agent.
-- The password is encrypted with the BANK_LOGIN_KEY secret (AES-GCM); the agent fetches the list with AGENT_SERVER_TOKEN.
CREATE TABLE IF NOT EXISTS bank_logins (
    card_id      INTEGER PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
    service_id   INTEGER REFERENCES services(id) ON DELETE CASCADE,
    bank         TEXT NOT NULL DEFAULT 'blu',
    username     TEXT NOT NULL,
    password_enc TEXT NOT NULL,
    updated_at   TEXT DEFAULT (datetime('now'))
);
