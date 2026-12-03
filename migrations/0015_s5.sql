CREATE TABLE votes (
  proposal_id TEXT NOT NULL REFERENCES proposals(id),
  founder_no INTEGER NOT NULL CHECK(founder_no BETWEEN 1 AND 5),
  vote INTEGER NOT NULL CHECK(vote IN (0,1)), at INTEGER NOT NULL,
  PRIMARY KEY(proposal_id,founder_no)
);
ALTER TABLE proposals ADD COLUMN touches_core INTEGER NOT NULL DEFAULT 0 CHECK(touches_core IN (0,1));
