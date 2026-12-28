// Each row contains the English and Arabic versions of one UI string.
const translations = { en: {}, ar: {} };
function phrase(key, en, ar) {
  translations.en[key] = en;
  translations.ar[key] = ar;
}

phrase("title", "Team Registration", "تسجيل الفريق");
phrase("tournament", "Tournament", "بطولة");
phrase("sport", "Tournament portal", "بوابة البطولات");
phrase("loginTitle", "Welcome back", "مرحبًا بعودتك");
phrase("loginHint", "Sign in to manage your tournaments or team.", "سجّل الدخول لإدارة بطولاتك أو فريقك.");
phrase("loginExample", "Email or team reference", "البريد أو الرقم المرجعي للفريق");
phrase("showPassword", "Show password", "إظهار كلمة المرور");
phrase("hidePassword", "Hide password", "إخفاء كلمة المرور");
phrase("courtHome", "KD Court home", "الصفحة الرئيسية لـ KD Court");
phrase("teamEntry", "Register a team", "تسجيل فريق");
phrase("season", "2026 Season", "موسم 2026");
phrase("size", "3–4 players per team", "3 إلى 4 لاعبين لكل فريق");
phrase("language", "Change language", "تغيير اللغة");
phrase("english", "EN", "EN");
phrase("arabic", "عربي", "عربي");
phrase("saved", "Draft saved", "حُفظت المسودة");
phrase("stored", "Ticket saved", "حُفظت التذكرة");
phrase("unavailable", "Storage unavailable", "الحفظ غير متاح");
phrase("restored", "Draft restored", "استُعيدت المسودة");
phrase("clear", "Clear draft", "مسح المسودة");
phrase(
  "clearText",
  "Remove this draft and all player details from this browser?",
  "هل تريد مسح هذه المسودة وجميع بيانات اللاعبين من هذا المتصفح؟",
);
phrase(
  "resetText",
  "Print or save your ticket first. Starting a new entry removes this ticket and all player details from this browser.",
  "اطبع تذكرتك أو احفظها أولاً. سيؤدي بدء تسجيل جديد إلى حذف هذه التذكرة وجميع بيانات اللاعبين من هذا المتصفح.",
);
phrase("cancel", "Cancel", "إلغاء");
phrase("close", "Close", "إغلاق");
phrase("back", "Back", "رجوع");
phrase("next", "Continue", "متابعة");
phrase("progress", "Registration progress", "مراحل التسجيل");
phrase(
  "steps",
  ["Category", "Team", "Roster", "Waiver", "Review"],
  ["الفئة", "الفريق", "اللاعبون", "الإقرار", "المراجعة"],
);
phrase(
  "headings",
  ["Category & Division", "Team Identity", "Team Roster", "Rules & Waiver", "Review & Payment"],
  ["الفئة والمستوى", "هوية الفريق", "قائمة اللاعبين", "القواعد والإقرار", "المراجعة والدفع"],
);
phrase("division", "Division", "المستوى");
phrase("rec", "Recreational", "هواة");
phrase("pro", "Pro / Competitive", "محترفون / تنافسي");
phrase("category", "Category", "الفئة");
phrase(
  "categories",
  ["Men’s Open", "Women’s Open", "U20 Boys", "U18 Girls", "U16 Youth", "U14 Youth"],
  ["مفتوحة للرجال", "مفتوحة للسيدات", "بنون تحت 20", "بنات تحت 18", "ناشئون تحت 16", "براعم تحت 14"],
);
phrase("adult", "Ages {n}+", "من عمر {n} سنة");
phrase("under", "Under {n}", "أقل من {n} سنة");
phrase("oneSpot", "1 spot left", "متبقي مكان واحد");
phrase("spots", "{n} spots left", "متبقي {n} أماكن");
phrase("twoSpots", "2 spots left", "متبقي مكانان");
phrase("currency", "SAR", "ر.س");
phrase("preview", "Live scoreboard preview", "معاينة مباشرة للوحة النتائج");
phrase("team", "Team name", "اسم الفريق");
phrase("tag", "Scoreboard tag", "رمز الفريق");
phrase("city", "City / Club / Academy", "المدينة / النادي / الأكاديمية");
phrase("jersey", "Jersey color", "لون القميص");
phrase("custom", "Custom jersey color", "لون قميص مخصص");
phrase(
  "colors",
  ["Navy", "Red", "White", "Black", "Gold", "Orange", "Royal blue", "Green"],
  ["كحلي", "أحمر", "أبيض", "أسود", "ذهبي", "برتقالي", "أزرق ملكي", "أخضر"],
);
phrase("teamHint", "e.g. Jeddah Falcons", "مثال، صقور جدة");
phrase("tagHint", "JED", "JED");
phrase("cityHint", "e.g. Jeddah", "مثال، جدة");
phrase("tagNote", "3 English letters", "3 أحرف إنجليزية");
phrase("captainInfo", "Captain contact details", "بيانات التواصل مع القائد");
phrase("name", "Full name", "الاسم الكامل");
phrase("nameHint", "As shown on ID", "كما يظهر في الهوية");
phrase("email", "Email", "البريد الإلكتروني");
phrase("emailHint", "captain@example.com", "captain@example.com");
phrase("phone", "Mobile / WhatsApp", "الجوال / واتساب");
phrase("phoneHint", "+966 50 123 4567", "+966 50 123 4567");
phrase("player", "Player {n}", "اللاعب {n}");
phrase("captain", "Captain", "القائد");
phrase("sub", "Substitute", "بديل");
phrase("add", "Add substitute", "إضافة لاعب بديل");
phrase("remove", "Remove substitute", "حذف اللاعب البديل");
phrase(
  "removeText",
  "Remove the last substitute and their details from this team?",
  "هل تريد حذف آخر بديل وبياناته من الفريق؟",
);
phrase("dob", "Date of birth", "تاريخ الميلاد");
phrase("ageNote", "{age} on {date}", "{age} في {date}");
phrase("number", "Jersey number", "رقم القميص");
phrase("numberHint", "0–99", "0–99");
phrase("height", "Height (cm)", "الطول (سم)");
phrase("cm", "cm", "سم");
phrase("heightHint", "e.g. 180", "مثال، 180");
phrase("position", "Primary position", "المركز الأساسي");
phrase("choose", "Select position", "اختر المركز");
phrase("positions", ["PG", "SG", "PF", "SF", "C"], ["PG", "SG", "PF", "SF", "C"]);
phrase("rules", "FIBA 3x3 quick rules", "قواعد فيبا 3×3 المختصرة");
phrase(
  "game",
  "I understand the 10-minute game, first to 21 points, and the 12-second shot clock.",
  "أفهم أن مدة المباراة 10 دقائق أو حتى تسجيل 21 نقطة أولاً، وأن مدة الهجمة 12 ثانية.",
);
phrase(
  "start",
  "We will have at least 3 players ready at tip-off. Late teams forfeit with no grace period.",
  "سيلتزم فريقنا بحضور 3 لاعبين على الأقل عند بدء المباراة. يُعدّ الفريق المتأخر خاسراً دون فترة سماح.",
);
phrase(
  "ids",
  "All players meet the age requirement ({age}) and have valid IDs for check-in.",
  "يستوفي جميع اللاعبين شرط السن ({age}) ويحملون هويات سارية لإبرازها عند الحضور.",
);
phrase("liability", "Liability & media release", "إخلاء المسؤولية والموافقة الإعلامية");
phrase("read", "Read full waiver", "قراءة الإقرار كاملاً");
phrase(
  "accept",
  "I accept the Liability Waiver & Media Release (photos/video during the tournament).",
  "أوافق على إخلاء المسؤولية والتصريح الإعلامي (الصور والفيديو أثناء البطولة).",
);
phrase(
  "waiver",
  "Tournament Liability Waiver & Medical Release",
  "إقرار إخلاء المسؤولية والموافقة الطبية للبطولة",
);
phrase(
  "terms",
  [
    [
      "Participation and risk",
      "Basketball involves contact, falls and strenuous exercise. Players may suffer injury or property loss. Each player participates voluntarily, understands these risks and agrees to follow safety instructions and report injuries promptly.",
    ],
    [
      "Authority and consent",
      "As captain, I have shared these terms with every player and have permission to submit their details. I confirm that each participant has agreed to these terms and that a parent or legal guardian has provided written permission for each minor. I will bring these permissions to check-in.",
    ],
    [
      "Liability",
      "To the extent permitted by applicable law, participants release the organizers, officials, volunteers and venue from claims arising from the ordinary risks of play. This does not waive rights or liability that cannot legally be waived.",
    ],
    [
      "Medical release",
      "Players authorize event staff to seek first aid, emergency transport and treatment when needed. Players or their guardians are responsible for associated costs and for informing medical staff of relevant health needs.",
    ],
    [
      "Media and registration",
      "Players and guardians consent to photography and video at the tournament and use of this material for event coverage and promotion without payment. Roster and contact details are provided for tournament administration and check-in.",
    ],
  ],
  [
    [
      "المشاركة والمخاطر",
      "تنطوي كرة السلة على احتكاك وسقوط ومجهود بدني، وقد يتعرض اللاعب لإصابة أو فقدان ممتلكاته. يشارك كل لاعب طوعاً ويدرك هذه المخاطر ويلتزم بتعليمات السلامة والإبلاغ عن الإصابات فوراً.",
    ],
    [
      "التفويض والموافقة",
      "بصفتي قائد الفريق أقر بأنني أطلعت جميع اللاعبين على هذه الشروط وحصلت على إذن بتقديم بياناتهم. أؤكد موافقة كل مشارك وحصول كل قاصر على موافقة خطية من ولي أمره أو وصيه القانوني. وسأحضر هذه الموافقات عند تسجيل الحضور.",
    ],
    [
      "إخلاء المسؤولية",
      "في حدود ما يسمح به القانون المعمول به، يعفي المشاركون المنظمين والحكام والمتطوعين وإدارة الملعب من المطالبات الناشئة عن المخاطر المعتادة للعب. ولا يشمل ذلك الحقوق أو المسؤوليات التي لا يجوز التنازل عنها قانوناً.",
    ],
    [
      "الموافقة الطبية",
      "يفوض اللاعبون طاقم البطولة بطلب الإسعافات الأولية والنقل الطارئ والعلاج عند الحاجة. ويتحمل اللاعبون أو أولياء أمورهم التكاليف ذات الصلة ومسؤولية إبلاغ الطاقم الطبي بالاحتياجات الصحية المهمة.",
    ],
    [
      "الإعلام والتسجيل",
      "يوافق اللاعبون وأولياء الأمور على التصوير الفوتوغرافي وتسجيل الفيديو أثناء البطولة واستخدام المواد في التغطية والترويج للفعالية دون مقابل. تُقدّم بيانات اللاعبين والتواصل لإدارة البطولة وتسجيل الحضور.",
    ],
  ],
);
phrase("edit", "Edit", "تعديل");
phrase("reference", "Reference ID", "الرقم المرجعي");
phrase("referencePreview", "Reference preview", "معاينة الرقم المرجعي");
phrase("ticket", "Official Team Roster Ticket", "التذكرة الرسمية لقائمة الفريق");
phrase("fee", "Team entry fee", "رسوم اشتراك الفريق");
phrase("total", "Total due", "الإجمالي المستحق");
phrase("fees", "Processing fee", "رسوم المعالجة");
phrase("payment", "Payment method", "طريقة الدفع");
phrase(
  "methods",
  ["STC Pay", "Bank transfer", "On-site cash / card"],
  ["STC Pay", "تحويل بنكي", "نقداً / بالبطاقة عند الحضور"],
);
phrase(
  "paymentNotes",
  [
    "Request the organizer’s STC Pay details and include your reference with payment.",
    "IBAN placeholder • SA00 0000 0000 0000 0000 0000. Confirm the actual account with the organizer before paying.",
    "Pay the entry fee at check-in.",
  ],
  [
    "اطلب بيانات STC Pay من المنظم وأرفق الرقم المرجعي عند الدفع.",
    "الآيبان التجريبي • SA00 0000 0000 0000 0000 0000. تأكد من الحساب الفعلي مع المنظم قبل الدفع.",
    "ادفع رسوم الاشتراك عند تسجيل الحضور.",
  ],
);
phrase(
  "local",
  "This form saves your ticket in this browser only. Share it with the organizer to complete check-in. No payment is taken online.",
  "يحفظ هذا النموذج التذكرة في هذا المتصفح فقط. شاركها مع المنظم لإتمام تسجيل الحضور. لا تُحصّل أي مبالغ عبر الإنترنت.",
);
phrase("submit", "Submit registration", "إرسال التسجيل");
phrase("done", "Registration ticket ready", "تذكرة التسجيل جاهزة");
phrase("print", "Print check-in sheet", "طباعة كشف الحضور");
phrase("copy", "Copy reference ID", "نسخ الرقم المرجعي");
phrase("copied", "Reference copied", "نُسخ الرقم المرجعي");
phrase("another", "Register another team", "تسجيل فريق آخر");
phrase("checkIn", "Check-in", "الحضور");
phrase("manualCopy", "Copy the selected text, then close this window.", "انسخ النص المحدد ثم أغلق هذه النافذة.");
phrase("checkField", "Check this field", "تحقق من هذا الحقل");
phrase("fieldRange", "Enter a value between {min} and {max}.", "أدخل قيمة بين {min} و{max}.");
phrase("fieldStep", "Use increments of {step}.", "أدخل قيمة بزيادات قدرها {step}.");
phrase("required", "This field is required.", "هذا الحقل مطلوب.");
phrase("confirm", "Please check this box to continue.", "يرجى تحديد هذا الخيار للمتابعة.");
phrase("badEmail", "Enter a valid email address.", "أدخل بريداً إلكترونياً صحيحاً.");
phrase("badPhone", "Enter a valid phone number (7–15 digits).", "أدخل رقم هاتف صحيحاً من 7 إلى 15 رقماً.");
phrase("badTag", "Use exactly 3 English letters.", "استخدم 3 أحرف إنجليزية بالضبط.");
phrase("badDate", "Enter a valid date of birth in the past.", "أدخل تاريخ ميلاد صحيحاً في الماضي.");
phrase("badAge", "Age requirement not met. {age}", "شرط العمر غير مستوفى. {age}");
phrase("badNumber", "Enter a whole number from 0 to 99.", "أدخل رقماً صحيحاً بين 0 و99.");
phrase("duplicate", "This jersey number is already taken.", "رقم القميص مستخدم بالفعل.");
phrase("badHeight", "Enter a height from 50 to 280 cm.", "أدخل طولاً من 50 إلى 280 سم.");
phrase("selectPayment", "Choose a payment method.", "اختر طريقة الدفع.");
phrase("selectCategory", "Select a category.", "اختر الفئة.");

