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
        if (Current.IsMatch(q))
            return ar
                ? "ما بتابع نتائج المباريات وترتيب الدوريات وأخبار اللاعبين والانتقالات، فما بقدر أعطيك معلومة دقيقة عنها.\nبقدر أشرحلك قوانين اللعبة ومراكز اللاعبين وخطط اللعب، أو أساعدك تلاقي ملعب أو مباراة على KICKS."
                : "I don't follow match results, league tables, player news or transfers, so I can't give you a reliable answer on that.\nI can explain the laws of the game, player positions and formations, or help you find a pitch or a game on KICKS.";
        return null;
    }
}
