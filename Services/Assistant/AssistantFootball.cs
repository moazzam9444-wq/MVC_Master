using System.Text.RegularExpressions;

namespace KicksMvc.Services.Assistant;

// Short, reviewed answers to general football questions (laws of the game, positions, tactics, playing safely).
// Fixed text is used instead of the local model because the model gets football facts wrong.
// Results, rankings, players' news and transfers change over time, so those get an honest fixed reply instead.
public static class AssistantFootball
{
    const RegexOptions Opt = RegexOptions.CultureInvariant;

    // Words that tie a question to the site itself (bookings, the user's own team, joining games), so the planner handles it.
    static readonly Regex SiteWords = new(@"kicks|كيكس|ملعب|ملاعب|حجز|حجوز|احجز|\bbook|reserv|\bpitch|\bfields?\b|venue|سعر|اسعار|\bprice|\bcost|عندكم|بالموقع|\bwebsite|\bsite\b|account|حساب|تسجيل|دخول|cancel|الغاء|refund|استرداد|فريقي|\bmy team|حجزي|\bpay|دفع|ادفع|فيزا|visa|credit|بنك|\bjoin|انضم|open game|مباراه مفتوحه|تحدي|challenge|captain|كابتن|بدي العب|ابغى العب|بدنا نلعب|\bplay near", Opt);

    record Entry(string Pattern, string Ar, string En);

