"""IPL Cricket Sports Management System - Flask application.

Player registration / login / dashboard, league registration and admin
approval, backed by a real database (SQLite by default, MySQL-ready).

Run:  python app.py     ->  http://127.0.0.1:8000/ipl/
"""
import os
import re
import uuid
from datetime import date, datetime
from functools import wraps

from flask import (
    Flask, abort, flash, g, redirect, render_template, request, session, url_for
)
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

from config import Config
from database import db

app = Flask(__name__)
app.config.from_object(Config)
os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)


class PrefixMiddleware:
    """Support being mounted under a path prefix (e.g. Vercel's ``/ipl/(.*)``).

    Vercel forwards the *original* request path, so this service receives
    ``/ipl/register`` while its routes are declared as ``/register``. Moving the
    prefix into ``SCRIPT_NAME`` makes routing match and ``url_for`` emit prefixed
    URLs again.
    """

    def __init__(self, wsgi_app, prefix):
        self.wsgi_app = wsgi_app
        self.prefix = prefix

    def __call__(self, environ, start_response):
        path = environ.get("PATH_INFO", "")
        prefix = self.prefix
        if prefix and (path == prefix or path.startswith(prefix + "/")):
            environ["SCRIPT_NAME"] = environ.get("SCRIPT_NAME", "") + prefix
            environ["PATH_INFO"] = path[len(prefix):] or "/"
        return self.wsgi_app(environ, start_response)


if Config.URL_PREFIX:
    app.wsgi_app = PrefixMiddleware(app.wsgi_app, Config.URL_PREFIX)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# --------------------------------------------------------------------------- #
#  Helpers
# --------------------------------------------------------------------------- #
def notify(player_id, title, message):
    """Create an in-app notification for a player."""
    db.execute(
        "INSERT INTO notifications (player_id, title, message) VALUES (?, ?, ?)",
        (player_id, title, message),
    )


def current_player():
    pid = session.get("player_id")
    if not pid:
        return None
    return db.query_one("SELECT * FROM players WHERE id = ?", (pid,))


def current_admin():
    aid = session.get("admin_id")
    if not aid:
        return None
    return db.query_one("SELECT * FROM admins WHERE id = ?", (aid,))


def current_manager():
    mid = session.get("manager_id")
    if not mid:
        return None
    return db.query_one("SELECT * FROM managers WHERE id = ?", (mid,))


def player_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        player = current_player()
        if not player:
            flash("Please log in to continue.", "warning")
            return redirect(url_for("login", next=request.path))
        g.player = player
        return view(*args, **kwargs)

    return wrapper


def admin_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        admin = current_admin()
        if not admin:
            flash("Admin login required.", "warning")
            return redirect(url_for("login", role="admin"))
        g.admin = admin
        return view(*args, **kwargs)

    return wrapper


def manager_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        manager = current_manager()
        if not manager:
            flash("Manager login required.", "warning")
            return redirect(url_for("login", role="manager"))
        g.manager = manager
        return view(*args, **kwargs)

    return wrapper


def save_photo(file_storage):
    if not file_storage or not file_storage.filename:
        return None
    ext = os.path.splitext(file_storage.filename)[1].lower()
    filename = secure_filename(f"player_{uuid.uuid4().hex}{ext}")
    file_storage.save(os.path.join(app.config["UPLOAD_FOLDER"], filename))
    return f"uploads/{filename}"


