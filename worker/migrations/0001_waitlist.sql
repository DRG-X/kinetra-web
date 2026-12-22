-- Only confirmed rows are eligible for mailing.
CREATE TABLE pending (
  email TEXT NOT NULL,
  list TEXT NOT NULL CHECK (list IN ('kinex','pro','roslens-updates')),
  timestamp INTEGER NOT NULL,
  consent_version TEXT NOT NULL,
  PRIMARY KEY (email, list)
) WITHOUT ROWID;

CREATE INDEX pending_expiry ON pending(timestamp);

CREATE TABLE subscribers (
  email TEXT NOT NULL,
  list TEXT NOT NULL CHECK (list IN ('kinex','pro','roslens-updates')),
  timestamp INTEGER NOT NULL,
  consent_version TEXT NOT NULL,
  PRIMARY KEY (email, list)
) WITHOUT ROWID;
