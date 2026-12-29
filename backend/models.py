from sqlalchemy import Boolean, Column, ForeignKey, Integer, String, DateTime, Text, JSON, UniqueConstraint
from sqlalchemy.orm import relationship
from database import Base
from datetime import datetime

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True)
    phone_number = Column(String(32), nullable=True)
    full_name = Column(String(255))
    hashed_password = Column(String(255))
    role = Column(String(32)) 
    is_active = Column(Boolean, default=True) # If False, user is "banned/deleted" but data exists
    created_at = Column(DateTime, default=datetime.utcnow) # Know exactly when they joined
    last_login = Column(DateTime, nullable=True)
    # Google OAuth subject (stable per Google account); null for email/password-only users
    google_sub = Column(String(255), nullable=True, unique=True, index=True)
    enrollments = relationship("Enrollment", back_populates="student")
    submissions = relationship("Submission", back_populates="student")
    test_results = relationship("TestResult", back_populates="student")
    
    live_sessions = relationship("LiveSession", back_populates="instructor")


class Course(Base):
    __tablename__ = "courses"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255))
    description = Column(String(1000))
    price = Column(Integer)
    image_url = Column(Text, nullable=True)
    is_published = Column(Boolean, default=False)
    instructor_id = Column(Integer, ForeignKey("users.id"))
    course_type = Column(String(32), default="standard") # 'standard' or 'coding'
    language = Column(String(64), nullable=True) # e.g., 'python', 'javascript' (for compiler)
    category = Column(String(64), nullable=True) # e.g. programming, data-science
    modules = relationship("Module", back_populates="course")
    enrollments = relationship("Enrollment", back_populates="course")
    challenges = relationship("CourseChallenge", back_populates="course")
    
class Module(Base):
    __tablename__ = "modules"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255))
    order = Column("order", Integer)
    course_id = Column(Integer, ForeignKey("courses.id"))
    
    course = relationship("Course", back_populates="modules")
    items = relationship("ContentItem", back_populates="module")

class ContentItem(Base):
    __tablename__ = "content_items"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255))
    type = Column(String(64)) 
    content = Column(String(1000), nullable=True) 
    duration = Column(Integer, nullable=True)
    is_mandatory = Column(Boolean, default=False)
    order = Column(Integer)
    module_id = Column(Integer, ForeignKey("modules.id"))
    
    instructions = Column(Text, nullable=True) 
    test_config = Column(Text, nullable=True) 
    # Optional JSON string list of resource URLs for video lessons.
    resource_links = Column(Text, nullable=True)
    # Native quiz: minimum percent required to mark lesson complete (default 70)
    pass_percent = Column(Integer, nullable=True, default=70)

    start_time = Column(DateTime, nullable=True)
    end_time = Column(DateTime, nullable=True)

    module = relationship("Module", back_populates="items")
    quiz_questions = relationship("QuizQuestion", back_populates="content_item", cascade="all, delete-orphan")
    quiz_attempts = relationship("QuizAttempt", back_populates="content_item", cascade="all, delete-orphan")


class QuizModule(Base):
    """Question bank module. Quizzes add these saved questions, then publish."""
    __tablename__ = "quiz_modules"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    creator_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    creator = relationship("User")
    quizzes = relationship("Quiz", back_populates="module")
    questions = relationship("QuizQuestion", back_populates="quiz_module")


