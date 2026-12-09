-- 0005: the server agent reads a bank account every few hours, and at once after the bank's money SMS for that card
-- reaches /api/sms/receive (sms_wake = 1: the card owner's phone forwards its SMS here). read_at = the last good read.
ALTER TABLE card_agents ADD COLUMN sms_wake INTEGER NOT NULL DEFAULT 0;
ALTER TABLE card_agents ADD COLUMN read_at TEXT;
