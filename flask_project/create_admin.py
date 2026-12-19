import getpass
from app import create_app, bcrypt
from crypto_utils import encrypt_field
from models import db, User, SecurityLog

app = create_app()

with app.app_context():
    db.create_all()
    print("=== Secure Administrator Account Setup ===")
    name = input("Admin Full Name: ").strip()
    email = input("Admin Email: ").strip().lower()
    password = getpass.getpass("Admin Password (min 8 chars): ")
    confirm = getpass.getpass("Confirm Password: ")

    if not name or "@" not in email:
        raise SystemExit("Invalid name or email address.")
    if len(password) < 8 or password != confirm:
        raise SystemExit("Password must be at least 8 characters and match confirmation.")
    if User.query.filter_by(email=email).first():
        raise SystemExit("An account with this email already exists.")

    pw_hash = bcrypt.generate_password_hash(password).decode("utf-8")
    admin = User(
        name=name,
        email=email,
        password_hash=pw_hash,
        role="admin",
        encrypted_roll_no=encrypt_field("ADMIN-01"),
    )
    db.session.add(admin)
    db.session.flush()
    db.session.add(
        SecurityLog(
            user_id=admin.id,
            event_type="ADMIN_CREATED",
            severity="info",
            description=f"Administrator account created via CLI: {email}",
        )
    )
    db.session.commit()
    print(f"Success! Administrator '{email}' created securely.")
