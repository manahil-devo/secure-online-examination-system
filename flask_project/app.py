import json
import os
import re
from datetime import datetime, timedelta, timezone
from functools import wraps
from flask import Flask, abort, flash, redirect, render_template, request, session, url_for
from flask_bcrypt import Bcrypt
from flask_wtf.csrf import CSRFProtect

from config import Config
from crypto_utils import encrypt_field, safe_decrypt
from models import Answer, Exam, ExamAttempt, Question, Result, SecurityLog, User, db

bcrypt = Bcrypt()
csrf = CSRFProtect()

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def utcnow():
    return datetime.now(timezone.utc)


def ensure_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def log_event(event_type: str, description: str, severity: str = "info", user_id: int | None = None):
    entry = SecurityLog(
        user_id=user_id if user_id is not None else session.get("user_id"),
        event_type=event_type,
        severity=severity,
        description=description[:500],
    )
    db.session.add(entry)
    db.session.commit()


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            flash("Please sign in to continue.", "error")
            return redirect(url_for("login"))
        return fn(*args, **kwargs)

    return wrapper


def role_required(expected_role: str):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            if "user_id" not in session:
                flash("Please sign in to continue.", "error")
                return redirect(url_for("login"))
            if session.get("role") != expected_role:
                log_event(
                    "UNAUTHORIZED_ACCESS",
                    f"User {session.get('email')} ({session.get('role')}) attempted {request.path}",
                    severity="critical",
                )
                abort(403)
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def sync_exam_marks(exam: Exam):
    total = sum(q.marks for q in exam.questions)
    if total > 0:
        exam.total_marks = total


