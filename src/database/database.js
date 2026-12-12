import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { DATABASE_SCHEMA, DATABASE_SCHEMA_VERSION } from './schema.js';

import { logger } from '../utils/logger.js';

function initializeSchema(database) {
  const current = database.prepare('PRAGMA user_version').get();
  const version = current.user_version;

  if (version > DATABASE_SCHEMA_VERSION) {
    throw new Error(`Unsupported database schema version: ${version}`);
  }

  if (version === DATABASE_SCHEMA_VERSION) {
    return;
  }

  database.exec('BEGIN IMMEDIATE');

  try {
    database.exec(DATABASE_SCHEMA);
    database.exec(`PRAGMA user_version = ${DATABASE_SCHEMA_VERSION}`);
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function createDatabase(path) {
  const inMemory = path === ':memory:';
  const databasePath = inMemory ? path : resolve(path);

  if (!inMemory) {
    mkdirSync(dirname(databasePath), {
      recursive: true,
      mode: 0o700,
    });
  }

  const database = new DatabaseSync(databasePath);

  try {
    database.exec(`
      PRAGMA busy_timeout = 1000;
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA wal_autocheckpoint = 1000;
    `);

    initializeSchema(database);

    const sqlite = database.prepare('SELECT sqlite_version() AS version').get();

    const journal = database.prepare('PRAGMA journal_mode').get();

    logger.info(
      {
        databasePath,
        sqliteVersion: sqlite.version,
        journalMode: journal.journal_mode,
        schemaVersion: DATABASE_SCHEMA_VERSION,
      },
      'Monitoring database initialized',
    );

    let closed = false;

    return {
      database,

      close() {
        if (closed) {
          return;
        }

        database.close();
        closed = true;

        logger.info('Monitoring database closed');
      },
    };
  } catch (error) {
    database.close();
    throw error;
  }
}