def validate_registration(form, files):
    """Validate the registration form. Returns (errors, data)."""
    errors, data = {}, {}

    data["full_name"] = (form.get("full_name") or "").strip()
    if len(data["full_name"]) < 3:
        errors["full_name"] = "Full name is required (at least 3 characters)."

    email = (form.get("email") or "").strip().lower()
    data["email"] = email
    if not EMAIL_RE.match(email):
        errors["email"] = "Enter a valid email address."
    elif db.query_one("SELECT id FROM players WHERE email = ?", (email,)):
        errors["email"] = "This email address is already registered."

    password = form.get("password") or ""
    confirm = form.get("confirm_password") or ""
    if len(password) < 6:
        errors["password"] = "Password must be at least 6 characters long."
    if password != confirm:
        errors["confirm_password"] = "Passwords do not match."
    data["password"] = password

    mobile = (form.get("mobile") or "").strip()
    data["mobile"] = mobile
    if not re.match(r"^\d{10,15}$", mobile):
        errors["mobile"] = "Mobile number must contain 10 to 15 digits."

    dob = (form.get("date_of_birth") or "").strip()
    data["date_of_birth"] = dob
    if not dob:
        errors["date_of_birth"] = "Date of birth is required."
    else:
        try:
            dob_date = datetime.strptime(dob, "%Y-%m-%d").date()
            if dob_date > date.today():
                errors["date_of_birth"] = "Date of birth cannot be in the future."
            else:
                age = (date.today() - dob_date).days // 365
                if age < Config.MIN_AGE:
                    errors["date_of_birth"] = f"Player must be at least {Config.MIN_AGE} years old."
        except ValueError:
            errors["date_of_birth"] = "Enter a valid date of birth."

    data["country"] = (form.get("country") or "").strip()
    if not data["country"]:
        errors["country"] = "Country is required."

    data["playing_role"] = (form.get("playing_role") or "").strip()
    if data["playing_role"] not in Config.PLAYING_ROLES:
        errors["playing_role"] = "Select a valid playing role."

    data["batting_style"] = (form.get("batting_style") or "").strip()
    if data["batting_style"] not in Config.BATTING_STYLES:
        errors["batting_style"] = "Select a valid batting style."

    data["bowling_style"] = (form.get("bowling_style") or "").strip()
    if data["bowling_style"] not in Config.BOWLING_STYLES:
        errors["bowling_style"] = "Select a valid bowling style."

    data["previous_team"] = (form.get("previous_team") or "").strip()
    data["cricket_experience"] = (form.get("cricket_experience") or "").strip()

    photo = files.get("photo")
    if photo and photo.filename:
        ext = os.path.splitext(photo.filename)[1].lower()
        if ext not in Config.ALLOWED_PHOTO_EXT:
            errors["photo"] = "Photo must be a PNG, JPG, JPEG, GIF or WEBP file."

    return errors, data


# --------------------------------------------------------------------------- #
#  Public pages
# --------------------------------------------------------------------------- #
@app.route("/")
def index():
    stats = {
        "registered": db.query_one("SELECT COUNT(*) AS c FROM players")["c"],
        "approved": db.query_one(
            "SELECT COUNT(*) AS c FROM players WHERE approval_status = 'Approved'"
        )["c"],
        "pending": db.query_one(
            "SELECT COUNT(*) AS c FROM players WHERE approval_status = 'Pending'"
        )["c"],
        "leagues": db.query_one("SELECT COUNT(*) AS c FROM leagues")["c"],
    }
    leagues = db.query_all("SELECT * FROM leagues ORDER BY id DESC LIMIT 4")
    return render_template(
        "index.html",
        stats=stats,
        leagues=leagues,
        player=current_player(),
        admin=current_admin(),
    )


@app.route("/register", methods=["GET", "POST"])
def register():
    form_values = {}
    if request.method == "POST":
        errors, data = validate_registration(request.form, request.files)
        form_values = {k: v for k, v in data.items() if k != "password"}

        if errors:
            for msg in errors.values():
                flash(msg, "danger")
            return render_template(
                "register.html",
                errors=errors,
                form=form_values,
                roles=Config.PLAYING_ROLES,
                batting_styles=Config.BATTING_STYLES,
                bowling_styles=Config.BOWLING_STYLES,
            )

        photo_path = save_photo(request.files.get("photo"))
        new_id = db.execute(
            """INSERT INTO players
               (full_name, email, password_hash, mobile, date_of_birth, country, photo,
                playing_role, batting_style, bowling_style, previous_team,
                cricket_experience, approval_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')""",
            (
                data["full_name"], data["email"],
                generate_password_hash(data["password"]),
                data["mobile"], data["date_of_birth"], data["country"], photo_path,
                data["playing_role"], data["batting_style"], data["bowling_style"],
                data["previous_team"] or None, data["cricket_experience"] or None,
            ),
        )
        notify(
            new_id,
            "Registration received",
            "Your player registration was submitted successfully and is awaiting admin approval.",
        )
        flash(
            "Registration successful! Please log in. Your profile is pending admin approval.",
            "success",
        )
        return redirect(url_for("login"))

    return render_template(
        "register.html",
        errors={},
        form=form_values,
        roles=Config.PLAYING_ROLES,
        batting_styles=Config.BATTING_STYLES,
        bowling_styles=Config.BOWLING_STYLES,
    )


