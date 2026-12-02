import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = path.resolve(process.env.DB_PATH || path.join(process.cwd(), 'holyscrap.sqlite'));
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    number TEXT UNIQUE NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    service TEXT NOT NULL,
    when_needed TEXT,
    address TEXT,
    best_time TEXT,
    notes TEXT,
    year TEXT,
    vehicle TEXT,
    condition TEXT,
    title TEXT,
    items TEXT,
    equipment TEXT,
    length TEXT,
    crew TEXT,
    hours TEXT,
    labor_notes TEXT,
    sms_sent INTEGER DEFAULT 0,
    email_sent INTEGER DEFAULT 0,
    stripe_session_id TEXT,
    paid INTEGER DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS invoice_counter (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    last_number INTEGER NOT NULL DEFAULT 0
  );
`);

function ensureCounter() {
  const row = db.prepare('SELECT * FROM invoice_counter WHERE id = 1').get();
  if (!row) {
    db.prepare('INSERT INTO invoice_counter (id, last_number) VALUES (1, 0)').run();
  }
}
ensureCounter();

export function nextInvoiceNumber() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const info = db.prepare('UPDATE invoice_counter SET last_number = last_number + 1 WHERE id = 1 RETURNING last_number').get();
  const seq = String(info.last_number).padStart(4, '0');
  const number = `HS-${yy}${mm}${dd}-${seq}`;
  db.prepare("INSERT INTO invoices (number, created_at) VALUES (?, datetime('now'))").run(number);
  return number;
}

export function createBooking(booking) {
  const stmt = db.prepare(`
    INSERT INTO bookings (
      invoice_number, name, phone, email, service, when_needed, address, best_time, notes,
      year, vehicle, condition, title, items, equipment, length, crew, hours, labor_notes
    ) VALUES (
      @invoice_number, @name, @phone, @email, @service, @when_needed, @address, @best_time, @notes,
      @year, @vehicle, @condition, @title, @items, @equipment, @length, @crew, @hours, @labor_notes
    )
  `);
  const info = stmt.run(booking);
  return db.prepare('SELECT * FROM bookings WHERE id = ?').get(info.lastInsertRowid);
}

export function getBookingByInvoice(invoiceNumber) {
  return db.prepare('SELECT * FROM bookings WHERE invoice_number = ?').get(invoiceNumber);
}

export function markPaid(invoiceNumber, sessionId) {
  db.prepare('UPDATE bookings SET paid = 1, stripe_session_id = ? WHERE invoice_number = ?').run(sessionId, invoiceNumber);
  return getBookingByInvoice(invoiceNumber);
}

export function getDb() {
  return db;
}