phrase("portal", "Sign in", "دخول");
phrase("register", "Registration", "التسجيل");
phrase("accepted", "Rules and waiver accepted", "تمت الموافقة على القواعد والإقرار");
phrase("captainAccess", "Captain access", "حساب القائد");
phrase(
  "accessNote",
  "Choose a password for your team stats. Sign in with your team reference and this password. Registration sends your roster to the organizer. Payment is separate.",
  "اختر كلمة مرور لإحصائيات فريقك. سجّل الدخول بالرقم المرجعي وكلمة المرور. تُرسل قائمة اللاعبين إلى المنظم والدفع منفصل.",
);
phrase(
  "receipt",
  "Your team is registered. Keep your reference to sign in and see game stats. Payment is separate.",
  "تم تسجيل فريقك. احتفظ بالرقم المرجعي للدخول ومتابعة الإحصائيات. الدفع منفصل.",
);
phrase("password", "Password", "كلمة المرور");
phrase("newPassword", "New password", "كلمة المرور الجديدة");
phrase("repeat", "Confirm password", "تأكيد كلمة المرور");
phrase(
  "passwordRule",
  "Use at least 10 characters and at most 72 UTF-8 bytes.",
  "استخدم 10 أحرف على الأقل وبحد أقصى 72 بايت.",
);
phrase("mismatch", "Passwords don’t match.", "كلمتا المرور غير متطابقتين.");
phrase("badInvite", "This setup link is expired or already used.", "رابط التفعيل منتهي الصلاحية أو مستخدم.");
phrase(
  "temporaryHint",
  "Your temporary password was accepted. Choose a different password to access your account.",
  "تم قبول كلمة المرور المؤقتة. اختر كلمة مرور مختلفة للدخول إلى حسابك.",
);
phrase("setup", "Set your password", "تعيين كلمة المرور");
phrase("identifier", "Staff email or team reference", "بريد الموظف أو الرقم المرجعي للفريق");
phrase(
  "loginHelp",
  "Captains use their team reference. Staff use their invited email address.",
  "يدخل القائد برقم الفريق المرجعي والموظف بالبريد المدعو.",
);
phrase("signIn", "Please sign in.", "يرجى تسجيل الدخول.");
phrase(
  "badLogin",
  "Check your email or reference and password.",
  "تحقق من البريد أو الرقم المرجعي وكلمة المرور.",
);
phrase("logout", "Sign out", "خروج");
phrase("denied", "You do not have access to this action.", "لا تملك صلاحية تنفيذ هذا الإجراء.");
phrase(
  "slowDown",
  "Too many attempts. Try again in 10 minutes.",
  "محاولات كثيرة. أعد المحاولة بعد 10 دقائق.",
);
phrase("invalid", "Check the entered details and try again.", "تحقق من البيانات وأعد المحاولة.");
phrase("network", "Could not reach the server. Please retry.", "تعذر الاتصال بالخادم. أعد المحاولة.");
phrase("retry", "Retry", "إعادة المحاولة");
phrase("working", "Please wait…", "يرجى الانتظار…");
phrase("closedEvent", "Registration is closed or this link is invalid.", "التسجيل مغلق أو الرابط غير صالح.");
phrase(
  "ageError",
  "Check each birth date against this category’s eligibility.",
  "تحقق من تواريخ الميلاد وشروط الفئة.",
);
phrase("admin", "Tournament admin", "إدارة البطولة");
phrase("referee", "Referee", "حكم");
phrase("scorer", "Scorekeeper", "مسجّل النتائج");
phrase("chooseTournament", "Choose a tournament", "اختر البطولة");
phrase("noOpenEvents", "No tournaments are open for registration right now.", "لا توجد بطولات متاحة للتسجيل حاليًا.");
phrase("viewOpenEvents", "View open tournaments", "عرض البطولات المتاحة");
phrase("tournamentOff", "Off", "متوقفة");
phrase("switchTournament", "Tournament", "البطولة");
phrase("onLabel", "On", "مفعّلة");
phrase("offLabel", "Off", "متوقفة");
phrase("eventFull", "Full", "مكتملة");
phrase("opensLater", "Opens later", "قريبًا");
phrase("divisionsOff", "Both divisions off", "كلا المستويين متوقفان");
phrase("manageDivisions", "Divisions", "المستويات");
phrase("divisionHelp",
  "New teams can choose only enabled divisions. Turning both off closes registration for this tournament.",
  "يمكن للفرق الجديدة اختيار المستويات المفعّلة فقط. إيقاف المستويين يغلق التسجيل في هذه البطولة.");