@app.route("/login", methods=["GET", "POST"])
def login():
    """Single login page with Admin / Player / Manager role tabs."""
    valid_roles = ("admin", "player", "manager")
    role = (request.values.get("role") or "player").strip().lower()
    if role not in valid_roles:
        role = "player"
    next_url = request.values.get("next") or ""

    if request.method == "POST":
        email = (request.form.get("email") or "").strip().lower()
        password = request.form.get("password") or ""

        if role == "admin":
            account = db.query_one("SELECT * FROM admins WHERE email = ?", (email,))
            if account and check_password_hash(account["password_hash"], password):
                session.clear()
                session["admin_id"] = account["id"]
                session["role"] = "admin"
                flash(f"Welcome, {account['name']}.", "success")
                return redirect(url_for("admin_dashboard"))

        elif role == "manager":
            account = db.query_one("SELECT * FROM managers WHERE email = ?", (email,))
            if account and check_password_hash(account["password_hash"], password):
                session.clear()
                session["manager_id"] = account["id"]
                session["role"] = "manager"
                flash(f"Welcome, {account['name']}.", "success")
                return redirect(url_for("manager_dashboard"))

        else:  # player
            account = db.query_one("SELECT * FROM players WHERE email = ?", (email,))
            if account and check_password_hash(account["password_hash"], password):
                if not account["is_active"]:
                    flash("This account has been deactivated. Contact the administrator.", "danger")
                    return render_template("login.html", role=role, email=email, next_url=next_url)
                session.clear()
                session["player_id"] = account["id"]
                session["role"] = "player"
                flash(f"Welcome back, {account['full_name']}!", "success")
                return redirect(next_url or url_for("player_dashboard"))

        flash(f"Invalid email or password for the {role} role.", "danger")
        return render_template("login.html", role=role, email=email, next_url=next_url)

    return render_template("login.html", role=role, email="", next_url=next_url)


@app.route("/logout")
def logout():
    session.clear()
    flash("You have been logged out.", "info")
    return redirect(url_for("index"))


# --------------------------------------------------------------------------- #
#  Player area
# --------------------------------------------------------------------------- #
@app.route("/player/dashboard")
@player_required
def player_dashboard():
    player = g.player
    registrations = db.query_all(
        """SELECT lr.id, lr.status, lr.base_price, lr.requested_at, lr.decided_at,
                  l.name AS league_name, l.season, l.status AS league_status
           FROM league_registrations lr
           JOIN leagues l ON l.id = lr.league_id
           WHERE lr.player_id = ?
           ORDER BY lr.requested_at DESC""",
        (player["id"],),
    )
    notifications = db.query_all(
        "SELECT * FROM notifications WHERE player_id = ? ORDER BY created_at DESC LIMIT 10",
        (player["id"],),
    )
    unread = db.query_one(
        "SELECT COUNT(*) AS c FROM notifications WHERE player_id = ? AND is_read = 0",
        (player["id"],),
    )["c"]
    return render_template(
        "player_dashboard.html",
        player=player,
        registrations=registrations,
        notifications=notifications,
        unread=unread,
    )


@app.route("/player/leagues")
@player_required
def player_leagues():
    player = g.player
    leagues = db.query_all("SELECT * FROM leagues ORDER BY id ASC")
    my_regs = {
        r["league_id"]: r
        for r in db.query_all(
            "SELECT * FROM league_registrations WHERE player_id = ?", (player["id"],)
        )
    }
    return render_template(
        "player_leagues.html",
        player=player,
        leagues=leagues,
        my_regs=my_regs,
        eligible=player["approval_status"] == "Approved",
    )