    // The first matching entry wins, so more specific subjects come before broader ones.
    static readonly Entry[] Entries =
    [
        new(@"offside|تسلل",
            "التسلل: يكون اللاعب في موقف تسلل إذا كان في نصف ملعب الخصم، وأقرب لخط المرمى من الكرة ومن ثاني آخر مدافع، لحظة ما يمررله زميله الكرة.\nالوقوف بموقف تسلل لحاله مش مخالفة؛ المخالفة بتنحسب لما يشارك اللاعب باللعب.\nوما في تسلل من رمية تماس أو ركلة مرمى أو ركلة ركنية، ولا إذا كان اللاعب بنصف ملعبه.",
            "Offside: a player is in an offside position if, when a teammate passes the ball to them, they are in the opponents' half and closer to the goal line than both the ball and the second-last defender.\nBeing in an offside position is not an offence by itself; it only counts when the player gets involved in play.\nThere is no offside from a throw-in, goal kick or corner, or when the player is in their own half."),
        new(@"\bvar\b|(?:^|\s)فار(?:\s|$)|حكم الفيديو|video assistant",
            "الـ VAR هو حكم الفيديو المساعد. بيراجع أربع حالات بس: الأهداف، وركلات الجزاء، والكروت الحمراء المباشرة، والخطأ بهوية اللاعب المعاقَب.\nبيتدخل لما يكون في خطأ واضح من الحكم أو حالة خطيرة فاتته، والقرار الأخير دايماً لحكم الساحة.",
            "VAR is the video assistant referee. It only reviews four kinds of decision: goals, penalties, direct red cards and mistaken identity.\nIt steps in for a clear and obvious error or a serious missed incident, and the final decision always stays with the on-field referee."),
        new(@"مده المباراه|مده الماتش|كم دقيقه المباراه|كم مده|how long (?:is|does) a (?:football )?(?:match|game)|match length|اشواط|شوطين|half ?time|extra time|وقت اضافي|ركلات الترجيح|ركلات ترجيح|penalty shootout|shootout",
            "المباراة الرسمية 90 دقيقة: شوطين، كل واحد 45 دقيقة، وبينهم استراحة 15 دقيقة، والحكم بيضيف الوقت الضايع بآخر كل شوط.\nبالأدوار الإقصائية، إذا خلصت بالتعادل في وقت إضافي 30 دقيقة (شوطين كل واحد 15)، وإذا ضل التعادل بتنحسم بركلات الترجيح.",
            "A full match lasts 90 minutes: two halves of 45 minutes with a 15-minute break, plus stoppage time added by the referee.\nIn knockout games a draw goes to 30 minutes of extra time (two halves of 15), and then to a penalty shootout if it is still level."),
        new(@"penalt|ركله جزاء|ضربه جزاء|ركلات جزاء|بلنتي|بلانتي",
            "ركلة الجزاء بتنحسب لما يرتكب المدافع مخالفة تستحق ركلة حرة مباشرة داخل منطقة الجزاء تبعته.\nبتنلعب من نقطة الجزاء على بُعد 11 متر من المرمى. الحارس لازم يكون على خط المرمى لحظة التسديد، وباقي اللاعبين برا المنطقة لحد ما تنلعب الكرة.",
            "A penalty kick is given when a defender commits a direct free kick offence inside their own penalty area.\nIt is taken from the penalty mark, 11 metres from goal. The goalkeeper must be on the goal line when the kick is taken, and all other players stay outside the area until the ball is kicked."),
        new(@"free kick|ركله حره|ركلات حره|فاول|\bfouls?\b",
            "الركلة الحرة نوعين:\n• مباشرة: بتقدر تسجل منها هدف مباشرة، وبتنحسب على مخالفات مثل العرقلة أو الدفع أو لمس الكرة باليد.\n• غير مباشرة: لازم تلمس الكرة لاعب ثاني قبل ما تدخل هدف، وبتنحسب مثلاً على اللعب الخطر أو إعاقة الحارس.\nلاعبين الفريق الثاني لازم يبعدوا 9.15 متر عن الكرة لحد ما تنلعب.",
            "There are two kinds of free kick:\n• Direct: a goal can be scored straight from it. It is given for offences such as tripping, pushing or handball.\n• Indirect: the ball must touch another player before a goal counts. It is given for things like dangerous play or impeding the goalkeeper.\nOpponents must stay 9.15 metres from the ball until it is kicked."),
        new(@"corner|ركنيه|كورنر",
            "الركلة الركنية بتنحسب لما تطلع الكرة كاملة من خط المرمى، وآخر من لمسها لاعب من الفريق المدافع، وما دخلت هدف.\nبتنلعب من قوس الزاوية الأقرب، وبتقدر تسجل منها هدف مباشرة، وما في تسلل منها.",
            "A corner kick is given when the whole ball crosses the goal line, was last touched by a defending player, and no goal is scored.\nIt is taken from the nearest corner arc, a goal can be scored directly from it, and there is no offside from a corner."),
        new(@"handball|hand ball|لمسه يد|لمسة يد|هاند بول|هاندبول",
            "لمسة اليد بتنحسب لما يلمس اللاعب الكرة بإيده أو ذراعه عن قصد، أو لما تكون إيده مفرودة بشكل بيكبّر حجم جسمه بشكل غير طبيعي.\nالحارس بس مسموحله يمسك الكرة بإيده، وداخل منطقة جزائه.",
            "Handball is given when a player deliberately touches the ball with the hand or arm, or when the arm makes the body unnaturally bigger.\nOnly the goalkeeper may handle the ball, and only inside their own penalty area."),
        new(@"yellow card|red card|كرت|كروت|بطاقه صفراء|بطاقه حمراء|انذار|طرد",
            "الكرت الأصفر إنذار على سلوك مثل اللعب المتهور، أو الاعتراض على الحكم، أو تأخير استئناف اللعب. كرتين أصفر بنفس المباراة بيساووا كرت أحمر.\nالكرت الأحمر طرد، ومن أسبابه اللعب العنيف، أو منع فرصة هدف محققة بشكل غير قانوني، أو الاعتداء. الفريق بيكمل المباراة بلاعب أقل.",
            "A yellow card is a caution for things like reckless play, dissent or delaying the restart. Two yellow cards in the same match make a red.\nA red card is a sending-off, for example for violent conduct, denying an obvious goal-scoring opportunity unlawfully, or serious foul play. The team then plays with one player fewer."),
        new(@"hat ?trick|هاتريك|هاترك",
            "الهاتريك هو لما يسجل لاعب واحد ثلاث أهداف بنفس المباراة.",
            "A hat-trick is when one player scores three goals in the same match."),
        new(@"خماسي|five a side|5 a side|futsal|فوتسال|فوتسل",
            "بكرة القدم الخماسية كل فريق فيه 4 لاعبين وحارس، والملعب أصغر، والتبديلات عادةً مفتوحة.\nكثير من الملاعب بتلعب بدون تسلل، بس القوانين الدقيقة بتختلف من ملعب لملعب، فاتفقوا عليها مع الفريق الثاني قبل ما تبلّشوا.",
            "In five-a-side football each team has four outfield players and a goalkeeper, the pitch is smaller and substitutions are usually rolling.\nMany pitches play without offside, but the exact rules vary from venue to venue, so agree them with the other team before kick-off."),
        new(@"formation|خطه لعب|خطط لعب|تشكيله|tactic|تكتيك|4 4 2|4 3 3|4 2 3 1|3 5 2",
            "الخطة بتنكتب بعدد اللاعبين من الدفاع للهجوم، بدون الحارس. من أشهرها:\n• 4-4-2: متوازنة وسهلة التطبيق.\n• 4-3-3: هجومية، وفيها جناحين ومهاجم صريح.\n• 4-2-3-1: بتحمي الدفاع بلاعبين وسط دفاعيين، وبتعطي حرية لصانع الألعاب.\nبالملاعب الصغيرة (5 ضد 5) الشائع حارس ووراه 2-2 أو 1-2-1.",
            "A formation counts the outfield players from defence to attack, leaving out the goalkeeper. Common ones:\n• 4-4-2: balanced and easy to apply.\n• 4-3-3: attacking, with two wingers and a central striker.\n• 4-2-3-1: two holding midfielders protect the defence and free up a playmaker.\nIn small-sided games (5v5), a goalkeeper with 2-2 or 1-2-1 in front is common."),
        new(@"goalkeeper|keeper|حارس|defender|مدافع|دفاع|midfielder|midfield|لاعب وسط|لاعب الوسط|خط الوسط|striker|forward|مهاجم|هجوم|winger|جناح|positions?\b|مراكز|مركز اللاعب",
            "مراكز اللاعبين باختصار:\n• حارس المرمى: بيحمي المرمى، والوحيد اللي بيمسك الكرة بإيده داخل منطقة جزائه.\n• المدافعين: قلب الدفاع بيوقف هجمات الخصم، والظهير بيدافع على الطرف وبيساند الهجوم.\n• لاعب الوسط الدفاعي: بيقطع الكرات قدّام الدفاع، وبيبدأ الهجمة بتمريرات قصيرة.\n• لاعب الوسط الهجومي: بيصنع الفرص وبيمرر للمهاجمين.\n• الأجنحة: بيلعبوا على الأطراف، وبيراوغوا وبيعكسوا الكرات.\n• المهاجم: مهمته الأساسية يسجل، وبيضغط على دفاع الخصم.",
            "Player positions in short:\n• Goalkeeper: protects the goal and is the only player who may handle the ball, inside their own penalty area.\n• Defenders: centre-backs stop the opponents' attacks; full-backs defend the flanks and support attacks.\n• Defensive midfielder: wins the ball in front of the defence and starts attacks with short passes.\n• Attacking midfielder: creates chances and feeds the forwards.\n• Wingers: play on the flanks, take players on and deliver crosses.\n• Striker: mainly scores goals and presses the opposing defence."),
        new(@"اصاب|injur|احماء|تسخين|warm ?up|stretch|اطاله|شد عضلي|cramp|لياقه|fitness|اتمرن|تمارين|training",
            "عشان تلعب بأمان وتتجنب الإصابات:\n• سخّن 10 لـ 15 دقيقة قبل المباراة بجري خفيف وحركات إطالة متحركة.\n• البس حذاء مناسب لأرضية الملعب، وواقي للساق.\n• اشرب مي قبل اللعب وخلاله.\n• إذا حسيت بألم وقّف وارتاح، وما تكمّل عليه.\n• بعد المباراة اعمل إطالة خفيفة.\nإذا الألم استمر أو في ورم، راجع طبيب.",
            "To play safely and avoid injuries:\n• Warm up for 10 to 15 minutes with light jogging and dynamic stretches.\n• Wear boots that suit the surface, and shin guards.\n• Drink water before and during the game.\n• If something hurts, stop and rest instead of playing through it.\n• Stretch gently after the match.\nIf the pain lasts or there is swelling, see a doctor."),
    ];