phrase("categoriesOff", "All categories off", "جميع الفئات متوقفة");
phrase("manageCategories", "Categories", "الفئات");
phrase("categoryHelp",
  "Only enabled categories appear for new teams in each available division. Turn all off to hide this tournament.",
  "تظهر الفئات المفعّلة فقط للفرق الجديدة في كل مستوى متاح. أوقف جميع الفئات لإخفاء البطولة.");
phrase("registrationUpdated", "Registration options changed. Please review your selection.", "تغيّرت خيارات التسجيل. يرجى مراجعة اختيارك.");
phrase("events", "Tournaments", "البطولات");
phrase("teams", "Teams", "الفرق");
phrase("games", "Games", "المباريات");
phrase("staff", "Users", "المستخدمون");
phrase("event", "Tournament", "البطولة");
phrase("createEvent", "Create registration QR", "إنشاء رمز التسجيل");
phrase("link", "Copy link", "نسخ الرابط");
phrase("linkCopied", "Link copied", "نُسخ الرابط");
phrase("downloadQR", "Download QR", "تنزيل الرمز");
phrase("openEvent", "Open registration", "فتح التسجيل");
phrase("closeEvent", "Close registration", "إغلاق التسجيل");
phrase("scan", "Scan to register your team", "امسح الرمز لتسجيل فريقك");
phrase("invite", "Create staff account", "إنشاء حساب للطاقم");
phrase("role", "Role", "الدور");
phrase("disable", "Disable", "تعطيل");
phrase("enable", "Enable", "تفعيل");
phrase("pending", "Pending setup", "بانتظار التفعيل");
phrase(
  "sendInvite",
  "Send this private, one-time setup link to the invited staff member. It expires in 48 hours.",
  "أرسل هذا الرابط الخاص للشخص المدعو. يُستخدم مرة واحدة خلال 48 ساعة.",
);
phrase("inviteAndSend", "Create & email setup link", "إنشاء الحساب وإرسال رابط التفعيل");
phrase("manualPendingNote", "Changing the email or role replaces the pending link. Share the new link privately.", "تغيير البريد أو الدور يستبدل رابط التفعيل المعلّق. شارك الرابط الجديد بشكل خاص.");
phrase("resendSetup", "Resend setup email", "إعادة إرسال رسالة التفعيل");
phrase("setupQueued", "Setup email queued", "رسالة التفعيل في قائمة الإرسال");
phrase("setupSent", "Setup email sent", "تم إرسال رسالة التفعيل");
phrase("setupFailed", "Email failed", "تعذّر إرسال الرسالة");
phrase("setupExpired", "Setup link expired", "انتهت صلاحية رابط التفعيل");
phrase("setupDelayed", "Email delayed", "تأخر إرسال الرسالة");
phrase("setupHelp", "The link works once and expires in 48 hours. Refresh to check the email status.", "يُستخدم الرابط مرة واحدة خلال 48 ساعة. حدّث الصفحة للتحقق من حالة الإرسال.");
phrase("setupWait", "The sender will retry automatically when available. Refresh to check the status.", "ستُرسل الرسالة تلقائيًا عند عودة الخدمة. حدّث الصفحة للتحقق من الحالة.");
phrase("setupRetry", "Check the address and resend the setup email.", "تحقق من البريد الإلكتروني وأعد إرسال رسالة التفعيل.");
phrase("renew", "Replace setup link", "تجديد رابط التفعيل");
phrase("alreadyExists", "That account already exists.", "الحساب موجود بالفعل.");
phrase("schedule", "Schedule game", "جدولة مباراة");
phrase("home", "Home", "المضيف");
phrase("away", "Away", "الضيف");
phrase("venue", "Court / venue", "الملعب");
phrase("tip", "Tip-off (local time)", "بدء المباراة (التوقيت المحلي)");
phrase(
  "matchError",
  "Choose two different teams from the same tournament.",
  "اختر فريقين مختلفين من البطولة نفسها.",
);
phrase("noTeams", "Registered teams will appear here.", "ستظهر هنا الفرق المسجلة.");
phrase("noGames", "No games scheduled yet.", "لا توجد مباريات مجدولة بعد.");
phrase(
  "needTeams",
  "Register two teams in this tournament to schedule a game.",
  "سجّل فريقين في هذه البطولة لجدولة المباراة.",
);
phrase(
  "noStaff",
  "Create an account to give staff scoresheet access.",
  "أنشئ حساباً لمنح صلاحية إدخال الإحصائيات.",
);
phrase("sheet", "Official scoresheet", "ورقة تسجيل المباراة");
phrase("finalize", "Save & finalize", "حفظ وإنهاء المباراة");
phrase(
  "finalQuestion",
  "Finalize these scores? Only the admin can correct a final result.",
  "هل تريد اعتماد النتيجة؟ يمكن للمسؤول فقط تصحيح النتيجة النهائية.",
);
phrase("saveGame", "Save progress", "حفظ التقدم");
phrase("savedGame", "Scoresheet saved", "حُفظت النتائج");
phrase("printGame", "Print / PDF", "طباعة / PDF");
phrase("scheduled", "Scheduled", "مجدولة");
phrase("live", "Live", "مباشر");
phrase("finished", "Final", "نهائية");
phrase("clock", "Game clock", "ساعة المباراة");
phrase("duration", "Minutes", "الدقائق");
phrase("play", "Start", "بدء");
phrase("pause", "Pause", "إيقاف مؤقت");
phrase("resetClock", "Reset clock", "إعادة ضبط الساعة");
phrase("resetTarget", "Reset to", "الوقت الجديد");
phrase("resetClockNote",
  "The clock will stop at the new time. Scores and player stats will stay the same.",
  "ستتوقف الساعة عند الوقت الجديد دون تغيير النتيجة أو إحصائيات اللاعبين.");
