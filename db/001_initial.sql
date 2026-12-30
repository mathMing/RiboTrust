-- Workspace IDs are hashes of opaque, browser-held session tokens.
CREATE TABLE workspaces (
 id TEXT PRIMARY KEY,
 created_at INTEGER NOT NULL
) STRICT;

-- Only the bundled records have a NULL owner. Raw files stay out of catalog queries.
CREATE TABLE structures (
 key TEXT PRIMARY KEY,
 owner TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
 display_id TEXT NOT NULL,
 title TEXT NOT NULL,
 method TEXT NOT NULL,
 resolution REAL,
 chains TEXT NOT NULL CHECK (json_valid(chains)),
 residues INTEGER NOT NULL CHECK (residues > 0),
 atoms INTEGER NOT NULL CHECK (atoms > 0),
 added_at INTEGER,
 CHECK ((owner IS NULL) = (added_at IS NULL))
) STRICT;
CREATE INDEX structures_owner ON structures(owner, added_at DESC);
CREATE TABLE structure_files (
 structure_key TEXT PRIMARY KEY REFERENCES structures(key) ON DELETE CASCADE,
 content BLOB NOT NULL CHECK(length(content) BETWEEN 1 AND 20971520)
) STRICT;
CREATE TABLE favorites (
 owner TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 structure_key TEXT NOT NULL REFERENCES structures(key) ON DELETE CASCADE,
 PRIMARY KEY (owner, structure_key)
) STRICT;
CREATE TABLE recent (
 sequence INTEGER PRIMARY KEY AUTOINCREMENT,
 owner TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 structure_key TEXT NOT NULL REFERENCES structures(key) ON DELETE CASCADE,
 viewed_at INTEGER NOT NULL,
 UNIQUE(owner, structure_key)
) STRICT;
CREATE INDEX recent_owner ON recent(owner, sequence DESC);

-- All assessments in this version are static demo fixtures.
CREATE TABLE assessments (
 structure_key TEXT PRIMARY KEY REFERENCES structures(key),
 payload TEXT NOT NULL CHECK(json_valid(payload) AND json_extract(payload, '$.mock') IS 1)
) STRICT;
CREATE TABLE reviews (
 owner TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 structure_key TEXT NOT NULL REFERENCES assessments(structure_key),
 site_key TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('pending','confirmed','dismissed')),
 note TEXT NOT NULL CHECK(length(note) <= 500),
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(owner, structure_key, site_key)
) STRICT;
CREATE TABLE reports (
 id TEXT PRIMARY KEY,
 owner TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 structure_key TEXT NOT NULL REFERENCES assessments(structure_key),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 80),
 author TEXT NOT NULL CHECK(length(author) <= 48),
 sections TEXT NOT NULL CHECK(json_valid(sections)),
 created_at INTEGER NOT NULL,
 assessment_snapshot TEXT NOT NULL CHECK(json_valid(assessment_snapshot) AND json_extract(assessment_snapshot,'$.mock') IS 1),
 reviews_snapshot TEXT NOT NULL CHECK(json_valid(reviews_snapshot))
) STRICT;
CREATE INDEX reports_history ON reports(owner, structure_key, created_at DESC);