def seed_sample_exams():
    if Exam.query.count() > 0:
        return
    exam = Exam(
        title="Cyber Security Fundamentals — Midterm",
        subject="Cyber Security",
        duration=15,
        total_marks=6,
        instructions="Read each MCQ carefully. Timer is enforced on the server.",
        status="active",
    )
    db.session.add(exam)
    db.session.flush()
    questions = [
        Question(
            exam_id=exam.id,
            question_text="What is the primary defense against SQL Injection?",
            option_a="Client-side JS validation",
            option_b="Parameterized ORM / prepared statements",
            option_c="Hiding error messages",
            option_d="Base64 encoding SQL",
            correct_answer="B",
            marks=2,
        ),
        Question(
            exam_id=exam.id,
            question_text="Why is bcrypt preferred over plain SHA-256 for password storage?",
            option_a="It is reversible",
            option_b="It is shorter",
            option_c="It uses random salt and slow adaptive cost",
            option_d="It replaces HTTPS",
            correct_answer="C",
            marks=2,
        ),
        Question(
            exam_id=exam.id,
            question_text="Which mode provides authenticated AES encryption?",
            option_a="AES-ECB",
            option_b="AES-256-GCM",
            option_c="DES",
            option_d="RC4",
            correct_answer="B",
            marks=2,
        ),
    ]
    db.session.add_all(questions)
    db.session.commit()


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    os.makedirs(os.path.join(app.root_path, "instance"), exist_ok=True)

    db.init_app(app)
    bcrypt.init_app(app)
    csrf.init_app(app)

    with app.app_context():
        db.create_all()
        seed_sample_exams()

    @app.after_request
    def security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "SAMEORIGIN"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; object-src 'none';"
        )
        return response

    # ---------- PUBLIC ----------
    @app.route("/")
    def index():
        active_exams = Exam.query.filter_by(status="active").all()
        return render_template("index.html", exams=active_exams)

    @app.route("/register", methods=["GET", "POST"])
    def register():
        if request.method == "POST":
            name = request.form.get("name", "").strip()
            email = request.form.get("email", "").strip().lower()
            roll_no = request.form.get("roll_no", "").strip() or "CS-STUDENT"
            password = request.form.get("password", "")
            confirm = request.form.get("confirm_password", "")

            if len(name) < 2:
                flash("Full name must be at least 2 characters.", "error")
                return render_template("register.html")
            if not EMAIL_REGEX.match(email):
                flash("Enter a valid email address.", "error")
                return render_template("register.html")
            if len(password) < 8 or not re.search(r"[A-Za-z]", password) or not re.search(r"[0-9]", password):
                flash("Password must be at least 8 characters with letters and numbers.", "error")
                return render_template("register.html")
            if password != confirm:
                flash("Password and confirm password do not match.", "error")
                return render_template("register.html")
            if User.query.filter_by(email=email).first():
                log_event("REGISTER_DUPLICATE", f"Duplicate email attempt: {email}", "warning")
                flash("Email address is already registered.", "error")
                return render_template("register.html")

            pw_hash = bcrypt.generate_password_hash(password).decode("utf-8")
            user = User(
                name=name,
                email=email,
                password_hash=pw_hash,
                role="student",  # Always hardcoded on backend
                encrypted_roll_no=encrypt_field(roll_no),
            )
            db.session.add(user)
            db.session.commit()
            log_event("STUDENT_REGISTERED", f"Student registered: {email}", "info", user.id)
            flash("Registration successful! Please sign in.", "success")
            return redirect(url_for("login"))

        return render_template("register.html")

    @app.route("/login", methods=["GET", "POST"])
    def login():
        if request.method == "POST":
            email = request.form.get("email", "").strip().lower()
            password = request.form.get("password", "")
            user = User.query.filter_by(email=email).first()

            if not user or not bcrypt.check_password_hash(user.password_hash, password):
                log_event("LOGIN_FAILED", f"Failed login attempt for {email}", "warning", user.id if user else None)
                flash("Invalid email or password.", "error")
                return render_template("login.html")

            session.clear()
            session.permanent = True
            session["user_id"] = user.id
            session["name"] = user.name
            session["email"] = user.email
            session["role"] = user.role
            log_event("LOGIN_SUCCESS", f"{user.role.title()} signed in: {email}", "info", user.id)

            if user.role == "admin":
                return redirect(url_for("admin_dashboard"))
            return redirect(url_for("student_dashboard"))

        return render_template("login.html")

    @app.route("/logout", methods=["POST"])
    @login_required
    def logout():
        log_event("LOGOUT", f"Signed out: {session.get('email')}", "info")
        session.clear()
        flash("You have been signed out securely.", "success")
        return redirect(url_for("index"))

    # ---------- STUDENT ROUTES ----------
    @app.route("/student/dashboard")
    @role_required("student")
    def student_dashboard():
        user = db.session.get(User, session["user_id"])
        exams = Exam.query.filter_by(status="active").all()
        results = Result.query.filter_by(student_id=user.id).order_by(Result.id.desc()).all()
        return render_template(
            "student_dashboard.html",
            user=user,
            roll_no=safe_decrypt(user.encrypted_roll_no),
            exams=exams,
            results=results,
        )

    @app.route("/student/exams")
    @role_required("student")
    def available_exams():
        exams = Exam.query.filter_by(status="active").all()
        return render_template("available_exams.html", exams=exams)

    @app.route("/student/exam/<int:exam_id>/start", methods=["GET", "POST"])
    @role_required("student")
    def take_exam(exam_id: int):
        exam = Exam.query.filter_by(id=exam_id, status="active").first_or_404()
        questions = Question.query.filter_by(exam_id=exam.id).order_by(Question.id.asc()).all()
        if not questions:
            flash("This exam does not have any questions yet.", "error")
            return redirect(url_for("available_exams"))

        student_id = session["user_id"]
        attempt = (
            ExamAttempt.query.filter_by(student_id=student_id, exam_id=exam.id, status="in_progress")
            .order_by(ExamAttempt.id.desc())
            .first()
        )
        now = utcnow()

        if not attempt:
            attempt = ExamAttempt(
                student_id=student_id,
                exam_id=exam.id,
                started_at=now,
                expires_at=now + timedelta(minutes=exam.duration),
                status="in_progress",
            )
            db.session.add(attempt)
            db.session.commit()
            log_event("EXAM_STARTED", f"Started exam '{exam.title}' (Attempt #{attempt.id})", "info")

        expires_at = ensure_utc(attempt.expires_at)

        if request.method == "POST":
            is_expired = now > (expires_at + timedelta(seconds=5))
            obtained = 0
            total = sum(q.marks for q in questions)
            selected_pairs = []

            for q in questions:
                choice = request.form.get(f"q_{q.id}", "").upper()
                if choice not in ("A", "B", "C", "D"):
                    choice = ""
                if not is_expired and choice == q.correct_answer:
                    obtained += q.marks
                elif is_expired and choice == q.correct_answer:
                    # Reject late additions after timer expiry
                    pass
                selected_pairs.append((q.id, choice))

            percentage = round((obtained / total) * 100, 2) if total > 0 else 0.0
            status_label = "Passed" if percentage >= 50 else "Needs Review"
            receipt = encrypt_field(
                json.dumps(
                    {
                        "student_id": student_id,
                        "exam_id": exam.id,
                        "obtained_marks": obtained,
                        "total_marks": total,
                        "percentage": percentage,
                        "expired": is_expired,
                        "submitted_at": now.isoformat(),
                    }
                )
            )

            attempt.status = "expired" if is_expired else "submitted"
            attempt.submitted_at = now
            result = Result(
                student_id=student_id,
                exam_id=exam.id,
                obtained_marks=obtained,
                total_marks=total,
                percentage=percentage,
                status=status_label,
                encrypted_receipt=receipt,
            )
            db.session.add(result)
            db.session.flush()
            for q_id, choice in selected_pairs:
                db.session.add(Answer(result_id=result.id, question_id=q_id, selected_answer=choice))
            db.session.commit()

            log_event(
                "EXAM_SUBMITTED_EXPIRED" if is_expired else "EXAM_SUBMITTED",
                f"Exam '{exam.title}' graded: {obtained}/{total} ({percentage}%)",
                "warning" if is_expired else "info",
            )
            return redirect(url_for("view_result", result_id=result.id))

        remaining_seconds = max(0, int((expires_at - now).total_seconds()))
        return render_template(
            "take_exam.html",
            exam=exam,
            questions=questions,
            attempt=attempt,
            remaining_seconds=remaining_seconds,
            expires_at_iso=expires_at.isoformat(),
        )

    @app.route("/student/result/<int:result_id>")
    @role_required("student")
    def view_result(result_id: int):
        result = Result.query.get_or_404(result_id)
        if result.student_id != session["user_id"]:
            log_event("UNAUTHORIZED_RESULT_VIEW", f"Blocked view of Result #{result_id}", "critical")
            abort(403)
        return render_template("result.html", result=result)

    @app.route("/student/results")
    @role_required("student")
    def result_history():
        results = Result.query.filter_by(student_id=session["user_id"]).order_by(Result.id.desc()).all()
        return render_template("result_history.html", results=results)

    # ---------- ADMIN ROUTES ----------
    @app.route("/admin/dashboard")
    @role_required("admin")
    def admin_dashboard():
        total_students = User.query.filter_by(role="student").count()
        total_exams = Exam.query.count()
        total_results = Result.query.count()
        total_logs = SecurityLog.query.count()
        recent_logs = SecurityLog.query.order_by(SecurityLog.id.desc()).limit(8).all()
        return render_template(
            "admin_dashboard.html",
            total_students=total_students,
            total_exams=total_exams,
            total_results=total_results,
            total_logs=total_logs,
            recent_logs=recent_logs,
        )

    @app.route("/admin/exams/create", methods=["GET", "POST"])
    @role_required("admin")
    def create_exam():
        if request.method == "POST":
            title = request.form.get("title", "").strip()
            subject = request.form.get("subject", "").strip()
            duration = max(1, min(240, int(request.form.get("duration", 15))))
            total_marks = max(1, int(request.form.get("total_marks", 10)))
            instructions = request.form.get("instructions", "").strip()
            status = "active" if request.form.get("status") == "active" else "inactive"

            exam = Exam(
                title=title,
                subject=subject,
                duration=duration,
                total_marks=total_marks,
                instructions=instructions,
                status=status,
            )
            db.session.add(exam)
            db.session.commit()
            log_event("EXAM_CREATED", f"Created exam '{title}' ({subject})", "info")
            flash("Examination created successfully.", "success")
            return redirect(url_for("manage_exams"))

        return render_template("create_exam.html")

    @app.route("/admin/exams")
    @role_required("admin")
    def manage_exams():
        exams = Exam.query.order_by(Exam.id.desc()).all()
        return render_template("manage_exams.html", exams=exams)

    @app.route("/admin/exams/<int:exam_id>/toggle", methods=["POST"])
    @role_required("admin")
    def toggle_exam(exam_id: int):
        exam = Exam.query.get_or_404(exam_id)
        exam.status = "inactive" if exam.status == "active" else "active"
        db.session.commit()
        log_event("EXAM_STATUS_CHANGED", f"Exam #{exam.id} set to {exam.status}", "info")
        return redirect(url_for("manage_exams"))

    @app.route("/admin/exams/<int:exam_id>/delete", methods=["POST"])
    @role_required("admin")
    def delete_exam(exam_id: int):
        exam = Exam.query.get_or_404(exam_id)
        title = exam.title
        db.session.delete(exam)
        db.session.commit()
        log_event("EXAM_DELETED", f"Deleted exam '{title}'", "warning")
        flash("Examination deleted.", "success")
        return redirect(url_for("manage_exams"))

    @app.route("/admin/exams/<int:exam_id>/questions", methods=["GET", "POST"])
    @role_required("admin")
    def add_questions(exam_id: int):
        exam = Exam.query.get_or_404(exam_id)
        if request.method == "POST":
            correct = request.form.get("correct_answer", "A").upper()
            if correct not in ("A", "B", "C", "D"):
                flash("Invalid correct answer option.", "error")
                return redirect(url_for("add_questions", exam_id=exam.id))

            q = Question(
                exam_id=exam.id,
                question_text=request.form.get("question_text", "").strip(),
                option_a=request.form.get("option_a", "").strip(),
                option_b=request.form.get("option_b", "").strip(),
                option_c=request.form.get("option_c", "").strip(),
                option_d=request.form.get("option_d", "").strip(),
                correct_answer=correct,
                marks=max(1, int(request.form.get("marks", 2))),
            )
            db.session.add(q)
            db.session.flush()
            sync_exam_marks(exam)
            db.session.commit()
            log_event("QUESTION_ADDED", f"Added MCQ to '{exam.title}'", "info")
            flash("Question added successfully.", "success")
            return redirect(url_for("add_questions", exam_id=exam.id))

        return render_template("add_questions.html", exam=exam, questions=exam.questions)

    @app.route("/admin/questions/<int:question_id>/delete", methods=["POST"])
    @role_required("admin")
    def delete_question(question_id: int):
        q = Question.query.get_or_404(question_id)
        exam = q.exam
        db.session.delete(q)
        db.session.flush()
        sync_exam_marks(exam)
        db.session.commit()
        log_event("QUESTION_DELETED", f"Deleted MCQ #{question_id}", "warning")
        return redirect(url_for("add_questions", exam_id=exam.id))

    @app.route("/admin/results")
    @role_required("admin")
    def admin_results():
        results = Result.query.order_by(Result.id.desc()).all()
        return render_template("admin_results.html", results=results)

    @app.route("/admin/security-logs")
    @role_required("admin")
    def security_logs():
        logs = SecurityLog.query.order_by(SecurityLog.id.desc()).limit(200).all()
        return render_template("security_logs.html", logs=logs)

    @app.errorhandler(403)
    def forbidden(_err):
        return render_template("base.html", error_message="403 Forbidden — You do not have permission to access this page."), 403

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True)