phrase("clockMinutesInvalid", "Enter a whole number of minutes from 1 to 120.", "أدخل عددًا صحيحًا من الدقائق بين 1 و120.");
phrase("expiredClock", "Time’s up", "انتهى الوقت");
phrase("teamTotals", "Team totals", "إجمالي الفريق");
phrase(
  "rosterError",
  "Roster changed. Refresh before saving.",
  "تغيرت قائمة اللاعبين. حدّث الصفحة قبل الحفظ.",
);
phrase(
  "conflict",
  "Another update was saved. Reload to get the latest version.",
  "تم حفظ تعديل آخر. حدّث الصفحة لعرض آخر نسخة.",
);
phrase("locked", "This game is final.", "تم اعتماد النتيجة النهائية.");
phrase(
  "reorder",
  "Drag to reorder or use up and down arrows",
  "اسحب لتغيير الترتيب أو استخدم السهمين للأعلى والأسفل",
);
phrase("teamStats", "Team & player stats", "إحصائيات الفريق واللاعبين");
phrase("cards", "Player cards", "بطاقات اللاعبين");
phrase("downloadCard", "Save card", "حفظ البطاقة");
phrase("playerList", "Players", "اللاعبون");
phrase("allGames", "All games", "كل المباريات");
phrase("refresh", "Refresh", "تحديث");
phrase("share", "Share PDF via WhatsApp", "مشاركة PDF عبر واتساب");
phrase("pdfError", "Couldn’t create PDF", "تعذّر إنشاء ملف PDF");
phrase("pdfRetry", "Try exporting the report again. If the problem continues, reload the page.", "حاول تصدير التقرير مرة أخرى. إذا استمرت المشكلة، أعد تحميل الصفحة.");
phrase("download", "Download PDF", "تنزيل PDF");
phrase(
  "shareHelp",
  "Choose WhatsApp from the share menu. If file sharing isn’t available, attach the downloaded PDF as a document in WhatsApp.",
  "اختر واتساب من قائمة المشاركة. إذا تعذّرت مشاركة الملفات، أرفق ملف PDF المنزّل كمستند في واتساب.",
);
phrase(
  "attach",
  "PDF downloaded. Attach it as a document in WhatsApp.",
  "تم تنزيل الملف. أرفقه كمستند في واتساب.",
);
phrase(
  "columns",
  ["MIN", "PTS", "REB", "AST", "STL", "BLK", "TO", "FLS"],
  ["دقائق", "نقاط", "متابعات", "تمريرات", "سرقات", "صد", "فقدان", "أخطاء"],
);
phrase(
  "longColumns",
  ["Minutes", "Points", "Rebounds", "Assists", "Steals", "Blocks", "Turnovers", "Fouls"],
  ["دقائق اللعب", "النقاط", "المتابعات", "التمريرات الحاسمة", "السرقات", "الصد", "فقدان الكرة", "الأخطاء"],
);
phrase("dirty", "Unsaved changes", "تعديلات غير محفوظة");
phrase("discardAction", "Discard changes", "تجاهل التعديلات");
phrase("discard", "Discard unsaved changes?", "تجاهل التعديلات غير المحفوظة؟");
phrase("record", "Wins · losses · games", "فوز · خسارة · مباريات");
phrase("details", "Registration details", "بيانات التسجيل");
phrase("openSheet", "Open scoresheet", "فتح ورقة المباراة");
phrase("report", "Performance report", "تقرير الأداء");
phrase(
  "savedOnDevice",
  "Offline preview only. Use the live site to submit a team.",
  "معاينة محلية فقط. استخدم الموقع المباشر لإرسال التسجيل.",
);

