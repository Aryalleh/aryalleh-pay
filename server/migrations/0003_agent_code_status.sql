-- 0003: the server bank agent asks the panel for the bank's SMS code and reports its status.
ALTER TABLE card_agents ADD COLUMN status TEXT;
ALTER TABLE card_agents ADD COLUMN code_wanted_at TEXT;
ALTER TABLE card_agents ADD COLUMN code TEXT;
