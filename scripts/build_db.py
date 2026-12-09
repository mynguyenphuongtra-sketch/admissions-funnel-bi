"""Load data/*.csv into a SQLite file, admissions.db, so the queries in sql/ can run.

Usage: python3 scripts/build_db.py
"""
import csv
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "admissions.db"

SCHEMA = """
CREATE TABLE programs(program_id TEXT PRIMARY KEY, program_name TEXT, faculty TEXT, quota INTEGER);
CREATE TABLE channels(channel_id TEXT PRIMARY KEY, channel_name TEXT, channel_type TEXT);
CREATE TABLE leads(lead_id INTEGER PRIMARY KEY, created_date TEXT, channel_id TEXT REFERENCES channels,
  program_id TEXT REFERENCES programs, province TEXT, region TEXT, school_type TEXT, awareness TEXT,
  first_response_hours REAL, status TEXT);
CREATE TABLE applications(app_id INTEGER PRIMARY KEY, lead_id INTEGER REFERENCES leads,
  program_id TEXT REFERENCES programs, submitted_date TEXT, intake TEXT, status TEXT);
CREATE TABLE spend(channel_id TEXT REFERENCES channels, month TEXT, amount_vnd INTEGER);
"""
NUMERIC = {"quota", "lead_id", "app_id", "amount_vnd", "first_response_hours"}


def value(col, v):
    if v == "":
        return None
    if col in NUMERIC:
        return float(v) if col == "first_response_hours" else int(v)
    return v


DB.unlink(missing_ok=True)
con = sqlite3.connect(DB)
con.executescript(SCHEMA)
for table in ["programs", "channels", "leads", "applications", "spend"]:
    with open(ROOT / "data" / f"{table}.csv", newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    cols = list(rows[0].keys())
    con.executemany(
        f"INSERT INTO {table} ({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})",
        [[value(c, r[c]) for c in cols] for r in rows],
    )
    print(f"{table}: {len(rows)} rows")
con.commit()
con.close()
print(f"Created {DB.name}")
