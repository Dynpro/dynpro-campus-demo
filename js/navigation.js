/* =========================================================================
   Role-based navigation + hash router
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$ } = UI;

  // Consolidated module structure, filtered per role
  const COMMON = [{ id: 'profile', label: 'Profile & Settings', icon: 'settings' }, { id: 'directory', label: 'Demo Directory', icon: 'map' }];
  const MENU = {
    student: [
      { id: 'dashboard', label: 'Dashboard', icon: 'home' },
      { id: 'hs-move', label: 'My Move', icon: 'graduation' },
      { group: 'Academics', icon: 'layers', items: [['curriculum', 'Subject Catalogue'], ['courses', 'My Courses'], ['timetable', 'Timetable']] },
      { group: 'Learning Centre', icon: 'brain', items: [['library', 'Digital Library'], ['practice', 'Skill Practice'], ['placement', 'Placement Tests'], ['reading', 'Reading & Listening'], ['learn3d', 'Interactive 3D'], ['labs', 'Virtual Labs'], ['tutor', 'AI Tutor'], ['my-library', 'My Library Books'], ['wallet', 'My Wallet']] },
      { group: 'Classroom', icon: 'clipboard', items: [['assignments', 'Assignments'], ['assessments', 'Quizzes & Tests'], ['gradebook', 'My Marks'], ['whiteboard', 'Class Boards']] },
      { group: 'Performance', icon: 'chart', items: [['progress', 'My Progress'], ['subject-performance', 'Subject-Wise'], ['mastery', 'Outcome Mastery']] },
      { group: 'Communication', icon: 'message', items: [['announcements', 'Announcements'], ['notifications', 'Notifications']] },
      { id: 'my-record', label: 'My School Record', icon: 'file' },
      { id: 'gamification', label: 'Rewards', icon: 'trophy' },
      { group: 'Help & Support', icon: 'lifebuoy', items: [['help', 'Help Centre'], ['support', 'My Requests'], ['refer', 'Talk to the Counsellor'], ['concern', 'Report a Concern'], ['policies', 'Policies & Privacy']] },
      { id: 'profile', label: 'Profile & Settings', icon: 'settings' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    teacher: [
      { id: 'dashboard', label: 'Dashboard', icon: 'home' },
      { id: 'head-office', label: 'From Head Office', icon: 'megaphone' },
      { group: 'Academic Management', icon: 'layers', items: [['grades', 'Grades & Classes'], ['curriculum', 'Subjects & Curriculum'], ['courses', 'Courses'], ['timetable', 'Timetable']] },
      { group: 'Classroom Management', icon: 'clipboard', items: [['assignments', 'Assignments'], ['assessments', 'Assessments & Quizzes'], ['question-bank', 'Question Bank'], ['lesson-builder', 'Lesson Builder'], ['whiteboard', 'Whiteboard'], ['gradebook', 'Gradebook']], open: true },
      { group: 'Learning Centre', icon: 'brain', items: [['library', 'Digital Library'], ['practice', 'Skill Library'], ['reading', 'Reading & Listening'], ['learn3d', 'Interactive 3D'], ['labs', 'Virtual Labs']] },
      { group: 'Performance & Analytics', icon: 'chart', items: [['progress', 'Student Progress'], ['subject-performance', 'Subject-Wise'], ['class-analytics', 'Class Analytics'], ['mastery', 'Outcome Mastery'], ['class-reports', 'Class Reports']] },
      { group: 'Communication', icon: 'message', items: [['announcements', 'Announcements'], ['notifications', 'Notifications'], ['messages', 'Parent Messages']] },
      { group: 'Administration', icon: 'school', items: [['students', 'Student Management'], ['attendance', 'Attendance'], ['leave', 'Leave Requests'], ['events', 'Events & Room Booking']] },
      { group: 'Student Support', icon: 'flag', items: [['early-warning', 'Early Warning'], ['refer', 'Refer to Counsellor'], ['remedial', 'Remedial Classes'], ['consent-requests', 'Consent Requests']] },
      { group: 'Colleges & Schools', icon: 'graduation', items: [['hs-recommend', 'Recommendation Requests']] },
      { group: 'Help & Support', icon: 'lifebuoy', items: [['help', 'Help Centre'], ['support-desk', 'Parent & Student Tickets'], ['support', 'My Requests'], ['concern', 'Report a Concern'], ['policies', 'Policies & Privacy']] },
      { id: 'my-hr', label: 'My Pay & Leave', icon: 'briefcase' },
      { id: 'profile', label: 'Profile & Settings', icon: 'settings' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    parent: [
      { id: 'dashboard', label: 'Dashboard', icon: 'home' },
      { id: 'family', label: 'My Family', icon: 'users' },
      { group: 'Parent Portal', icon: 'heart', items: [['consent-requests', 'Consent Requests'], ['child-record', 'School Record'], ['child-overview', 'Child Overview'], ['child-report', 'Child Report'], ['attendance', 'Attendance'], ['bus-tracking', 'Bus Tracking'], ['weekly-report', 'Weekly Report'], ['feedback', 'Teacher Feedback']] },
      { group: 'Academics', icon: 'layers', items: [['assignments', 'Assignments'], ['assessments', 'Assessments'], ['gradebook', 'Marks & Report Card'], ['timetable', 'Timetable']] },
      { group: 'Performance', icon: 'chart', items: [['subject-performance', 'Subject-Wise'], ['mastery', 'Strengths & Weaknesses']] },
      { group: 'Communication', icon: 'message', items: [['announcements', 'Announcements'], ['notifications', 'Notifications'], ['messages', 'Messages & Encouragement']] },
      { group: 'Fees & Wallet', icon: 'wallet', items: [['fees', 'Fee Payments'], ['fee-bill', 'Fee Statement'], ['wallet', 'Canteen Wallet']] },
      { group: 'Help & Support', icon: 'lifebuoy', items: [['help', 'Help Centre'], ['support', 'My Requests'], ['refer', 'Talk to the Counsellor'], ['concern', 'Report a Concern'], ['policies', 'Policies & Privacy']] },
      { id: 'profile', label: 'Profile & Settings', icon: 'settings' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    admin: [
      { id: 'dashboard', label: 'Dashboard', icon: 'home' },
      { id: 'operations', label: 'Operations Overview', icon: 'chart' },
      { id: 'approvals', label: 'Approvals Inbox', icon: 'inbox' },
      { id: 'head-office', label: 'From Head Office', icon: 'megaphone' },
      { group: 'Academic Management', icon: 'layers', items: [['academic-years', 'Academic Years'], ['grades', 'Grades & Sections'], ['academic-setup', 'Subjects & Teacher Mapping'], ['curriculum', 'Subjects & Curriculum'], ['curriculum-mapping', 'Curriculum Mapping'], ['courses', 'Courses'], ['timetable', 'Timetables']] },
      { group: 'Student Records', icon: 'users', items: [['students', 'Students'], ['student-360', 'Student 360°'], ['enquiries', 'Admissions CRM'], ['admissions', 'Admissions'], ['transfers', 'Transfers & Withdrawals'], ['promotion', 'Promotion'], ['parents', 'Parents & Families'], ['leave', 'Leave Requests'], ['alumni', 'Alumni']] },
      { group: 'Student Support', icon: 'flag', items: [['early-warning', 'Early Warning'], ['refer', 'Refer to Counsellor'], ['remedial', 'Remedial Classes'], ['consent-requests', 'Consent Requests']] },
      { id: 'hs-desk', label: 'Admissions Desk', icon: 'graduation' },
      { group: 'Campus Setup', icon: 'settings', items: [['sections', 'Sections & Seats'], ['sis-users', 'Users & Assignments'], ['sis-settings', 'Policies & Settings'], ['erp-settings', 'ERP Settings & Import'], ['sis-reports', 'Campus Reports'], ['sis-audit', 'Student Records Log']] },
      { group: 'Administration', icon: 'school', items: [['attendance', 'Attendance'], ['exams', 'Examinations'], ['exam-ops', 'Exam Operations'], ['timetable-gen', 'Timetable Generator'], ['events', 'Events & Facilities'], ['subscriptions', 'Subscriptions']] },
      { group: 'Finance & Accounts', icon: 'wallet', items: [['fees', 'Fee Records'], ['fee-bill', 'Fee Statement & Collection'], ['fee-setup', 'Fee Structure & Concessions'], ['accounts', 'Accounts & Ledger'], ['statutory', 'Statutory Returns']] },
      { group: 'HR & Payroll', icon: 'briefcase', items: [['teachers', 'Teachers'], ['staff', 'Staff & Attendance'], ['staff-360', 'Staff 360°'], ['hr-lifecycle', 'Recruitment & Lifecycle'], ['payroll', 'Payroll'], ['substitutions', 'Substitutions']] },
      { group: 'Campus Operations', icon: 'bus', items: [['transport', 'Transport'], ['hostel', 'Hostel'], ['inventory', 'Inventory & Assets'], ['library-desk', 'Library Circulation'], ['front-office', 'Front Office & Gate'], ['health', 'Infirmary'], ['store-pos', 'Store & Canteen']] },
      { group: 'Learning Centre', icon: 'brain', items: [['library', 'Digital Library'], ['learn3d', 'Interactive 3D'], ['labs', 'Virtual Labs']] },
      { group: 'Performance & Analytics', icon: 'chart', items: [['class-reports', 'Class Reports'], ['subject-performance', 'Subject-Wise'], ['mastery', 'Outcome Mastery']] },
      { group: 'Communication', icon: 'message', items: [['announcements', 'Announcements'], ['notifications', 'Notifications']] },
      { group: 'Data & Compliance', icon: 'shield', items: [['compliance', 'Compliance Overview'], ['consents', 'Consent Register'], ['data-requests', 'Data Requests'], ['retention', 'Retention & Deletion'], ['audit-log', 'Audit Log'], ['incidents', 'Incidents & Breaches'], ['disclosure', 'Mandatory Disclosure']] },
      { group: 'Help & Support', icon: 'lifebuoy', items: [['support-desk', 'Support Desk'], ['help', 'Help Centre'], ['policies', 'Policies & Privacy'], ['support', 'DynPro Support']] },
      { id: 'profile', label: 'Profile & Settings', icon: 'settings' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    // SIS portals
    group: [
      { id: 'dashboard', label: 'Dashboard', icon: 'home' },
      { id: 'ga-attention', label: 'Needs Attention', icon: 'alert' },
      { id: 'ga-approvals', label: 'Approvals', icon: 'inbox' },
      { group: 'School ERP', icon: 'layers', open: true, items: [['gm-students', 'Student Information'], ['gm-admissions', 'Admission Management'], ['gm-academics', 'Academic Management'], ['gm-attendance', 'Attendance Management'], ['gm-timetable', 'Timetable Management'], ['gm-exams', 'Examination & Results'], ['gm-teachers', 'Teacher Management'], ['gm-fees', 'Fee & Payment Management'], ['gm-hr', 'HR, Payroll & Leave'], ['gm-parents', 'Parent Communication'], ['gm-transport', 'Transport Management'], ['gm-library', 'Library Management'], ['gm-hostel', 'Hostel Management'], ['gm-inventory', 'Inventory & Asset Management'], ['gm-visitors', 'Visitor & Facility Management'], ['gm-reports', 'Reports & Analytics']] },
      { group: 'Communication', icon: 'message', items: [['ga-circulars', 'Circulars & Tasks'], ['ga-messages', 'Messages to Parents'], ['ga-complaints', 'Complaints'], ['support-desk', 'Support Desk']] },
      { group: 'Planning', icon: 'target', items: [['ga-fees', 'Fee Structure'], ['ga-budgets', 'Budgets & Targets'], ['ga-forecast', 'Admissions Forecast'], ['ga-calendar', 'Group Calendar']] },
      { group: 'Campus Oversight', icon: 'clipboard', items: [['ga-compliance', 'Certificates'], ['ga-quality', 'Inspections & Quality'], ['ga-support', 'Student Support'], ['hs-report', 'School & College Moves'], ['ga-staffing', 'Staffing'], ['ga-purchasing', 'Purchasing']] },
      { group: 'Organization', icon: 'school', items: [['schools', 'Schools'], ['years', 'Academic Years'], ['sis-settings', 'Policies & Settings'], ['ga-workflow', 'Approval Rules'], ['erp-settings', 'ERP Settings & Import']] },
      { group: 'Access & Privacy', icon: 'shield', items: [['sis-users', 'Users & Assignments'], ['sis-roles', 'Roles & Permissions'], ['compliance', 'Data & Privacy'], ['sis-audit', 'Student Records Log']] },
      ...COMMON
    ],
    school: [
      { id: 'dashboard', label: 'Dashboard', icon: 'home' },
      { id: 'head-office', label: 'From Head Office', icon: 'megaphone' },
      { group: 'School Setup', icon: 'school', items: [['campuses', 'Campuses'], ['years', 'Academic Years'], ['sections', 'Sections & Seats'], ['sis-settings', 'Policies & Settings']] },
      { group: 'Students', icon: 'users', items: [['students', 'Student Directory'], ['admissions', 'Admissions'], ['transfers', 'Transfers & Withdrawals'], ['promotion', 'Promotion'], ['parents', 'Parents & Families']], open: true },
      { group: 'Student Support', icon: 'flag', items: [['early-warning', 'Early Warning'], ['remedial', 'Remedial Classes'], ['consent-requests', 'Consent Requests']] },
      { id: 'hs-desk', label: 'Admissions Desk', icon: 'graduation' },
      { id: 'sis-reports', label: 'Reports', icon: 'chart' },
      { group: 'Access', icon: 'shield', items: [['sis-users', 'Users & Assignments'], ['sis-audit', 'Student Records Log']] },
      ...COMMON
    ],
    // Campus Admin of a campus other than the original POC school
    campus: [
      { id: 'dashboard', label: 'Dashboard', icon: 'home' },
      { id: 'head-office', label: 'From Head Office', icon: 'megaphone' },
      { group: 'Student Records', icon: 'users', items: [['students', 'Students'], ['admissions', 'Admissions'], ['transfers', 'Transfers & Withdrawals'], ['promotion', 'Promotion'], ['parents', 'Parents & Families']] },
      { group: 'Attendance', icon: 'calendar', items: [['attendance', 'Class Register'], ['leave', 'Leave Requests']], open: true },
      { group: 'Student Support', icon: 'flag', items: [['early-warning', 'Early Warning'], ['refer', 'Refer to Counsellor'], ['remedial', 'Remedial Classes'], ['consent-requests', 'Consent Requests']] },
      { id: 'hs-desk', label: 'Admissions Desk', icon: 'graduation' },
      { group: 'Campus Setup', icon: 'settings', items: [['sections', 'Sections & Seats'], ['sis-users', 'Users & Assignments'], ['sis-settings', 'Policies & Settings']] },
      { id: 'sis-reports', label: 'Reports', icon: 'chart' },
      { id: 'sis-audit', label: 'Student Records Log', icon: 'shield' },
      ...COMMON
    ],
    principal: [
      { id: 'dashboard', label: 'Dashboard', icon: 'home' },
      { id: 'head-office', label: 'From Head Office', icon: 'megaphone' },
      { group: 'School Day', icon: 'calendar', items: [['pr-attendance', 'Attendance'], ['pr-timetable', 'Timetable & Cover'], ['pr-staff', 'Staff']] },
      { id: 'pr-exams', label: 'Examinations', icon: 'clipboard' },
      { id: 'pr-finance', label: 'Campus Finance', icon: 'wallet' },
      { id: 'pr-requests', label: 'Requests to Head Office', icon: 'send' },
      { group: 'Students', icon: 'users', items: [['students', 'Students'], ['admissions', 'Admissions'], ['transfers', 'Transfers & Withdrawals'], ['promotion', 'Promotion']], open: true },
      { group: 'Student Support', icon: 'flag', items: [['early-warning', 'Early Warning'], ['refer', 'Refer to Counsellor'], ['remedial', 'Remedial Classes'], ['consent-requests', 'Consent Requests'], ['concerns', 'Safeguarding Cases']] },
      { group: 'Colleges & Schools', icon: 'graduation', items: [['hs-desk', 'Admissions Desk'], ['hs-recommend', 'Recommendation Requests']] },
      { id: 'sis-reports', label: 'Reports', icon: 'chart' },
      ...COMMON
    ],
    counsellor: [
      { id: 'dashboard', label: 'Case Desk', icon: 'heart' },
      { id: 'head-office', label: 'From Head Office', icon: 'megaphone' },
      { id: 'students', label: 'Students', icon: 'users' },
      { group: 'Student Support', icon: 'flag', items: [['early-warning', 'Early Warning'], ['remedial', 'Remedial Classes'], ['concerns', 'Safeguarding Cases']] },
      { id: 'hs-desk', label: 'Admissions Desk', icon: 'graduation' },
      ...COMMON
    ],
    // Parent whose selected child studies outside the original POC school
    family: [
      { id: 'dashboard', label: 'My Family', icon: 'users' },
      { id: 'child-record', label: 'School Record', icon: 'file' },
      { id: 'consent-requests', label: 'Consent Requests', icon: 'clipboard' },
      { id: 'refer', label: 'Talk to the Counsellor', icon: 'heart' },
      ...COMMON
    ],
    studentAway: [{ id: 'dashboard', label: 'My School Record', icon: 'file' }, { id: 'hs-move', label: 'My Move', icon: 'graduation' }, { id: 'refer', label: 'Talk to the Counsellor', icon: 'heart' }, ...COMMON],
    // A parent who signed in through the School & College portal: only applying and moving, for their own children
    collegeFamily: [
      { id: 'dashboard', label: 'Overview', icon: 'home' },
      { id: 'hs-apply', label: 'Apply for School or College', icon: 'graduation' },
      { id: 'hs-move', label: 'Change School or College', icon: 'swap' },
      ...COMMON
    ],
    // Admissions office of a partner college: sees only applications sent to it
    college: [
      { id: 'dashboard', label: 'Overview', icon: 'home' },
      { id: 'hs-inbox', label: 'Applications Inbox', icon: 'inbox' },
      { id: 'hs-courses', label: 'Courses & Seats', icon: 'layers' },
      ...COMMON
    ],
    // Operations-staff desks (non-teaching staff portals)
    'ops-accounts': [
      { id: 'dashboard', label: 'My Desk', icon: 'home' },
      { id: 'approvals', label: 'My Approvals', icon: 'inbox' },
      { group: 'Fees', icon: 'wallet', items: [['fee-bill', 'Fee Collection'], ['fees', 'Fee Records'], ['fee-setup', 'Fee Structure & Concessions']] },
      { group: 'Accounts', icon: 'landmark', items: [['accounts', 'Accounts & Ledger'], ['payroll', 'Payroll'], ['statutory', 'Statutory Returns']] },
      { id: 'student-360', label: 'Student 360°', icon: 'user' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    'ops-hr': [
      { id: 'dashboard', label: 'My Desk', icon: 'home' },
      { id: 'approvals', label: 'My Approvals', icon: 'inbox' },
      { group: 'People', icon: 'users', items: [['staff', 'Staff & Attendance'], ['staff-360', 'Staff 360°'], ['hr-lifecycle', 'Recruitment & Lifecycle'], ['substitutions', 'Substitutions']] },
      { group: 'Pay & Compliance', icon: 'wallet', items: [['payroll', 'Payroll'], ['statutory', 'Statutory Returns']] },
      { id: 'events', label: 'Events & Facilities', icon: 'calendar' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    'ops-admissions': [
      { id: 'dashboard', label: 'My Desk', icon: 'home' },
      { id: 'enquiries', label: 'Admissions CRM', icon: 'user' },
      { id: 'fee-bill', label: 'Fee Statement', icon: 'wallet' },
      { id: 'student-360', label: 'Student 360°', icon: 'users' },
      { id: 'alumni', label: 'Alumni', icon: 'graduation' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    'ops-front': [
      { id: 'dashboard', label: 'My Desk', icon: 'home' },
      { id: 'approvals', label: 'My Approvals', icon: 'inbox' },
      { id: 'front-office', label: 'Front Office & Gate', icon: 'school' },
      { id: 'events', label: 'Events & Facilities', icon: 'calendar' },
      { id: 'student-360', label: 'Student 360°', icon: 'user' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    'ops-transport': [
      { id: 'dashboard', label: 'My Desk', icon: 'home' },
      { id: 'approvals', label: 'My Approvals', icon: 'inbox' },
      { id: 'transport', label: 'Transport', icon: 'bus' },
      { id: 'student-360', label: 'Student 360°', icon: 'user' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    'ops-hostel': [
      { id: 'dashboard', label: 'My Desk', icon: 'home' },
      { id: 'approvals', label: 'My Approvals', icon: 'inbox' },
      { id: 'hostel', label: 'Hostel', icon: 'bed' },
      { id: 'health', label: 'Infirmary', icon: 'heart' },
      { id: 'student-360', label: 'Student 360°', icon: 'user' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    'ops-library': [
      { id: 'dashboard', label: 'My Desk', icon: 'home' },
      { id: 'library-desk', label: 'Library Circulation', icon: 'book' },
      { id: 'student-360', label: 'Student 360°', icon: 'user' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    'ops-stores': [
      { id: 'dashboard', label: 'My Desk', icon: 'home' },
      { id: 'approvals', label: 'My Approvals', icon: 'inbox' },
      { id: 'inventory', label: 'Inventory & Assets', icon: 'package' },
      { id: 'store-pos', label: 'Store & Canteen', icon: 'wallet' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ],
    'ops-health': [
      { id: 'dashboard', label: 'My Desk', icon: 'home' },
      { id: 'health', label: 'Infirmary', icon: 'heart' },
      { id: 'student-360', label: 'Student 360°', icon: 'user' },
      { id: 'directory', label: 'Demo Directory', icon: 'map' }
    ]
  };
  // Parents see Apply for School or College and Change School or College in the School & College portal, for any child. Students see My Move only in Class X, Class XII or after Class XII.
  const FAMILY = ['student', 'studentAway', 'parent', 'family', 'collegeFamily'];
  const menu = role => { if (role === 'ops') return MENU['ops-' + ERPConnect.deskOf(State.get().session.userId)]; const k = SIS.menuKey(role), m = MENU[k]; return FAMILY.includes(k) && !SIS.hsShow() ? m.filter(x => !['hs-move', 'hs-apply'].includes(x.id)) : m; };

  const Pages = {};
  function register(id, def) { Pages[id] = def; }

  function allowed(role) {
    const ids = [];
    menu(role).forEach(m => { if (m.id) ids.push(m.id); (m.items || []).forEach(i => ids.push(i[0])); });
    if (role === 'group') GroupModules.pages().forEach(p => { if (!ids.includes(p)) ids.push(p); }); // screens inside the School ERP modules
    if (ids.includes('students') && !ids.includes('student') && role !== 'teacher') ids.push('student'); // record page opened from the directory
    // Pages opened from a menu page (for example Records, opened from Change School or College)
    Object.entries(Pages).forEach(([id, d]) => { if (d.under && ids.includes(d.under) && !ids.includes(id) && (!d.who || d.who.includes(role))) ids.push(id); });
    return ids;
  }
  function labelFor(role, id) {
    for (const m of menu(role)) {
      if (m.id === id) return m.label;
      for (const i of (m.items || [])) if (i[0] === id) return i[1];
    }
    if (role === 'group' && GroupModules.screen(id)) return GroupModules.screen(id).label;
    return Pages[id] ? Pages[id].title : id;
  }
  function groupFor(role, id) {
    for (const m of menu(role)) for (const i of (m.items || [])) if (i[0] === id) return m.group;
    if (role === 'group' && GroupModules.of(id)) return GroupModules.of(id).label;
    return null;
  }
  // The menu entry to highlight: the page itself, or the menu page it was opened from
  function menuPage(role, id) {
    const inMenu = menu(role).some(m => m.id === id || (m.items || []).some(i => i[0] === id));
    return inMenu || !Pages[id] || !Pages[id].under ? id : Pages[id].under;
  }

  function renderSidebar(role, current) {
    const nav = $('#sb-nav'); if (role === 'group') current = GroupModules.menuId(current);
    const openGroups = (State.get().openGroups = State.get().openGroups || {});
    nav.innerHTML = menu(role).map((m, gi) => {
      if (m.id) return `<button class="nav-item ${current === m.id ? 'active' : ''}" data-go="${m.id}" title="${esc(m.label)}">${icon(m.icon)}<span class="nav-label">${esc(m.label)}</span>${m.id === 'notifications' ? '' : ''}</button>`;
      const hasActive = m.items.some(i => i[0] === current);
      const key = (role === 'ops' ? 'ops' : SIS.menuKey(role)) + gi;
      const open = hasActive || openGroups[key] !== false && (openGroups[key] || gi < 3 || m.open);
      return `<div class="nav-group ${open ? 'open' : ''} ${hasActive ? 'has-active' : ''}" data-g="${key}"><button class="nav-group-btn" title="${esc(m.group)}">${icon(m.icon)}<span class="nav-label">${esc(m.group)}</span>${icon('chevron-right', 'chev')}</button><div class="nav-sub">${m.items.map(i => `<button class="nav-item ${current === i[0] ? 'active' : ''}" data-go="${i[0]}"><span class="nav-label">${esc(i[1])}</span>${i[0] === 'notifications' ? notifCountBadge() : ''}${i[0] === 'assignments' && role === 'student' ? pendingBadge() : ''}</button>`).join('')}</div></div>`;
    }).join('');
    $$('.nav-group-btn', nav).forEach(b => b.addEventListener('click', () => {
      const g = b.parentElement;
      if (document.body.querySelector('.app').classList.contains('collapsed') && window.innerWidth > 900) {
        // collapsed: jump straight to first item of the group
        const first = $('.nav-sub [data-go]', g); if (first) go(first.dataset.go); return;
      }
      g.classList.toggle('open');
      openGroups[g.dataset.g] = g.classList.contains('open');
      State.save();
    }));
  }
  function notifCountBadge() { const n = App.unreadCount(); return n ? `<span class="nav-count">${n}</span>` : ''; }
  function pendingBadge() { const n = App.pendingAssignments(); return n ? `<span class="nav-count">${n}</span>` : ''; }

  /* ------------------------------ Router ------------------------------ */
  function parse() {
    const h = location.hash.replace(/^#\/?/, '');
    const [page, ...rest] = h.split('/');
    return { page: page || 'dashboard', param: rest.length ? decodeURIComponent(rest.join('/')) : null };
  }
  function go(page, param) {
    const h = '#/' + page + (param != null ? '/' + encodeURIComponent(param) : '');
    if (location.hash === h) route(); else location.hash = h;
  }
  let lastCleanup = null;
  function route() {
    // Public pages, no sign-in: check a document, an outside school sends records, a college not on the app opens an application
    if (/^#\/verify\//.test(location.hash)) { SISUI.verifyPage(parse().param); return; }
    if (/^#\/records\//.test(location.hash)) { SISUI.recordsPage(parse().param); return; }
    if (/^#\/application\//.test(location.hash)) { SISUI.linkPage(parse().param); return; }
    const s = State.get().session;
    if (!s) { App.showLogin(); return; }
    if (!$('#page')) { App.startApp(); return; }
    SIS.ready();
    const { page, param } = parse();
    const role = s.role;
    UI.destroyCharts();
    UI.TTS.stop();
    if (lastCleanup) { try { lastCleanup(); } catch (e) { /* ignore */ } lastCleanup = null; }
    renderSidebar(role, menuPage(role, page));
    const el = $('#page');
    const def = Pages[page];
    $('.app').classList.remove('sb-open');
    if (!def) { el.innerHTML = `<div class="page">${UI.empty('alert', 'Page not found', 'The page you are looking for does not exist.')}<div class="row" style="justify-content:center"><button class="btn primary" data-go="dashboard">Go to dashboard</button></div></div>`; return; }
    // Applying and moving are in the School & College portal. A notification or alert in the Parent Portal opens it for the same parent and child.
    if (role === 'parent' && def.parentsAtCollege && !App.atCollegeDoor()) { App.switchTo('parent', page, param, s.userId, 'college'); return; }
    if (!allowed(role).includes(page)) {
      el.innerHTML = `<div class="page">${UI.empty('lock', 'Not available for your role', `“${esc(def.title)}” is not part of the ${esc(App.portalName())} portal.`)}<div class="row" style="justify-content:center"><button class="btn primary" data-go="dashboard">Back to dashboard</button></div></div>`;
      return;
    }
    document.title = labelFor(role, page) + ' · ' + DB.school.name;
    const mod = role === 'group' && GroupModules.of(page);
    el.innerHTML = (mod ? SISUI.moduleBar(page) : '') + '<div class="page"></div>';
    const pageEl = el.lastElementChild;
    try {
      // The Group Admin sees every campus on these tabs. The Knowledge Park desk opens as its office sees it.
      const desk = mod && (GroupModules.screen(page) || {}).kp;
      const cleanup = desk && SISUI.groupScreen(page, pageEl, param) ? null : def.render(pageEl, param, desk ? 'admin' : role);
      if (typeof cleanup === 'function') lastCleanup = cleanup;
      // A campus desk's screen may link to pages this portal does not have. Those become plain text.
      if (mod) { const ok = allowed(role); $$('[data-go]', pageEl).filter(x => !ok.includes(x.dataset.go.split(':')[0])).forEach(x => { delete x.dataset.go; x.classList.remove('clickable', 'hover'); x.style.cursor = ''; }); }
      if (page === 'dashboard' && window.Compliance) Compliance.dashBanner(pageEl, role);
    } catch (err) {
      console.error(err);
      pageEl.innerHTML = UI.empty('alert', 'Something went wrong', esc(err.message));
    }
    window.scrollTo(0, 0);
  }

  window.Nav = { MENU, menu, Pages, register, allowed, labelFor, groupFor, renderSidebar, go, route, parse };
})();
