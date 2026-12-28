/* =========================================================================
   Reusable UI components, helpers and persisted demo state
   ========================================================================= */
(function () {
  'use strict';

  /* ------------------------------ Icons ------------------------------ */
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16"/><path d="M9 6.5h6"/><path d="M7.5 18v3"/><path d="M16.5 18v3"/><circle cx="8" cy="14.5" r=".8"/><circle cx="16" cy="14.5" r=".8"/>',
    bed: '<path d="M3 19V6"/><path d="M3 15h18v4"/><path d="M11 15v-5h7a3 3 0 0 1 3 3v2"/><circle cx="7" cy="11.5" r="1.8"/>',
    package: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/><path d="m7.5 4.3 9 5.15"/>',
    receipt: '<path d="M5 2h14v20l-2.5-1.6L14 22l-2-1.6L10 22l-2.5-1.6L5 22Z"/><path d="M9 7h6"/><path d="M9 11h6"/><path d="M9 15h4"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7l10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15Z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    'book-open': '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2Z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7Z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    brain: '<path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-1.54Z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-1.54Z"/>',
    headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3Z"/><path d="M3 19a2 2 0 0 0 2 2h1v-6H3Z"/>',
    cube: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    flask: '<path d="M9 3h6"/><path d="M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21.5h11.6a2 2 0 0 0 1.7-3L14 9V3"/><path d="M7 15h10"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
    chart: '<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6" rx="1"/><rect x="12" y="8" width="3" height="10" rx="1"/><rect x="17" y="5" width="3" height="13" rx="1"/>',
    trending: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    pie: '<path d="M21.2 15.9A10 10 0 1 1 8 2.8"/><path d="M22 12A10 10 0 0 0 12 2v10Z"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.5 12.9 17 22l-5-3-5 3 1.5-9.1"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    megaphone: '<path d="m3 11 18-5v12L3 14v-3Z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z"/><circle cx="12" cy="12" r="3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    sidebar: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    'x-circle': '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5Z"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',
    play: '<path d="m6 3 14 9-14 9V3Z"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M8 16H3v5"/>',
    'zoom-in': '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/>',
    'zoom-out': '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M8 11h6"/>',
    rotate: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>',
    volume: '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16Z"/>',
    note: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5Z"/><path d="M15 3v6h6"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
    filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54Z"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    'arrow-up': '<path d="M12 19V5M5 12l7-7 7 7"/>',
    'arrow-down': '<path d="M12 5v14M19 12l-7 7-7-7"/>',
    'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
    'arrow-left': '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    wallet: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
    school: '<path d="m4 6 8-4 8 4"/><path d="m18 10 4 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8l4-2"/><path d="M14 22v-4a2 2 0 0 0-4 0v4"/><path d="M18 5v17M6 5v17"/><circle cx="12" cy="9" r="2"/>',
    graduation: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/><path d="M22 10v6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    atom: '<circle cx="12" cy="12" r="1.5"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>',
    dna: '<path d="M2 15c6.667-6 13.333 0 20-6M9 22c1.798-1.998 2.518-3.995 2.807-5.993M15 2c-1.798 1.998-2.518 3.995-2.807 5.993"/><path d="m17 6-2.5-2.5M14 8l-1-1M7 18l2.5 2.5M3.5 14.5l.5.5M20 9l.5.5M6.5 12.5l1 1M16.5 10.5l1 1M10 16l1.5 1.5"/>',
    leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    calculator: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01M8 10h.01M12 10h.01M16 10h.01"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3v15M15 6v15"/>',
    landmark: '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l8 5H4Z"/>',
    bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6M10 22h4"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    video: '<path d="m22 8-6 4 6 4V8Z"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
    heading: '<path d="M6 12h12M6 20V4M18 20V4"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z"/>',
    sparkles: '<path d="m12 3-1.9 5.8L4 11l6.1 2.2L12 19l1.9-5.8L20 11l-6.1-2.2Z"/><path d="M5 3v4M3 5h4M19 17v4M17 19h4"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4"/>',
    'external': '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    pin: '<path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1Z"/>',
    swap: '<path d="m16 3 4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    lifebuoy: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m4.9 4.9 4.3 4.3M14.8 14.8l4.3 4.3M14.8 9.2l4.3-4.3M4.9 19.1l4.3-4.3"/>',
    pen: '<path d="M12 19l7-7 3 3-7 7-3-3Z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5Z"/><path d="m2 2 7.6 7.6"/><circle cx="11" cy="11" r="2"/>',
    marker: '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>',
    eraser: '<path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L11 21"/><path d="M22 21H7M5 11l9 9"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    square: '<rect x="3" y="3" width="18" height="18" rx="2"/>',
    circle: '<circle cx="12" cy="12" r="9"/>',
    line: '<path d="M5 19 19 5"/>',
    sticky: '<path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9l7-7V5a2 2 0 0 0-2-2Z"/><path d="M14 21v-5a2 2 0 0 1 2-2h5"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1Z"/><path d="M4 22v-7"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.9-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>',
    ticket: '<path d="M2 9a3 3 0 0 0 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 0 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>'
  };
  const icon = (name, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || P.info}</svg>`;

  /* ------------------------------ Helpers ------------------------------ */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const initials = n => n.replace(/^(Mr|Ms|Mrs|Dr)\.\s*/, '').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
  const avColors = ['#4F46E5', '#0D9488', '#D97706', '#DB2777', '#0284C7', '#65A30D', '#7C3AED', '#B45309'];
  const avColor = n => avColors[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % avColors.length];
  const avatar = (name, size) => `<span class="avatar ${size || ''}" style="background:${avColor(name)}">${esc(initials(name))}</span>`;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(iso, opts) {
    if (!iso) return '—';
    const d = new Date(iso.length <= 10 ? iso + 'T00:00' : iso);
    const s = d.getDate() + ' ' + MONTHS[d.getMonth()] + (opts === 'short' ? '' : ' ' + d.getFullYear());
    if (opts === 'time') return s + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return s;
  }
  function relTime(iso) {
    const now = new Date(window.Flow ? Flow.now() : '2026-12-14T11:00');
    const d = new Date(iso);
    const m = Math.round((now - d) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    if (m < 1440) return Math.round(m / 60) + ' h ago';
    const days = Math.round(m / 1440);
    return days === 1 ? 'yesterday' : days + ' days ago';
  }
  const daysUntil = iso => Math.round((new Date(iso + 'T00:00') - new Date('2026-12-14T00:00')) / 86400000);
  const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const uid = p => (p || 'id') + Math.random().toString(36).slice(2, 8);
  const pctColor = p => p >= 85 ? 'var(--good)' : p >= 65 ? 'var(--primary)' : p >= 50 ? 'var(--warn)' : 'var(--bad)';

  function subjectChip(id) {
    const s = DB.subjects[id];
    if (!s) return `<span class="subject-chip">${esc(id)}</span>`;
    return `<span class="subject-chip"><i style="background:${s.color}"></i>${esc(s.name)}</span>`;
  }
  function subIcon(id, size) {
    const s = DB.subjects[id] || { color: '#64748B', icon: 'book' };
    const sz = size || 42;
    return `<span class="sub-ic" style="background:${s.color};width:${sz}px;height:${sz}px">${icon(s.icon)}</span>`;
  }
  // Status badge (always icon/dot + text, never colour alone)
  function status(text) {
    const map = { Paid: 'good', Graded: 'good', Submitted: 'info', Completed: 'good', Active: 'good', Current: 'info', Present: 'good', Open: 'info', Live: 'bad', Published: 'good', 'Results Published': 'good',
      Due: 'warn', Pending: 'warn', Late: 'warn', Scheduled: 'info', Planning: '', Upcoming: '', Draft: '', 'On Leave': 'warn', 'Registration Open': 'teal', Archived: '', Closed: '', Returned: 'teal',
      Overdue: 'bad', Missing: 'bad', Absent: 'bad', Inactive: 'bad',
      'In Progress': 'info', 'In progress': 'info', Resolved: 'good', 'Waiting on requester': 'warn', 'Under review': 'warn', Expiring: 'warn', Done: 'good', 'To do': '', Signed: 'good', 'In review': 'warn',
      Acknowledged: 'good', 'Action needed': 'warn', Given: 'good', Withdrawn: 'bad', 'Not given': '', Shared: 'teal', Private: '', Verified: 'good', 'Pending verification': 'warn', Received: 'info',
      // ERP operations
      Approved: 'good', Rejected: 'bad', 'Pending approval': 'warn', Processed: 'info', 'Not started': '', Out: 'warn', 'In stock': 'good', 'Low stock': 'warn', 'Out of stock': 'bad',
      Settled: 'good', 'Pending settlement': 'warn', Failed: 'bad', Issued: 'info', Waiting: 'warn', 'Needs repair': 'bad', Good: 'good', Fair: 'warn', 'On route': 'info', 'At school': 'good', Expired: 'bad', Valid: 'good', 'On hold': 'warn', Assigned: 'good', Unassigned: 'bad', Occupied: 'info', Vacant: 'good', Full: '', Available: 'good', Ready: 'good', Cancelled: '',
      Confirmed: 'good', Requested: 'warn', Declined: 'bad', Cover: 'info', Released: 'good', 'Notice period': 'warn', Joined: 'good', Shortlisted: 'info', 'In campus': 'info', Locked: 'good', Moderated: 'info', Lost: 'bad', 'Fee paid': 'good', 'Offer made': 'teal' };
    return `<span class="badge ${map[text] || ''}"><span class="bdot"></span>${esc(text)}</span>`;
  }
  const bar = (p, color, cls) => `<div class="bar ${cls || ''}"><i style="width:${Math.max(0, Math.min(100, p))}%;${color ? 'background:' + color : ''}"></i></div>`;
  function ring(p, size, color, label, sub) {
    size = size || 96; const r = size / 2 - 7; const c = 2 * Math.PI * r;
    return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#EDF0F6" stroke-width="8"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color || 'var(--primary)'}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}" style="transition:stroke-dashoffset .8s"/></svg><div class="ring-val"><b>${label != null ? label : Math.round(p) + '%'}</b>${sub ? `<span>${sub}</span>` : ''}</div></div>`;
  }
  function stat(o) {
    return `<div class="card stat ${o.link ? 'hover' : ''}" ${o.link ? `data-go="${o.link}"` : ''}><div class="s-ic tint-${o.tint || 'indigo'}">${icon(o.icon)}</div><div class="grow"><div class="s-lbl">${o.label}</div><div class="s-val">${o.value}</div>${o.delta ? `<div class="s-delta ${o.up === false ? 'down' : 'up'}">${icon(o.up === false ? 'arrow-down' : 'arrow-up', 'sm')}${o.delta}</div>` : o.sub ? `<div class="subtle">${o.sub}</div>` : ''}</div></div>`;
  }
  function empty(ic, title, text) {
    return `<div class="empty"><div class="e-ic">${icon(ic, 'lg')}</div><b>${title}</b><p class="subtle">${text || ''}</p></div>`;
  }
  function pageHead(title, sub, actions, crumbs) {
    return `<div class="page-head"><div class="ph-text">${crumbs ? `<div class="crumbs">${crumbs.map(c => c[1] ? `<a data-go="${c[1]}">${esc(c[0])}</a>` : `<span>${esc(c[0])}</span>`).join(icon('chevron-right', 'sm'))}</div>` : ''}<h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="ph-actions">${actions}</div>` : ''}</div>`;
  }

  /* ------------------------------ Persisted state ------------------------------ */
  const STORE_KEY = 'gis-campus-demo-v1';
  const defaults = () => ({
    session: null, collapsed: false,
    points: { STU0801: 2840, STU0402: 1960 }, stars: { STU0801: 46, STU0402: 63 }, streak: { STU0801: 12, STU0402: 9 },
    skillScores: {}, practiceLog: [], bookmarks: {}, notes: {}, readProgress: { 'tb-s8': 46, 'tb-m8': 38, 'tb-e8': 25, 'tb-evs4': 52 },
    newAssignments: [], subUpdates: {}, newAnnouncements: [], readNotifs: {}, newMessages: {}, gradeEdits: {}, lessons: [], qbAdded: [], quizzesAdded: [],
    attendanceEdits: {}, feePayments: {}, newStudents: [], timetableEdits: {}, readingDone: {}, placementDone: {}, labsRun: {}, modelsViewed: {}, earnedBadges: [], quizDone: {},
    prefs: { reduceMotion: false, tts: true, emailDigest: true, sound: false },
    parentRequests: null, encouragements: [], recordings: {}, tutorLog: [], teacherMap: {}, subjectsAdded: [], loMap: {}, subscriptionSeats: 0, gcImported: [], labQuiz: {}, aiLessons: 0
  });
  let state;
  try { state = Object.assign(defaults(), JSON.parse(localStorage.getItem(STORE_KEY) || '{}')); } catch (e) { state = defaults(); }
  // Each window keeps its own signed-in user, so two roles can be open side by side
  const OWN_KEY = STORE_KEY + '-session';
  try { const own = sessionStorage.getItem(OWN_KEY); if (own) state.session = JSON.parse(own); } catch (e) { /* storage unavailable */ }
  // Left out: view settings, drafts, and class boards with their chat, which refresh themselves
  const OWN = ['session', 'collapsed', 'openGroups', 'prefs', 'boards', 'liveRooms', 'lessonDraft', 'pracGrade', 'libClass', 'readNotifs', 'readThreads'];
  // Another window saved something: take its data, keep this window's user, then let the page redraw
  window.addEventListener('storage', e => {
    if (e.key !== STORE_KEY || !e.newValue) return; const session = state.session, old = state;
    try { state = Object.assign(defaults(), JSON.parse(e.newValue)); } catch (x) { return; } state.session = session;
    if ([...new Set(Object.keys(old).concat(Object.keys(state)))].some(k => !OWN.includes(k) && JSON.stringify(old[k]) !== JSON.stringify(state[k]))) window.dispatchEvent(new Event('campus:changed'));
  });
  const State = {
    get: () => state,
    save() { try { sessionStorage.setItem(OWN_KEY, JSON.stringify(state.session)); localStorage.setItem(STORE_KEY, JSON.stringify(state)); return true; } catch (e) { return false; /* storage full or unavailable */ } },
    reset() { const s = state.session; state = defaults(); state.session = s; State.save(); }
  };

  /* ------------------------------ Toast / Modal / Drawer ------------------------------ */
  function toast(msg, type) {
    let wrap = $('.toasts');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toasts'; document.body.appendChild(wrap); }
    const t = document.createElement('div');
    t.className = 'toast ' + (type || 'good');
    t.innerHTML = icon(type === 'bad' ? 'x-circle' : type === 'info' ? 'info' : 'check-circle') + `<span>${esc(msg)}</span>`; // plain text only: callers do not escape
    wrap.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3000);
  }

  function modal(o) {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="modal ${o.size || ''}" role="dialog" aria-modal="true"><div class="modal-head">${o.icon ? `<div class="li-ic tint-${o.tint || 'indigo'}">${icon(o.icon)}</div>` : ''}<h2>${o.title}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div><div class="modal-body">${o.body || ''}</div>${o.foot !== false ? `<div class="modal-foot">${o.foot || `<button class="btn" data-close>Cancel</button><button class="btn primary" data-ok>${o.okText || 'Save'}</button>`}</div>` : ''}</div>`;
    document.body.appendChild(back);
    const m = back.querySelector('.modal');
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey); o.onClose && o.onClose(); };
    const onKey = e => { if (e.key === 'Escape' && $$('.modal-back').pop() === back) close(); }; // only the top dialog
    document.addEventListener('keydown', onKey);
    back.addEventListener('mousedown', e => { if (e.target === back) close(); });
    $$('[data-close]', back).forEach(b => b.addEventListener('click', close));
    const ok = $('[data-ok]', back);
    if (ok && o.onOk) ok.addEventListener('click', () => { if (o.onOk(m) !== false) close(); });
    o.onOpen && o.onOpen(m, close);
    const first = $('input, select, textarea', m); if (first) setTimeout(() => first.focus(), 50);
    return { el: m, close };
  }
  function confirmBox(title, text, okText, onOk, danger) {
    return modal({ title, body: `<p class="muted">${text}</p>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn ${danger ? 'danger solid' : 'primary'}" data-ok>${okText || 'Confirm'}</button>`, onOk });
  }
  function drawer(o) {
    const back = document.createElement('div'); back.className = 'drawer-back';
    const d = document.createElement('div'); d.className = 'drawer';
    d.innerHTML = `<div class="modal-head"><h2>${o.title}</h2><button class="icon-btn" data-close>${icon('x')}</button></div><div class="modal-body">${o.body}</div>${o.foot ? `<div class="modal-foot">${o.foot}</div>` : ''}`;
    document.body.append(back, d);
    const close = () => { back.remove(); d.remove(); };
    back.addEventListener('click', close);
    $$('[data-close]', d).forEach(b => b.addEventListener('click', close));
    o.onOpen && o.onOpen(d, close);
    return { el: d, close };
  }
  function formData(root) {
    const o = {};
    $$('[name]', root).forEach(el => {
      if (el.type === 'checkbox') { (o[el.name] = o[el.name] || []); if (el.checked) o[el.name].push(el.value); }
      else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
      else if (el.multiple) o[el.name] = Array.from(el.selectedOptions).map(x => x.value);
      else o[el.name] = el.value.trim();
    });
    return o;
  }
  const opts = (list, sel) => list.map(x => { const v = Array.isArray(x) ? x[0] : x; const l = Array.isArray(x) ? x[1] : x; return `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`; }).join('');

  /* ------------------------------ Data table ------------------------------ */
  // cols: [{key,label,render(row),sort:fn|key,cls}], rows, opts {pageSize, onRow, search:fn(row)->string, filters:[{key,label,options,fn}]}
  function dataTable(el, cfg) {
    const st = { q: '', page: 1, sortKey: cfg.sortKey || null, dir: cfg.sortDir || 1, filters: {} };
    const pageSize = cfg.pageSize || 10;
    el.innerHTML = `<div class="toolbar">${cfg.search !== false ? `<div class="search-in">${icon('search', 'sm')}<input class="input" placeholder="${cfg.placeholder || 'Search…'}" data-q></div>` : ''}${(cfg.filters || []).map((f, i) => `<select class="select sm" data-f="${i}"><option value="">${esc(f.label)}</option>${opts(f.options)}</select>`).join('')}<div class="grow"></div>${cfg.actions || ''}</div><div class="table-wrap"><table class="tbl"><thead><tr>${cfg.cols.map((c, i) => `<th class="${c.sort !== false ? 'sortable' : ''} ${c.cls || ''}" data-col="${i}">${c.label}${c.sort !== false ? ' <span class="sort-ind"></span>' : ''}</th>`).join('')}</tr></thead><tbody></tbody></table><div class="pager"></div></div>`;
    const tbody = $('tbody', el), pager = $('.pager', el);
    function rows() {
      let r = (typeof cfg.rows === 'function' ? cfg.rows() : cfg.rows).slice();
      if (st.q) { const q = st.q.toLowerCase(); r = r.filter(x => (cfg.text ? cfg.text(x) : JSON.stringify(x)).toLowerCase().includes(q)); }
      (cfg.filters || []).forEach((f, i) => { const v = st.filters[i]; if (v) r = r.filter(x => f.fn(x, v)); });
      if (st.sortKey != null) {
        const c = cfg.cols[st.sortKey];
        const get = typeof c.sort === 'function' ? c.sort : x => x[c.key];
        r.sort((a, b) => { const A = get(a), B = get(b); return (A > B ? 1 : A < B ? -1 : 0) * st.dir; });
      }
      return r;
    }
    function draw() {
      const r = rows();
      const pages = Math.max(1, Math.ceil(r.length / pageSize));
      st.page = Math.min(st.page, pages);
      const slice = r.slice((st.page - 1) * pageSize, st.page * pageSize);
      tbody.innerHTML = slice.length ? slice.map((x, i) => `<tr class="${cfg.onRow ? 'clickable' : ''}" data-i="${(st.page - 1) * pageSize + i}">${cfg.cols.map(c => `<td class="${c.cls || ''}">${c.render ? c.render(x) : esc(x[c.key])}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cfg.cols.length}">${empty('search', 'No matching records', 'Try a different search or filter.')}</td></tr>`;
      const from = r.length ? (st.page - 1) * pageSize + 1 : 0;
      let btns = '';
      const start = Math.max(1, Math.min(st.page - 2, pages - 4));
      for (let p = start; p <= Math.min(pages, start + 4); p++) btns += `<button data-p="${p}" class="${p === st.page ? 'active' : ''}">${p}</button>`;
      pager.innerHTML = `<span>Showing ${from}–${Math.min(st.page * pageSize, r.length)} of ${r.length}</span><div class="pg-btns"><button data-p="${st.page - 1}" ${st.page === 1 ? 'disabled' : ''}>‹</button>${btns}<button data-p="${st.page + 1}" ${st.page === pages ? 'disabled' : ''}>›</button></div>`;
      $$('th[data-col] .sort-ind', el).forEach((s, i) => { s.textContent = ''; });
      if (st.sortKey != null) { const s = $(`th[data-col="${st.sortKey}"] .sort-ind`, el); if (s) s.textContent = st.dir > 0 ? '▲' : '▼'; }
      el._rows = r;
      cfg.afterDraw && cfg.afterDraw(el);
    }
    const qi = $('[data-q]', el); if (qi) qi.addEventListener('input', e => { st.q = e.target.value; st.page = 1; draw(); });
    $$('[data-f]', el).forEach(s => s.addEventListener('change', e => { st.filters[s.dataset.f] = e.target.value; st.page = 1; draw(); }));
    $$('th.sortable', el).forEach(th => th.addEventListener('click', () => { const k = +th.dataset.col; st.dir = st.sortKey === k ? -st.dir : 1; st.sortKey = k; draw(); }));
    pager.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b && !b.disabled) { st.page = +b.dataset.p; draw(); } });
    tbody.addEventListener('click', e => { if (!cfg.onRow || e.target.closest('button, input, select, a')) return; const tr = e.target.closest('tr[data-i]'); if (tr) cfg.onRow(el._rows[+tr.dataset.i]); });
    draw();
    return { redraw: draw, state: st };
  }

  /* ------------------------------ Tabs ------------------------------ */
  function tabs(el, list, active, onChange) {
    el.innerHTML = list.map(t => `<button class="tab ${t.id === active ? 'active' : ''}" data-t="${t.id}">${t.icon ? icon(t.icon, 'sm') : ''}${t.label}${t.count != null ? ` <span class="badge">${t.count}</span>` : ''}</button>`).join('');
    el.classList.add('tabs');
    el.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; $$('.tab', el).forEach(x => x.classList.toggle('active', x === b)); onChange(b.dataset.t); };
  }

  /* ------------------------------ Charts ------------------------------ */
  const PALETTE = ['#4F46E5', '#0D9488', '#D97706', '#DB2777', '#0284C7', '#65A30D'];
  const charts = [];
  function destroyCharts() { while (charts.length) { try { charts.pop().destroy(); } catch (e) { /* ignore */ } } }
  function chart(canvas, config) {
    if (!window.Chart || !canvas) return null;
    const c = new Chart(canvas, config);
    charts.push(c);
    return c;
  }
  function chartDefaults() {
    if (!window.Chart) return;
    const C = Chart.defaults;
    C.font.family = getComputedStyle(document.body).fontFamily;
    C.font.size = 12;
    C.color = '#64748B';
    C.borderColor = '#EEF1F6';
    C.maintainAspectRatio = false;
    C.plugins.legend.labels.usePointStyle = true;
    C.plugins.legend.labels.boxWidth = 8;
    C.plugins.legend.labels.boxHeight = 8;
    C.plugins.legend.labels.padding = 14;
    C.plugins.tooltip.backgroundColor = '#0F172A';
    C.plugins.tooltip.padding = 10;
    C.plugins.tooltip.cornerRadius = 8;
    C.plugins.tooltip.titleFont = { weight: '600' };
    C.plugins.tooltip.boxPadding = 4;
    C.elements.bar.borderRadius = 4;
    C.elements.bar.borderSkipped = 'start';
    C.elements.line.borderWidth = 2;
    C.elements.line.tension = .35;
    C.elements.point.radius = 0;
    C.elements.point.hoverRadius = 5;
    C.elements.point.hitRadius = 12;
    C.elements.arc.borderWidth = 2;
    C.elements.arc.borderColor = '#fff';
    C.scale.grid.color = '#F1F4F9';
    C.scale.border.display = false;
    C.interaction.mode = 'index';
    C.interaction.intersect = false;
  }
  const scalesY = (max, suffix, stacked) => ({ x: { grid: { display: false }, stacked: !!stacked }, y: { beginAtZero: true, max, stacked: !!stacked, ticks: { callback: v => v + (suffix || ''), maxTicksLimit: 6 } } });
  const alpha = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  function gradientFill(ctx, hex) {
    const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
    g.addColorStop(0, alpha(hex, .22)); g.addColorStop(1, alpha(hex, 0));
    return g;
  }

  /* ------------------------------ Misc effects ------------------------------ */
  function confetti() {
    if (state.prefs.reduceMotion) return;
    const colors = ['#4F46E5', '#0D9488', '#F59E0B', '#EC4899', '#0EA5E9', '#84CC16'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = (1.6 + Math.random() * 1.6) + 's';
      c.style.animationDelay = Math.random() * .4 + 's';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 3800);
    }
  }
  const TTS = {
    supported: 'speechSynthesis' in window,
    speak(text, o) {
      if (!this.supported) { toast('Text-to-speech is not supported in this browser', 'bad'); return null; }
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = (o && o.rate) || 1; u.lang = 'en-IN';
      const v = speechSynthesis.getVoices().find(v => /en-(IN|GB)/.test(v.lang)) || speechSynthesis.getVoices().find(v => /^en/.test(v.lang));
      if (v) u.voice = v;
      if (o && o.onBoundary) u.onboundary = o.onBoundary;
      if (o && o.onEnd) u.onend = o.onEnd;
      speechSynthesis.speak(u);
      return u;
    },
    stop() { if (this.supported) speechSynthesis.cancel(); },
    pause() { if (this.supported) speechSynthesis.pause(); },
    resume() { if (this.supported) speechSynthesis.resume(); }
  };
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/csv' }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ------------------------------ Phase-2 helpers ------------------------------ */
  // compact circular mastery ring (CSS conic-gradient)
  const mring = (v, color, size) => `<span class="mring" style="--v:${Math.max(0, Math.min(100, v || 0))};--c:${color || pctColor(v || 0)};${size ? '--s:' + size + 'px' : ''}" title="Mastery ${v || 0}%"><b>${v ? v : '–'}</b></span>`;
  // NCERT reference tag for a skill
  const ncertTag = k => k && k.ncert ? `<span class="ncert" title="NCERT textbook reference">${esc(k.ncert)}</span>` : '';
  // print a clean, print-friendly document (lessons, worksheets, reports) via a hidden iframe
  function printDoc(title, html, opts2) {
    const f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    const css = 'body{font-family:Segoe UI,Roboto,Arial,sans-serif;color:#0F172A;margin:28px 34px;line-height:1.6;font-size:13.5px}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:22px 0 6px}h3{font-size:14.5px;margin:16px 0 4px}.meta{color:#475569;font-size:12.5px;border-bottom:2px solid #4F46E5;padding-bottom:10px;margin-bottom:16px;display:flex;justify-content:space-between;gap:12px}.box{border:1px solid #CBD5E1;border-radius:8px;padding:10px 14px;margin:10px 0;break-inside:avoid}.callout{background:#FFFBEB;border-left:4px solid #D97706;padding:8px 12px;margin:10px 0}.q{margin:12px 0;break-inside:avoid}.q ol{margin:6px 0 0;padding-left:22px}.line{border-bottom:1px solid #94A3B8;height:26px}.opts{display:grid;grid-template-columns:1fr 1fr;gap:4px 18px;margin:6px 0 0 18px}img{max-width:100%;max-height:260px;display:block;margin:8px auto}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #CBD5E1;padding:5px 8px;text-align:left;font-size:12.5px}th{background:#F1F5F9}.key{page-break-before:always}.ph{border:2px dashed #CBD5E1;border-radius:8px;padding:18px;text-align:center;color:#64748B}.foot{margin-top:26px;color:#94A3B8;font-size:11px;border-top:1px solid #E2E8F0;padding-top:8px}@page{margin:14mm}';
    f.srcdoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body>${html}<div class="foot">DynPro Campus · printed ${new Date().toLocaleDateString('en-IN')} · demo content</div></body></html>`;
    f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { /* print unavailable */ } setTimeout(() => f.remove(), 60000); };
    document.body.appendChild(f);
    if (!(opts2 && opts2.silent)) toast('Opening print dialog…', 'info');
  }

  window.UI = { mring, ncertTag, printDoc, icon, esc, $, $$, initials, avatar, avColor, fmtDate, relTime, daysUntil, inr, uid, pctColor, subjectChip, subIcon, status, bar, ring, stat, empty, pageHead,
    toast, modal, confirmBox, drawer, formData, opts, dataTable, tabs, chart, destroyCharts, chartDefaults, scalesY, alpha, gradientFill, PALETTE, confetti, TTS, download, MONTHS };
  window.State = State;
})();
