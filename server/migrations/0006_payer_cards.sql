-- 0006: the seller may name the payer's cards on an invoice (16 digits, or first 6 + last 4 when masked; comma separated); a deposit
-- from one of them is matched to that invoice first.
ALTER TABLE pending_payments ADD COLUMN payer_cards TEXT;
ALTER TABLE bank_deposits ADD COLUMN match_method TEXT;
