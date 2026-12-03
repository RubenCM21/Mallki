ALTER TABLE accounts ADD COLUMN founder_no INTEGER CHECK(founder_no BETWEEN 1 AND 5);
CREATE UNIQUE INDEX accounts_founder ON accounts(founder_no) WHERE founder_no IS NOT NULL;
