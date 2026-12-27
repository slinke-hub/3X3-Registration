// Each row contains the English and Arabic versions of one UI string.
const translations = { en: {}, ar: {} };
function phrase(key, en, ar) {
  translations.en[key] = en;
  translations.ar[key] = ar;
}

phrase("title", "Team Registration", "تسجيل الفريق");
phrase("tournament", "Tournament", "بطولة");
phrase("sport", "3x3 Basketball", "كرة السلة 3×3");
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
  "Remove the fourth player and their details from this team?",
  "هل تريد حذف اللاعب الرابع وبياناته من الفريق؟",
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
phrase("positions", ["Guard", "Wing", "Big"], ["صانع ألعاب", "جناح", "ارتكاز"]);
phrase("fiba", "FIBA 3x3 ID", "معرّف فيبا 3×3");
phrase("optional", "Optional", "اختياري");
phrase(
  "fibaNote",
  "Find this ID on your FIBA 3x3 player profile.",
  "ستجد المعرّف في ملف اللاعب على موقع فيبا 3×3.",
);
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
phrase("signature", "Captain’s signature", "توقيع القائد");
phrase(
  "signNote",
  "Type the captain’s full name exactly as listed on the roster.",
  "اكتب اسم القائد بالكامل كما يظهر في قائمة اللاعبين.",
);
phrase("date", "Signature date", "تاريخ التوقيع");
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
phrase(
  "temporary",
  "Storage is unavailable. Print your ticket before closing this page and share it with the organizer. No payment is taken online.",
  "الحفظ غير متاح. اطبع التذكرة قبل إغلاق الصفحة وشاركها مع المنظم. لا تُحصّل أي مبالغ عبر الإنترنت.",
);
phrase("submit", "Submit registration", "إرسال التسجيل");
phrase("done", "Registration ticket ready", "تذكرة التسجيل جاهزة");
phrase("print", "Print check-in sheet", "طباعة كشف الحضور");
phrase("copy", "Copy reference ID", "نسخ الرقم المرجعي");
phrase("copied", "Reference copied", "نُسخ الرقم المرجعي");
phrase("another", "Register another team", "تسجيل فريق آخر");
phrase("checkIn", "Check-in", "الحضور");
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
phrase(
  "badSignature",
  "The signature must match the captain’s full name.",
  "يجب أن يطابق التوقيع اسم القائد بالكامل.",
);
phrase("selectPayment", "Choose a payment method.", "اختر طريقة الدفع.");
phrase("selectCategory", "Select a category.", "اختر الفئة.");
