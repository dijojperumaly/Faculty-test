/* ==========================================================================
   Faculty configuration — the ONLY file you edit to personalise the portal
   for a different faculty member. Subjects, branches, semesters and
   materials live in /materials and never need to be listed here.
   Leave a value empty ("" or []) to hide it from the website.
   ========================================================================== */
window.FACULTY_CONFIG = {
  siteTitle: "Dijo J Perumaly | Academic Resource Portal",
  welcomeMessage:
    "Welcome to my academic resource portal. Explore learning materials, practical programs, assignments and academic resources.",

  college: {
    name: "Viswajyothi College of Engineering and Technology",
    shortName: "VJCET",
    website: "https://vjcet.org/",
    logo: "assets/college-logo.png"          // replace with the official logo
  },

  faculty: {
    name: "Dijo J Perumaly",
    designation: "Computer Programmer",
    department: "Computer Science and Engineering",
    photo: "assets/faculty-photo.jpg",        // replace with your photograph
    qualifications: ["MCA (2022)", "BCA (2019)"],
    teachingExperience: "4 years",
    bio:
      "Dijo J Perumaly is a Computer Programmer in the Department of Computer Science and Engineering at VJCET, " +
      "with four years of teaching experience. He holds an MCA and BCA and is interested in practical programming, " +
      "software development and technology-driven education. He is also the Founder and Managing Director of Perumalil Creative.",
    expertise: [
      "Python", "C", "Database management", "Project management",
      "Web and software development", "Android development", "AI and prompt engineering"
    ],
    researchInterests: [],                    // not provided — section stays hidden
    publications: [],                         // e.g. [{ title: "", venue: "", year: "", url: "" }]
    achievements: [
      "AI-Integrated Digital Marketing certification (Tuem Hub)",
      "Advanced Premiere Pro certification (Root Media)",
      "Founder and Managing Director, Perumalil Creative"
    ],
    contact: {
      email: "dijo@vjcet.org",
      phone: "+91 99460 20724"                // optional
    },
    links: {
      linkedin: "",                           // add the exact profile URL to show it
      googleScholar: ""
    }
  },

  currentAcademicYear: "2026-2027",           // years before this appear in the Academic Archive

  theme: {
    primary: "#192A56",
    accent: "#6B5FCC"
  }
};
