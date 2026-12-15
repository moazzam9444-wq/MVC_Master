/* Arabic for the public pages (fields, games, challenges, teams, tournaments, about, contact).
   The home page, sign-in pages and dashboards translate themselves and are left alone.
   Only what is displayed changes: <option> values, form data and API requests stay in English. */
(() => {
    'use strict';
    const root = document.documentElement, body = document.body;
    if (!body.classList.contains('kicks-public-shell') || body.classList.contains('p01') || body.dataset.dashboard || window.KicksPublicI18n) return;
    window.KicksPublicI18n = true;
    const ar = () => root.lang.startsWith('ar');

    const CITY = {Amman: 'عمّان', Irbid: 'إربد', Zarqa: 'الزرقاء', Aqaba: 'العقبة', Salt: 'السلط', Jerash: 'جرش', Karak: 'الكرك', Madaba: 'مادبا',
        Mafraq: 'المفرق', Ajloun: 'عجلون', Balqa: 'البلقاء', "Ma'an": 'معان', Maan: 'معان', Tafilah: 'الطفيلة', Tafila: 'الطفيلة', Jordan: 'الأردن'};
    const MONTH = {Jan: 'يناير', Feb: 'فبراير', Mar: 'مارس', Apr: 'أبريل', May: 'مايو', Jun: 'يونيو', Jul: 'يوليو', Aug: 'أغسطس', Sep: 'سبتمبر', Oct: 'أكتوبر', Nov: 'نوفمبر', Dec: 'ديسمبر'};
    const DAY = {Mon: 'الإثنين', Tue: 'الثلاثاء', Wed: 'الأربعاء', Thu: 'الخميس', Fri: 'الجمعة', Sat: 'السبت', Sun: 'الأحد'};
    const MON = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)', DOW = '(Mon|Tue|Wed|Thu|Fri|Sat|Sun)';
    // Arabic counting, as in the dashboards: "ملعب واحد", "ملعبان", "3 ملاعب", "14 ملعبًا".
    const count = (n, [one, two, few, many]) => { n = +n; return n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${n} ${few}` : `${n} ${n ? many : few}`; };
    const NOUN = {
        field: ['ملعب واحد', 'ملعبان', 'ملاعب', 'ملعبًا'], game: ['مباراة واحدة', 'مباراتان', 'مباريات', 'مباراة'],
        openGame: ['مباراة مفتوحة واحدة', 'مباراتان مفتوحتان', 'مباريات مفتوحة', 'مباراة مفتوحة'], team: ['فريق واحد', 'فريقان', 'فرق', 'فريقًا'],
        tournament: ['بطولة واحدة', 'بطولتان', 'بطولات', 'بطولة'], challenge: ['تحدٍّ واحد', 'تحدّيان', 'تحدّيات', 'تحدّيًا'],
        activity: ['نشاط واحد', 'نشاطان', 'أنشطة', 'نشاطًا'], player: ['لاعب واحد', 'لاعبان', 'لاعبين', 'لاعبًا'],
        spot: ['مكان واحد', 'مكانان', 'أماكن', 'مكانًا'], start: ['موعد واحد متاح', 'موعدان متاحان', 'مواعيد متاحة', 'موعدًا متاحًا'],
        result: ['نتيجة واحدة', 'نتيجتان', 'نتائج', 'نتيجة']
    };
    const KIND = {fields: 'field', field: 'field', activities: 'activity', activity: 'activity', teams: 'team', team: 'team', tournaments: 'tournament', tournament: 'tournament',
        'open games': 'openGame', 'open game': 'openGame', games: 'game', game: 'game', challenges: 'challenge', challenge: 'challenge', results: 'result', result: 'result'};
    const iso = s => `⁦${s}⁩`;

    const AR = {
        'Find your squad.':'لاقِ فريقك.', 'Meet local teams, find your position and play together.':'تعرّف على الفرق القريبة منك، اختَر مركزك والعبوا سوا.',
        'Team overview':'معلومات الفريق', 'Back to teams':'العودة للفرق', 'About the team':'عن الفريق', 'Squad':'التشكيلة',
        'Schedule to be confirmed':'الموعد غير محدد', 'Recruitment closed':'الانضمام مغلق', 'Request pending':'طلبك قيد المراجعة',
        'Each player may belong to one team.':'بإمكانك الانضمام لفريق واحد فقط.', 'Loading team…':'جارٍ تحميل الفريق…',
        // Shared
        'Home': 'الرئيسية', 'Fields': 'الملاعب', 'Teams': 'الفرق', 'Challenges': 'التحديات', 'Tournaments': 'البطولات', 'Open Games': 'المباريات المفتوحة',
        'Search': 'بحث', 'Clear all': 'مسح الكل', 'Previous': 'السابق', 'Next': 'التالي', 'Cancel': 'إلغاء', 'Close': 'إغلاق', 'Confirm': 'تأكيد', 'Show': 'عرض',
        'All': 'الكل', 'City': 'المدينة', 'All cities': 'كل المدن', 'All locations': 'كل المواقع', 'Level': 'المستوى', 'Format': 'نوع الملعب', 'All formats': 'كل الأنواع',
        'Casual': 'ودّي', 'Intermediate': 'متوسط', 'Competitive': 'تنافسي', 'All levels': 'كل المستويات', 'Required': 'إلزامي', 'Optional': 'اختياري',
        'Open': 'مفتوحة', 'Pending': 'معلّق', 'Confirmed': 'مؤكد', 'Cancelled': 'ملغى', 'Completed': 'مكتملة', 'Free': 'مجاني', 'Free entry': 'دخول مجاني',
        'Demo payment': 'دفع تجريبي', 'View details': 'عرض التفاصيل', 'Go back': 'رجوع', 'Amman time': 'بتوقيت عمّان', 'Recruiting': 'يستقبل لاعبين',
        'Skip to content': 'انتقل إلى المحتوى', 'Skip to fields': 'انتقل إلى الملاعب', 'Skip to field details': 'انتقل إلى تفاصيل الملعب',
        'Previous page': 'الصفحة السابقة', 'Next page': 'الصفحة التالية', 'Active filters': 'الفلاتر المفعّلة', 'Sort by': 'ترتيب حسب', 'Breadcrumb': 'مسار التنقل',
        'Floodlights': 'إضاءة ليلية', 'Parking': 'مواقف سيارات', 'Changing rooms': 'غرف تبديل', 'Showers': 'دُشّات', 'Seating': 'مقاعد', 'Water': 'مياه',
        'Goalkeeper': 'حارس مرمى', 'Defender': 'مدافع', 'Midfielder': 'لاعب وسط', 'Forward': 'مهاجم',
        'JOD': 'دينار', 'per hour': 'للساعة', '/ hour': '/ للساعة', 'View pitch': 'عرض الملعب', 'View field': 'عرض الملعب', 'Per hour': 'للساعة', 'out of 5': 'من 5', 'Venue rating': 'تقييم الملعب',

        // Fields directory
        'Find your pitch.': 'لاقِ ملعبك.', 'Compare football fields across Jordan by location, size and hourly price.': 'قارن بين ملاعب الأردن حسب الموقع والحجم وسعر الساعة.',
        'All fields': 'كل الملاعب', 'Filters': 'الفلاتر',
        'Explore games': 'استكشف المباريات',
        'Try the interactive card preview': 'جرّب معاينة البطاقة التفاعلية',
        'Players pay online to confirm their place.': 'الدفع الإلكتروني بأكّد مكانك في المباراة.',
        'Your playing position': 'مركزك في الملعب', 'Playing position': 'مركز اللعب',
        'My Joined Games / History': 'مبارياتي والسجل', 'My Open Games': 'مبارياتي المفتوحة',
        'Join Game': 'انضم للمباراة', 'Continue payment': 'متابعة الدفع',
        'No team needed. Find your next match and join as a player.': 'اختار مباراتك الجاية وانضم كلاعب، حتى لو ما عندك فريق.',
        'Grid view': 'عرض شبكي', 'List view': 'عرض قائمة', 'Results layout': 'طريقة عرض النتائج',
        'Your game.': 'لعبتك.', 'Your ground.': 'ملعبك.',
        'Good football starts with the right place. Find a pitch, choose your time and bring your people.': 'الكرة الحلوة بتبدأ من المكان الصح. لاقِ ملعبك، اختر وقتك وجيب جماعتك.',
        'Explore the pitches': 'استكشف الملاعب', 'Find your fit': 'اختر حجمك', 'The pitch is ready. Make it a match.': 'الملعب جاهز. خلّيها مباراة.',
        'Search fields': 'ابحث عن ملعب', 'Search pitches': 'ابحث عن الملاعب', 'Filter your results': 'صفِّ النتائج', 'Refine search': 'حسّن البحث',
        'Match format': 'نوع المباراة', 'Price per hour': 'السعر للساعة', 'Minimum price': 'أقل سعر', 'Maximum price': 'أعلى سعر', 'Min': 'الأدنى', 'Max': 'الأعلى',
        'SCHEDULING · COMING LATER': 'المواعيد · قريبًا', 'Scheduling is not available yet': 'الفلترة حسب الموعد غير متاحة بعد',
        'Available now': 'متاح الآن', 'Available today': 'متاح اليوم', 'Any rating': 'أي تقييم', '4 stars & up': '4 نجوم فأكثر', '3 stars & up': '3 نجوم فأكثر',
        'Space for your team. A price that fits.': 'مساحة لفريقك. وسعر يناسبك.', 'Clear filters': 'مسح الفلاتر', 'Apply filters': 'تطبيق الفلاتر',
        'Find your next ground.': 'لاقِ ملعبك الجاي.', 'Real pitches. Your next match.': 'ملاعب حقيقية. مباراتك الجاية.',
        'All pitches. All possibilities.': 'كل الملاعب. كل الاحتمالات.', 'Recommended': 'المقترح', 'Price: low to high': 'السعر: من الأقل للأعلى',
        'Price: high to low': 'السعر: من الأعلى للأقل', 'Top rated': 'الأعلى تقييمًا', 'Near Me': 'قريب مني', 'Near me': 'قريب مني', 'No grounds found.': 'ما في ملاعب مطابقة.',
        'Try another city, a wider price range or a different field name.': 'جرّب مدينة ثانية، أو نطاق سعر أوسع، أو اسم ملعب مختلف.',
        'Clear search & filters': 'مسح البحث والفلاتر', 'MAKE IT A MATCH': 'خلّيها مباراة', 'The pitch is ready.': 'الملعب جاهز.', 'Find your people.': 'لاقِ جماعتك.',
        'Explore open games': 'استكشف المباريات المفتوحة', 'Find and filter fields': 'ابحث وصفِّ الملاعب', 'Field name, neighbourhood or city': 'اسم الملعب أو الحي أو المدينة',
        'Filter fields': 'فلترة الملاعب', 'Sort grounds': 'ترتيب الملاعب', 'Field results pages': 'صفحات نتائج الملاعب', 'Add your field': 'أضف ملعبك',

        // Field details and booking
        "This ground isn't available.": 'هذا الملعب غير متاح.', 'Explore the current field directory to find your next place to play.': 'تصفّح دليل الملاعب لتلاقي مكانك الجاي.',
        'Explore fields': 'استكشف الملاعب', 'View full photograph': 'عرض الصورة كاملة', 'Pitch detail': 'تفاصيل الملعب', 'Same photograph': 'نفس الصورة', 'A closer look': 'نظرة أقرب',
        'Venue photograph. Detail tiles show crops of the same image.': 'صورة الملعب. المربعات الصغيرة أجزاء مقرّبة من نفس الصورة.',
        'Overview': 'نظرة عامة', 'Facilities': 'المرافق', 'Location': 'الموقع', 'Guidelines': 'الإرشادات', 'THE GROUND': 'الملعب', 'About this pitch': 'عن هذا الملعب',
        'Venue owner': 'صاحب الملعب', "WHAT'S ON SITE": 'شو موجود بالملعب',
        'Facilities listed by this venue. Confirm any specific requirements before visiting.': 'المرافق اللي حددها الملعب. تأكد من أي متطلبات خاصة قبل زيارتك.',
        'MEET YOU HERE': 'منلتقي هون', 'Area-level location. The map link searches this neighbourhood; an exact venue address is not provided.': 'الموقع على مستوى المنطقة. رابط الخريطة يبحث في هذا الحي، والعنوان الدقيق غير متوفر.',
        'Explore the area on Google Maps': 'استكشف المنطقة على خرائط Google', 'BEFORE THE WHISTLE': 'قبل صافرة البداية', 'Before you play': 'قبل ما تلعب',
        'Arrive early, ready to make the most of your session.': 'تعال بكير وجاهز تستفيد من وقتك كامل.',
        "Bring footwear suitable for the venue's playing surface.": 'جيب حذاء مناسب لأرضية الملعب.',
        'Respect the pitch, the players and the next team.': 'احترم الملعب واللاعبين والفريق اللي بعدك.',
        'Your booking record is available in your existing dashboard.': 'سجل حجوزاتك موجود في لوحة التحكم الخاصة فيك.',
        'Book this pitch': 'احجز هذا الملعب', 'Match date': 'تاريخ المباراة', 'Duration': 'المدة', '1 Hour': 'ساعة', '2 Hours': 'ساعتان', '1 hour': 'ساعة', '2 hours': 'ساعتان',
        'Kick-off time': 'وقت البداية', 'Open 13:00–23:00. Choose 1 or 2 hours. Shaded times are unavailable.': 'مفتوح من 13:00 لـ 23:00. اختر ساعة أو ساعتين. الأوقات المظللة غير متاحة.',
        'Use a player account to reserve.': 'استخدم حساب لاعب للحجز.', 'Log in to book': 'سجّل الدخول للحجز', 'Session length': 'مدة الجلسة', 'Session time': 'وقت الجلسة',
        'Your total': 'المجموع', 'Total': 'المجموع', 'Payment method': 'طريقة الدفع', 'Credit / Debit Card': 'بطاقة ائتمان / خصم', 'Test mode': 'وضع تجريبي',
        'Instant Bank Transfer': 'تحويل بنكي فوري', 'Local simulation': 'محاكاة محلية', 'Demo payment · No real money will be charged.': 'دفع تجريبي · ما رح ينخصم أي مبلغ حقيقي.',
        'Continue with Stripe': 'المتابعة عبر Stripe', 'Continue with CliQ': 'المتابعة عبر CliQ', 'Continue with JoPACC': 'المتابعة عبر JoPACC', 'CliQ via JoPACC': 'كليك عبر JoPACC', 'Sandbox': 'بيئة تجريبية', 'Review this payment': 'مراجعة هذه الدفعة',
        'Choose an available session, then continue with your preferred payment method.': 'اختر موعدًا متاحًا، وبعدين كمّل بطريقة الدفع اللي بتناسبك.',
        'Need teammates first?': 'بدك لاعبين أول؟', 'Find an open game ↗': 'لاقِ مباراة مفتوحة ↗', 'Choose your time': 'اختر وقتك', 'Venue photograph': 'صورة الملعب',
        'YOUR MATCH PLAN': 'خطة مباراتك', 'Reservation confirmed': 'تم تأكيد الحجز', 'Back to field': 'رجوع للملعب', 'Enlarge venue photograph': 'تكبير صورة الملعب',
        'View full venue photograph from detail crop': 'عرض صورة الملعب كاملة', 'Enlarge venue photograph from closer crop': 'تكبير الصورة المقرّبة', 'Venue information': 'معلومات الملعب',
        'Field booking': 'حجز الملعب', 'Choose a payment method': 'اختر طريقة الدفع', 'Booking shortcut': 'اختصار الحجز', 'Field photo': 'صورة الملعب', 'Close photo': 'إغلاق الصورة',
        'Close booking confirmation': 'إغلاق تأكيد الحجز', 'Pitch location · موقع الملعب': 'موقع الملعب',
        'Exact coordinates have not been added by the owner yet · المالك لم يحدد الموقع الدقيق بعد': 'المالك لم يحدد الموقع الدقيق بعد',
        'No available starts on this date.': 'ما في مواعيد متاحة بهذا التاريخ.',

        // Open games
        'Football. Open to you.': 'كرة قدم. مفتوحة إلك.', 'Come solo.': 'تعال لحالك.', 'Play together.': 'والعب مع الكل.', 'Play together': 'العبوا مع بعض',
        'A place on the pitch. New people to play with. Find an open game, choose your spot and make your next match happen.': 'مكان بالملعب، وناس جدد تلعب معهم. لاقِ مباراة مفتوحة، احجز مكانك وخلّي مباراتك الجاية تصير.',
        'Find your next game': 'لاقِ مباراتك الجاية', 'No team needed': 'ما بتحتاج فريق', 'All levels welcome': 'كل المستويات مرحّب فيها', 'Kick-off in Amman time': 'البداية بتوقيت عمّان',
        'KICKS · PLAY. CONNECT. COMPETE.': 'KICKS · العب. تواصل. نافس.', 'Create Open Game': 'إنشاء مباراة مفتوحة', 'Browse Open Games': 'تصفّح المباريات المفتوحة',
        'Prices per player': 'الأسعار للاعب الواحد', '/ player': '/ للاعب', 'Field, game or team': 'ملعب أو مباراة أو فريق', 'Activity pages': 'صفحات الأنشطة',
        'Join game': 'انضم للمباراة', 'Join this game': 'انضم لهذه المباراة', 'Leave game': 'مغادرة المباراة', 'Complete payment': 'أكمل الدفع', 'Payment details': 'تفاصيل الدفع', 'Status': 'الحالة', 'Hold expires': 'الحجز المؤقت بينتهي', 'Cancel unpaid hold': 'إلغاء الحجز غير المدفوع', 'Try the interactive card preview': 'جرّب معاينة البطاقة التفاعلية', 'My Open Games': 'مبارياتي المفتوحة', 'My team tournaments': 'بطولات فريقي', 'My bookings': 'حجوزاتي', 'This payment was refunded to you through Stripe test mode.': 'رجعتلك هالدفعة عن طريق Stripe بالوضع التجريبي.', 'Payment received; an administrator will review it and can refund it.': 'وصلت الدفعة، والأدمن رح يراجعها وبيقدر يرجّعها.', 'Payment verified. Your place is confirmed.': 'تم التحقق من الدفع، ومكانك مؤكد.', 'Complete payment before your hold expires to confirm your place.': 'أكمل الدفع قبل ما ينتهي الحجز المؤقت عشان يتأكد مكانك.', 'This hold is closed. No new payment can be started.': 'هالحجز المؤقت انسكّر، وما بتقدر تبلّش دفعة جديدة.', 'Waiting for Stripe confirmation. Please don’t pay again.': 'بنستنى تأكيد Stripe. لا تدفع مرة ثانية.', 'Your session has ended. Sign in again to review this payment. Payment has not been confirmed by this page.': 'انتهت جلستك. سجّل دخول من جديد عشان تراجع الدفعة. هالصفحة ما أكدت الدفع.', 'Payment received; an administrator will review it and can refund it': 'وصلت الدفعة، والأدمن رح يراجعها وبيقدر يرجّعها', 'Payment verified by Stripe webhook. Your place is confirmed.': 'Stripe أكّد الدفع، ومكانك مؤكد.', 'The hold has closed. This page has not confirmed a reservation. Return later to check for any delayed payment update.': 'انسكّر الحجز المؤقت وهالصفحة ما أكدت أي حجز. ارجع بعدين لتشوف إذا وصل تحديث متأخر للدفع.', 'Payment verification is still pending. If you already paid, keep this page open or return later; do not pay again.': 'لسا عم نتحقق من الدفع. إذا دفعت، خلي الصفحة مفتوحة أو ارجع بعدين، ولا تدفع مرة ثانية.', 'Only a current team captain may send a challenge': 'بس كابتن الفريق بيقدر يرسل تحدي', 'Withdraw your team and release its place? If your team already paid, the admin refunds the entry.': 'تسحب فريقك وتحرر مكانه؟ إذا فريقك دفع، الأدمن برجّعله المبلغ.', 'Cancel remaining tournament activity? Completed history stays. Teams that already paid are refunded by the admin.': 'تلغي باقي نشاط البطولة؟ السجل المكتمل بضل. الفرق اللي دفعت بيرجّعلها الأدمن المبلغ.', 'Leave this game? At least one hour must remain before start. If you already paid, the admin refunds you.': 'تغادر المباراة؟ لازم يضل ساعة على الأقل قبل البداية. إذا دفعت، الأدمن برجّعلك المبلغ.', 'Cancel this upcoming game and release the field interval? Participation history remains. Players who already paid are refunded by the admin.': 'تلغي المباراة الجاية وتحرر وقت الملعب؟ سجل المشاركة بضل. اللاعبين اللي دفعوا بيرجّعلهم الأدمن المبلغ.', 'Players': 'اللاعبين', 'Organizer': 'المنظّم', 'Price': 'السعر',
        'Game details': 'تفاصيل المباراة', 'Back to open games': 'رجوع للمباريات المفتوحة', 'Game full': 'المباراة مكتملة', 'Full': 'مكتملة',

        // Challenges
        'Bring your team. Find your opposition.': 'جيب فريقك. ولاقِ خصمك.', 'Good rivals.': 'خصوم أقوياء.', 'Great football.': 'وكرة أحلى.',
        'Challenge another squad, agree your matchday and take it to the pitch. Your next rivalry starts here.': 'تحدَّ فريق ثاني، اتفقوا على يوم المباراة وخذوها للملعب. منافستك الجاية بتبدأ من هون.',
        'Post a challenge': 'انشر تحدّيًا', 'Explore challenges': 'استكشف التحديات', 'Choose your opponent': 'اختر خصمك', 'Agree your match': 'اتفقوا على المباراة',
        'Make it matchday': 'خلّيه يوم مباراة', 'Two teams.': 'فريقين.', 'One game to remember.': 'ومباراة ما بتنتسى.', 'Team Challenges': 'تحديات الفرق',
        'Publish challenge': 'نشر التحدي', 'All challenges': 'كل التحديات', 'Viewing only': 'للعرض فقط', 'Team challenge': 'تحدّي فرق', 'Open challenge': 'تحدٍّ مفتوح',
        'VS': 'ضد', 'Open invitation': 'دعوة مفتوحة', 'No field selected': 'لم يُحدَّد ملعب', 'No field reservation': 'لا يوجد حجز ملعب',
        'Priced reservations use Stripe test payments': 'الحجوزات المدفوعة تُدفع إلكترونيًا', 'Priced reservations are paid online': 'الحجوزات المدفوعة تُدفع إلكترونيًا',
        'Accept challenge': 'قبول التحدي', 'View challenge': 'عرض التحدي', 'Book. Play. Connect.': 'احجز. العب. تواصل.', 'Challenge details': 'تفاصيل التحدي',

        // Teams
        'Your people. Your colours.': 'جماعتك. وألوانك.', 'Your team.': 'فريقك.', 'Your kind': 'كرتك', 'of football.': 'على طريقتك.',
        'Find a local team that shares your game. Bring your friends together, build your squad and take on your next challenge.': 'لاقِ فريق محلي بيشبه لعبك. اجمع صحابك، كوّن فريقك وواجه تحدّيك الجاي.',
        'Create a team': 'أنشئ فريقًا', 'Explore teams': 'استكشف الفرق', 'Find local teams': 'لاقِ فرق قريبة', 'Build your squad': 'كوّن فريقك',
        'Better football starts with your people.': 'الكرة الأحلى بتبدأ مع جماعتك.', 'THE TEAM DIRECTORY': 'دليل الفرق', 'Find your people': 'لاقِ جماعتك',
        'Same city. Same ambition. Your kind of football.': 'نفس المدينة. نفس الطموح. كرتك على طريقتك.', 'Discover teams': 'اكتشف الفرق', 'My team': 'فريقي',
        'My requests': 'طلباتي', 'Search teams': 'ابحث عن فرق', 'Recruiting only': 'اللي بيستقبلوا لاعبين فقط', 'Newest teams': 'الأحدث', 'Team name': 'اسم الفريق',
        'Team information': 'معلومات الفريق', 'View team': 'عرض الفريق', 'Local football community': 'مجتمع كرة قدم محلي', 'Team lists': 'قوائم الفرق',
        'Filter teams': 'فلترة الفرق', 'Team name or area…': 'اسم الفريق أو المنطقة…', 'Team pages': 'صفحات الفرق',
        'Friday evenings': 'مساء الجمعة', 'Saturday afternoons': 'عصر السبت', 'Tuesday evenings': 'مساء الثلاثاء', 'Thursday evenings': 'مساء الخميس',
        'BUILD YOUR SQUAD': 'كوّن فريقك', 'Create your team.': 'أنشئ فريقك.', 'You will be the captain. Your team appears in the directory as soon as you create it.': 'رح تكون أنت الكابتن، وفريقك بيظهر بالدليل أول ما تنشئه.',
        'Team identity': 'هوية الفريق', 'Choose a city': 'اختر مدينة', 'Area': 'المنطقة', 'How you play': 'طريقة لعبكم', 'Playing level': 'مستوى اللعب', 'Squad limit': 'عدد اللاعبين الأقصى',
        'Usual matchday': 'يوم اللعب المعتاد', 'About your team': 'عن فريقك', 'Looking for': 'بندوّر على', 'Leave empty if you welcome any position': 'اتركه فاضي إذا بترحبوا بأي مركز',
        'Team appearance': 'شكل الفريق', 'Team colour': 'لون الفريق', 'Forest green': 'أخضر غامق', 'Midnight blue': 'كحلي', 'Terracotta': 'طوبي', 'Royal purple': 'بنفسجي',
        'Amber': 'كهرماني', 'Teal': 'أزرق مخضر', 'Team initials': 'الأحرف الأولى للفريق', 'Team badge': 'شعار الفريق',
        'Optional · PNG, JPEG or WebP · up to 1 MB': 'اختياري · PNG أو JPEG أو WebP · لحد 1 ميغابايت', 'Open to new players': 'بيستقبل لاعبين جدد', 'Create team': 'إنشاء الفريق',
        'YOUR NEXT TEAMMATES': 'زملاؤك الجايين', 'Request to join.': 'اطلب الانضمام.', 'Your position': 'مركزك', 'A note to the captain': 'رسالة للكابتن',
        '10–300 characters': 'من 10 لـ 300 حرف', 'The captain reviews your request. You join the roster only after approval.': 'الكابتن بيراجع طلبك، وبتنضم للفريق بعد الموافقة بس.',
        'Send request': 'إرسال الطلب', 'Confirm action': 'تأكيد الإجراء', 'Keep player': 'إبقاء اللاعب', 'Remove player': 'إزالة اللاعب', 'Close team form': 'إغلاق نموذج الفريق',
        'Give your squad a name': 'سمّي فريقك', 'e.g. Khalda': 'مثلاً: خلدا', 'e.g. Thursdays, 8 PM': 'مثلاً: الخميس، 8 مساءً',
        'Your style of play, your vibe, and who you want to join.': 'أسلوب لعبكم، جوّكم، ومين بدكم ينضم.', 'e.g. KFC': 'مثلاً: KFC', 'Close join form': 'إغلاق نموذج الانضمام',
        'Tell the captain a little about yourself and when you can play.': 'احكي للكابتن شوي عن حالك ومتى بتقدر تلعب.', 'Close confirmation': 'إغلاق التأكيد',
        'Request to join': 'طلب انضمام', 'Join team': 'انضم للفريق', 'Captain': 'الكابتن', 'Roster': 'قائمة اللاعبين', 'Members': 'الأعضاء',

        // Tournaments
        'KICKS tournaments': 'بطولات KICKS', 'Your moment.': 'لحظتك.',
        'From the first kick to the final whistle. Bring your squad, take on new rivals and make your next tournament a moment to remember.': 'من أول ركلة لصافرة النهاية. جيب فريقك، واجه خصوم جدد وخلّي بطولتك الجاية لحظة ما بتنتسى.',
        'Explore tournaments': 'استكشف البطولات', 'Find a competition': 'لاقِ بطولة', 'Enter as a team': 'شارك كفريق', 'Make your mark': 'اترك بصمتك', 'ALL TO': 'كل شي',
        'PLAY FOR.': 'على المحك.', 'Play together. Celebrate together.': 'العبوا مع بعض. واحتفلوا مع بعض.', 'THE COMPETITION STARTS HERE': 'المنافسة بتبدأ من هون',
        'Find your next tournament.': 'لاقِ بطولتك الجاية.', 'Single elimination · 2–64 teams · Amman time': 'خروج المغلوب · من 2 لـ 64 فريق · بتوقيت عمّان',
        'Create Tournament': 'إنشاء بطولة', 'Browse Tournaments': 'تصفّح البطولات', 'Registration Open': 'التسجيل مفتوح', 'Registration Closed': 'التسجيل مغلق',
        'In Progress': 'جارية', 'Entry / team': 'الاشتراك / فريق', 'Registered teams': 'الفرق المسجلة', 'Explore tournament': 'استكشف البطولة',
        'Tournament, field or city': 'بطولة أو ملعب أو مدينة', 'Tournament pages': 'صفحات البطولات', 'Register team': 'تسجيل الفريق', 'Tournament details': 'تفاصيل البطولة',
        'Paid online': 'دفع إلكتروني', 'Online payment required for new entries': 'الاشتراكات الجديدة تُدفع إلكترونيًا', 'Bracket': 'جدول المباريات', 'Matches': 'المباريات',

        // About
        'About KICKS': 'عن KICKS', 'More football.': 'كرة أكثر.', 'Less organising.': 'وتنظيم أقل.',
        'KICKS connects local pitches, players and teams in Jordan, making it easier to find a place to play and people to play with.': 'KICKS بيجمع الملاعب واللاعبين والفرق بالأردن، عشان يسهّل عليك تلاقي مكان تلعب فيه وناس تلعب معهم.',
        'Explore the fields': 'استكشف الملاعب', 'Our story': 'قصتنا',
        'Football brings people together. Arranging a game can take more effort than it should: finding a pitch, agreeing on a time and getting enough players.': 'الكرة بتجمع الناس. بس ترتيب مباراة ممكن ياخذ جهد أكثر من اللازم: تلاقي ملعب، تتفقوا على وقت، وتجمعوا لاعبين كفاية.',
        'KICKS brings these steps into one place. Book a local pitch, join an open game on your own or build a squad. Spend less time organising and more time enjoying the game.': 'KICKS بيجمع هالخطوات بمكان واحد. احجز ملعب قريب، انضم لمباراة مفتوحة لحالك أو كوّن فريق. وقت أقل بالتنظيم، ووقت أكثر بالاستمتاع باللعب.',
        'Our mission': 'مهمتنا', 'Make local football easier to organise by connecting players, pitches and opportunities to play.': 'نسهّل تنظيم الكرة المحلية بربط اللاعبين والملاعب وفرص اللعب.',
        'Our vision': 'رؤيتنا', 'A connected football community where finding a game and feeling part of it go hand in hand.': 'مجتمع كرة قدم مترابط، تلاقي فيه مباراتك وتحس إنك جزء منه.',
        'Find your way to play.': 'لاقِ طريقتك باللعب.', 'From a casual match to a team competition.': 'من مباراة ودية لبطولة فرق.',
        'Compare pitches and book an available time.': 'قارن الملاعب واحجز وقت متاح.', 'Join an existing match, even without a team.': 'انضم لمباراة موجودة، حتى بدون فريق.',
        'Build your squad and keep playing together.': 'كوّن فريقك وضلّوا تلعبوا مع بعض.', 'Find another team to play against.': 'لاقِ فريق ثاني تلعبوا ضده.',
        'Explore competitions and team entry details.': 'استكشف البطولات وتفاصيل اشتراك الفرق.', 'KICKS AI': 'مساعد KICKS',
        'Get help exploring KICKS and finding your next game.': 'خذ مساعدة باستكشاف KICKS وإيجاد مباراتك الجاية.', 'For the people behind the game.': 'للناس اللي ورا اللعبة.',
        'Find a pitch, manage bookings and join games or tournaments.': 'لاقِ ملعب، تابع حجوزاتك وانضم لمباريات أو بطولات.', 'Find a game': 'لاقِ مباراة',
        'Field owners': 'أصحاب الملاعب', 'Share field details, manage bookings and organise matches.': 'اعرض تفاصيل ملعبك، تابع الحجوزات ونظّم المباريات.', 'Talk to KICKS': 'تواصل مع KICKS',
        'Administrators': 'المشرفون', 'Keep the platform’s accounts, fields and competitions organised.': 'بيحافظوا على تنظيم حسابات المنصة وملاعبها وبطولاتها.',
        'Your next game starts here.': 'مباراتك الجاية بتبدأ من هون.', 'Find your pitch': 'لاقِ ملعبك', 'See open games': 'شوف المباريات المفتوحة', 'Get in touch': 'تواصل معنا',

        // Contact
        'Let’s talk football.': 'خلّينا نحكي كرة.', 'A question, an idea, or feedback on KICKS? Write us a note. We’d love to hear from you.': 'عندك سؤال أو فكرة أو رأي عن KICKS؟ اكتبلنا رسالة، ويسعدنا نسمع منك.',
        'Send a note': 'أرسل رسالة', 'Your name': 'اسمك', 'Email address': 'البريد الإلكتروني', 'How is your KICKS experience?': 'كيف تجربتك مع KICKS؟', 'Your feedback': 'رأيك',
        'Send feedback': 'إرسال الرأي', 'Your name, email, rating and message are visible to the KICKS administrator.': 'اسمك وبريدك وتقييمك ورسالتك بتظهر لمشرف KICKS.',
        'Open email draft': 'فتح مسودة بريد', 'Your pitch. Your people.': 'ملعبك. وجماعتك.', 'A note to KICKS': 'رسالة إلى KICKS', 'From': 'من', 'Reply to': 'الرد على',
        'Your experience': 'تجربتك', 'Choose a rating': 'اختر تقييمًا', 'Your message takes shape here…': 'رسالتك بتتشكل هون…', 'From the touchline,': 'من على خط الملعب،',
        'Football': 'كرة القدم', 'Contact desk': 'مكتب التواصل', 'Your note, as you write it.': 'رسالتك، أول بأول.', 'Prefer to talk directly?': 'بتفضّل تحكي مباشرة؟',
        'For bookings, pitch listings and partnerships, contact Mohammad.': 'للحجوزات وإضافة الملاعب والشراكات، تواصل مع محمد.', 'Email': 'البريد الإلكتروني',
        'Phone': 'الهاتف', 'Start a conversation': 'ابدأ محادثة', 'Explore football fields': 'استكشف ملاعب الكرة', 'Founder & creator': 'المؤسس والمطوّر',
        'Mohammad': 'محمد', 'Azzam': 'عزّام', 'Building KICKS to bring football players, pitch owners and local competitions together in one place.': 'بيبني KICKS عشان يجمع لاعبي الكرة وأصحاب الملاعب والبطولات المحلية بمكان واحد.',
        'Connect on LinkedIn': 'تواصل على LinkedIn', 'Your full name': 'اسمك الكامل', 'What would make your next match even better?': 'شو ممكن يخلّي مباراتك الجاية أحلى؟',
        'Live preview of your feedback': 'معاينة مباشرة لرأيك', 'Thanks — your feedback was sent.': 'شكرًا، وصل رأيك.',

        // Details windows and pages
        'Player level': 'مستوى اللاعبين', 'Available places': 'الأماكن المتاحة', 'Per player': 'للاعب', 'Venue': 'الملعب', 'Kick-off & duration': 'البداية والمدة',
        'How joining works': 'كيف بتنضم', 'Direct joining: no owner approval. Leaving is allowed until one hour before start.': 'الانضمام مباشر بدون موافقة صاحب الملعب. بتقدر تنسحب لحد ساعة قبل البداية.',
        'Free to join.': 'الانضمام مجاني.', 'Free to join. No payment required.': 'الانضمام مجاني، وما في دفع.', 'Free to join': 'الانضمام مجاني', 'Reserve your place': 'احجز مكانك',
        'You are joined.': 'أنت منضم.', 'This game is no longer available to join.': 'ما عاد ممكن تنضم لهذه المباراة.', 'Time unavailable': 'الوقت غير متاح', 'Venue unavailable': 'الملعب غير متاح',
        'Kick-off': 'البداية', 'Match': 'المباراة', 'Pitch': 'الملعب', 'To be arranged': 'يتحدد لاحقًا', 'Reservation': 'الحجز', 'No pitch selected': 'لم يُحدَّد ملعب',
        'agreement only': 'اتفاق فقط', 'Only current player team captains can apply.': 'التقديم متاح لكباتن الفرق فقط.', 'Field reserved': 'الملعب محجوز',
        'Not specified': 'غير محدد', 'Single elimination': 'خروج المغلوب', 'Member': 'عضو', 'About the team': 'عن الفريق',
        'Viewing only. Team membership and captain actions remain with player accounts.': 'للعرض فقط. الانضمام للفرق وإدارتها من حسابات اللاعبين.',
        'Tournament matchday': 'يوم البطولة', '← All tournaments': 'كل البطولات →', 'About this tournament': 'عن البطولة', 'Venue & organiser': 'الملعب والمنظّم',
        'Match dates': 'مواعيد المباريات', 'Entry': 'الاشتراك', 'Team places': 'أماكن الفرق', 'Fixtures': 'المباريات', 'Standings': 'الترتيب', 'How this works': 'كيف بتشتغل',
        'Free entry confirms immediately. Paid entry holds a place for 30 minutes and confirms after the selected demo payment completes; no owner approval.': 'الاشتراك المجاني بيتأكد فورًا. الاشتراك المدفوع بيحجز مكان لمدة 30 دقيقة وبيتأكد بعد ما يكتمل الدفع، بدون موافقة صاحب الملعب.',
        'Registered': 'مسجّل', 'Fixtures & bracket': 'المباريات والقرعة', 'Only scheduled matches reserve field time. Teams are seeded by registration order. Draw lock prevents withdrawal.': 'المباريات المجدولة بس هي اللي بتحجز وقت بالملعب. الفرق بتترتب حسب أسبقية التسجيل، وبعد قفل القرعة ما في انسحاب.',
        'The draw is not locked. No match time is reserved.': 'القرعة لسا مش مقفلة، وما في وقت محجوز لأي مباراة.', 'Standings · Tournament record': 'الترتيب · سجل البطولة',
        'Knockout results decide advancement. Shootout goals are separate. Champion first, then wins, goal difference, goals for and registration order.': 'نتائج خروج المغلوب بتحدد مين بيتأهل، وأهداف ركلات الترجيح بتنحسب لحالها. البطل أول، وبعدين الفوز، وفارق الأهداف، والأهداف المسجلة، وأسبقية التسجيل.',
        'Team': 'الفريق', 'Pts': 'نقاط', 'Competition rules': 'قوانين البطولة',
        '60/120-minute matches · 13:00–23:00 Amman. Completed results are final and cannot be corrected through this interface.': 'مباريات مدتها 60 أو 120 دقيقة · من 13:00 لـ 23:00 بتوقيت عمّان. النتائج المكتملة نهائية وما بتتعدل من هون.',
        'Venue photograph and tournament actions': 'صورة الملعب وإجراءات البطولة', 'Tournament information': 'معلومات البطولة', 'Scrollable results table': 'جدول النتائج', 'Table pages': 'صفحات الجدول',
        'Final': 'النهائي', 'Semifinals': 'نصف النهائي', 'Quarterfinals': 'ربع النهائي', 'Not scheduled': 'غير مجدولة', 'Venue to be confirmed': 'الملعب يتأكد لاحقًا',
        'Your team entry is registered.': 'تم تسجيل فريقك.', 'Choose a tournament from the directory.': 'اختر بطولة من القائمة.',
        'SHOW UP. FIND YOUR PEOPLE.': 'تعال. ولاقِ جماعتك.', 'Leave a teammate.': 'وارجع بصاحب جديد.',
        'The best games start with new faces. Find your match, take your spot and make the pitch your meeting place.': 'أحلى المباريات بتبدأ بوجوه جديدة. لاقِ مباراتك، احجز مكانك وخلّي الملعب مكان لقائك.',
        'Just bring your game': 'بس جيب لعبك', 'Search games or fields': 'ابحث عن مباريات أو ملاعب', 'Find my game': 'لاقِ مباراتي',
        'Pick your match below. All kickoff times are in Amman time.': 'اختر مباراتك من تحت. كل المواعيد بتوقيت عمّان.', 'YOUR NEXT': 'مباراتك', 'KICKABOUT ↙': 'الجاية ↙',
        'UP NEXT': 'التالي', 'View this game ↗': 'عرض المباراة ↗', 'New faces. Same love for football.': 'وجوه جديدة. ونفس الحب للكرة.', 'Find a game, field or city…': 'ابحث عن مباراة أو ملعب أو مدينة…',
        'Featured match': 'مباراة مميزة', 'No teams found.': 'ما في فرق مطابقة.', 'Your team journey starts here.': 'رحلة فريقك بتبدأ من هون.', 'No requests yet.': 'ما في طلبات لسا.',
        'Create a team or request to join an existing squad.': 'أنشئ فريقًا أو اطلب الانضمام لفريق موجود.', 'No matching teams are available to view.': 'ما في فرق مطابقة للعرض.',
        'This account has viewing access only.': 'هذا الحساب للعرض فقط.', 'Each player may belong to one team.': 'كل لاعب بيقدر ينضم لفريق واحد بس.',
        // Tournaments list (redesigned header and filters)
        'Road to the cup.': 'طريقك للكأس.', 'Find a tournament for your squad. Follow each knockout round from the first draw to the final.': 'لاقِ بطولة لفريقك، وتابع كل دور من القرعة للنهائي.',
        'All tournaments': 'كل البطولات', 'My team & history': 'فريقي وسجلّه', 'Tournament view': 'عرض البطولات', 'All stages': 'كل المراحل', 'Stage': 'المرحلة',
        'Registration open': 'التسجيل مفتوح', 'Draw available': 'القرعة جاهزة', 'All fees': 'كل الرسوم', 'Entry fee': 'رسوم الاشتراك', 'Paid entry': 'اشتراك مدفوع',
        'Teams registered': 'الفرق المسجّلة', 'View bracket': 'شوف جدول الأدوار', 'No matching tournaments': 'ما في بطولات مطابقة', 'Try another city or clear your filters.': 'جرّب مدينة ثانية أو امسح الفلاتر.',
        // Challenges list (redesigned header and filters)
        'Find your rival.': 'لاقِ خصمك.', 'Pick a team to face, agree on a pitch and turn an open challenge into matchday.': 'اختار فريق تواجهه، اتفقوا على ملعب، وخلّوا التحدي المفتوح يوم مباراة.',
        'Browse challenges': 'تصفّح التحديات', 'Challenge board': 'لوحة التحديات', 'My challenges': 'تحدياتي', 'Applications & invitations': 'الطلبات والدعوات',
        'Any duration': 'أي مدة', 'Pitch selected': 'الملعب محدد', 'Reset': 'إعادة ضبط', 'Open spot': 'مكان فاضي', 'Team, city or pitch': 'فريق أو مدينة أو ملعب',
        'Search by team, city or pitch': 'ابحث بالفريق أو المدينة أو الملعب', 'Team size': 'عدد اللاعبين', 'Challenge pages': 'صفحات التحديات',
        // Tournament details
        'Back to tournaments': 'العودة للبطولات', 'Organized by': 'تنظيم', 'Tournament info': 'معلومات البطولة', 'Match dates · Amman': 'مواعيد المباريات · عمّان',
        'Registration window': 'فترة التسجيل', 'Knockout bracket': 'جدول خروج المغلوب', 'Waiting for the draw': 'بانتظار القرعة',
        'Teams are seeded by registration order. Locking the draw ends withdrawals. Only scheduled matches reserve a pitch.': 'الفرق بتترتّب حسب أسبقية التسجيل. قفل القرعة بيوقف الانسحاب. بس المباريات المجدولة بتحجز الملعب.',
        'Matchups appear once the organizer locks the draw. No match time is reserved.': 'المواجهات بتظهر لما المنظّم يقفل القرعة. ما في وقت محجوز لأي مباراة.',
        'Free entry confirms immediately.': 'الاشتراك المجاني بيتأكد فوراً.', 'Payment holds a place for 30 minutes. Complete the demo payment to confirm entry.': 'الدفع بيحجزلك مكان 30 دقيقة. كمّل الدفعة التجريبية عشان يتأكد اشتراكك.',
        'No teams registered yet.': 'لسا ما في فرق مسجّلة.', 'No registered entries yet.': 'لسا ما في اشتراكات.', 'No fixtures': 'ما في مباريات',
        'Scheduled': 'مجدولة', 'Draft': 'مسودة', 'Field booked': 'الملعب محجوز', 'Unscheduled': 'غير مجدولة', 'No reservation': 'بدون حجز', 'Reserved time released': 'الوقت المحجوز انفكّ',
        'Champion': 'البطل', 'Jump to round': 'انتقل للدور', 'Tournament bracket': 'جدول البطولة', 'To be decided': 'لسا ما تحدد', 'BYE': 'تأهل مباشر', 'Automatic bye': 'تأهل تلقائي',
        'Penalties': 'ركلات الترجيح', 'History': 'السجل', 'Match duration': 'مدة المباراة', 'Register Team': 'سجّل الفريق', 'Withdraw Team': 'اسحب الفريق',
        'Log in as your team captain': 'سجّل دخول ككابتن الفريق', 'Review payment': 'راجع الدفعة', 'Legacy tournament history is read-only.': 'سجل البطولات القديمة للعرض بس.',
        'Paid entry needs at least 30 minutes before registration closes.': 'الاشتراك المدفوع لازم يكون قبل إغلاق التسجيل بـ30 دقيقة على الأقل.',
        // Challenge details
        'Back to challenges': 'العودة للتحديات', 'Match details': 'تفاصيل المباراة', 'Kick-off · Amman': 'البداية · عمّان', 'To be agreed': 'بيتفقوا عليه',
        'Proposed': 'مقترح', 'Reserved': 'محجوز', 'Pitch total': 'سعر الملعب', 'Loading challenge…': 'جارٍ تحميل التحدي…',
        'Only captains of teams with the same format can apply.': 'بس كباتن الفرق اللي إلها نفس نوع الملعب بيقدروا يقدّموا.',
        'Review applications and choose one opponent.': 'راجع الطلبات واختار خصم واحد.', 'The host captain chooses the opponent.': 'كابتن الفريق المضيف بيختار الخصم.',
        'Your captain can follow the response here.': 'الكابتن تبعك بيقدر يتابع الرد من هون.', 'Your application': 'طلبك', 'Your team response': 'رد فريقك',
        'Apply with your team': 'قدّم مع فريقك', 'A note to the host captain': 'ملاحظة لكابتن الفريق المضيف', '(optional)': '(اختياري)',
        'Introduce your squad or ask about the match.': 'عرّف عن فريقك أو اسأل عن المباراة.', 'Send team application': 'ابعث طلب الفريق',
        'The host captain chooses the opponent. Applying does not reserve a pitch or take payment.': 'كابتن الفريق المضيف بيختار الخصم. التقديم ما بيحجز ملعب ولا بياخذ دفعة.',
        'Team applications': 'طلبات الفرق', 'Teams & responses': 'الفرق والردود', 'Choose this team': 'اختار هالفريق', 'Decline': 'رفض',
        'No teams have applied yet. Your open challenge can be found on the challenge board.': 'لسا ما قدّم ولا فريق. تحدّيك المفتوح ظاهر على لوحة التحديات.',
        'Close challenge': 'سكّر التحدي', 'Withdraw application': 'اسحب الطلب', 'Complete test payment': 'كمّل الدفعة التجريبية',
        'No challenges found': 'ما في تحديات', 'Pitch to be agreed': 'الملعب بيتفقوا عليه', 'Only team captains can post or apply': 'بس كابتن الفريق بيقدر ينشر تحدي أو يقدّم عليه', 'Try another city, team or format.': 'جرّب مدينة أو فريق أو نوع ملعب ثاني.',
        // Team page (captain tools, requests, confirmations).
        'Edit team': 'عدّل الفريق', 'Edit your team.': 'عدّل فريقك.', 'Membership requests': 'طلبات الانضمام', 'Your request history': 'سجل طلباتك',
        'Make captain': 'خلّيه كابتن', 'Remove': 'إزالة', 'Accept': 'قبول', 'Reject': 'رفض', 'Cancel request': 'إلغاء الطلب', 'Leave team': 'اطلع من الفريق',
        'Accepted': 'مقبول', 'Declined': 'مرفوض', 'Withdrawn': 'مسحوب', 'Member removed by captain.': 'الكابتن شال اللاعب من الفريق.',
        'No requests to show.': 'ما في طلبات.', 'Loading teams…': 'عم نحمّل الفرق…', 'Choose a logo up to 1 MB.': 'اختار شعار حجمه 1 ميغا أو أقل.',
        'Team saved.': 'انحفظ الفريق.', 'Request saved. The captain will review it.': 'انحفظ طلبك. الكابتن رح يراجعه.',
        'Remove this ordinary member? Membership history is retained.': 'تشيل هاللاعب من الفريق؟ سجل عضويته بيضل محفوظ.',
        'Transfer captaincy to this member? You will remain an ordinary member.': 'تنقل الكابتنية لهاللاعب؟ إنت رح تضل لاعب عادي بالفريق.',
        'Leave this team? Past requests and match history remain.': 'تطلع من هالفريق؟ طلباتك القديمة وسجل مبارياتك بيضلوا.',
        'Please sign in with an Active player account.': 'سجّل دخول بحساب لاعب فعّال.', 'Unable to complete this action. Refresh and retry.': 'ما زبطت العملية. حدّث الصفحة وجرّب كمان مرة.',
        // Open games.
        'Joined': 'منضم', 'Leave Game': 'اطلع من المباراة', 'Log in to join': 'سجّل دخول لتنضم', 'You previously left this game.': 'إنت طلعت من هالمباراة قبل.',
        'Current joined players': 'اللاعبين المنضمين', 'Edit details': 'عدّل التفاصيل', 'Cancel Game': 'ألغِ المباراة', 'Save details': 'احفظ التفاصيل',
        'Review session': 'راجع الجلسة', 'Game title': 'اسم المباراة', 'Maximum players': 'أقصى عدد لاعبين', 'Player skill level': 'مستوى اللاعبين',
        'Select player level': 'اختار مستوى اللاعبين', 'Price per player (JOD)': 'السعر لكل لاعب (دينار)', 'Loading activities…': 'عم نحمّل الأنشطة…',
        'No matching activities yet.': 'لسا ما في أنشطة مطابقة.', 'Browse upcoming games or create one on your field.': 'تصفّح المباريات الجاية أو اعمل وحدة على ملعبك.',
        'Field, start and duration are fixed to preserve participant history. Cancel and recreate to change the schedule.': 'الملعب والبداية والمدة ثابتين عشان يضل سجل اللاعبين صحيح. لتغيّر الموعد، ألغِ المباراة واعمل وحدة جديدة.',
        '0 = free. Players pay online to confirm their place.': '0 = مجاني. اللاعبين بيدفعوا أونلاين ليثبّتوا مكانهم.',
        // Challenges.
        'Publish a challenge': 'انشر تحدي', 'Field (optional)': 'الملعب (اختياري)', 'No field — agreement only': 'بدون ملعب — بالاتفاق', 'More fields': 'ملاعب أكثر',
        'Date (Amman)': 'التاريخ (توقيت عمّان)', 'Start / end': 'البداية / النهاية', 'Message': 'رسالة', 'Your field': 'ملعبك', 'Select your field': 'اختار ملعبك',
        'Loading challenges…': 'عم نحمّل التحديات…', 'My applications / invitations': 'طلباتي / دعواتي',
        'Publish your challenge and let teams apply. Choose an opponent from the applications. If you select a pitch, its availability is checked again and your captain completes the test payment. Posting alone does not reserve a pitch.': 'انشر تحدّيك وخلّي الفرق تقدّم عليه، وبعدين اختار خصمك من الطلبات. إذا اخترت ملعب، بنتأكد إنه فاضي كمان مرة والكابتن بيكمّل الدفعة التجريبية. النشر لحاله ما بيحجز ملعب.',
        'Accept this challenge? A priced pitch is held until the host captain completes demo payment.': 'تقبل هالتحدي؟ الملعب المدفوع بيضل محجوز لحد ما كابتن الفريق المضيف يكمّل الدفعة التجريبية.',
        'Choosing a team rechecks the pitch and price. Complete any required test payment to confirm.': 'لما تختار فريق، بنتأكد من الملعب والسعر كمان مرة. كمّل الدفعة التجريبية إذا مطلوبة لتثبّت.',
        // Tournaments.
        'My tournaments': 'بطولاتي', 'Loading tournaments…': 'عم نحمّل البطولات…', 'Sign in with an Active account to continue.': 'سجّل دخول بحساب فعّال لتكمل.',
        'Edit Tournament': 'عدّل البطولة', 'Cancel Tournament': 'ألغِ البطولة', 'Review Tournament': 'راجع البطولة', 'Lock draw & create fixtures': 'اقفل القرعة واعمل المباريات',
        'Tournament name': 'اسم البطولة', 'Description': 'الوصف', 'Choose your field': 'اختار ملعبك', 'Registration opens (Amman)': 'بداية التسجيل (توقيت عمّان)',
        'Registration closes (Amman)': 'نهاية التسجيل (توقيت عمّان)', 'Event starts (Amman)': 'بداية البطولة (توقيت عمّان)', 'Event ends (Amman)': 'نهاية البطولة (توقيت عمّان)',
        'Maximum teams': 'أقصى عدد فرق', 'Registration fee (JOD)': 'رسوم التسجيل (دينار)', 'Prize description': 'وصف الجائزة', 'Date': 'التاريخ',
        'Enter result': 'أدخل النتيجة', 'Cancel match': 'ألغِ المباراة', 'Schedule match': 'جدول المباراة', 'Confirm schedule': 'ثبّت الموعد',
        'Finalize match result': 'ثبّت نتيجة المباراة', 'Finalize result': 'ثبّت النتيجة', 'Home shootout (ties only)': 'ترجيح المضيف (للتعادل بس)', 'Away shootout (ties only)': 'ترجيح الضيف (للتعادل بس)',
        '2–64 teams; automatic byes where needed. Registration locks at the deadline or when a full draw is finalized. Paid team entry is paid online; free entry is confirmed straight away. Field and match settings become fixed after the first entry.': 'من 2 لـ 64 فريق، وبعض الفرق بتتأهل مباشرة إذا لزم. التسجيل بيتسكّر بآخر موعد أو لما تنقفل القرعة كاملة. الاشتراك المدفوع بيندفع أونلاين، والمجاني بيتثبّت فوراً. إعدادات الملعب والمباريات بتثبت بعد أول تسجيل.',
        'Only a committed schedule reserves the field. Conflicts are checked again on confirmation.': 'الملعب بينحجز بس لما تثبّت الموعد، وبنتأكد من التعارض كمان مرة وقت التثبيت.',
        'Finalization advances the winner and locks this result. Enter regulation/extra-time goals; for a tie, enter both shootout scores separately.': 'التثبيت بيأهّل الفائز وبيقفل النتيجة. اكتب أهداف الوقت الأصلي والإضافي، وإذا تعادل اكتب نتيجة الترجيح لكل فريق.',
        'Lock entries and generate the seeded bracket? Teams can no longer withdraw; draft matches do not reserve the field.': 'تقفل التسجيل وتعمل جدول المباريات؟ الفرق ما عاد بتقدر تنسحب، والمباريات قبل الجدولة ما بتحجز الملعب.',
        'Cancel this unplayed fixture and release its reserved field time?': 'تلغي هالمباراة اللي ما انلعبت وتفضّي وقت الملعب المحجوز؟',
    };

    const PATTERNS = [
        // "Your team: Registered" on the tournament page.
        [/^Your team: (\w+)$/, (m, st) => `فريقك: ${arabic(st) || st}`],
        [/^Team saved\. Logo upload failed: (.+)$/, (m, e) => `انحفظ الفريق، بس رفع الشعار ما زبط: ${e}`],
        // "13:00–14:00" keeps its left-to-right order inside Arabic text and selects.
        [/^\d{1,2}:\d{2}–\d{1,2}:\d{2}$/, (m) => iso(m)],
        [/^Field reservation #(\d+)$/, (m, n) => `حجز ملعب #${n}`],
        [/^Open Game place #(\d+)$/, (m, n) => `مكان بمباراة مفتوحة #${n}`],
        [/^Tournament team entry #(\d+)$/, (m, n) => `اشتراك فريق ببطولة #${n}`],
        [/^(\d+) (fields?|teams?|tournaments?|challenges?|activities|activity|results?) found$/, (m, n, k) => `${count(n, NOUN[KIND[k]])}`],
        [/^Showing (\d+)–(\d+) of (\d+) (fields?|activities|activity|teams?|tournaments?|challenges?|results?)$/, (m, a, b, n, k) => `عرض ${a}–${b} من ${count(n, NOUN[KIND[k]])}`],
        [/^(\d+) (open games?|games?|challenges?|teams?|tournaments?|fields?)$/, (m, n, k) => count(n, NOUN[KIND[k]])],
        [/^Page (\d+)$/, (m, n) => `الصفحة ${n}`],
        // "Sat, 9 Jan 2027" (challenge cards) and "· Aqaba" (tournament card city).
        [new RegExp(`^${DOW}, (\\d{1,2}) ${MON} (\\d{4})$`), (m, d, n, mo, y) => `${DAY[d]}، ${n} ${MONTH[mo]} ${y}`],
        // Tournament and challenge details: "Match 3", "Winner of match 4", "Round of 16", "5 players", "60 min", "Reservation #12",
        // "Registration is for team captains with a 5v5 squad." and date ranges such as "9 Jan 2027, 13:00 – 9 Jan 2027, 23:00".
        [/^Match (\d+)$/, (m, n) => `المباراة ${n}`], [/^Winner of match (\d+)$/, (m, n) => `الفائز بالمباراة ${n}`], [/^Round of (\d+)$/, (m, n) => `دور الـ${n}`],
        [/^(\d+) players$/, (m, n) => `${n} لاعبين`], [/^(\d+) min$/, (m, n) => `${n} دقيقة`], [/^Reservation #(\d+)$/, (m, n) => `الحجز #${n}`],
        [/^Registration is for team captains with a (\S+) squad\.(?: (.+))?$/, (m, f, more) => `التسجيل لكباتن الفرق اللي عندهم تشكيلة ${f}.` + (more ? ' ' + (AR[more] || more) : '')],
        [new RegExp(`^(?=.*\\d{1,2} ${MON} \\d{4})[\\dA-Za-z:,\\s–-]+$`), (m) => { const t = dates(m).replace(/, /g, "، "); return /[A-Za-z]/.test(t) ? null : t; }],
        [/^(.+) vs Open spot$/, (m, host) => `${host} ضد مكان فاضي`],
        [/^· (.+)$/, (m, rest) => (CITY[rest] || AR[rest]) ? `· ${CITY[rest] || AR[rest]}` : null],
        [/^(\d+(?:\.\d+)?) JOD$/, (m, n) => `${n} دينار`],
        [/^(.+) · One player$/, (m, title) => `${title} · لاعب واحد`],
        [/^(\d+) spots? left$/, (m, n) => `تبقّى ${count(n, NOUN.spot)}`],
        [/^(\d+) \/ (\d+) players$/, (m, a, b) => `${a} / ${b} لاعبين`],
        [/^(\d+)\/(\d+) players$/, (m, a, b) => `${a}/${b} لاعبين`],
        [/^(\d+) of (\d+) players$/, (m, a, b) => `${a} من ${b} لاعبين`],
        [/^(\d+) of (\d+) player places filled$/, (m, a, b) => `${a} من ${b} أماكن محجوزة`],
        [/^(\d+) min$/, (m, n) => `${n} دقيقة`],
        [/^(\d+) or (\d+) minutes$/, (m, a, b) => `${a} أو ${b} دقيقة`],
        [/^(\d+) out of 5$/, (m, n) => `${n} من 5`],
        [/^(\d+)-hour sessions$/, (m, n) => n === '1' ? 'جلسات مدتها ساعة' : 'جلسات مدتها ساعتان'],
        [/^(\d+) available starts?$/, (m, n) => count(n, NOUN.start)],
        [/^(\d{1,2}:\d{2})–(\d{1,2}:\d{2}) Amman$/, (m, a, b) => `${a}–${b} بتوقيت عمّان`],
        [/^(\d+) minutes?$/, (m, n) => `${n} دقيقة`],
        [/^(\d+) minutes? \/ match$/, (m, n) => `${n} دقيقة للمباراة`],
        [/^([\d.]+) JOD \/ (player|team|hour)$/, (m, n, k) => `${n} دينار / ${{player: 'للاعب', team: 'للفريق', hour: 'للساعة'}[k]}`],
        [/^([\d.]+) JOD per player$/, (m, n) => `${n} دينار للاعب`],
        [/^pay online to confirm your place$/, () => 'ادفع إلكترونيًا لتأكيد مكانك'],
        [/^(\d+)\/(\d+) teams registered$/, (m, a, b) => `${a}/${b} فرق مسجلة`],
        [/^Registered Teams \((\d+\/\d+)\)$/, (m, x) => `الفرق المسجلة (${x})`],
        [/^Members \((\d+\/\d+)\)$/, (m, x) => `الأعضاء (${x})`],
        [/^(\d+) roster player\(s\)$/, (m, n) => `${count(n, NOUN.player)} بالقائمة`],
        [/^Registration: (.+)$/, (m, x) => `التسجيل: ${dates(x)}`],
        [/^· Organized by (.+)$/, (m, x) => `· بتنظيم ${x}`],
        [/^Organized by (.+)$/, (m, x) => `بتنظيم ${x}`],
        [/^\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}, \d{1,2}:\d{2}–[^·]+$/, m => dates(m).replace(/, /g, "، ")],
        [/^Explore venue: (.+)$/, (m, x) => `استكشف الملعب: ${x}`],
        [/^Explore (.+)$/, (m, x) => `استكشف ${x}`],
        [/^Captain: (.+)$/, (m, x) => `الكابتن: ${x}`],
        [/^(.+) versus (.+)$/, (m, a, b) => `${a} ضد ${b}`],
        [/^(Residential district|Town centre|University district|City centre|Sports city), (.+)$/, (m, a, c) =>
            `${{'Residential district': 'حي سكني', 'Town centre': 'وسط البلد', 'University district': 'منطقة الجامعة', 'City centre': 'وسط المدينة', 'Sports city': 'المدينة الرياضية'}[a]}، ${CITY[c] || c}`],
        [new RegExp(`^${DOW} (\\d{1,2}) ${MON}$`), (m, d, n, mo) => `${DAY[d]} ${n} ${MONTH[mo]}`],
        [new RegExp(`^${DOW} (\\d{1,2}:\\d{2})$`), (m, d, t) => `${DAY[d]} ${t}`],
        [new RegExp(`^${MON} (\\d{4})$`), (m, mo, y) => `${MONTH[mo]} ${y}`],
        [new RegExp(`^(\\d{1,2}) ${MON} (\\d{4}), (\\d{1,2}:\\d{2})$`), (m, d, mo, y, t) => `${d} ${MONTH[mo]} ${y}، ${t}`],
        [new RegExp(`^(\\d{1,2}) ${MON} (\\d{4})$`), (m, d, mo, y) => `${d} ${MONTH[mo]} ${y}`],
        [new RegExp(`^${DOW}, (\\d{4})$`), (m, d, y) => `${DAY[d]}، ${y}`],
        [new RegExp(`^${MON}$`), (m, mo) => MONTH[mo]]
    ];

    function dates(text) { return text.replace(new RegExp(`(\\d{1,2}) ${MON} (\\d{4})`, 'g'), (m, d, mo, y) => `${d} ${MONTH[mo]} ${y}`); }

    function arabic(text) {
        if (/ ·$/.test(text)) { const t = arabic(text.slice(0, -2)); return t ? t + ' ·' : null; }
        if (AR[text]) return AR[text];
        if (CITY[text]) return CITY[text];
        for (const [re, fn] of PATTERNS) { const m = text.match(re); if (m) return fn(...m); }
        // "13:00–23:00 Amman · 60 or 120 minutes · Prices per player": translate each part; keep parts that are names.
        const dot = text.endsWith('.') && !AR[text] ? '.' : '', core = dot ? text.slice(0, -1) : text;
        if (core.includes(' · ')) {
            const parts = core.split(' · '), out = parts.map(p => arabic(p.trim()) || p);
            if (out.some((p, i) => p !== parts[i])) return out.join(' · ') + dot;
        }
        if (dot && core !== text) { const t = arabic(core); if (t) return t + '.'; }
        return null;
    }

    // Names, data and parts other scripts translate are left alone.
    const SKIP = 'script, style, noscript, svg, bdi, code, [translate=no], [data-public-header], #kicks-site-footer, .ka-dock, .ka-panel, [data-ui-en], [data-shell-en], [data-demo-en], [contenteditable]';
    // Option text is handled with its value below, never by the text walk.
    const SKIP_TEXT = SKIP + ', textarea, option';
    let writing = false;
    function translateTree(scope, toArabic) {
        const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const p = n.parentElement;
            if (!p || p.closest(SKIP_TEXT)) continue;
            // A script may have rewritten this node since it was translated: its text is the new English.
            if (n.__kxEn != null && n.data !== n.__kxAr) { delete n.__kxEn; delete n.__kxAr; }
            if (!toArabic) { if (n.__kxEn != null) { n.data = n.__kxEn; delete n.__kxEn; delete n.__kxAr; } continue; }
            if (n.__kxEn != null) continue;
            const text = n.data.replace(/\s+/g, ' ').trim();
            if (!text || !/[A-Za-z]/.test(text)) continue;
            const t = arabic(text);
            if (!t) continue;
            const lead = n.data.match(/^\s*/)[0], trail = n.data.match(/\s*$/)[0];
            const rtl = getComputedStyle(p).direction === 'ltr' ? `⁧${t}⁩` : t;
            n.__kxEn = n.data; n.__kxAr = lead + rtl + trail; n.data = n.__kxAr;
        }
        scope.querySelectorAll?.('[placeholder], [aria-label], [title]').forEach(el => {
            if (el.closest(SKIP)) return;
            for (const attr of ['placeholder', 'aria-label', 'title']) {
                if (!el.hasAttribute(attr)) continue;
                const key = 'kxEn' + attr.replace(/-./, s => s[1].toUpperCase()).replace(/^./, s => s.toUpperCase());
                const saved = el.dataset[key], current = el.getAttribute(attr);
                if (saved != null && current !== el.__kxAttr?.[attr]) delete el.dataset[key];
                if (!toArabic) { if (el.dataset[key] != null) { el.setAttribute(attr, el.dataset[key]); delete el.dataset[key]; } continue; }
                if (el.dataset[key] != null) continue;
                const t = /[A-Za-z]/.test(current) ? arabic(current.trim()) : null;
                if (!t) continue;
                el.dataset[key] = current; (el.__kxAttr ||= {})[attr] = t; el.setAttribute(attr, t);
            }
        });
        scope.querySelectorAll?.('option').forEach(o => {
            if (o.closest(SKIP)) return;
            if (!toArabic) { if (o.dataset.kxEn != null) { o.text = o.dataset.kxEn; delete o.dataset.kxEn; } return; }
            if (o.dataset.kxEn != null && o.text === o.__kxAr) return;
            const en = o.text.trim(), t = /[A-Za-z]/.test(en) || /^\d{1,2}:\d{2}–\d{1,2}:\d{2}$/.test(en) ? arabic(en) : null;
            if (!t) return;
            // An option without a value submits its text: pin the English value first, so filters and forms send what they did before.
            if (!o.hasAttribute('value')) o.setAttribute('value', en);
            o.dataset.kxEn = en; o.__kxAr = t; o.text = t;
        });
    }

    // Page content can carry its own English and Arabic in data-shell-en / data-shell-ar (the header and footer have their own scripts).
    function shellText(arabicMode) {
        body.querySelectorAll('[data-shell-en]').forEach(node => {
            if (node.closest('[data-public-header], #kicks-site-footer')) return;
            const value = arabicMode ? node.dataset.shellAr : node.dataset.shellEn;
            if (value && node.textContent !== value) node.textContent = value;
        });
    }

    let queued = false;
    function run() {
        queued = false; writing = true;
        try { translateTree(body, ar()); shellText(ar()); } finally { observer.takeRecords(); writing = false; }
    }
    // A microtask runs before the next paint, so new English never flashes, and it still runs when the tab is in the background.
    const schedule = () => { if (!queued && !writing) { queued = true; queueMicrotask(run); } };
    const observer = new MutationObserver(schedule);
    const start = () => { run(); observer.observe(body, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title']}); };
    new MutationObserver(schedule).observe(root, {attributes: true, attributeFilter: ['lang']});
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
})();
