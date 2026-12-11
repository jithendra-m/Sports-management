"""Creates the tables and seeds an admin account + sample leagues.

Run directly:  python seed.py
"""
from werkzeug.security import generate_password_hash

from config import Config
from database import db

ADMIN_EMAIL = "admin@ipl.local"
ADMIN_PASSWORD = "admin123"

MANAGER_EMAIL = "manager@ipl.local"
MANAGER_PASSWORD = "manager123"

SAMPLE_LEAGUES = [
    {
        "name": "Indian Premier Cricket League",
        "season": "2026",
        "description": "The flagship T20 franchise league of the season.",
        "registration_open_date": "2026-01-05",
        "registration_close_date": "2026-02-15",
        "eligibility": "Open to all approved players aged 16+.",
        "base_price": 2000000,
    },
    {
        "name": "Premier State Championship",
        "season": "2026",
        "description": "State-level 50-over competition for emerging talent.",
        "registration_open_date": "2026-02-01",
        "registration_close_date": "2026-03-10",
        "eligibility": "Domestic players with prior state experience.",
        "base_price": 1000000,
    },
    {
        "name": "Elite T20 Blast",
        "season": "2026",
        "description": "Fast-paced city-based T20 tournament.",
        "registration_open_date": "2026-03-15",
        "registration_close_date": "2026-04-20",
        "eligibility": "Players aged 18+ with 20+ T20 appearances.",
        "base_price": 1500000,
    },
    {
        "name": "National Under-23 Cup",
        "season": "2026",
        "description": "Development league for Under-23 cricketers.",
        "registration_open_date": "2026-04-01",
        "registration_close_date": "2026-05-05",
        "eligibility": "Players aged 23 or under.",
        "base_price": 500000,
    },
]


def init_db():
    db.init_schema()


def seed():
    init_db()

    # Admin account
    if not db.query_one("SELECT id FROM admins WHERE email = ?", (ADMIN_EMAIL,)):
        db.execute(
            "INSERT INTO admins (name, email, password_hash) VALUES (?, ?, ?)",
            ("IPL Admin", ADMIN_EMAIL, generate_password_hash(ADMIN_PASSWORD)),
        )
        print(f"  + admin created: {ADMIN_EMAIL} / {ADMIN_PASSWORD}")

    # Manager account
    if not db.query_one("SELECT id FROM managers WHERE email = ?", (MANAGER_EMAIL,)):
        db.execute(
            "INSERT INTO managers (name, email, password_hash, team_name) VALUES (?, ?, ?, ?)",
            ("Rohit Manager", MANAGER_EMAIL, generate_password_hash(MANAGER_PASSWORD), "Mumbai Mavericks"),
        )
        print(f"  + manager created: {MANAGER_EMAIL} / {MANAGER_PASSWORD}")

    # Sample leagues
    created = 0
    for lg in SAMPLE_LEAGUES:
        exists = db.query_one(
            "SELECT id FROM leagues WHERE name = ? AND season = ?", (lg["name"], lg["season"])
        )
        if not exists:
            db.execute(
                """INSERT INTO leagues
                   (name, season, description, registration_open_date,
                    registration_close_date, eligibility, base_price)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (
                    lg["name"], lg["season"], lg["description"],
                    lg["registration_open_date"], lg["registration_close_date"],
                    lg["eligibility"], lg["base_price"],
                ),
            )
            created += 1
    print(f"  + {created} league(s) created")


if __name__ == "__main__":
    print("Initialising database and seeding data...")
    seed()
    print(f"Done. Backend={Config.DB_BACKEND}")
