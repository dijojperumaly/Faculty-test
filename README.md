# Faculty Curriculum Management System

A personal academic resource portal for **Dijo J Perumaly**, Department of Computer Science and Engineering, **Viswajyothi College of Engineering and Technology (VJCET)**. Students browse notes, assignments, programs and question papers by *Academic Year → Branch → Semester → Subject → Module*.

## 1. Project overview
- Five pages: Home, Subjects, Subject details, Academic Archive, Faculty Profile.
- All content comes from small JSON files. **Adding materials never needs code changes.**
- Light and dark mode, mobile friendly, no tracking, no external services.

## 2. Technology stack
HTML5, CSS3, vanilla JavaScript, local JSON files. No frameworks, build tools, npm, backend or database.

## 3. Directory structure
```
faculty-curriculum-management/
├── index.html  subjects.html  subject.html  archive.html  profile.html
├── css/style.css
├── js/config.js        <- faculty details (edit this)
├── js/app.js           <- application logic (no edits needed)
├── assets/faculty-photo.jpg   college-logo.png   (placeholders)
└── materials/
    ├── academic-index.json    <- list of every subject
    └── unassigned/            <- subjects whose year/branch/semester are not yet confirmed
        └── database-management-systems/
            ├── subject.json   materials.json
            ├── syllabus/  assignments/  lab-materials/  sample-programs/
            ├── modules/module-01/ module-02/ module-03/
            ├── question-papers/internal-examinations/  previous-university-papers/
            └── references/  additional-resources/
```
Confirmed subjects follow `materials/<academic-year>/<branch>/<semester>/<subject-folder>/`, for example `materials/2026-2027/CSE/S5/database-management-systems/`.

## 4. Customising faculty details
Open `js/config.js`. Change names, biography, expertise, contact details, colours and `currentAcademicYear`. Empty values (`""` or `[]`) hide that section. Research interests and the LinkedIn URL are currently empty, so they are hidden; paste the exact URL into `links.linkedin` to show it.

## 5. Replacing the photograph and logo
Overwrite `assets/faculty-photo.jpg` and `assets/college-logo.png` with your real files (same names), or change the paths in `config.js`. The current images are placeholders.

## 6. Running locally
The site **must be served over HTTP**; opening the HTML files by double-click blocks JSON loading.
- VS Code: install *Live Server*, right-click `index.html`, choose *Open with Live Server*.
- Or, in this folder: `python3 -m http.server 8000` then visit http://localhost:8000.

Any static host (GitHub Pages, Netlify, an institute web server) also works: upload the whole folder.

## 7. Adding a new academic year
1. Create `materials/2027-2028/`.
2. Add branch, semester and subject folders inside it (see 8–10).
3. Register each subject in `academic-index.json` (see 14).
4. When you change `currentAcademicYear` in `config.js` to `2027-2028`, earlier years move to the Archive automatically.

## 8. Adding a new branch
Create a folder under the year, e.g. `materials/2026-2027/ECE/`, and register at least one subject with `"branch": "ECE"`. The branch filter is built from the index, so nothing else is needed.

## 9. Adding a new semester
Create e.g. `materials/2026-2027/CSE/S5/` and register a subject with `"semester": "S5"`.

## 10. Adding a new subject
1. Create `materials/2026-2027/CSE/S5/computer-networks/` (lowercase, hyphens, no spaces).
2. Copy the folder layout from section 3 (create only the module folders you need).
3. Create `subject.json` and `materials.json` (11 and 15).
4. Add it to `academic-index.json` (14).

## 11. Subject metadata (`subject.json`)
```json
{
  "subjectName": "Computer Networks",
  "subjectCode": "CST 306",
  "academicYear": "2026-2027",
  "branch": "CSE",
  "semester": "S5",
  "scheme": "2019",
  "description": "Short description of the subject.",
  "modules": [
    { "id": "module-01", "name": "Introduction" },
    { "id": "module-02", "name": "Data Link Layer" }
  ]
}
```
Use the official code, scheme and module names only when you have confirmed them. If unknown, set `"subjectCode": null`, `"scheme": null` and use "Module 1", "Module 2". Set `"modulesConfirmed": false` to show a "placeholder" note.

## 12. Adding a module
Create `modules/module-04/`, add `{ "id": "module-04", "name": "..." }` to `subject.json`, and register its files in `materials.json` with `"module": "module-04"`.

## 13. Adding learning materials
1. Put the file in the subject folder, e.g. `modules/module-02/relational-model.pdf`.
2. Add an entry to `materials.json` (15).
3. Refresh the browser.

Supported types: PDF, DOC/DOCX, PPT/PPTX, TXT, MD, JPG/PNG/WebP, Python/C/C++/Java/JavaScript/SQL, CSV, XLS/XLSX, ZIP. PDFs, images, text, Markdown, CSV and source code have **Preview**; all have **Download**. Source code is shown as text and never executed.

## 14. Updating `academic-index.json`
```json
{
  "id": "2026-2027-cse-s5-computer-networks",
  "academicYear": "2026-2027",
  "branch": "CSE",
  "semester": "S5",
  "subjectName": "Computer Networks",
  "subjectCode": "CST 306",
  "path": "materials/2026-2027/CSE/S5/computer-networks/"
}
```
- `id` must be unique, using only letters, digits and hyphens.
- `path` must start with `materials/` and end at the subject folder.
- Subjects with unknown placement use `"unassigned"` for year, branch and semester and `null` for the code.

## 15. Updating `materials.json`
```json
{
  "materials": [
    { "title": "Relational Model", "category": "modules", "module": "module-02",
      "type": "Lecture Notes", "file": "modules/module-02/relational-model.pdf",
      "description": "Tables, keys and relations." },
    { "title": "Assignment 1", "category": "assignments", "type": "Assignment",
      "file": "assignments/assignment-01.pdf", "description": "Practice questions." }
  ]
}
```
- `file` is relative to the subject folder. Spaces and special characters are fine.
- Materials with `"module"` appear inside that module; others are grouped by `category`.
- Common categories: `syllabus`, `modules`, `presentations`, `assignments`, `lab-materials`, `sample-programs`, `question-papers`, `references`, `additional-resources`. Any new category name appears automatically.

## 16. Removing or renaming materials
Delete or rename the file, then remove or update its `"file"` (and title) in `materials.json`. Renamed files must be updated there, or the Preview will show an error.

## 17. Troubleshooting
| Problem | Fix |
|---|---|
| "Data files could not be fetched" or blank page | Serve over HTTP (section 6), not `file://`. |
| Subject missing | Check the entry in `academic-index.json` and that the `id` is unique and `path` is correct. |
| Subject page empty or errors | `subject.json` must exist in the folder and be valid JSON (check commas and quotes). |
| Preview says file could not be loaded | The `file` path in `materials.json` does not match the real file name (case matters on servers). |
| Changes not showing | Hard refresh (Ctrl+Shift+R). |
| JSON error | Paste the file into a JSON validator to find the missing comma or quote. |

## Demonstration content and privacy
Sample files (notes, practice questions, assignments, programs) are **original demonstration materials**, labelled as such, and are not official VJCET or university resources. Publish only materials you are authorised to share. Do not upload confidential exam papers, answer keys, student data or passwords.