@app.route("/player/leagues/<int:league_id>/register", methods=["POST"])
@player_required
def register_for_league(league_id):
    player = g.player
    league = db.query_one("SELECT * FROM leagues WHERE id = ?", (league_id,))
    if not league:
        abort(404)
    if player["approval_status"] != "Approved":
        flash("Only admin-approved players can register for a league.", "danger")
        return redirect(url_for("player_leagues"))
    if db.query_one(
        "SELECT id FROM league_registrations WHERE league_id = ? AND player_id = ?",
        (league_id, player["id"]),
    ):
        flash("You have already registered for this league.", "warning")
        return redirect(url_for("player_leagues"))

    db.execute(
        """INSERT INTO league_registrations (league_id, player_id, status, base_price, notes)
           VALUES (?, ?, 'Pending', ?, ?)""",
        (league_id, player["id"], league["base_price"],
         (request.form.get("notes") or "").strip() or None),
    )
    notify(player["id"], "League registration submitted",
           f"Your registration for {league['name']} is pending admin approval.")
    flash(f"Registration request for {league['name']} submitted.", "success")
    return redirect(url_for("player_leagues"))


@app.route("/player/leagues/registration/<int:reg_id>/withdraw", methods=["POST"])
@player_required
def withdraw_league(reg_id):
    reg = db.query_one(
        "SELECT * FROM league_registrations WHERE id = ? AND player_id = ?",
        (reg_id, g.player["id"]),
    )
    if not reg:
        abort(404)
    if reg["status"] == "Approved":
        flash("Approved registrations cannot be withdrawn. Contact the administrator.", "warning")
        return redirect(url_for("player_leagues"))
    db.execute("DELETE FROM league_registrations WHERE id = ?", (reg_id,))
    flash("League registration withdrawn.", "info")
    return redirect(url_for("player_leagues"))


@app.route("/player/notifications/<int:note_id>/read", methods=["POST"])
@player_required
def read_notification(note_id):
    db.execute(
        "UPDATE notifications SET is_read = 1 WHERE id = ? AND player_id = ?",
        (note_id, g.player["id"]),
    )
    return redirect(url_for("player_dashboard"))


@app.route("/player/profile", methods=["GET", "POST"])
@player_required
def player_profile():
    player = g.player
    if request.method == "POST":
        mobile = (request.form.get("mobile") or "").strip()
        if not re.match(r"^\d{10,15}$", mobile):
            flash("Mobile number must contain 10 to 15 digits.", "danger")
            return redirect(url_for("player_profile"))
        db.execute(
            """UPDATE players
               SET mobile = ?, country = ?, previous_team = ?, cricket_experience = ?,
                   batting_style = ?, bowling_style = ?, updated_at = datetime('now')
               WHERE id = ?""",
            (
                mobile,
                (request.form.get("country") or "").strip(),
                (request.form.get("previous_team") or "").strip() or None,
                (request.form.get("cricket_experience") or "").strip() or None,
                request.form.get("batting_style") or player["batting_style"],
                request.form.get("bowling_style") or player["bowling_style"],
                player["id"],
            ),
        )
        flash("Profile updated successfully.", "success")
        return redirect(url_for("player_dashboard"))

    return render_template(
        "player_profile.html",
        player=player,
        batting_styles=Config.BATTING_STYLES,
        bowling_styles=Config.BOWLING_STYLES,
    )


# --------------------------------------------------------------------------- #
#  Manager area
# --------------------------------------------------------------------------- #
@app.route("/manager/dashboard")
@manager_required
def manager_dashboard():
    manager = g.manager
    stats = {
        "eligible": db.query_one(
            "SELECT COUNT(*) AS c FROM players WHERE approval_status = 'Approved' AND is_active = 1"
        )["c"],
        "pending": db.query_one(
            "SELECT COUNT(*) AS c FROM players WHERE approval_status = 'Pending'"
        )["c"],
        "leagues": db.query_one("SELECT COUNT(*) AS c FROM leagues")["c"],
    }
    eligible_players = db.query_all(
        """SELECT * FROM players
           WHERE approval_status = 'Approved' AND is_active = 1
           ORDER BY playing_role ASC, full_name ASC LIMIT 12"""
    )
    leagues = db.query_all("SELECT * FROM leagues ORDER BY id ASC")
    return render_template(
        "manager_dashboard.html",
        manager=manager,
        stats=stats,
        eligible_players=eligible_players,
        leagues=leagues,
    )


@app.route("/manager/logout")
def manager_logout():
    session.clear()
    flash("Manager logged out.", "info")
    return redirect(url_for("index"))


