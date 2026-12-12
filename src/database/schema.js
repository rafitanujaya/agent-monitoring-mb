export const DATABASE_SCHEMA_VERSION = 1;

export const DATABASE_SCHEMA = `
  CREATE TABLE IF NOT EXISTS resource_metrics (
    id INTEGER PRIMARY KEY,

    collected_at INTEGER NOT NULL,
    collection_duration_ms REAL NOT NULL,

    cpu_usage_percent REAL,
    cpu_cores INTEGER NOT NULL,
    load_average_1m REAL NOT NULL,

    memory_total_bytes INTEGER NOT NULL,
    memory_used_bytes INTEGER NOT NULL,
    memory_available_bytes INTEGER NOT NULL,
    memory_usage_percent REAL NOT NULL,

    swap_total_bytes INTEGER NOT NULL,
    swap_used_bytes INTEGER NOT NULL,
    swap_usage_percent REAL NOT NULL,

    disk_total_bytes INTEGER NOT NULL,
    disk_used_bytes INTEGER NOT NULL,
    disk_available_bytes INTEGER NOT NULL,
    disk_usage_percent REAL NOT NULL,

    network_rx_bytes_per_second REAL,
    network_tx_bytes_per_second REAL,

    uptime_seconds INTEGER NOT NULL,

    service_status TEXT NOT NULL,

    agent_memory_rss_bytes INTEGER NOT NULL,

    snapshot_json TEXT NOT NULL
      CHECK (json_valid(snapshot_json)),

    CHECK (collected_at > 0),

    CHECK (
      cpu_usage_percent IS NULL
      OR cpu_usage_percent BETWEEN 0 AND 100
    ),

    CHECK (memory_usage_percent BETWEEN 0 AND 100),
    CHECK (swap_usage_percent BETWEEN 0 AND 100),
    CHECK (disk_usage_percent BETWEEN 0 AND 100)
  ) STRICT;

  CREATE UNIQUE INDEX IF NOT EXISTS idx_resource_metrics_collected_at
    ON resource_metrics (collected_at);
`;
