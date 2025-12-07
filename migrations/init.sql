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
  status TEXT NOT NULL DEFAULT 'available', – available / rented / maintenance
  current_condition TEXT DEFAULT 'Новое', – Новое/Хорошее/С лёгкими следами/Повреждено/Неисправно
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
  rent_date TEXT NOT NULL,           – ISO date string
  planned_return_date TEXT NOT NULL,
  actual_return_date TEXT,
  total_price REAL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open', – open / closed / cancelled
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
  FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS equipment_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  equipment_id INTEGER,
  event_time TEXT DEFAULT (datetime('now')),
  event_type TEXT,
  note TEXT,
  FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE CASCADE
);

PRAGMA foreign_keys = ON;

-- таблицы оборудования, клиентов и аренды (как у тебя выше)

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone_or_email TEXT,
  address TEXT,
  contract_number TEXT,
  password_hash TEXT NOT NULL
);