    // Well-known players, clubs and teams: lasting facts only, never current clubs, form or rankings.
    static readonly Entry[] People =
    [
        new(@"messi|ميسي",
            "ليونيل ميسي لاعب أرجنتيني، مواليد 24 حزيران 1987 بمدينة روساريو.\nتربّى بأكاديمية برشلونة ولعب معها لحد 2021، وصار الهداف التاريخي للنادي. فاز بالكرة الذهبية أكثر من أي لاعب بالتاريخ، وقاد الأرجنتين كقائد للفوز بكوبا أمريكا 2021 وكأس العالم 2022.",
            "Lionel Messi is an Argentine forward, born on 24 June 1987 in Rosario.\nHe came through Barcelona's academy and played there until 2021, becoming the club's all-time top scorer. He has won the Ballon d'Or more times than any other player, and captained Argentina to the 2021 Copa América and the 2022 World Cup."),
        new(@"ronaldo nazario|nazario|الظاهره|رونالدو البرازيلي|brazilian ronaldo|r9",
            "رونالدو نازاريو، الملقب بـ \"الظاهرة\"، مهاجم برازيلي مواليد 18 أيلول 1976.\nفاز مع البرازيل بكأس العالم 2002 وكان هدافها بـ 8 أهداف، منهم هدفين بالنهائي، وفاز بالكرة الذهبية سنة 1997 و2002. لعب لبرشلونة وإنتر وريال مدريد.",
            "Ronaldo Nazário, nicknamed \"O Fenômeno\", is a Brazilian striker born on 18 September 1976.\nHe won the 2002 World Cup as its top scorer with 8 goals, two of them in the final, and won the Ballon d'Or in 1997 and 2002. He played for Barcelona, Inter and Real Madrid."),
        new(@"ronaldo|رونالدو|كريستيانو|cristiano",
            "كريستيانو رونالدو لاعب برتغالي، مواليد 5 شباط 1985 بجزيرة ماديرا.\nلعب لسبورتينغ لشبونة ومانشستر يونايتد وريال مدريد، وصار الهداف التاريخي لريال مدريد، وبعدها يوفنتوس. فاز بالكرة الذهبية 5 مرات، وهو الهداف التاريخي للمنتخبات بكرة القدم للرجال، وقاد البرتغال لبطولة أوروبا 2016.",
            "Cristiano Ronaldo is a Portuguese forward, born on 5 February 1985 in Madeira.\nHe played for Sporting, Manchester United, Real Madrid (where he became the all-time top scorer) and Juventus. He has won the Ballon d'Or five times, is the all-time top scorer in men's international football, and led Portugal to the Euro 2016 title."),
        new(@"محمد صلاح|mo salah|mohamed salah|(?:^|\s)صلاح(?:\s|$)|\bsalah\b",
            "محمد صلاح لاعب مصري، مواليد 15 حزيران 1992.\nاشتهر مع ليفربول، وفاز معه بالدوري الإنجليزي ودوري أبطال أوروبا، وهو من أفضل اللاعبين بتاريخ مصر والعرب.",
            "Mohamed Salah is an Egyptian forward, born on 15 June 1992.\nHe is best known for Liverpool, with whom he won the Premier League and the Champions League, and is one of the greatest players in Egyptian and Arab football."),
        new(@"mbappe|mbappé|مبابي",
            "كيليان مبابي لاعب فرنسي، مواليد 20 كانون الأول 1998.\nفاز مع فرنسا بكأس العالم 2018، وسجل هاتريك بنهائي 2022. بلّش مع موناكو، ولعب سنين طويلة مع باريس سان جيرمان، وانتقل لريال مدريد سنة 2024.",
            "Kylian Mbappé is a French forward, born on 20 December 1998.\nHe won the 2018 World Cup with France and scored a hat-trick in the 2022 final. He broke through at Monaco, spent several years at Paris Saint-Germain and joined Real Madrid in 2024."),
        new(@"haaland|هالاند",
            "إرلينغ هالاند مهاجم نرويجي، مواليد 21 تموز 2000، ومعروف بقدرته الكبيرة على التسجيل.\nلعب لسالزبورغ وبوروسيا دورتموند، وبعدها مانشستر سيتي، وفاز معه بالثلاثية سنة 2023.",
            "Erling Haaland is a Norwegian striker, born on 21 July 2000, known for his remarkable goalscoring.\nHe played for Salzburg and Borussia Dortmund before Manchester City, with whom he won the treble in 2023."),
        new(@"neymar|نيمار",
            "نيمار لاعب برازيلي، مواليد 5 شباط 1992.\nلعب لسانتوس وبرشلونة، وفاز مع برشلونة بدوري أبطال أوروبا 2015، وبعدها باريس سان جيرمان. هو من أكثر الهدافين بتاريخ منتخب البرازيل.",
            "Neymar is a Brazilian forward, born on 5 February 1992.\nHe played for Santos and Barcelona, winning the 2015 Champions League there, and then Paris Saint-Germain. He is one of Brazil's all-time top scorers."),
        new(@"pele|pelé|بيليه|بيلي",
            "بيليه أسطورة برازيلية (1940–2022)، ولعب أغلب مسيرته مع نادي سانتوس.\nهو اللاعب الوحيد اللي فاز بكأس العالم 3 مرات: 1958 و1962 و1970.",
            "Pelé was a Brazilian legend (1940–2022) who spent most of his career at Santos.\nHe is the only player to win the World Cup three times: 1958, 1962 and 1970."),
        new(@"maradona|مارادونا",
            "دييغو مارادونا أسطورة أرجنتينية (1960–2020).\nقاد الأرجنتين للفوز بكأس العالم 1986، وسجل فيها ضد إنجلترا هدف \"يد الله\" و\"هدف القرن\". ومع نابولي فاز بالدوري الإيطالي مرتين.",
            "Diego Maradona was an Argentine legend (1960–2020).\nHe led Argentina to the 1986 World Cup, scoring both the \"Hand of God\" goal and the \"Goal of the Century\" against England. He won two Serie A titles with Napoli."),
        new(@"zidane|زيدان|زيزو",
            "زين الدين زيدان لاعب وسط فرنسي، مواليد 23 حزيران 1972.\nسجل هدفين بنهائي كأس العالم 1998 وفاز فيه مع فرنسا، وفاز ببطولة أوروبا 2000 والكرة الذهبية 1998. لعب ليوفنتوس وريال مدريد، وكمدرب فاز مع ريال مدريد بدوري أبطال أوروبا 3 مرات ورا بعض.",
            "Zinedine Zidane is a French midfielder born on 23 June 1972.\nHe scored twice in the 1998 World Cup final to win it with France, and also won Euro 2000 and the 1998 Ballon d'Or. He played for Juventus and Real Madrid, and as Real Madrid coach won three Champions Leagues in a row."),
        new(@"iniesta|انييستا|اينيستا",
            "أندريس إنييستا لاعب وسط إسباني، مواليد 11 أيار 1984، ومن أبرز خريجي أكاديمية برشلونة.\nسجل هدف الفوز بنهائي كأس العالم 2010 لإسبانيا، وفاز مع برشلونة بدوري أبطال أوروبا 4 مرات.",
            "Andrés Iniesta is a Spanish midfielder born on 11 May 1984 and one of the best products of Barcelona's academy.\nHe scored the winning goal in the 2010 World Cup final for Spain and won the Champions League four times with Barcelona."),
        new(@"modric|مودريتش|مودريش",
            "لوكا مودريتش لاعب وسط كرواتي، مواليد 9 أيلول 1985.\nقاد كرواتيا لنهائي كأس العالم 2018 وفاز بالكرة الذهبية بنفس السنة. لعب لتوتنهام، وقضى أكثر من 12 سنة مع ريال مدريد وفاز معه بدوري أبطال أوروبا عدة مرات.",
            "Luka Modrić is a Croatian midfielder born on 9 September 1985.\nHe led Croatia to the 2018 World Cup final and won the Ballon d'Or that year. He played for Tottenham and spent more than 12 years at Real Madrid, winning the Champions League several times."),
        new(@"benzema|بنزيما",
            "كريم بنزيما مهاجم فرنسي، مواليد 19 كانون الأول 1987.\nلعب لليون، وبعدها 14 سنة مع ريال مدريد فاز فيها بدوري أبطال أوروبا 5 مرات، وفاز بالكرة الذهبية سنة 2022.",
            "Karim Benzema is a French striker born on 19 December 1987.\nHe played for Lyon and then 14 years at Real Madrid, winning the Champions League five times, and won the 2022 Ballon d'Or."),
        new(@"lewandowski|ليفاندوفسكي|ليفاندوسكي",
            "روبرت ليفاندوفسكي مهاجم بولندي، مواليد 21 آب 1988، وهو الهداف التاريخي لمنتخب بولندا.\nلعب لدورتموند وبايرن ميونخ وبرشلونة، وسجل 41 هدف بموسم واحد بالدوري الألماني (2020–2021)، وهو رقم قياسي.",
            "Robert Lewandowski is a Polish striker born on 21 August 1988 and Poland's all-time top scorer.\nHe played for Dortmund, Bayern Munich and Barcelona, and set the Bundesliga record of 41 goals in a season (2020–21)."),
        new(@"de bruyne|دي بروين|دي بروين",
            "كيفن دي بروين لاعب وسط بلجيكي، مواليد 28 حزيران 1991، ومشهور بتمريراته وصناعته للأهداف.\nكان نجم مانشستر سيتي لعشر سنين من 2015، وفاز معه بالدوري الإنجليزي عدة مرات وبدوري أبطال أوروبا 2023.",
            "Kevin De Bruyne is a Belgian midfielder born on 28 June 1991, famous for his passing and chance creation.\nHe starred for Manchester City for ten years from 2015, winning several Premier League titles and the 2023 Champions League."),
        new(@"harry kane|(?:^|\s)kane(?:\s|$)|هاري كين",
            "هاري كين مهاجم إنجليزي، مواليد 28 تموز 1993.\nهو الهداف التاريخي لمنتخب إنجلترا ولنادي توتنهام، وانتقل لبايرن ميونخ سنة 2023.",
            "Harry Kane is an English striker born on 28 July 1993.\nHe is the all-time top scorer for England and for Tottenham, and joined Bayern Munich in 2023."),
        new(@"vinicius|فينيسيوس|فينيسيس",
            "فينيسيوس جونيور جناح برازيلي، مواليد 12 تموز 2000.\nانضم لريال مدريد صغير، وسجل بنهائي دوري أبطال أوروبا 2022 و2024، وفاز بجائزة أفضل لاعب من الفيفا سنة 2024.",
            "Vinícius Júnior is a Brazilian winger born on 12 July 2000.\nHe joined Real Madrid young, scored in the 2022 and 2024 Champions League finals, and won FIFA's The Best award in 2024."),
        new(@"bellingham|بيلينغهام|بلينجهام|بيلنغهام",
            "جود بيلينغهام لاعب وسط إنجليزي، مواليد 29 حزيران 2003.\nبلّش مع برمنغهام، وبعدها بوروسيا دورتموند، وانتقل لريال مدريد سنة 2023.",
            "Jude Bellingham is an English midfielder born on 29 June 2003.\nHe started at Birmingham, moved to Borussia Dortmund and joined Real Madrid in 2023."),
        new(@"yamal|يامال",
            "لامين يامال جناح إسباني، مواليد 13 تموز 2007، وطلع من أكاديمية برشلونة.\nفاز مع إسبانيا ببطولة أوروبا 2024، وصار أصغر لاعب يسجل بتاريخ البطولة.",
            "Lamine Yamal is a Spanish winger born on 13 July 2007, from Barcelona's academy.\nHe won Euro 2024 with Spain and became the youngest scorer in the tournament's history."),
        new(@"mahrez|محرز",
            "رياض محرز جناح جزائري، مواليد 21 شباط 1991.\nفاز مع ليستر سيتي بالدوري الإنجليزي سنة 2016 وكان أفضل لاعب فيه، وبعدها فاز بألقاب كثيرة مع مانشستر سيتي، وقاد الجزائر كقائد للفوز بكأس أمم أفريقيا 2019.",
            "Riyad Mahrez is an Algerian winger born on 21 February 1991.\nHe won the 2016 Premier League with Leicester City and was named the league's best player, then won many titles with Manchester City, and captained Algeria to the 2019 Africa Cup of Nations."),
        new(@"تعمري|taamari|tamari",
            "موسى التعمري جناح أردني، مواليد 10 حزيران 1997، ومن أبرز نجوم النشامى.\nاحترف بالدوري البلجيكي ثم الفرنسي، وكان من أهم لاعبي الأردن بمشوارهم لنهائي كأس آسيا 2023.",
            "Musa Al-Taamari is a Jordanian winger born on 10 June 1997 and one of Al-Nashama's biggest stars.\nHe has played in the Belgian and French leagues and was one of Jordan's key players on their run to the 2023 Asian Cup final."),
        new(@"real madrid|ريال مدريد|الريال",
            "ريال مدريد نادي إسباني تأسس سنة 1902، وملعبه سانتياغو برنابيو.\nهو أكثر نادي فاز بكأس أوروبا ودوري أبطال أوروبا بالتاريخ.",
            "Real Madrid is a Spanish club founded in 1902, playing at the Santiago Bernabéu.\nIt has won the European Cup and Champions League more times than any other club."),
        new(@"barcelona|برشلونه|البرسا|barca",
            "برشلونة نادي إسباني تأسس سنة 1899، وملعبه كامب نو، وشعاره \"أكثر من مجرد نادي\".\nمشهور بأكاديميته لا ماسيا، اللي طلع منها لاعبين مثل ميسي وتشافي وإنييستا.",
            "Barcelona is a Spanish club founded in 1899, playing at Camp Nou, with the motto \"More than a club\".\nIt is famous for its La Masia academy, which produced players such as Messi, Xavi and Iniesta."),
        new(@"النشامى|منتخب الاردن|المنتخب الاردني|jordan national team|jordan team",
            "النشامى هو لقب منتخب الأردن لكرة القدم.\nوصل لنهائي كأس آسيا 2023 (اللي انلعب بداية 2024)، وتأهل لكأس العالم 2026 لأول مرة بتاريخه.",
            "Al-Nashama is the nickname of Jordan's national football team.\nIt reached the final of the 2023 Asian Cup (played in early 2024) and qualified for the 2026 World Cup for the first time in its history."),
        new(@"(?:world cup|كاس العالم|مونديال).*2022|2022.*(?:world cup|كاس العالم|مونديال)",
            "كأس العالم 2022 انلعب بقطر، وفازت فيه الأرجنتين بعد ما تعادلت مع فرنسا 3-3 بالنهائي، وحسمته بركلات الترجيح.",
            "The 2022 World Cup was held in Qatar. Argentina won it, beating France on penalties after a 3-3 draw in the final."),
    ];

