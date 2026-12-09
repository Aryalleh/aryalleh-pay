-- 0006: the seller may name the payer's cards on an invoice (first 6 + last 4 digits, comma separated); a bank deposit
-- from one of them is matched to that invoice first. Banks often show the sender's card masked, so only those 10 digits.
ALTER TABLE pending_payments ADD COLUMN payer_cards TEXT;
ALTER TABLE bank_deposits ADD COLUMN match_method TEXT;
