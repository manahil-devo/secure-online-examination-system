# Secure Online Examination System (Python / Flask Version)

Yeh folder (`flask_project/`) aapke final-term Cyber Security project ka **complete Python + Flask + SQLite** version hai.

## Setup Steps (VS Code Terminal)

1. Is folder mein jayein:
   ```bash
   cd flask_project
   ```

2. Virtual environment banayein aur activate karein:
   ```bash
   python -m venv venv
   # Windows:
   venv\Scripts\activate
   # Mac / Linux:
   source venv/bin/activate
   ```

3. Required packages install karein:
   ```bash
   pip install -r requirements.txt
   ```

4. `.env.example` ko copy kar ke `.env` banayein aur keys generate kar ke dal dein:
   ```bash
   python -c "import secrets; print('SECRET_KEY=' + secrets.token_hex(32))"
   python -c "import secrets; print('AES_ENCRYPTION_KEY=' + secrets.token_hex(32))"
   ```

5. Administrator account banayein (password secure `bcrypt` hash mein save hoga):
   ```bash
   python create_admin.py
   ```

6. Flask server start karein:
   ```bash
   python app.py
   ```
   Browser mein kholein: `http://127.0.0.1:5000`

## Implemented Cybersecurity Features
- **Password Hashing:** `Flask-Bcrypt`
- **AES-256-GCM Encryption:** `cryptography` (`AESGCM`) — Roll ID aur Result Receipt encrypted
- **CSRF Protection:** `Flask-WTF` (`CSRFProtect`) har POST form par
- **SQL Injection Protection:** `Flask-SQLAlchemy` parameterized ORM queries
- **XSS Protection:** Jinja2 autoescaping + `Content-Security-Policy`
- **Role-Based Access Control (RBAC):** `@role_required("admin")` / `@role_required("student")`
- **Server-Side Timer:** `ExamAttempt.expires_at` server par verify hota hai
- **Security Logging:** `SecurityLog` table login, logout, exam start/submit, aur blocked 403 attempts record karta hai

## OWASP ZAP Local Testing
Sirf apne local address `http://127.0.0.1:5000` par Automated Scan chalayein, alerts note karein, fix verify karein, aur screenshots apni report mein lagayein.