class Quiz(Base):
    """Standalone quiz bank entry (optional course assignments)."""
    __tablename__ = "quizzes"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    image_url = Column(Text, nullable=True)
    pass_percent = Column(Integer, nullable=True, default=70)
    duration = Column(Integer, nullable=True)  # minutes
    # null / 0 = unlimited attempts per student
    max_attempts = Column(Integer, nullable=True)
    # Bumped when questions are replaced or appended so later attempts stay separate
    question_version = Column(Integer, nullable=True, default=1)
    is_published = Column(Boolean, default=False)
    creator_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    # 0 / null = free. Admin sets the amount when payment is enabled.
    price = Column(Integer, nullable=True, default=0)
    module_id = Column(Integer, ForeignKey("quiz_modules.id"), nullable=True, index=True)
    # False = published quiz stays visible to all students (existing workflow)
    restrict_to_assigned = Column(Boolean, nullable=True, default=False)

    creator = relationship("User")
    module = relationship("QuizModule", back_populates="quizzes")
    questions = relationship("QuizQuestion", back_populates="quiz", cascade="all, delete-orphan")
    attempts = relationship("QuizAttempt", back_populates="quiz", cascade="all, delete-orphan")
    assignments = relationship("QuizCourseAssignment", back_populates="quiz", cascade="all, delete-orphan")
    student_access = relationship("QuizStudentAccess", back_populates="quiz", cascade="all, delete-orphan")
    module_selections = relationship("QuizModuleSelection", back_populates="quiz", cascade="all, delete-orphan")


class QuizModuleSelection(Base):
    """Modules whose saved questions were added into a quiz."""
    __tablename__ = "quiz_module_selections"
    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id"), nullable=False, index=True)
    module_id = Column(Integer, ForeignKey("quiz_modules.id"), nullable=False, index=True)

    quiz = relationship("Quiz", back_populates="module_selections")
    module = relationship("QuizModule")
    __table_args__ = (UniqueConstraint("quiz_id", "module_id", name="uq_quiz_module_selection"),)


class QuizStudentAccess(Base):
    """Admin assignment of a quiz to a student: free grant or payment required."""
    __tablename__ = "quiz_student_access"
    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    # granted = admin gave access without payment; payment_required = student must pay
    access_type = Column(String(32), nullable=False, default="granted")
    is_paid = Column(Boolean, nullable=True, default=False)
    assigned_at = Column(DateTime, default=datetime.utcnow)
    paid_at = Column(DateTime, nullable=True)

    quiz = relationship("Quiz", back_populates="student_access")
    student = relationship("User")
    __table_args__ = (UniqueConstraint("quiz_id", "user_id", name="uq_quiz_student_access"),)


class QuizCourseAssignment(Base):
    __tablename__ = "quiz_course_assignments"
    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id"), nullable=False, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False, index=True)

    quiz = relationship("Quiz", back_populates="assignments")
    course = relationship("Course")
    __table_args__ = (UniqueConstraint("quiz_id", "course_id", name="uq_quiz_course"),)