phrase("editTournament", "Edit tournament", "تعديل البطولة");
phrase("eventDate", "Tournament date", "تاريخ البطولة");
phrase("eventName", "Tournament name", "اسم البطولة");
phrase("registrationStatus", "Registration", "التسجيل");
phrase("openStatus", "Open", "مفتوح");
phrase("closedStatus", "Closed", "مغلق");
phrase(
  "editEventHint",
  "Existing QR codes and registrations stay linked. Game times and courts are managed separately.",
  "تبقى رموز التسجيل والفرق مرتبطة بالبطولة. تُدار مواعيد المباريات وملاعبها بشكل منفصل.",
);
phrase("optional", "Optional", "اختياري");
phrase("saveChanges", "Save changes", "حفظ التغييرات");
phrase("updated", "Changes saved", "حُفظت التغييرات");
phrase("editAccount", "Edit user", "تعديل المستخدم");
phrase("displayName", "Display name", "الاسم المعروض");
phrase("self", "You", "أنت");
phrase("accessStatus", "Account access", "حالة الحساب");
phrase("activeStatus", "Enabled", "مفعّل");
phrase("inactiveStatus", "Disabled", "معطّل");
phrase("allRoles", "All roles", "جميع الأدوار");
phrase("findUser", "Search by name, email or team", "ابحث بالاسم أو البريد أو الفريق");
phrase("noMatches", "No matching users.", "لا يوجد مستخدمون مطابقون.");
phrase(
  "selfNote",
  "You can edit your name and sign-in email. You can’t disable your own account or change your own role.",
  "يمكنك تعديل اسمك وبريد تسجيل الدخول. لا يمكنك تعطيل حسابك أو تغيير دورك بنفسك.",
);
phrase(
  "captainNote",
  "The captain signs in with the team reference. Changes update the roster and player card. Use a separate staff account for tournament duties.",
  "يدخل القائد بالرقم المرجعي للفريق. تنعكس التعديلات على قائمة الفريق والبطاقة. استخدم حساب طاقم منفصل لمهام البطولة.",
);
phrase(
  "pendingNote",
  "Changing the email or role cancels the old link and emails a new one automatically.",
  "تغيير البريد أو الدور يلغي رابط التفعيل السابق ويرسل رابطًا جديدًا تلقائيًا.",
);
phrase(
  "editNote",
  "Changing the sign-in email or role ends current sessions. The existing password stays the same.",
  "تغيير بريد الدخول أو الدور ينهي الجلسات الحالية. تبقى كلمة المرور دون تغيير.",
);
phrase("grantAccess", "Grant access", "منح الصلاحية");
phrase(
  "grantAdmin",
  "Grant this account full access to all tournaments, registrations and user roles?",
  "هل تريد منح هذا الحساب صلاحية إدارة جميع البطولات والتسجيلات وأدوار المستخدمين؟",
);
phrase("inviteFor", "Setup link for {email}", "رابط تفعيل {email}");
phrase("signInEmail", "Sign-in email", "بريد تسجيل الدخول");
phrase("filterRole", "Filter by role", "تصفية حسب الدور");

phrase("overview", "Tournament dashboard", "لوحة البطولات");
phrase("newEvent", "New", "إنشاء");
phrase("newTournament", "New tournament", "بطولة جديدة");
phrase("findEvent", "Search tournaments or venues", "ابحث عن بطولة أو ملعب");
phrase("recentTeams", "Recent registrations", "أحدث التسجيلات");
phrase("viewAll", "View all", "عرض الكل");
phrase("nextGame", "Next game", "المباراة القادمة");
phrase("noUpcoming", "No upcoming games.", "لا توجد مباريات قادمة.");
phrase("findTeam", "Search teams or players", "ابحث عن فريق أو لاعب");
phrase("editTeam", "Edit team", "تعديل الفريق");
phrase("teamInfo", "Team details", "بيانات الفريق");
phrase("changeCaptain", "Change captain", "تغيير القائد");
phrase(
  "replaceAccess",
  "Reset captain access and issue a new setup link",
  "إعادة تعيين دخول القائد وإنشاء رابط تفعيل جديد",
);
phrase(
  "handoffHelp",
  "Send this private link and the team reference to the captain. It works once for 48 hours. To replace it, open Users.",
  "أرسل هذا الرابط الخاص مع الرقم المرجعي للفريق إلى القائد. يُستخدم مرة واحدة خلال 48 ساعة. لتجديد الرابط، افتح صفحة المستخدمين.",
);
phrase(
  "preserveAccess",
  "Choose a different player to transfer access. Each player keeps their statistics.",
  "اختر لاعبًا آخر لنقل صلاحية القائد إليه. يحتفظ كل لاعب بإحصائياته.",
);
phrase(
  "handoffWarning",
  "Saving signs out the previous captain and cancels the old password. Share the new setup link privately.",
  "عند الحفظ ستنتهي جلسات القائد السابق وتُلغى كلمة مروره. شارك رابط التفعيل الجديد بشكل خاص.",
);
phrase(
  "disabledCaptain",
  "This team account is disabled. After a transfer, enable it in Users to issue a setup link.",
  "حساب الفريق معطّل. بعد نقل القيادة، فعّل الحساب من صفحة المستخدمين لإصدار رابط التفعيل.",
);
phrase("resetAccess", "Reset access", "إعادة تعيين الدخول");
phrase(
  "confirmCaptain",
  "Reset team access for this captain? This invalidates the current password, sessions and setup links.",
  "هل تريد إعادة تعيين دخول الفريق لهذا القائد؟ ستُلغى كلمة المرور والجلسات وروابط التفعيل الحالية.",
);
phrase(
  "sizeLocked",
  "The roster size is fixed because a scoresheet has been saved. You can still correct player details or change the captain.",
  "عدد اللاعبين ثابت بعد حفظ ورقة المباراة. يمكنك تعديل بيانات اللاعبين أو تغيير القائد.",
);

