/* =========================================================================
   Content extensions (phase 3): Help Centre, support tickets, school
   policies, consent purposes and Data & Compliance sample records.
   All policy wording is SAMPLE text for the demo, drafted against the
   DPDP Act 2023 / DPDP Rules 2025, CBSE Affiliation Bye-Laws 2018 and
   NCPCR guidance. It is not legal advice and must be reviewed by the
   school before real use.
   Loaded after content-plus.js.
   ========================================================================= */
(function () {
  'use strict';
  const DB = window.DB;
  const ALL = ['student', 'teacher', 'parent', 'admin'];

  /* ---------------- Help Centre ---------------- */
  DB.helpTopics = [
    { id: 'start', label: 'Getting started', icon: 'sparkles', tint: 'indigo', roles: ALL },
    { id: 'account', label: 'Account & sign-in', icon: 'lock', tint: 'blue', roles: ALL },
    { id: 'learning', label: 'Learning & practice', icon: 'brain', tint: 'violet', roles: ['student', 'teacher', 'parent'] },
    { id: 'classroom', label: 'Assignments & tests', icon: 'clipboard', tint: 'teal', roles: ALL },
    { id: 'whiteboard', label: 'Whiteboard', icon: 'pen', tint: 'pink', roles: ['student', 'teacher'] },
    { id: 'communication', label: 'Messages & notifications', icon: 'message', tint: 'amber', roles: ALL },
    { id: 'fees', label: 'Fees & payments', icon: 'wallet', tint: 'good', roles: ['parent', 'admin'] },
    { id: 'privacy', label: 'Privacy & your data', icon: 'shield', tint: 'indigo', roles: ALL },
    { id: 'safety', label: 'Safety & wellbeing', icon: 'heart', tint: 'pink', roles: ALL },
    { id: 'admin', label: 'School administration', icon: 'school', tint: 'amber', roles: ['admin'] }
  ];

  // page: the screen this answer belongs to (used for "Help for this page")
  DB.faqs = [
    { id: 'f-login', topic: 'account', roles: ALL, page: null, q: 'I forgot my password. How do I sign in?', a: 'On the sign-in screen choose “Forgot password” and enter your registered email or phone. A reset link valid for 30 minutes is sent to you. Students in LKG – Class V sign in with the class code from their teacher, so ask the class teacher to reset it.' },
    { id: 'f-classcode', topic: 'account', roles: ['student', 'teacher'], page: null, q: 'What is a class code?', a: 'Younger students (LKG – Class V) sign in with a class code such as DPC-8A-xxxx, then pick their name and enter a simple password. Teachers can see the code for each class under Grades & Classes.' },
    { id: 'f-2fa', topic: 'account', roles: ['teacher', 'parent', 'admin'], page: 'profile', q: 'How do I turn on two-factor authentication?', a: 'Go to Profile & Settings → Security and switch on “Two-factor authentication”. We recommend it for all staff accounts and for parents who pay fees online.' },
    { id: 'f-sessions', topic: 'account', roles: ALL, page: 'profile', q: 'I think someone else used my account. What should I do?', a: 'Open Profile & Settings → Security, sign out every session you do not recognise and change your password. Then raise a request to the IT Helpdesk so we can check the access log for your account.' },
    { id: 'f-start-student', topic: 'start', roles: ['student'], page: 'dashboard', q: 'Where do I start each day?', a: 'Your dashboard shows homework that is due, your learning streak and the skills your teachers recommend. Start with anything marked “Due today”, then practise one recommended skill.' },
    { id: 'f-start-parent', topic: 'start', roles: ['parent'], page: 'dashboard', q: 'How do I switch between my children?', a: 'Use the child selector at the top of the screen. Every page (marks, attendance, fees, messages) then shows information for the selected child.' },
    { id: 'f-start-teacher', topic: 'start', roles: ['teacher'], page: 'dashboard', q: 'How do I set up my first week?', a: 'Check your timetable, create a lesson in the Lesson Builder, assign practice from the Question Bank and open the Gradebook to see your classes. The quick-start guide on this page walks you through it in five steps.' },
    { id: 'f-start-admin', topic: 'start', roles: ['admin'], page: 'dashboard', q: 'What should I configure before the term begins?', a: 'Confirm the academic year and terms, map teachers to subjects and classes, publish timetables and review the Data & Compliance overview so policies and consents are up to date.' },
    { id: 'f-smartscore', topic: 'learning', roles: ['student', 'teacher', 'parent'], page: 'practice', q: 'What is SmartScore?', a: 'SmartScore shows how well a skill has been mastered, from 0 to 100. It rises faster for correct answers on harder questions and drops a little for mistakes, so 100 means the skill is truly mastered, not just attempted.' },
    { id: 'f-tutor', topic: 'learning', roles: ['parent'], page: 'tutor', q: 'Is the AI Tutor safe for my child to use?', a: 'The AI Tutor only answers questions about school subjects, never asks for personal details and is available only when the parent has given consent for it. Teachers can review conversations. See the AI Tutor & Learning Analytics policy for details.' },
    { id: 'f-offline', topic: 'learning', roles: ['student', 'parent'], page: 'library', q: 'Can I use the digital textbooks without internet?', a: 'Chapters you have opened recently are kept on your device for offline reading. Practice, labs and the AI Tutor need an internet connection.' },
    { id: 'f-late', topic: 'classroom', roles: ['student', 'parent'], page: 'assignments', q: 'What happens if homework is submitted late?', a: 'You can still submit after the due date. The assignment is marked “Late” and your teacher decides whether marks are reduced. If you were absent, message the teacher or raise a request so it can be excused.' },
    { id: 'f-marks-query', topic: 'classroom', roles: ['student', 'parent'], page: 'gradebook', q: 'I think a mark is wrong. How do I query it?', a: 'Raise a request under Help & Support → My Requests and choose “Assignment or marks query”. It goes straight to the subject teacher, who replies within 2 working days.' },
    { id: 'f-assign-create', topic: 'classroom', roles: ['teacher'], page: 'assignments', q: 'Can I assign work to just one group of students?', a: 'Yes. When creating an assignment, choose “Group: Needs Support”, “Group: Advanced Learners” or pick individual students under “Assign to”.' },
    { id: 'f-wb-share', topic: 'whiteboard', roles: ['teacher'], page: 'whiteboard', q: 'How do students see my whiteboard?', a: 'Open a board and choose “Share with class”. Students of that class then find it under Classroom → Class Boards. Use “Go live” during a lesson to show your board in real time; students can raise a hand, type a doubt in the class chat or record it with the microphone. You can reply, lower hands and pause the chat.' },
    { id: 'f-wb-lesson', topic: 'whiteboard', roles: ['teacher'], page: 'lesson-builder', q: 'Can I add a whiteboard to a lesson?', a: 'Yes. In the Lesson Builder add a “Whiteboard” block and pick one of your saved boards. It appears in projector mode and in the printed lesson.' },
    { id: 'f-wb-student', topic: 'whiteboard', roles: ['student'], page: 'whiteboard', q: 'Can I draw on my teacher\'s board?', a: 'Teacher boards are view-only, but you can choose “Make a copy” to get your own version in “My boards” and add your own notes.' },
    { id: 'f-wb-doubt', topic: 'whiteboard', roles: ['student'], page: 'whiteboard', q: 'How do I ask a doubt in a live class?', a: 'Join the live board from Classroom → Class Boards. Type your doubt in the class chat, or press the microphone to record it (up to 30 seconds), listen to it and send. You can also raise your hand.' },
    { id: 'f-notif', topic: 'communication', roles: ALL, page: 'notifications', q: 'I am getting too many notifications.', a: 'Go to Profile & Settings → Preferences. For each type of update you can choose instant, daily digest or off. Safety and fee alerts cannot be switched off.' },
    { id: 'f-msg-hours', topic: 'communication', roles: ['parent', 'teacher'], page: 'messages', q: 'When will a teacher reply to my message?', a: 'Teachers reply within 2 working days, between 8:00 am and 6:00 pm. For anything urgent about your child\'s safety, call the school office directly.' },
    { id: 'f-fee-receipt', topic: 'fees', roles: ['parent', 'admin'], page: 'fees', q: 'Where can I download a fee receipt?', a: 'Open Fee Payments and choose the receipt icon next to any paid instalment. Receipts are also emailed to the registered email address.' },
    { id: 'f-fee-refund', topic: 'fees', roles: ['parent', 'admin'], page: 'fees', q: 'How do refunds work if my child leaves school?', a: 'Refunds follow the school\'s Fee & Refund Policy. Raise a request with the category “Fees & receipts” and the accounts team will confirm the amount and timeline.' },
    { id: 'f-privacy-what', topic: 'privacy', roles: ALL, page: 'policies', q: 'What personal data does the school keep?', a: 'For students: identity and contact details, class and attendance records, marks and report cards, learning activity in the platform, and fee records. The full list, and why each is needed, is in the Privacy Notice.' },
    { id: 'f-privacy-download', topic: 'privacy', roles: ALL, page: 'profile', q: 'How do I get a copy of my data?', a: 'Go to Profile & Settings → Privacy & Data and choose “Download my data”. Parents can also request a copy of their child\'s records; the school responds within 30 days.' },
    { id: 'f-privacy-consent', topic: 'privacy', roles: ['parent', 'admin'], page: 'profile', q: 'Can I withdraw consent I gave earlier?', a: 'Yes, at any time, as easily as you gave it. Open Profile & Settings → Privacy & Data and switch off the purpose. Core school services (attendance, marks, report cards) do not depend on consent because the school needs them to educate your child.' },
    { id: 'f-privacy-erase', topic: 'privacy', roles: ['parent', 'teacher', 'admin'], page: 'profile', q: 'Can I ask the school to delete our data?', a: 'You can request erasure under Profile & Settings → Privacy & Data. Optional data (photos, recordings, AI Tutor history) is deleted. Records the school must keep by law, such as report cards and transfer certificates, are retained for the required period.' },
    { id: 'f-privacy-officer', topic: 'privacy', roles: ALL, page: 'policies', q: 'Who do I contact about a privacy concern?', a: 'Write to the Data Protection & Grievance Officer at privacy@dynpro.example or raise a request with the category “Data & privacy request”. Every complaint gets a reference number and a written reply.' },
    { id: 'f-safety-report', topic: 'safety', roles: ALL, page: 'concern', q: 'How do I report bullying or something that made me feel unsafe?', a: 'Use Help & Support → Report a Concern. Only the safeguarding team can see what you write, and students can choose to report anonymously. If someone is in danger right now, call 112, or Childline on 1098.' },
    { id: 'f-safety-who', topic: 'safety', roles: ALL, page: 'concern', q: 'Who reads the concerns I report?', a: 'Bullying reports go to the Anti-Bullying Committee and concerns about an adult\'s behaviour go directly to the POCSO / Child Protection Committee. Teachers do not see reports unless the committee asks them to help.' },
    { id: 'f-admin-roles', topic: 'admin', roles: ['admin'], page: 'teachers', q: 'How do I give a new teacher access?', a: 'Add the teacher under Administration → Teachers, then map them to subjects and classes under Subjects & Teacher Mapping. They receive an invitation email to set a password.' },
    { id: 'f-admin-dsr', topic: 'admin', roles: ['admin'], page: 'data-requests', q: 'How quickly must we answer a data request?', a: 'The school\'s internal target is 30 days for access, correction and erasure requests, with an acknowledgement within 2 working days. Overdue requests are flagged in red under Data & Compliance → Data Requests.' },
    { id: 'f-admin-breach', topic: 'admin', roles: ['admin'], page: 'incidents', q: 'What do we do if personal data is leaked?', a: 'Log it under Data & Compliance → Incidents & Breaches. The checklist guides you through containment, reporting the cyber incident to CERT-In within 6 hours, informing the Data Protection Board and telling the families affected.' }
  ];

  DB.quickGuides = {
    student: [
      { title: 'Your first day on DynPro Campus', mins: 3, steps: [['Look at your dashboard to see what is due today', 'dashboard'], ['Open My Courses to find your subjects', 'courses'], ['Practise one recommended skill', 'practice'], ['Check your teacher\'s board in Class Boards', 'whiteboard'], ['See your rewards and streak', 'gamification']] },
      { title: 'Submitting homework', mins: 2, steps: [['Open Assignments', 'assignments'], ['Choose the assignment and read the instructions'], ['Attach your work or answer online'], ['Press Submit and look for the green “Submitted” badge']] }
    ],
    teacher: [
      { title: 'Set up your first week', mins: 5, steps: [['Check your timetable', 'timetable'], ['Build a lesson with drag-and-drop blocks', 'lesson-builder'], ['Draw a worked example on the whiteboard', 'whiteboard'], ['Assign practice to your class', 'assignments'], ['Review marks in the Gradebook', 'gradebook']] },
      { title: 'Handling parent requests', mins: 3, steps: [['Open Parent & Student Tickets', 'support-desk'], ['Reply using a quick response or your own words'], ['Set the status to Resolved when done'], ['Use Parent Messages for ongoing conversations', 'messages']] }
    ],
    parent: [
      { title: 'Getting started as a parent', mins: 3, steps: [['Review your child\'s dashboard', 'dashboard'], ['Read the weekly report', 'weekly-report'], ['Message a teacher', 'messages'], ['Review your privacy choices', 'profile:privacy'], ['Pay fees online', 'fees']] },
      { title: 'Getting help from the school', mins: 2, steps: [['Search the Help Centre first', 'help'], ['Raise a request: it goes to the right team automatically', 'support'], ['Track replies under My Requests', 'support'], ['For bullying or safety, use Report a Concern', 'concern']] }
    ],
    admin: [
      { title: 'Term start checklist', mins: 6, steps: [['Confirm academic year and terms', 'academic-years'], ['Map teachers to classes', 'academic-setup'], ['Publish timetables', 'timetable'], ['Publish updated policies', 'policies'], ['Review the compliance overview', 'compliance']] },
      { title: 'Running the support desk', mins: 4, steps: [['Open the Support Desk queue', 'support-desk'], ['Assign tickets to teams'], ['Watch tickets that are close to their response target'], ['Review reports about unsafe places in the Concerns tab', 'support-desk:concerns']] }
    ]
  };

  DB.supportContacts = [
    { id: 'office', name: 'School Office', who: 'Admissions, certificates, transport', phone: '+91 80 4000 2100', email: 'office@dynpro.example', hours: 'Mon–Sat · 8:00–16:00', icon: 'school', tint: 'amber', roles: ALL },
    { id: 'it', name: 'IT Helpdesk', who: 'Sign-in, passwords, devices, app problems', phone: '+91 80 4000 2150', email: 'it.helpdesk@dynpro.example', hours: 'Mon–Sat · 7:30–17:00', icon: 'monitor', tint: 'blue', roles: ALL },
    { id: 'accounts', name: 'Accounts & Fees', who: 'Fee receipts, refunds, concessions', phone: '+91 80 4000 2120', email: 'accounts@dynpro.example', hours: 'Mon–Fri · 9:00–15:00', icon: 'wallet', tint: 'good', roles: ['parent', 'admin'] },
    { id: 'counsellor', name: 'Student Counsellor', who: 'Ms. Shalini Rao · wellbeing and guidance', phone: '+91 80 4000 2177', email: 'counsellor@dynpro.example', hours: 'Mon–Fri · 9:00–15:30', icon: 'heart', tint: 'pink', roles: ALL },
    { id: 'pocso', name: 'Child Protection (POCSO) Committee', who: 'Chair: Dr. Meera Iyer, Principal', phone: '+91 80 4000 2199', email: 'safeguarding@dynpro.example', hours: 'Confidential · any time', icon: 'shield', tint: 'bad', roles: ALL },
    { id: 'dpo', name: 'Data Protection & Grievance Officer', who: 'Ms. Revathi Nair', phone: '+91 80 4000 2188', email: 'privacy@dynpro.example', hours: 'Reply within 2 working days', icon: 'lock', tint: 'indigo', roles: ALL },
    { id: 'vendor', name: 'DynPro Platform Support', who: 'For school administrators', phone: '1800 200 3300', email: 'support@dynpro.example', hours: '24 × 7 for critical issues', icon: 'lifebuoy', tint: 'violet', roles: ['admin'] }
  ];

  /* ---------------- Support tickets ---------------- */
  // Request categories per role → team that receives it and response target
  DB.ticketCategories = {
    student: [['Sign-in or password', 'IT Helpdesk'], ['Assignment or marks query', 'Class teacher'], ['Technical problem in the app', 'IT Helpdesk'], ['Something else', 'Class teacher']],
    parent: [['Academic query', 'Class teacher'], ['Attendance correction', 'Class teacher'], ['Fees & receipts', 'Accounts'], ['Transport', 'School office'], ['Certificates & documents', 'School office'], ['App or sign-in problem', 'IT Helpdesk'], ['Data & privacy request', 'Data Protection Officer']],
    teacher: [['Timetable or substitution', 'Academic coordinator'], ['Classroom device / projector', 'IT Helpdesk'], ['Account or access', 'IT Helpdesk'], ['Content or curriculum', 'Academic coordinator'], ['HR & leave', 'School office']],
    admin: [['Platform bug', 'DynPro Support'], ['Feature request', 'DynPro Support'], ['Billing & subscription', 'DynPro Accounts'], ['Data export or integration', 'DynPro Support']]
  };
  DB.ticketSLA = { High: ['4 hours', '1 working day'], Normal: ['1 working day', '3 working days'], Low: ['2 working days', '5 working days'] };
  DB.cannedReplies = ['Thank you for reaching out. We are looking into this and will update you shortly.', 'This has been corrected. Please refresh the page and let us know if you still see the problem.', 'Could you please share a screenshot so we can check this?', 'We have forwarded this to the right team; you will hear from them within 2 working days.'];

  const T = (id, o) => Object.assign({ id, priority: 'Normal', status: 'Open', rating: null }, o);
  DB.ticketsSeed = [
    T('TKT-1041', { title: 'Q2 fee receipt not received by email', cat: 'Fees & receipts', team: 'Accounts', role: 'parent', requesterId: 'P0001', requester: 'Rajesh Sharma', student: 'STU0402', status: 'Resolved', rating: 5, created: '2026-11-20T10:15', updated: '2026-11-21T12:40', msgs: [{ from: 'req', text: 'I paid Diya\'s Q2 fee on 18 November but did not receive the receipt.', time: '2026-11-20T10:15' }, { from: 'staff', name: 'Accounts Team', text: 'Sorry about that. The receipt has been re-sent to your registered email and is also available under Fee Payments.', time: '2026-11-21T12:40' }] }),
    T('TKT-1047', { title: 'Diya marked absent on 9 December', cat: 'Attendance correction', team: 'Class teacher', assignee: 'T06', role: 'parent', requesterId: 'P0001', requester: 'Rajesh Sharma', student: 'STU0402', status: 'In Progress', created: '2026-12-10T08:05', updated: '2026-12-10T13:20', msgs: [{ from: 'req', text: 'Diya was present on 9 December but the app shows her as absent. Could you please check?', time: '2026-12-10T08:05' }, { from: 'staff', name: 'Mrs. Anjali Desai', text: 'Thank you, Mr. Sharma. I am checking the register and will correct it today.', time: '2026-12-10T13:20' }] }),
    T('TKT-1052', { title: 'Change of bus route for Aarav from January', cat: 'Transport', team: 'School office', role: 'parent', requesterId: 'P0001', requester: 'Rajesh Sharma', student: 'STU0801', created: '2026-12-13T19:30', updated: '2026-12-13T19:30', msgs: [{ from: 'req', text: 'We are moving to HSR Layout in January. Please let us know which bus route Aarav can take.', time: '2026-12-13T19:30' }] }),
    T('TKT-1049', { title: 'Cannot open the Python Loops attachment', cat: 'Technical problem in the app', team: 'IT Helpdesk', role: 'student', requesterId: 'STU0801', requester: 'Aarav Sharma', student: 'STU0801', status: 'Resolved', rating: 4, created: '2026-12-11T17:10', updated: '2026-12-12T09:00', msgs: [{ from: 'req', text: 'The worksheet for Python Loops does not open on my tablet.', time: '2026-12-11T17:10' }, { from: 'staff', name: 'IT Helpdesk', text: 'The file has been re-uploaded as a PDF. It should open now.', time: '2026-12-12T09:00' }] }),
    T('TKT-1053', { title: 'Question 7 in the Rational Numbers quiz', cat: 'Assignment or marks query', team: 'Class teacher', assignee: 'T01', role: 'student', requesterId: 'STU0801', requester: 'Aarav Sharma', student: 'STU0801', created: '2026-12-13T16:45', updated: '2026-12-13T16:45', msgs: [{ from: 'req', text: 'I think my answer −3/4 for question 7 is also correct because it is the same as 3/−4.', time: '2026-12-13T16:45' }] }),
    T('TKT-1044', { title: 'Projector in Room R-091 keeps flickering', cat: 'Classroom device / projector', team: 'IT Helpdesk', role: 'teacher', requesterId: 'T01', requester: 'Ms. Priya Rao', priority: 'High', status: 'In Progress', created: '2026-12-09T09:30', updated: '2026-12-09T11:00', msgs: [{ from: 'req', text: 'The projector in R-091 flickers every few minutes during class.', time: '2026-12-09T09:30' }, { from: 'staff', name: 'IT Helpdesk', text: 'A replacement cable is on order. A portable projector is available from the lab meanwhile.', time: '2026-12-09T11:00' }] }),
    T('TKT-1050', { title: 'Substitution needed for X-A on 15 December', cat: 'Timetable or substitution', team: 'Academic coordinator', role: 'teacher', requesterId: 'T01', requester: 'Ms. Priya Rao', status: 'Resolved', rating: 5, created: '2026-12-12T12:00', updated: '2026-12-12T15:30', msgs: [{ from: 'req', text: 'I will be at the CBSE training on 15 December. Please arrange a substitute for X-A period 3.', time: '2026-12-12T12:00' }, { from: 'staff', name: 'Academic Coordinator', text: 'Ms. Ritu Malhotra will take X-A period 3. The timetable has been updated.', time: '2026-12-12T15:30' }] }),
    T('TKT-V208', { title: 'Bulk export of report cards to PDF', cat: 'Feature request', team: 'DynPro Support', role: 'admin', requesterId: 'A01', requester: 'Mr. Vikram Malhotra', status: 'In Progress', created: '2026-12-02T10:00', updated: '2026-12-08T16:00', msgs: [{ from: 'req', text: 'We need to export all Term 1 report cards for a class as a single PDF.', time: '2026-12-02T10:00' }, { from: 'staff', name: 'DynPro Support', text: 'This is planned for the January release. We will share a preview build next week.', time: '2026-12-08T16:00' }] }),
    T('TKT-V211', { title: 'Kannada translation of the parent app', cat: 'Feature request', team: 'DynPro Support', role: 'admin', requesterId: 'A01', requester: 'Mr. Vikram Malhotra', priority: 'Low', created: '2026-12-12T09:15', updated: '2026-12-12T09:15', msgs: [{ from: 'req', text: 'Many parents have asked for the parent portal in Kannada.', time: '2026-12-12T09:15' }] }),
    // other families and staff (support desk queue)
    T('TKT-1043', { title: 'Transfer certificate for Kabir Mehta', cat: 'Certificates & documents', team: 'School office', role: 'parent', requester: 'Lata Mehta', priority: 'High', status: 'Waiting on requester', created: '2026-12-08T11:00', updated: '2026-12-09T10:10', msgs: [{ from: 'req', text: 'We are relocating abroad. Please issue Kabir\'s transfer certificate.', time: '2026-12-08T11:00' }, { from: 'staff', name: 'School Office', text: 'Please upload the no-dues certificate from the library and accounts.', time: '2026-12-09T10:10' }] }),
    T('TKT-1045', { title: 'Late fee charged although paid on time', cat: 'Fees & receipts', team: 'Accounts', role: 'parent', requester: 'Harish Iyer', priority: 'High', created: '2026-12-13T08:40', updated: '2026-12-13T08:40', msgs: [{ from: 'req', text: 'I paid on 30 November but a late fee of ₹500 was added.', time: '2026-12-13T08:40' }] }),
    T('TKT-1046', { title: 'Rohan cannot see the Algebra worksheet', cat: 'Assignment or marks query', team: 'Class teacher', assignee: 'T01', role: 'student', requester: 'Rohan Gupta', created: '2026-12-12T18:20', updated: '2026-12-12T18:20', msgs: [{ from: 'req', text: 'The algebraic identities worksheet is not showing in my assignments.', time: '2026-12-12T18:20' }] }),
    T('TKT-1048', { title: 'Request for a copy of my child\'s data', cat: 'Data & privacy request', team: 'Data Protection Officer', role: 'parent', requester: 'Sunita Sharma', status: 'In Progress', created: '2026-12-10T20:00', updated: '2026-12-11T10:00', msgs: [{ from: 'req', text: 'Please share a copy of all personal data the school holds about Aarav.', time: '2026-12-10T20:00' }, { from: 'staff', name: 'Data Protection Officer', text: 'Acknowledged under reference DR-031. You will receive the data within 30 days.', time: '2026-12-11T10:00' }] }),
    T('TKT-1051', { title: 'Wi-Fi not working in the Chemistry lab', cat: 'Classroom device / projector', team: 'IT Helpdesk', role: 'teacher', requester: 'Dr. Arvind Pillai', priority: 'High', created: '2026-12-14T08:15', updated: '2026-12-14T08:15', msgs: [{ from: 'req', text: 'Students cannot load the virtual titration lab; the Wi-Fi drops every few minutes.', time: '2026-12-14T08:15' }] }),
    T('TKT-1054', { title: 'Unable to sign in after password reset', cat: 'Sign-in or password', team: 'IT Helpdesk', role: 'student', requester: 'Ananya Iyer', created: '2026-12-14T07:50', updated: '2026-12-14T07:50', msgs: [{ from: 'req', text: 'The reset link says it has expired.', time: '2026-12-14T07:50' }] })
  ];

  DB.concernTypes = [
    ['Bullying in person', 'Anti-Bullying Committee', '😟'],
    ['Online or cyber-bullying', 'Anti-Bullying Committee', '📱'],
    ['I feel unsafe somewhere in school', 'Safety Officer', '⚠️'],
    ['An adult behaved inappropriately', 'POCSO / Child Protection Committee', '🛡️'],
    ['Worried about my own or a friend\'s wellbeing', 'Student Counsellor', '💬'],
    ['Something else', 'Safeguarding Lead', '✉️']
  ];
  DB.concernsSeed = [
    { id: 'CN-014', type: 'Online or cyber-bullying', team: 'Anti-Bullying Committee', reporter: 'Anonymous student', classId: 'VII-A', date: '2026-12-12', status: 'Under review', where: 'Class group chat', text: 'Some students are sharing edited photos of a classmate in the class group.' },
    { id: 'CN-013', type: 'I feel unsafe somewhere in school', team: 'Safety Officer', reporter: 'Kavya Nair (IX-A)', classId: 'IX-A', date: '2026-12-05', status: 'Resolved', where: 'Block C staircase', text: 'The railing near the second floor of Block C is loose.' },
    { id: 'CN-012', type: 'Bullying in person', team: 'Anti-Bullying Committee', reporter: 'Parent of a Class V student', classId: 'V-A', date: '2026-11-26', status: 'Closed', where: 'Playground', text: 'My son is being pushed around during lunch break by older students.' }
  ];

  /* ---------------- Policies (SAMPLE text) ---------------- */
  DB.policies = [
    { id: 'privacy', title: 'Privacy Notice', icon: 'shield', tint: 'indigo', version: '2.1', effective: '2026-11-01', roles: ALL, ack: true, basis: 'DPDP Act 2023 · DPDP Rules 2025',
      summary: 'What personal data the school collects, why, who it is shared with, how long it is kept, and your rights.',
      kid: ['The school keeps your name, class, marks and attendance so your teachers can help you learn.', 'Your parents decide about extra things like photos and the AI Tutor.', 'We never sell your information or show you adverts.', 'If something worries you, tell a teacher, your parents or use “Report a Concern”.'],
      changes: [['2.1', '2026-11-01', 'Added verifiable parental consent, the right to nominate and the grievance officer contact.'], ['2.0', '2026-04-01', 'Rewritten in plain language; added the data retention table.']],
      sections: [
        ['Who we are', 'DynPro International School (the “school”) decides why and how your personal data is processed. DynPro Campus is the platform the school uses; DynPro processes data only on the school\'s instructions.'],
        ['What we collect', 'Identity and contact details of students, parents and staff; admission records; class, attendance, marks and report cards; learning activity in the platform (practice, reading, labs); messages with teachers; fee records; and sign-in and device logs needed to keep accounts secure.'],
        ['Why we use it', 'To teach, assess and report on learning; to keep children safe; to communicate with families; to manage fees; and to meet legal and CBSE requirements. Tracking of learning activity is limited to educational purposes and the safety of enrolled children.'],
        ['Children\'s data and consent', 'For every student under 18, optional uses such as the AI Tutor, photos in school media and third-party learning tools need verifiable consent from a parent or guardian. Consent can be withdrawn at any time as easily as it was given. We never use children\'s data for advertising or targeted marketing.'],
        ['Sharing', 'We share data only with CBSE and government authorities where required, and with service providers bound by contract to protect it (hosting, SMS and email delivery, payments). Data is not sold.'],
        ['How long we keep it', 'Each category of data has a retention period, listed in the school\'s retention schedule. Data no longer needed is deleted or anonymised. Security logs are kept for at least one year.'],
        ['Your rights', 'You can ask for a summary of your data, correct or update it, ask for erasure of data that is no longer needed, nominate someone to act for you, and raise a grievance. Use Profile & Settings → Privacy & Data or contact the Data Protection & Grievance Officer.'],
        ['Contact', 'Data Protection & Grievance Officer: Ms. Revathi Nair, privacy@dynpro.example, +91 80 4000 2188. If you are not satisfied with our reply you may approach the Data Protection Board of India.']
      ] },
    { id: 'terms', title: 'Terms of Use', icon: 'file', tint: 'blue', version: '1.4', effective: '2026-04-01', roles: ALL, ack: false, basis: 'School policy',
      summary: 'The rules for using DynPro Campus accounts, content and services.',
      sections: [['Accounts', 'Accounts are personal. Do not share your password. Parents are responsible for accounts used by their children in LKG – Class V.'], ['Content', 'Textbooks, videos, labs and questions are licensed for school use only and may not be copied or redistributed.'], ['Availability', 'We aim for the platform to be available 99.5% of the time. Planned maintenance happens outside school hours and is announced in advance.'], ['Changes', 'We will tell you about material changes to these terms at least 15 days before they take effect.']] },
    { id: 'aup', title: 'Acceptable Use Policy', icon: 'monitor', tint: 'teal', version: '1.3', effective: '2026-04-01', roles: ['student', 'teacher'], ack: true, basis: 'CBSE cyber-safety guidance',
      summary: 'Safe and respectful use of devices, the internet and DynPro Campus.',
      kid: ['Be kind online, just like in class.', 'Keep your password secret.', 'Only use the computer lab when a teacher is with you.', 'Tell a teacher if you see something that upsets you.'],
      sections: [['Respect', 'Be kind in messages, comments and on shared whiteboards. Do not post anything hurtful, rude or untrue about anyone.'], ['Security', 'Keep your password private, sign out on shared devices and never try to access another person\'s account.'], ['Supervision', 'Students use school computer labs only under teacher supervision. Web filtering is active on school networks.'], ['Recording', 'Do not take photos, screenshots or recordings of classmates or teachers without permission.'], ['Consequences', 'Misuse is handled under the school discipline policy and may lead to accounts being restricted.']] },
    { id: 'child-protection', title: 'Child Protection & POCSO Policy', icon: 'shield', tint: 'bad', version: '3.0', effective: '2026-06-01', roles: ALL, ack: true, basis: 'POCSO Act 2012 · CBSE circulars · NCPCR safety manual',
      summary: 'How the school keeps children safe and how to report a concern about a child\'s safety.',
      kid: ['Your body belongs to you.', 'No adult should ask you to keep a secret that makes you feel uncomfortable.', 'You can always tell a trusted teacher, your parents, or use “Report a Concern”.', 'Call 1098 (Childline) if you need help.'],
      sections: [['Commitment', 'Every child has the right to be safe. All staff, vendors and volunteers are verified before they work with children and complete child-protection training every year.'], ['POCSO Committee', 'The school\'s Child Protection (POCSO) Committee is chaired by the Principal and includes the counsellor, a senior teacher and a parent representative. Its contact details are published in the Help Centre.'], ['Reporting', 'Any concern about the behaviour of an adult toward a child must be reported to the committee immediately. Reports made through the platform go only to the committee.'], ['Digital safety', 'Teachers and students communicate only through school channels. One-to-one video calls between staff and students are not permitted.']] },
    { id: 'anti-bullying', title: 'Anti-Bullying & Cyber-Bullying Policy', icon: 'users', tint: 'pink', version: '2.0', effective: '2026-06-01', roles: ALL, ack: true, basis: 'CBSE guidelines · NCPCR guidelines (2024)',
      summary: 'What bullying is, how to report it and how the school responds.',
      kid: ['Bullying is when someone keeps hurting or upsetting you on purpose.', 'It can happen in person or online.', 'It is never your fault. Tell someone you trust.', 'You can report it without giving your name.'],
      sections: [['What counts', 'Repeated physical, verbal, social or online behaviour that is meant to hurt, threaten or exclude someone, including sharing images or messages about them without consent.'], ['Anti-Bullying Committee', 'A committee of the vice-principal, counsellor, two teachers and student representatives reviews every report.'], ['How we respond', 'Every report is acknowledged within 1 working day. The committee talks to those involved, informs parents, supports the student who was bullied and agrees corrective steps.'], ['Cyber-bullying', 'Online bullying involving students is treated the same way even if it happens outside school hours, when it affects school life.']] },
    { id: 'ai', title: 'AI Tutor & Learning Analytics', icon: 'sparkles', tint: 'violet', version: '1.2', effective: '2026-12-01', roles: ALL, ack: true, basis: 'DPDP Act 2023 · School policy',
      summary: 'How the AI Tutor and learning recommendations work and what data they use.',
      kid: ['The AI Tutor helps with school topics only.', 'It can make mistakes, so check with your teacher.', 'Never type your address, phone number or passwords into the chat.'],
      changes: [['1.2', '2026-12-01', 'Clarified that AI Tutor conversations are kept for 1 year and are never used to train external AI models.'], ['1.1', '2026-07-01', 'Added teacher review of AI conversations.']],
      sections: [['What it does', 'The AI Tutor explains school topics, gives hints and checks working. Learning analytics suggest skills to practise based on results.'], ['Consent', 'For students under 18 the AI Tutor is switched on only when a parent has given consent. It can be switched off at any time from Privacy & Data.'], ['Data used', 'Questions typed into the tutor and practice results. Conversations are stored for 1 year for teacher review and are not used to train external AI models.'], ['Human oversight', 'AI suggestions never decide marks, promotion or discipline. Teachers make every decision about a student.']] },
    { id: 'fees', title: 'Fee & Refund Policy', icon: 'wallet', tint: 'good', version: '2026-27', effective: '2026-04-01', roles: ['parent', 'admin'], ack: false, basis: 'School policy',
      summary: 'Fee schedule, due dates, late fees and refunds.',
      sections: [['Instalments', 'Fees are payable in four quarterly instalments due on 10 April, 10 July, 10 October and 10 January.'], ['Late fee', 'A late fee of ₹500 applies after 15 days. Concessions for hardship can be requested from the accounts team in confidence.'], ['Refunds', 'On withdrawal, fees for complete quarters not yet started are refunded within 30 days of the transfer certificate being issued. The admission fee is non-refundable.']] },
    { id: 'communication', title: 'Parent–Teacher Communication Code', icon: 'message', tint: 'amber', version: '1.1', effective: '2026-04-01', roles: ['parent', 'teacher'], ack: true, basis: 'School policy',
      summary: 'How parents and teachers communicate respectfully and when to expect replies.',
      sections: [['Channels', 'Use Messages in DynPro Campus for school matters. Teachers are not expected to reply on personal phone numbers or social media.'], ['Response times', 'Teachers reply within 2 working days between 8:00 am and 6:00 pm. Urgent safety matters go to the school office.'], ['Respect', 'Messages should be courteous. Concerns about a teacher can be raised with the coordinator or through a support request.']] },
    { id: 'grievance', title: 'Grievance Redressal Policy', icon: 'flag', tint: 'amber', version: '1.0', effective: '2026-04-01', roles: ALL, ack: false, basis: 'DPDP Act 2023 · CBSE Bye-Laws',
      summary: 'How to raise a complaint and how it is escalated.',
      sections: [['Step 1', 'Raise a request in Help & Support. You get a reference number immediately.'], ['Step 2', 'If unresolved in 7 working days, it escalates to the Vice-Principal.'], ['Step 3', 'If still unresolved, the Principal reviews it and replies in writing. Privacy complaints go to the Data Protection & Grievance Officer, and may then be taken to the Data Protection Board of India.']] }
  ];
  // Acknowledgement % by role (sample) for the admin Policy Manager
  DB.policyAckStats = { privacy: { student: 81, teacher: 100, parent: 74, admin: 100 }, aup: { student: 92, teacher: 97 }, 'child-protection': { student: 88, teacher: 100, parent: 79, admin: 100 }, 'anti-bullying': { student: 90, teacher: 100, parent: 77, admin: 100 }, ai: { student: 64, teacher: 91, parent: 58, admin: 100 }, communication: { parent: 83, teacher: 100 } };
  // Policies already acknowledged in the demo (others show “Action needed”)
  DB.policyAckSeed = { student: ['aup', 'child-protection', 'anti-bullying'], teacher: ['privacy', 'aup', 'child-protection', 'anti-bullying', 'communication'], parent: ['child-protection', 'anti-bullying', 'communication'], admin: ['privacy', 'child-protection', 'anti-bullying', 'ai'] };

  /* ---------------- Consent purposes ---------------- */
  DB.consentPurposes = [
    { id: 'core', label: 'Core school services', desc: 'Attendance, marks, report cards, timetable and messages with teachers.', required: true, basis: 'Educational activities of the school' },
    { id: 'analytics', label: 'Learning analytics & recommendations', desc: 'Using practice results to suggest skills and show progress insights.', basis: 'Consent' },
    { id: 'ai', label: 'AI Tutor', desc: 'Your child can ask the AI Tutor questions. Conversations are kept for 1 year for teacher review.', basis: 'Consent' },
    { id: 'voice', label: 'Voice recordings', desc: 'Reading-practice recordings for teacher feedback, deleted after 90 days.', basis: 'Consent' },
    { id: 'photos', label: 'Photos & videos in school media', desc: 'Event photos on the school website, newsletter and Annual Day album.', basis: 'Consent' },
    { id: 'thirdparty', label: 'Third-party learning tools', desc: 'Google Classroom import and YouTube videos embedded in lessons.', basis: 'Consent' },
    { id: 'newsletter', label: 'School newsletters by email', desc: 'Monthly newsletter and event invitations.', basis: 'Consent' }
  ];
  DB.consentSeed = { STU0801: { analytics: true, ai: true, voice: true, photos: true, thirdparty: true, newsletter: false }, STU0402: { analytics: true, ai: false, voice: true, photos: true, thirdparty: false, newsletter: false } };

  /* ---------------- Data & Compliance (admin) ---------------- */
  DB.dpdpDeadline = '2027-05-13';
  DB.dataRequestsSeed = [
    { id: 'DR-031', type: 'Access (copy of data)', requester: 'Sunita Sharma', rel: 'Parent', subject: 'Aarav Sharma (VIII-A)', received: '2026-12-10', status: 'In Progress', note: 'Linked to ticket TKT-1048.' },
    { id: 'DR-030', type: 'Correction', requester: 'Harish Iyer', rel: 'Parent', subject: 'Ananya Iyer (VI-A)', received: '2026-12-04', status: 'Completed', note: 'Date of birth corrected from admission form.' },
    { id: 'DR-029', type: 'Erasure', requester: 'Lata Mehta', rel: 'Guardian', subject: 'Kabir Mehta (IX-B)', received: '2026-11-18', status: 'In Progress', note: 'Optional data to be erased; academic records retained as required.' },
    { id: 'DR-028', type: 'Withdraw consent', requester: 'Neha Kapoor', rel: 'Parent', subject: 'Aryan Kapoor (III-A)', received: '2026-11-14', status: 'Completed', note: 'Photos & videos consent withdrawn; 6 photos removed from website.' },
    { id: 'DR-027', type: 'Grievance', requester: 'Former student', rel: 'Alumnus', subject: 'Self', received: '2026-11-10', status: 'Overdue', note: 'Asked for removal of name from an old newsletter on the website.' },
    { id: 'DR-026', type: 'Nomination', requester: 'Mr. Deepak Shetty', rel: 'Staff', subject: 'Self', received: '2026-10-29', status: 'Completed', note: 'Nominee recorded.' },
    { id: 'DR-025', type: 'Access (copy of data)', requester: 'Pradeep Rao', rel: 'Parent', subject: 'Meera Rao (XII-A)', received: '2026-10-20', status: 'Completed', note: 'Data pack shared via secure link, expired after 7 days.' }
  ];
  DB.retention = [
    { cat: 'Admission & identity documents', period: 'Duration of enrolment + 5 years', basis: 'School records policy', next: '2027-04-30', count: 312, icon: 'file' },
    { cat: 'Marks, report cards & transfer certificates', period: 'Permanent (school academic record)', basis: 'CBSE / school records', next: '—', count: 0, icon: 'award' },
    { cat: 'Attendance registers', period: '5 years', basis: 'School records policy', next: '2027-03-31', count: 0, icon: 'calendar' },
    { cat: 'Practice & learning analytics', period: 'Enrolment + 1 year, then anonymised', basis: 'Consent / purpose limitation', next: '2026-12-31', count: 132, icon: 'chart' },
    { cat: 'AI Tutor conversations', period: '1 year', basis: 'Consent', next: '2026-12-20', count: 1840, icon: 'sparkles' },
    { cat: 'Voice recordings', period: '90 days', basis: 'Consent', next: '2026-12-15', count: 214, icon: 'mic' },
    { cat: 'Parent–teacher messages', period: '3 years', basis: 'School records policy', next: '2027-04-30', count: 0, icon: 'message' },
    { cat: 'Fee & payment records', period: '8 years', basis: 'Accounting records', next: '2027-04-30', count: 0, icon: 'wallet' },
    { cat: 'Sign-in & access logs', period: 'At least 1 year', basis: 'DPDP Rules 2025', next: 'Rolling', count: 0, icon: 'lock' },
    { cat: 'Photos (consent withdrawn)', period: 'Delete within 7 days of withdrawal', basis: 'Consent withdrawn', next: '2026-12-16', count: 6, icon: 'image' }
  ];
  DB.incidentsSeed = [
    { id: 'INC-007', title: 'Phishing email imitating a fee reminder', date: '2026-11-28T09:40', severity: 'Medium', personal: false, affected: 0, status: 'Closed', steps: { detected: '2026-11-28T09:40', contained: '2026-11-28T10:30', certin: '2026-11-28T13:45', board: 'Not required', users: '2026-11-28T15:00', rca: '2026-12-02T12:00' }, summary: 'Parents received an email from a look-alike domain asking for fee payment. The domain was reported and a warning sent to all parents.' },
    { id: 'INC-006', title: 'Report card PDF sent to the wrong parent', date: '2026-10-21T16:20', severity: 'High', personal: true, affected: 1, status: 'Closed', steps: { detected: '2026-10-21T16:20', contained: '2026-10-21T17:00', certin: 'Not required', board: '2026-10-22T11:00', users: '2026-10-21T18:30', rca: '2026-10-25T10:00' }, summary: 'A Term 1 report card was emailed to a parent with a similar name. The recipient confirmed deletion; email sending now requires a second check.' },
    { id: 'INC-005', title: 'Staff laptop lost on public transport', date: '2026-09-03T19:05', severity: 'Low', personal: false, affected: 0, status: 'Closed', steps: { detected: '2026-09-03T19:05', contained: '2026-09-03T19:30', certin: 'Not required', board: 'Not required', users: 'Not required', rca: '2026-09-05T10:00' }, summary: 'The device was fully encrypted and remotely wiped. No data was exposed.' }
  ];
  DB.disclosure = [
    { sec: 'A · General information', items: [['Name, address and affiliation number', 'Published'], ['School code and principal\'s details', 'Published'], ['Email and contact numbers', 'Published']] },
    { sec: 'B · Documents & information', items: [['Affiliation / upgradation letter', 'Published'], ['Trust / society registration certificate', 'Published'], ['No Objection Certificate (State)', 'Published'], ['Recognition certificate under RTE Act', 'Published'], ['Building safety certificate', 'Expiring', '2027-01-31'], ['Fire safety certificate', 'Expiring', '2027-01-15'], ['Self-certification submitted to CBSE', 'Published'], ['Water, health and sanitation certificates', 'Published']] },
    { sec: 'C · Result & academics', items: [['Fee structure', 'Published'], ['Annual academic calendar', 'Published'], ['School Management Committee (SMC) list', 'Published'], ['Parent-Teacher Association (PTA) members', 'Missing'], ['Board results: last three years', 'Published']] },
    { sec: 'D · Staff (teaching)', items: [['Principal', 'Published'], ['Total teachers, PGT / TGT / PRT', 'Published'], ['Teacher–section ratio', 'Published'], ['Special educator', 'Published'], ['Counsellor and wellness teacher', 'Published']] },
    { sec: 'E · School infrastructure', items: [['Campus area and number of classrooms', 'Published'], ['Laboratories with sizes', 'Published'], ['Internet facility', 'Published'], ['Girls\' toilets and CWSN facilities', 'Published'], ['Video walkthrough of the infrastructure', 'Missing']] }
  ];
  DB.dpdpChecklist = [
    ['Plain-language privacy notice published for every role', 'Done', 'policies'],
    ['Verifiable parental consent for students under 18', 'In progress', 'consents'],
    ['Consent can be withdrawn as easily as it is given', 'Done', 'consents'],
    ['Tracking limited to educational and child-safety purposes', 'Done', 'policies:ai'],
    ['Workflow for access, correction, erasure, nomination and grievance', 'Done', 'data-requests'],
    ['Data Protection & Grievance Officer contact published', 'Done', 'help'],
    ['Breach response plan with Board and family notification', 'Done', 'incidents'],
    ['Access logs kept for at least one year', 'Done', 'audit-log'],
    ['Retention schedule applied and data deleted on time', 'In progress', 'retention'],
    ['Contracts with service providers (processors)', 'In progress', null],
    ['Annual privacy & child-safety training for staff', 'To do', null]
  ];
  DB.processors = [['Cloud hosting (India region)', 'Signed'], ['SMS & WhatsApp delivery', 'Signed'], ['Payment gateway', 'Signed'], ['Email delivery', 'Signed'], ['Video hosting', 'In review'], ['Transport GPS tracking', 'Pending']];
})();