# --------------------------------------------------------------------------- #
#  Admin area
# --------------------------------------------------------------------------- #
@app.route("/admin/login", methods=["GET", "POST"])
def admin_login():
    """Legacy entry point - redirects to the unified role-tab login."""
    return redirect(url_for("login", role="admin"))


@app.route("/admin/dashboard")
@admin_required
def admin_dashboard():
    stats = {
        "total": db.query_one("SELECT COUNT(*) AS c FROM players")["c"],
        "pending": db.query_one(
            "SELECT COUNT(*) AS c FROM players WHERE approval_status = 'Pending'"
        )["c"],
        "approved": db.query_one(
            "SELECT COUNT(*) AS c FROM players WHERE approval_status = 'Approved'"
        )["c"],
        "rejected": db.query_one(
            "SELECT COUNT(*) AS c FROM players WHERE approval_status = 'Rejected'"
        )["c"],
        "league_pending": db.query_one(
            "SELECT COUNT(*) AS c FROM league_registrations WHERE status = 'Pending'"
        )["c"],
    }
    recent_players = db.query_all(
        "SELECT * FROM players ORDER BY created_at DESC LIMIT 5"
    )
    recent_regs = db.query_all(
        """SELECT lr.*, p.full_name, l.name AS league_name
           FROM league_registrations lr
           JOIN players p ON p.id = lr.player_id
           JOIN leagues l ON l.id = lr.league_id
           WHERE lr.status = 'Pending'
           ORDER BY lr.requested_at DESC LIMIT 5"""
    )
    return render_template(
        "admin_dashboard.html", stats=stats,
        recent_players=recent_players, recent_regs=recent_regs,
    )


@app.route("/admin/players")
@admin_required
def admin_players():
    status = request.args.get("status", "all")
    if status in ("Pending", "Approved", "Rejected"):
        players = db.query_all(
            "SELECT * FROM players WHERE approval_status = ? ORDER BY created_at DESC",
            (status,),
        )
    else:
        players = db.query_all("SELECT * FROM players ORDER BY created_at DESC")
    return render_template("admin_players.html", players=players, status=status)


@app.route("/admin/players/<int:player_id>")
@admin_required
def admin_player_detail(player_id):
    player = db.query_one("SELECT * FROM players WHERE id = ?", (player_id,))
    if not player:
        abort(404)
    regs = db.query_all(
        """SELECT lr.*, l.name AS league_name, l.season
           FROM league_registrations lr
           JOIN leagues l ON l.id = lr.league_id
           WHERE lr.player_id = ?
           ORDER BY lr.requested_at DESC""",
        (player_id,),
    )
    return render_template("admin_player_detail.html", player=player, regs=regs)


@app.route("/admin/players/<int:player_id>/approve", methods=["POST"])
@admin_required
def admin_approve_player(player_id):
    player = db.query_one("SELECT * FROM players WHERE id = ?", (player_id,))
    if not player:
        abort(404)
    db.execute(
        "UPDATE players SET approval_status = 'Approved', rejection_reason = NULL, updated_at = datetime('now') WHERE id = ?",
        (player_id,),
    )
    notify(player_id, "Registration approved",
           "Congratulations! Your player registration has been approved. You are now eligible for league registration and the auction.")
    flash(f"{player['full_name']} approved and is now eligible for the auction.", "success")
    return redirect(request.referrer or url_for("admin_players"))


@app.route("/admin/players/<int:player_id>/reject", methods=["POST"])
@admin_required
def admin_reject_player(player_id):
    player = db.query_one("SELECT * FROM players WHERE id = ?", (player_id,))
    if not player:
        abort(404)
    reason = (request.form.get("reason") or "").strip() or None
    db.execute(
        "UPDATE players SET approval_status = 'Rejected', rejection_reason = ?, updated_at = datetime('now') WHERE id = ?",
        (reason, player_id),
    )
    notify(player_id, "Registration rejected",
           reason or "Your player registration was rejected by the administrator.")
    flash(f"{player['full_name']} rejected.", "info")
    return redirect(request.referrer or url_for("admin_players"))