phrase("lastResult", "Latest result", "آخر نتيجة");

phrase("profile", "My profile", "ملفي الشخصي");
phrase("personal", "Personal info", "بياناتي");
phrase("homeCity", "City", "المدينة");
phrase("choosePhoto", "Change photo", "تغيير الصورة");
phrase("removePhoto", "Remove", "إزالة");
phrase(
  "photoHint",
  "JPG, PNG or WebP up to 12 MB. Your photo is cropped to the center.",
  "صورة JPG أو PNG أو WebP حتى 12 ميغابايت. تُقص الصورة من المنتصف.",
);
phrase(
  "photoError",
  "Choose a readable JPG, PNG or WebP image up to 12 MB.",
  "اختر صورة JPG أو PNG أو WebP صالحة لا تتجاوز 12 ميغابايت.",
);
phrase(
  "captainProfileHint",
  "Name and contact changes update the registered team. Keep using your team reference to sign in.",
  "ينعكس تعديل الاسم وبيانات التواصل على الفريق المسجل. استخدم الرقم المرجعي للفريق لتسجيل الدخول.",
);
phrase(
  "staffProfileHint",
  "Changing your email changes your sign-in address and signs out your other devices.",
  "عند تغيير البريد الإلكتروني ستستخدم العنوان الجديد للدخول، وسيتم تسجيل خروجك من الأجهزة الأخرى.",
);
phrase("currentPassword", "Current password", "كلمة المرور الحالية");
phrase(
  "wrongPassword",
  "Check your current password and try again.",
  "تحقق من كلمة المرور الحالية وأعد المحاولة.",
);
phrase("samePassword", "Choose a different password.", "اختر كلمة مرور مختلفة.");
phrase(
  "passwordHelp",
  "Saving signs you out on other devices and cancels existing recovery codes.",
  "عند الحفظ، سيتم تسجيل خروجك من الأجهزة الأخرى وإلغاء رموز الاسترداد الحالية.",
);
phrase("changePassword", "Change password", "تغيير كلمة المرور");
phrase("passwordChanged", "Password changed", "تم تغيير كلمة المرور");
phrase("resetPassword", "Reset password", "إعادة تعيين كلمة المرور");
phrase("forgot", "Forgot password?", "نسيت كلمة المرور؟");
phrase("backToLogin", "Back to sign in", "العودة إلى تسجيل الدخول");
phrase(
  "recoverHelp",
  "Enter your saved recovery code. If you don’t have one, ask a tournament admin for a temporary code.",
  "أدخل رمز الاسترداد المحفوظ. إذا لم يكن لديك رمز، اطلب رمزًا مؤقتًا من مسؤول البطولة.",
);
phrase("recoveryCode", "Recovery code", "رمز الاسترداد");
phrase(
  "invalidCode",
  "Check the login and recovery code. The code may have expired or already been used.",
  "تحقق من بيانات الدخول ورمز الاسترداد. قد يكون الرمز منتهي الصلاحية أو مستخدمًا.",
);
phrase("resetCode", "Reset code", "رمز إعادة التعيين");
phrase(
  "issueHelp",
  "Verify this user’s identity first. Enter your own admin password to generate a one-time code for them.",
  "تحقق من هوية المستخدم أولًا. أدخل كلمة مرور حسابك كمسؤول لإنشاء رمز يُستخدم مرة واحدة لهذا المستخدم.",
);
phrase(
  "giveCode",
  "Give this code privately to the verified user. It works once for 30 minutes through Forgot password. Their password stays active until they use the code.",
  "سلّم الرمز للمستخدم بعد التحقق من هويته. يُستخدم مرة واحدة خلال 30 دقيقة عبر نسيت كلمة المرور. تبقى كلمة المرور سارية حتى استخدام الرمز.",
);
phrase("copyCode", "Copy code", "نسخ الرمز");
phrase("codeCopied", "Code copied", "تم نسخ الرمز");

phrase("eventLogo", "Tournament logo", "شعار البطولة");
phrase("uploadLogo", "Upload logo", "رفع الشعار");
phrase("eventFormat", "Tournament format", "نوع البطولة");
phrase("size5", "5–12 players", "5 إلى 12 لاعبًا");
phrase("size1", "1 player", "لاعب واحد");
phrase(
  "formatLocked",
  "The format is fixed once a team registers. Create a new tournament to use another format.",
  "بعد تسجيل أول فريق لا يمكن تغيير نوع البطولة. أنشئ بطولة جديدة لاختيار نوع آخر.",
);
phrase("scheduleDetails", "Dates and venue", "التواريخ والملعب");
phrase("startDate", "Start date", "تاريخ البداية");
phrase("endDate", "End date", "تاريخ النهاية");
phrase("opensOn", "Registration opens", "فتح التسجيل");
phrase("closesOn", "Registration closes", "إغلاق التسجيل");
phrase("eventFee", "Registration fees (SAR)", "رسوم التسجيل (ر.س)");
phrase("categoryRates", "Category rates", "حسب الفئة");
phrase("divisionFeeHelp",
  "Leave a fee blank to use category rates, or enter 0 for free entry. Changes apply to new registrations only.",
  "اترك الرسوم فارغة لتطبيق أسعار الفئات، أو أدخل صفرًا للتسجيل المجاني. تسري التغييرات على التسجيلات الجديدة فقط.");
phrase("teamLimit", "Maximum entries", "الحد الأقصى للمشاركات");
phrase("gameMinutes", "Game clock (minutes)", "مدة المباراة بالدقائق");
phrase("manualStatus", "Tournament visibility", "إظهار البطولة");
phrase(
  "registrationHint",
  "Dates include the full day in Riyadh. Leave maximum entries blank for no limit.",
  "تشمل التواريخ اليوم كاملًا بتوقيت الرياض. اترك الحد الأقصى فارغًا للمشاركة دون حد.",
);
phrase(
  "badEventDates",
  "Check the start and end dates and the registration window.",
  "تحقق من تاريخي البداية والنهاية وفترة التسجيل.",
);
phrase("eventDescription", "Public notes and instructions", "الوصف والتعليمات للمشاركين");
phrase("basketball", "{format} basketball", "كرة السلة {format}");
phrase("untilDate", "Register by {date}", "آخر موعد للتسجيل {date}");
phrase(
  "playersReady",
  "I will have {n} player(s) ready at tip-off. Late teams forfeit.",
  "ألتزم بحضور العدد المطلوب من اللاعبين ({n}) عند بدء المباراة. التأخر يعني خسارة المباراة.",
);
phrase(
  "gameLength",
  "I understand the tournament rules and the {minutes}-minute game clock.",
  "أفهم نظام البطولة ومؤقت اللعب المحدد بـ {minutes} دقيقة.",
);
phrase("generalRules", "Tournament rules", "قواعد البطولة");

