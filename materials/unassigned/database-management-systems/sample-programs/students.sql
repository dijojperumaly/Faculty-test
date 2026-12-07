-- DEMONSTRATION SCRIPT - not an official resource
CREATE TABLE department (
    dept_id   INTEGER PRIMARY KEY,
    dept_name VARCHAR(50) NOT NULL
);

CREATE TABLE student (
    student_id INTEGER PRIMARY KEY,
    name       VARCHAR(80) NOT NULL,
    dept_id    INTEGER REFERENCES department(dept_id)
);

INSERT INTO department VALUES (1, 'Computer Science');
INSERT INTO department VALUES (2, 'Electronics');

INSERT INTO student VALUES (101, 'Sample Student A', 1);
INSERT INTO student VALUES (102, 'Sample Student B', 2);

SELECT s.name, d.dept_name
FROM student s JOIN department d ON s.dept_id = d.dept_id;
