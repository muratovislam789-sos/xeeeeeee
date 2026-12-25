-- =========================
-- СОЗДАНИЕ ТАБЛИЦ
-- =========================

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    full_name TEXT,
    email TEXT
);

CREATE TABLE subjects (
    id SERIAL PRIMARY KEY,
    title TEXT
);

CREATE TABLE tests (
    id SERIAL PRIMARY KEY,
    subject_id INT REFERENCES subjects(id)
);

CREATE TABLE attempts (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id),
    test_id INT REFERENCES tests(id),
    score INT,
    status TEXT,
    created_at TIMESTAMP
);

-- =========================

-- =========================

-- Задание 1
CREATE INDEX idx_users_email ON users(email);

-- Задание 2
CREATE INDEX idx_attempts_user_id ON attempts(user_id);

-- Задание 3
CREATE INDEX idx_attempts_user_created_at 
ON attempts(user_id, created_at DESC);

-- Задание 4 (partial)
CREATE INDEX idx_attempts_in_progress 
ON attempts(status)
WHERE status = 'in_progress';

-- Задание 5

CREATE INDEX idx_subjects_title ON subjects(title);

CREATE INDEX idx_tests_subject_id ON tests(subject_id);

CREATE INDEX idx_attempts_test_id ON attempts(test_id);

CREATE INDEX idx_attempts_test_score 
ON attempts(test_id, score DESC);