phrase(
  "emailHelp",
  "Enter your registered email or team reference. We'll send a private reset link to the email on file.",
  "أدخل بريدك المسجل أو رقم الفريق المرجعي. سنرسل رابطًا خاصًا لإعادة تعيين كلمة المرور إلى بريد الحساب.",
);
phrase("resetIdentifier", "Email or team reference", "البريد الإلكتروني أو رقم الفريق المرجعي");
phrase("sendReset", "Email reset link", "إرسال رابط إعادة التعيين");
phrase("sendAnother", "Request another link", "طلب رابط جديد");
phrase(
  "mailSent",
  "If the account is eligible, check your inbox and spam folder in a few minutes. The link expires in 30 minutes.",
  "إذا كان الحساب مؤهلًا، تحقق من البريد الوارد والرسائل غير المرغوب فيها بعد بضع دقائق. تنتهي صلاحية الرابط خلال 30 دقيقة.",
);
phrase(
  "badReset",
  "This link is invalid, expired or already used. Request another link.",
  "الرابط غير صالح أو منتهي الصلاحية أو مستخدم. اطلب رابطًا جديدًا.",
);
phrase(
  "mailOffline",
  "Email delivery is unavailable. Use a recovery code or contact a tournament admin.",
  "خدمة البريد غير متاحة. استخدم رمز الاسترداد أو تواصل مع مسؤول البطولة.",
);
phrase("useBackup", "Use a recovery code", "استخدم رمز الاسترداد");

phrase("soloTitle", "Player Registration", "تسجيل اللاعب");
phrase("soloContact", "Player contact details", "بيانات تواصل اللاعب");
phrase("soloPlayer", "Player", "اللاعب");
phrase("entryName", "Scoreboard name", "الاسم على لوحة النتائج");
phrase("soloHint", "Player name or nickname", "اسم اللاعب أو لقبه");
phrase(
  "soloSteps",
  ["Category", "Entry", "Player", "Waiver", "Review"],
  ["الفئة", "المشاركة", "اللاعب", "الإقرار", "المراجعة"],
);
phrase(
  "soloHeadings",
  ["Category & Division", "Entry details", "Player details", "Rules & Waiver", "Review"],
  ["الفئة والمستوى", "بيانات المشاركة", "بيانات اللاعب", "القواعد والإقرار", "المراجعة"],
);
phrase("freeEntry", "Free entry", "التسجيل مجاني");
phrase(
  "freeAccount",
  "Choose a password to see your statistics. Sign in with the reference on your receipt.",
  "اختر كلمة مرور لعرض إحصائياتك. استخدم رقم التسجيل المرجعي للدخول.",
);
phrase(
  "freeReceipt",
  "Registration complete. Keep the reference to sign in and see your statistics.",
  "اكتمل التسجيل. احتفظ بالرقم المرجعي لتسجيل الدخول وعرض إحصائياتك.",
);
phrase("deleteTeam", "Delete team", "حذف الفريق");
phrase("deleteGame", "Delete game", "حذف المباراة");
phrase("reviewGames", "View games", "عرض المباريات");
phrase("teamDeleted", "Team deleted", "تم حذف الفريق");
phrase("gameDeleted", "Game deleted", "تم حذف المباراة");
phrase("teamHasGames",
  "This team has games. Delete its scheduled or mock games first. Teams with recorded competition results must stay on the roster.",
  "توجد مباريات مرتبطة بهذا الفريق. احذف مبارياته المجدولة أو التجريبية أولًا. لا يمكن حذف فريق له نتائج رسمية مسجّلة.");
phrase("pauseBeforeDelete",
  "Pause the game clock in the scoresheet before deleting this game.",
  "أوقف ساعة المباراة مؤقتًا في ورقة المباراة قبل حذفها.");
phrase("gameProtected", "This game has recorded scores and cannot be deleted.", "لا يمكن حذف هذه المباراة لوجود نتائج مسجّلة.");
phrase("deleteTeamWarning",
  "This permanently deletes the team, its player records and its captain account. The registration spot will be available again.",
  "سيُحذف الفريق وبيانات لاعبيه وحساب قائده نهائيًا، وسيتاح مكانه مجددًا للتسجيل.");
phrase("deleteGameWarning",
  "This permanently removes the game from the schedule. Both teams will remain registered.",
  "ستُحذف المباراة نهائيًا من الجدول وسيبقى الفريقان مسجّلين.");
phrase("deletePracticeWarning",
  "Both teams are mock teams. Deleting this test game stops its clock and permanently removes the scoresheet, including any saved player stats. Both teams will remain registered.",
  "الفريقان تجريبيان. سيؤدي حذف المباراة إلى إيقاف الساعة وحذف ورقة المباراة وإحصائيات اللاعبين المحفوظة نهائيًا. سيبقى الفريقان مسجّلين.");

phrase("checkingSession", "Opening KD Court…", "جارٍ فتح KD Court…");
phrase("noTournaments", "No tournaments yet", "لا توجد بطولات بعد");
phrase("duplicateEvent", "Duplicate tournament", "نسخ البطولة");
phrase("copyPrefix", "Copy of ", "نسخة من ");
phrase("duplicateHint",
  "This copy gets a new QR code. Dates, teams and games are left out. Registration starts off until you turn it on.",
  "تحصل النسخة على رمز QR جديد دون نقل التواريخ أو الفرق أو المباريات. يبقى التسجيل مغلقًا حتى تفعّله.");
phrase("deleteEvent", "Delete tournament", "حذف البطولة");
phrase("eventDeleted", "Tournament deleted", "تم حذف البطولة");
phrase("deleteEventWarning",
  "This permanently deletes the tournament. Its registration link and QR code will stop working.",
  "ستُحذف البطولة نهائيًا وسيتوقف رابط التسجيل ورمز QR عن العمل.");
phrase("eventHasTeams",
  "This tournament has registered teams. Remove their games and teams first, or switch registration off to keep the results.",
  "تضم هذه البطولة فرقًا مسجّلة. احذف المباريات ثم الفرق أولًا، أو أوقف التسجيل للاحتفاظ بالنتائج.");
phrase("reviewTeams", "Review teams", "مراجعة الفرق");