    // Results, rankings, news and transfers change over time; there is no reliable source for them here.
    static readonly Regex Current = new(@"who won|winner|won the|فاز|ربح|بطل |\bchampions? of|best player|greatest|افضل لاعب|احسن لاعب|اقوى فريق|best team|الهداف|top scorer|final score|نتيجه|نتائج|ترتيب|standings|league table|transfer|انتقال|صفقه|ranking|تصنيف|world cup|كاس العالم|مونديال|premier league|الدوري الانجليزي|الدوري الاسباني|la liga|serie a|bundesliga|champions league|دوري الابطال|euro 20|كاس اوروبا|copa america|كاس اسيا|asian cup|\bfifa|فيفا|\buefa|ballon d ?or|الكره الذهبيه|messi|ميسي|ronaldo|رونالدو|neymar|نيمار|salah|صلاح|mbappe|مبابي|haaland|هالاند|real madrid|ريال مدريد|barcelona|برشلونه|manchester|مانشستر|liverpool|ليفربول|arsenal|ارسنال|bayern|بايرن|النشامى|المنتخب|national team", Opt);

    // A reply for a general football question, or null when the message is not one (or concerns the site itself).
    public static string? Answer(string message)
    {
        var q = AssistantSmallTalk.Normalize(message);
        if (q.Length == 0 || SiteWords.IsMatch(q)) return null;
        var ar = Regex.IsMatch(message, @"[؀-ۿ]");
        var entry = Entries.FirstOrDefault(e => Regex.IsMatch(q, e.Pattern, Opt));
        if (entry != null)
            return (ar ? entry.Ar : entry.En) + "\n" + (ar ? "وإذا حابب تطبّق هالحكي، بقدر ألاقيلك ملعب أو مباراة مفتوحة على KICKS." : "If you'd like to put it into practice, I can find you a pitch or an open game on KICKS.");
        // Asking who is better, or about current form, stays with the honest reply below.
        var person = Regex.IsMatch(q, @"best|better|افضل|احسن|اقوى|ranking|ترتيب|transfer|انتقال|اليوم|today|هذا الموسم|this season") ? null : People.FirstOrDefault(e => Regex.IsMatch(q, e.Pattern, Opt));
        if (person != null)
            return (ar ? person.Ar : person.En) + "\n" + (ar ? "ما بتابع آخر الأخبار والانتقالات، فممكن يكون في تحديثات ما عندي." : "I don't follow the latest news or transfers, so there may be updates I don't have.");
        if (Current.IsMatch(q))
            return ar
                ? "ما بتابع نتائج المباريات وترتيب الدوريات وأخبار اللاعبين والانتقالات، فما بقدر أعطيك معلومة دقيقة عنها.\nبقدر أشرحلك قوانين اللعبة ومراكز اللاعبين وخطط اللعب، أو أساعدك تلاقي ملعب أو مباراة على KICKS."
                : "I don't follow match results, league tables, player news or transfers, so I can't give you a reliable answer on that.\nI can explain the laws of the game, player positions and formations, or help you find a pitch or a game on KICKS.";
        return null;
    }
}