@app.route("/admin/league-registrations")
@admin_required
def admin_league_registrations():
    status = request.args.get("status", "Pending")
    if status in ("Pending", "Approved", "Rejected"):
        rows = db.query_all(
            """SELECT lr.*, p.full_name, p.email, p.playing_role,
                      l.name AS league_name, l.season
               FROM league_registrations lr
               JOIN players p ON p.id = lr.player_id
               JOIN leagues l ON l.id = lr.league_id
               WHERE lr.status = ?
               ORDER BY lr.requested_at DESC""",
            (status,),
        )
    else:
        rows = db.query_all(
            """SELECT lr.*, p.full_name, p.email, p.playing_role,
                      l.name AS league_name, l.season
               FROM league_registrations lr
               JOIN players p ON p.id = lr.player_id
               JOIN leagues l ON l.id = lr.league_id
               ORDER BY lr.requested_at DESC"""
        )
    return render_template("admin_league_registrations.html", rows=rows, status=status)


@app.route("/admin/league-registrations/<int:reg_id>/<decision>", methods=["POST"])
@admin_required
def admin_decide_league_registration(reg_id, decision):
    if decision not in ("approve", "reject"):
        abort(400)
    reg = db.query_one(
        """SELECT lr.*, l.name AS league_name, p.full_name
           FROM league_registrations lr
           JOIN leagues l ON l.id = lr.league_id
           JOIN players p ON p.id = lr.player_id
           WHERE lr.id = ?""",
        (reg_id,),
    )
    if not reg:
        abort(404)
    new_status = "Approved" if decision == "approve" else "Rejected"
    db.execute(
        "UPDATE league_registrations SET status = ?, decided_at = datetime('now') WHERE id = ?",
        (new_status, reg_id),
    )
    notify(
        reg["player_id"],
        f"League registration {new_status.lower()}",
        f"Your registration for {reg['league_name']} was {new_status.lower()} by the administrator.",
    )
    flash(f"Registration for {reg['full_name']} {new_status.lower()}.", "success" if decision == "approve" else "info")
    return redirect(request.referrer or url_for("admin_league_registrations"))


@app.route("/admin/auction-eligible")
@admin_required
def admin_auction_eligible():
    """Requirement: only admin-approved players are eligible for the auction."""
    players = db.query_all(
        """SELECT * FROM players
           WHERE approval_status = 'Approved' AND is_active = 1
           ORDER BY full_name ASC"""
    )
    return render_template("admin_auction_eligible.html", players=players)


@app.route("/admin/logout")
def admin_logout():
    session.clear()
    flash("Admin logged out.", "info")
    return redirect(url_for("index"))


# --------------------------------------------------------------------------- #
#  Template filters & error handlers
# --------------------------------------------------------------------------- #
@app.template_filter("money")
def money_filter(value):
    try:
        return "₹{:,.0f}".format(float(value or 0))
    except (TypeError, ValueError):
        return "₹0"


@app.context_processor
def inject_user():
    """Make the signed-in player/admin/manager available to every template navbar."""
    return {
        "nav_player": current_player(),
        "nav_admin": current_admin(),
        "nav_manager": current_manager(),
    }


@app.errorhandler(404)
def not_found(_):
    return render_template("error.html", code=404, message="Page not found"), 404


@app.errorhandler(500)
def server_error(_):
    return render_template("error.html", code=500, message="Internal server error"), 500


# --------------------------------------------------------------------------- #
#  Bootstrap
# --------------------------------------------------------------------------- #
def bootstrap():
    """Ensure tables exist and the admin/leagues are seeded on first run."""
    db.init_schema()
    from seed import seed
    seed()


def _bootstrap_on_import():
    """Initialise the database when the app is imported as a WSGI module.

    On Vercel ``__main__`` never runs, so the schema/seed would otherwise never
    be created. Failures are logged instead of crashing cold start.
    """
    try:
        bootstrap()
    except Exception as exc:  # pragma: no cover - defensive
        print(f"  ! database bootstrap skipped: {exc}")


_bootstrap_on_import()


if __name__ == "__main__":
    port = int(os.environ.get("FLASK_PORT", "8000"))
    base = f"http://127.0.0.1:{port}{Config.URL_PREFIX}"
    print("\n  IPL Cricket Sports Management System")
    print("  -----------------------------------")
    print(f"  App:        {base}/")
    print(f"  Admin:      {base}/admin/login  (admin@ipl.local / admin123)")
    print(f"  Database:   {Config.DB_BACKEND}")
    print()
    app.run(host="127.0.0.1", port=port, debug=True)