phrase("wall", "News", "الأخبار");
phrase("wallTitle", "Tournament news", "أخبار البطولات");
phrase("composePost", "New post", "منشور جديد");
phrase("noNews", "No updates yet. Tournament news, photos and clips will appear here.", "لا توجد منشورات بعد. ستظهر هنا أخبار البطولات والصور ومقاطع الفيديو.");
phrase("loadingNews", "Loading news…", "جارٍ تحميل الأخبار…");
phrase("generalNews", "All tournaments", "كل البطولات");
phrase("postText", "Update", "نص المنشور");
phrase("postPrompt", "Share a result, announcement or highlight…", "شارك نتيجة أو إعلانًا أو أبرز لقطات البطولة…");
phrase("mediaLabel", "Add photos or videos", "إضافة صور أو فيديو");
phrase("wallPhoto", "Tournament photo", "صورة من البطولة");
phrase("wallClip", "Tournament video", "فيديو من البطولة");
phrase("mediaHelp", "Up to 4 files, 25 MB each. JPG, PNG, WebP, MP4, MOV or WebM.", "حتى ٤ ملفات، ٢٥ ميجابايت لكل ملف. JPG، PNG، WebP، MP4، MOV أو WebM.");
phrase("removeMedia", "Remove attachment", "حذف المرفق");
phrase("emptyPost", "Write an update or add a photo or video.", "اكتب منشورًا أو أضف صورة أو فيديو.");
phrase("uploadingNews", "Uploading", "جارٍ الرفع");
phrase("publishing", "Publishing…", "جارٍ النشر…");
phrase("published", "Post published", "تم نشر المنشور");
phrase("publishPost", "Publish", "نشر");
phrase("mediaFailed", "Upload failed. Check the file and try again.", "تعذّر رفع الملف. تحقق منه وحاول مجددًا.");
phrase("mediaUnavailable", "Media unavailable. Refresh to retry.", "تعذّر عرض المرفق. حدّث الصفحة للمحاولة مجددًا.");
phrase("likePost", "Like", "إعجاب");
phrase("comments", "Comments", "التعليقات");
phrase("writeComment", "Write a comment…", "اكتب تعليقًا…");
phrase("sendComment", "Send", "إرسال");
phrase("moreNews", "Older posts", "منشورات أقدم");
phrase("olderComments", "Earlier comments", "التعليقات السابقة");
phrase("deletePost", "Delete post", "حذف المنشور");
phrase("deleteComment", "Delete comment", "حذف التعليق");
phrase("deleteCommentWarning", "This removes the comment for everyone.", "سيُحذف التعليق لدى الجميع.");
phrase("deletePostWarning", "This removes the post, all its attachments, likes and comments.", "سيُحذف المنشور وجميع مرفقاته وإعجاباته وتعليقاته.");
phrase("localRanking", "Local tournament ranking", "التصنيف المحلي للبطولة");
phrase("rankHelp", "Finalized games only. Win +3, draw +2, loss +1 for players with recorded minutes or stats. Ties share a rank.", "للمباريات المعتمدة فقط. يمنح اللاعب الذي سُجّلت له دقائق أو إحصائيات ٣ نقاط للفوز و٢ للتعادل ونقطة للخسارة. يتساوى ترتيب المتعادلين.");
phrase("rankRules", "Win +3   ·   Draw +2   ·   Loss +1", "فوز ٣   ·   تعادل ٢   ·   خسارة ١");
phrase("rankNote", "Final scoresheets only · Minutes or stats required", "المباريات المعتمدة فقط · يشترط تسجيل دقائق أو إحصائيات");
phrase("place", "Rank", "الترتيب");
phrase("scored", "Game points", "نقاط اللعب");
phrase("points", "Rank pts", "نقاط التصنيف");
phrase("played", "Played", "لعب");
phrase("average", "Pts / game", "معدل النقاط");
phrase("best", "Best", "الأعلى");
phrase("sharePlayer", "Share player PDF", "مشاركة ملف اللاعب");
phrase("gamePoints", "Scoring by game", "النقاط لكل مباراة");
phrase("localOnly", "Local ranking · Independent of FIBA", "تصنيف محلي مستقل عن فيبا");
phrase("unranked", "Unranked", "غير مصنّف");
phrase("fullTournament", "Tournament totals", "إجمالي البطولة");

phrase("statsTab", "Stats", "الإحصائيات");

phrase("leaderboard","Rankings","الترتيب");
phrase("fullBoard","Tournament leaderboard","ترتيب لاعبي البطولة");
phrase("boardLoading","Loading player rankings…","جارٍ تحميل ترتيب اللاعبين…");
phrase("boardFind","Find a player or team","ابحث عن لاعب أو فريق");
phrase("boardEmpty","No players have registered for this tournament yet.","لم يسجّل أي لاعب في هذه البطولة بعد.");
phrase("boardNoMatch","No players or teams match your search.","لا يوجد لاعب أو فريق يطابق بحثك.");
phrase("boardAll","Show all stats","عرض كل الإحصائيات");
phrase("boardLess","Hide all stats","إخفاء كل الإحصائيات");
phrase("boardGames","Finalized games","المباريات المعتمدة");
phrase("boardPDF","The PDF includes all players, even when you search.","يشمل الملف جميع اللاعبين حتى عند استخدام البحث.");
phrase("boardPlayer","Player","اللاعب");
phrase("boardExport","Preparing full leaderboard…","جارٍ إعداد قائمة الترتيب الكاملة…");

phrase("inboxTitle", "Notifications", "الإشعارات");
phrase("noticeAll", "All", "الكل");
phrase("noticeUnread", "Unread", "غير مقروءة");
phrase("noticeReadAll", "Mark all as read", "تحديد الكل كمقروء");
phrase("moreNotices", "Older notifications", "إشعارات أقدم");
phrase("noNotices", "No notifications yet", "لا توجد إشعارات بعد");
phrase("caughtUp", "You’re all caught up", "قرأت جميع الإشعارات");
phrase("noticeHint", "Posts, announcements, comments and tournament updates will appear here.", "ستظهر هنا المنشورات والإعلانات والتعليقات وتحديثات البطولات.");
phrase("newNotices", "You have new notifications", "لديك إشعارات جديدة");
phrase("loadingNotices", "Loading notifications…", "جارٍ تحميل الإشعارات…");
phrase("noticeAnnouncement", "Admin announcement", "إعلان الإدارة");
phrase("noticePost", "New post", "منشور جديد");
phrase("noticeComment", "New comment", "تعليق جديد");
phrase("noticeFixture", "Game scheduled", "تمت جدولة مباراة");
phrase("noticeResult", "Game result", "نتيجة المباراة");
phrase("noticeTournament", "Tournament update", "تحديث البطولة");
phrase("makeAnnouncement", "Publish as an announcement", "النشر كإعلان إداري");
phrase("announcementHelp", "Highlight this post on the wall and in everyone’s notifications.", "سيتم تمييز المنشور في لوحة الأخبار وإشعارات جميع المستخدمين.");
phrase("backToNews", "Back to all posts", "العودة إلى جميع المنشورات");