class QuizQuestion(Base):
    __tablename__ = "quiz_questions"
    id = Column(Integer, primary_key=True, index=True)
    # Lesson quiz (module content), bank quiz, OR quiz-module question bank
    content_item_id = Column(Integer, ForeignKey("content_items.id"), nullable=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id"), nullable=True, index=True)
    quiz_module_id = Column(Integer, ForeignKey("quiz_modules.id"), nullable=True, index=True)
    # Module a bank-quiz question was copied from; groups the quiz into sections
    source_module_id = Column(Integer, nullable=True)
    source_module_title = Column(String(255), nullable=True)
    prompt = Column(Text, nullable=False)
    # single | true_false | multi | matching
    question_type = Column(String(32), nullable=False, default="single")
    order = Column(Integer, default=0)
    points = Column(Integer, default=1)
    # Shown to students only after submit (in results review); all optional
    explanation = Column(Text, nullable=True)
    justification = Column(Text, nullable=True)
    justification_link = Column(Text, nullable=True)
    # False = retired after a replace; kept so old attempt answers still resolve
    is_active = Column(Boolean, nullable=True, default=True)

    content_item = relationship("ContentItem", back_populates="quiz_questions")
    quiz = relationship("Quiz", back_populates="questions")
    quiz_module = relationship("QuizModule", back_populates="questions")
    options = relationship("QuizOption", back_populates="question", cascade="all, delete-orphan")


class QuizOption(Base):
    __tablename__ = "quiz_options"
    id = Column(Integer, primary_key=True, index=True)
    question_id = Column(Integer, ForeignKey("quiz_questions.id"), nullable=False, index=True)
    label = Column(String(1000), nullable=False)
    is_correct = Column(Boolean, default=False)
    order = Column(Integer, default=0)
    # matching: "left" | "right"; pairs share the same match_key
    match_side = Column(String(16), nullable=True)
    match_key = Column(String(64), nullable=True)

    question = relationship("QuizQuestion", back_populates="options")


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"
    id = Column(Integer, primary_key=True, index=True)
    content_item_id = Column(Integer, ForeignKey("content_items.id"), nullable=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id"), nullable=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    score = Column(Integer, default=0)
    max_score = Column(Integer, default=0)
    percent = Column(Integer, default=0)
    question_version = Column(Integer, nullable=True, default=1)
    started_at = Column(DateTime, default=datetime.utcnow)
    submitted_at = Column(DateTime, default=datetime.utcnow)

    content_item = relationship("ContentItem", back_populates="quiz_attempts")
    quiz = relationship("Quiz", back_populates="attempts")
    student = relationship("User")
    answers = relationship("QuizAnswer", back_populates="attempt", cascade="all, delete-orphan")


class QuizAnswer(Base):
    __tablename__ = "quiz_answers"
    id = Column(Integer, primary_key=True, index=True)
    attempt_id = Column(Integer, ForeignKey("quiz_attempts.id"), nullable=False, index=True)
    question_id = Column(Integer, ForeignKey("quiz_questions.id"), nullable=False, index=True)
    selected_option_ids = Column(Text, nullable=True)  # JSON list of option ids OR match map
    is_correct = Column(Boolean, default=False)
    points_awarded = Column(Integer, default=0)

    attempt = relationship("QuizAttempt", back_populates="answers")
    question = relationship("QuizQuestion")

class Enrollment(Base):
    __tablename__ = "enrollments"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    course_id = Column(Integer, ForeignKey("courses.id"))
    enrolled_at = Column(DateTime, default=datetime.utcnow)
    
    enrollment_type = Column(String(32), default="paid") 
    expiry_date = Column(DateTime, nullable=True)    
    
    student = relationship("User", back_populates="enrollments") 
    course = relationship("Course", back_populates="enrollments") 

class Submission(Base):
    __tablename__ = "submissions"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    content_item_id = Column(Integer, ForeignKey("content_items.id"))
    drive_link = Column(String(1000))
    status = Column(String(32), default="Pending")
    submitted_at = Column(DateTime, default=datetime.utcnow)
    
    student = relationship("User", back_populates="submissions")
    assignment = relationship("ContentItem")

# Code arena
class CodeTest(Base):
    __tablename__ = "code_tests"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255))
    pass_key = Column(String(128))
    time_limit = Column(Integer) # In minutes
    instructor_id = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)
    
    problems = relationship("Problem", back_populates="test")
    results = relationship("TestResult", back_populates="test")

class Problem(Base):
    __tablename__ = "problems"
    id = Column(Integer, primary_key=True, index=True)
    test_id = Column(Integer, ForeignKey("code_tests.id"))
    title = Column(String(255))
    description = Column(Text)
    difficulty = Column(String(32))
    test_cases = Column(Text) # Stored as JSON string
    
    test = relationship("CodeTest", back_populates="problems")

