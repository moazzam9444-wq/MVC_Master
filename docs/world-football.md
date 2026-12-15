# KICKS — كرة العالم / World football

## تفعيل الصفحة

1. افتح [التسجيل على football-data.org](https://www.football-data.org/client/register)، اكتب اسمك وإيميلك واختار Free. التسجيل مجاني بدون بطاقة أو دفع.
2. أكّد الإيميل. بتلاقي المفتاح `X-Auth-Token` بالإيميل أو تحت **My account** بعد تسجيل الدخول.
3. افتح PowerShell داخل مجلد المشروع. بدّل `<key>` بالمفتاح وخلي علامات الاقتباس. الأمر الأخير للتأكد وبيعرض كل الأسرار، شغّله بخصوصية.

```powershell
Set-Location C:\Users\USER\Desktop\KicksMvc
dotnet user-secrets set "FootballData:ApiKey" "<key>"
dotnet user-secrets list
```

خلي المفتاح عندك. لا تحطه في appsettings.json أو الكود أو Git أو صور الشاشة أو المحادثات. إذا انكشف، اطلب مفتاح جديد من الموقع وكرّر الحفظ.

### تشغيل الموقع

شغّل [الـPlayground](http://localhost:5630/Pages/World/world.html) على قاعدة Kicks الأصلية. كلمة سر الحسابات التجريبية `Kicks123`. صفحة كرة العالم متاحة بدون تسجيل دخول.

```powershell
.\tests\Playground\Start-Playground.ps1
```

لتشغيل [الديمو](http://localhost:5621/Pages/World/world.html) استخدم هالأوامر.

```powershell
.\tests\PresentationPrep\Start-Presentation.ps1 -Stop
.\tests\PresentationPrep\Start-Presentation.ps1
```

بعد تغيير المفتاح أعِد تشغيل الموقع بنفس الأوامر. إذا ظهرت «كرة العالم مش متصلة لسه» تأكد إن المفتاح انحفظ صح وأعد حفظه. إذا تعذّر تحميل البيانات، استنى دقيقة وجرّب مرة ثانية. ممكن الخدمة متوقفة مؤقتًا أو وصلت لحد الخطة المجانية، 10 طلبات بالدقيقة. النتائج ممكن تتأخر والأوقات بتوقيت عمّان.

## English setup

1. [Register at football-data.org](https://www.football-data.org/client/register) with your name and email. Choose Free. No card or payment is required.
2. Confirm your email. Look for the X-Auth-Token in your email or under **My account** after login.
3. In PowerShell, run the first command block above from the project directory. Replace `<key>` and keep the quotes. The list command displays all secrets. Run it privately. Keep keys out of appsettings.json, source, Git, screenshots and chats. If exposed, request a replacement and save it again.

Run the Playground command above for the [original Kicks database](http://localhost:5630/Pages/World/world.html) with test password `Kicks123`. For the [demo site](http://localhost:5621/Pages/World/world.html), run both PresentationPrep commands. Repeat the corresponding commands after changing the key. Both scripts use Development and the project's existing UserSecretsId.

If the page says it isn't connected, check the key and save it again. For a loading error, wait a minute and retry. The service may be unavailable or throttled. The [free plan](https://www.football-data.org/pricing) allows 10 requests per minute and delays scores. KICKS limits each running instance to eight requests per rolling minute. Times are shown in Amman time. Standings zones are indicative and can change by season.
