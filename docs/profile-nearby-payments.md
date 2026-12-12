# Profile, avatar and exact venue location

Financial note: the zero-commission description below records this earlier checkpoint. It is superseded by [the approved booking commission implementation](booking-commission.md); Stripe remains TEST-only.

Before: `refs/checkpoints/profile-nearby-before` / `ac0b3ec034bd980497f764347836ebd16257d91c`. Final: `refs/checkpoints/profile-nearby-final`. No push/deploy.

## Delivered

- Locally generated Navy/Lime name monograms replace the generic person placeholder and failed photos in public account menus, dashboard header/sidebar, profile and editor. Arabic/English names, escaped input, initials fallback and existing uploaded photos supported. No avatar record is silently rewritten.
- The existing owner profile editor now serves player, owner and admin. Shared `/api/account/profile` GET/POST uses the same existing Identity update implementation. The legacy `/api/owner/profile` remains owner-only. Cookie selects the actor; input cannot change ID, email, role, approval or passwords. CSRF, active-account checks, concurrency protection, phone/name validation and validated JPG/PNG/WebP uploads <=200 KB retained. No schema changes. Editable: name, phone, city, address, profile photo/removal. Existing sign-in/account security workflows are unchanged.
- Field editor/detail maps now reuse the footer's local MapLibre runtime and OpenFreeMap style provider. Footer implementation unchanged. Explicit map click, draggable marker, keyboard marker movement or numeric inputs select exact coordinates. Coordinates are submitted through existing `Latitude`, `Longitude`, `LocationSelected` fields and saved by existing field validation. No initial Jordan/city map center is automatically recorded as a venue. Resize, close/abort cleanup, lazy loading, attribution, WebGL/tile-error and manual-entry fallback supported.
- Existing field details Google Maps link uses exact saved coordinates when available, otherwise retains explicitly labeled area search.
- Near Me retains the server's exact-coordinate/Haversine search, 15 km radius and closest-first order. Existing catalogue filters remain applied. All result pages are loaded before proximity filtering/paging; pagination now stops safely on repeated/non-progressing results. Sort is disabled while proximity is active and restored when cleared. Unknown/estimated venue locations are excluded, never treated as exact pins. Distances are straight-line, not driving routes. Device coordinates are requested only on explicit user action.

## Verification

- Application build succeeded with zero warnings/errors.
- Separate SQL `Kicks_BookingTest_20261204_c39f2026`: 42 new all-role profile checks passed (real persistence/upload/removal, CSRF, validation, stale concurrency, tampered identity/roles/email ignored); 37 existing owner-profile checks passed; 86 existing dashboard regression checks passed. Existing SQL-only discovery suite passed including exclusion of missing/out-of-radius coordinates, games inheriting venue position and Haversine reference distance. Fixtures cleaned up/rolled back. No real gateway transactions executed.
- Node: 36 tests passed including branded avatar safety, six actual nearby-adapter state tests (>100 ranking records, beyond-first-page closest results, filters/page two, reset/badges, permission denial and stalled pages), plus existing theme/sidebar regressions.
- Native Chrome visual review on the current owner's account: profile/fallback avatar, opening self-editor, Light/LTR and Dark/RTL presentation, MapLibre tiles and attribution, clicking a map point populating coordinate inputs and the save-required notice. Both dialogs cancelled without saving. Original English/light preferences restored. Existing admin access restriction correctly blocked this owner account.
- Remaining browser checks: real device geolocation/permission response and physical accuracy; mobile/tablet rendering; player/admin-specific rendered screenshots; map drag/keyboard interactions; browser console and network tracing. API/state tests do not substitute for those checks.
- Running manual-testing database remains `Kicks_BookingTest_20261205_d50f2026`; no reset/reseed. Existing demo account/profile/venue records were not edited during visual checks. Host restarted for review at http://localhost:5621.

## الدفع والربح — التنفيذ الحالي

**حاليًا لا يتحرك أي مال حقيقي.** Stripe يعمل حصريًا بمفاتيح TEST ويتحقق من أن العملية غير Live. تُنشأ عملية اختبار حقيقية لدى Stripe داخل حساب المشروع المرتبط بالمفاتيح؛ CliQ محاكاة محلية في قاعدة البيانات، بلا تحويل بنكي أو ربط مصرفي. [توثيق Stripe للاختبار](https://docs.stripe.com/testing).

الدفع الموجود للحجز، المقعد المدفوع في لعبة، تسجيل البطولة المدفوع أو حجز ملعب مرتبط بتحدٍّ يستخدم سجل الدفع الحالي. السعر والأهلية يحددهما السيرفر. يُحجز المكان مؤقتًا لمدة 30 دقيقة وفق المهلة الحالية، ثم يُفتح مزود الدفع المختار. Stripe يُثبت النجاح عبر webhook وتحقق المبلغ والعملة والمراجع وحالة Stripe؛ الرجوع لصفحة النجاح وحده لا يؤكد الحجز. CliQ يُثبت نتيجة محاكاة محلية موسومة بوضوح. الفشل/الإلغاء/الانتهاء يعالجها المنطق الحالي. الإلغاء بعد دفع ناجح قد يتطلب مراجعة مالية؛ لا يوجد رد أموال تلقائي.

المبالغ الأصلية تحفظ بالدينار. Stripe الحالي يحوّل مبلغ الاختبار إلى USD بسعر التحويل المضبوط في إعدادات السيرفر، دون تغيير السعر الأصلي. لم تُكشف مفاتيح أو قيم إعدادات حساسة.

**لا يوجد توزيع أموال أو تحويل تلقائي لصاحب الملعب.** في `BookingService` العمولة الفعلية صفر و`OwnerNet = Price`؛ هذا قيد محاسبي في سجل الحجز، وليس إثبات تحويل بنكي. لا يوجد Stripe Connect/destination transfer أو payouts لأصحاب الملاعب في التنفيذ الحالي. إحصاءات التحصيل التجريبي ليست صافي ربح أو رصيدًا قابلًا للسحب.

للربح لاحقًا يمكن اختيار عمولة واضحة على الحجز، أو اشتراك لصاحب الملعب، أو ظهور مميز معلن. مثال حسابي **مقترح فقط**: حجز 20 د.أ وعمولة 10% يعطي 2 د.أ للمنصة و18 د.أ للمالك قبل رسوم الدفع والتشغيل. النسبة لم تعتمد ولم تطبق. توزيع أموال آلي يحتاج تكامل تسويات مثل [Stripe Connect](https://docs.stripe.com/connect/destination-charges) أو حل مناسب متاح، وحسابات مستفيدين وقواعد دفع/استرداد معتمدة. لم تُفعّل معاملات حقيقية أو عمولات أو اشتراكات جديدة.