class TestResult(Base):
    __tablename__ = "test_results"
    id = Column(Integer, primary_key=True, index=True)
    test_id = Column(Integer, ForeignKey("code_tests.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    score = Column(Integer)
    problems_solved = Column(Integer)
    time_taken = Column(String(64)) # "45 mins"
    submitted_at = Column(DateTime, default=datetime.utcnow)
    
    student = relationship("User", back_populates="test_results")
    test = relationship("CodeTest", back_populates="results")

class LiveSession(Base):
    __tablename__ = "live_sessions"
    id = Column(Integer, primary_key=True, index=True)
    instructor_id = Column(Integer, ForeignKey("users.id"))
    youtube_url = Column(String(1000))
    topic = Column(String(255))
    is_active = Column(Boolean, default=True)
    started_at = Column(DateTime, default=datetime.utcnow)

    instructor = relationship("User", back_populates="live_sessions")
    
class CourseChallenge(Base):
    __tablename__ = "course_challenges"
    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"))
    title = Column(String(255))
    description = Column(Text)
    difficulty = Column(String(32)) # "Easy", "Medium", "Hard"
    test_cases = Column(Text) # JSON String: [{"input": "...", "output": "...", "hidden": false}]
    function_name = Column(String(128), default="solution") # For function wrapping if needed
    
    course = relationship("Course", back_populates="challenges")
    progress = relationship("ChallengeProgress", back_populates="challenge")

class ChallengeProgress(Base):
    __tablename__ = "challenge_progress"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    challenge_id = Column(Integer, ForeignKey("course_challenges.id"))
    is_solved = Column(Boolean, default=False)
    solved_at = Column(DateTime, default=datetime.utcnow)
    user_code = Column(Text, nullable=True) # Save their last successful code

    challenge = relationship("CourseChallenge", back_populates="progress")


class LessonProgress(Base):
    __tablename__ = "lesson_progress"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    content_item_id = Column(Integer, ForeignKey("content_items.id"))
    is_completed = Column(Boolean, default=True)
    completed_at = Column(DateTime, default=datetime.utcnow)

    violation_count = Column(Integer, default=0)
    is_terminated = Column(Boolean, default=False)
    
    user = relationship("User")
    content_item = relationship("ContentItem")

class UserCertificate(Base):
    __tablename__ = "user_certificates"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    course_id = Column(Integer, ForeignKey("courses.id"))
    certificate_id = Column(String(64), unique=True, index=True)
    recipient_name = Column(String(255), nullable=True)
    body_text = Column(Text, nullable=True)
    issued_at = Column(DateTime, default=datetime.utcnow)
    pdf_url = Column(String(1000), nullable=True)
    status = Column(String(32), default="PENDING")
    email_status = Column(String(32), default="PENDING")

    user = relationship("User")
    course = relationship("Course")
    __table_args__ = (UniqueConstraint("user_id", "course_id", name="uq_user_course_certificate"),)


class CertificateIdSequence(Base):
    __tablename__ = "certificate_id_sequences"
    prefix = Column(String(32), primary_key=True)
    next_number = Column(Integer, default=10001) 

class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    title = Column(String(255))
    message = Column(String(2000))
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", backref="notifications")


class Coupon(Base):
    """Discount codes students can apply before course payment."""
    __tablename__ = "coupons"
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(64), unique=True, index=True, nullable=False)
    # percent | flat
    discount_type = Column(String(16), default="percent", nullable=False)
    discount_value = Column(Integer, nullable=False)  # percent 1-100, or INR flat amount
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=True)  # null = all courses
    max_uses = Column(Integer, nullable=True)
    used_count = Column(Integer, default=0)
    min_amount = Column(Integer, nullable=True)  # minimum course price in INR
    is_active = Column(Boolean, default=True)
    expires_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    course = relationship("Course")


class CouponRedemption(Base):
    __tablename__ = "coupon_redemptions"
    id = Column(Integer, primary_key=True, index=True)
    coupon_id = Column(Integer, ForeignKey("coupons.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    order_id = Column(String(128), nullable=True)
    original_amount = Column(Integer, nullable=False)
    discount_amount = Column(Integer, nullable=False)
    final_amount = Column(Integer, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (UniqueConstraint("coupon_id", "user_id", "course_id", name="uq_coupon_user_course"),)