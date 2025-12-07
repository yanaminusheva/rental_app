// db.js
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbFile = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbFile);

function migrate() {
  const sql = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS equipment_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE IF NOT EXISTS equipment (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type_id INTEGER,
  model TEXT,
  inventory_number TEXT NOT NULL UNIQUE,
  rent_price REAL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'available',
  current_condition TEXT DEFAULT 'Новое',
  notes TEXT,
  FOREIGN KEY (type_id) REFERENCES equipment_types(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone_or_email TEXT,
  address TEXT,
  contract_number TEXT
);

CREATE TABLE IF NOT EXISTS rentals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER,
  rent_date TEXT NOT NULL,
  planned_return_date TEXT NOT NULL,
  actual_return_date TEXT,
  total_price REAL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS rental_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rental_id INTEGER,
  equipment_id INTEGER,
  rent_price REAL DEFAULT 0,
  condition_on_issue TEXT,
  condition_on_return TEXT,
  late_days INTEGER DEFAULT 0,
  damage_fee REAL DEFAULT 0,
  FOREIGN KEY (rental_id) REFERENCES rentals(id) ON DELETE CASCADE,
  FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS equipment_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  equipment_id INTEGER,
  event_type TEXT,
  note TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE CASCADE
);
`;
  db.exec(sql, (err) => {
    if (err) console.error("Migration error:", err);
    else console.log("Database migrated successfully");
  });
}

migrate();

module.exports = db;