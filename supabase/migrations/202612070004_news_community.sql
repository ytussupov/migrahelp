-- News about law/rule changes for migrants (editorial, service-role writes only) and a community Q&A by
-- country/city (questions, answers, upvotes, reports) with RLS, per-user daily rate limits and auto-hiding of
-- reported content.

-- ---------------------------------------------------------------------------------------------------------
-- 1. Law updates
-- ---------------------------------------------------------------------------------------------------------

create table if not exists public.law_updates (
  id text primary key check (id ~ '^[a-z0-9-]{3,80}$'),
  country text not null check (country in ('kz', 'us', 'gb', 'fr', 'tr', 'ae')),
  title jsonb not null check (jsonb_typeof(title) = 'object' and title ? 'ru'),
  summary jsonb not null check (jsonb_typeof(summary) = 'object' and summary ? 'ru'),
  source_url text not null check (source_url ~ '^https://'),
  effective_date date,
  published_at timestamptz not null default now(),
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists law_updates_published_idx on public.law_updates (published_at desc) where published;
create index if not exists law_updates_country_idx on public.law_updates (country, published_at desc) where published;

alter table public.law_updates enable row level security;

drop policy if exists "law_updates public read" on public.law_updates;
create policy "law_updates public read" on public.law_updates
  for select to anon, authenticated using (published);

revoke all on public.law_updates from anon, authenticated;
grant select on public.law_updates to anon, authenticated;

-- Seed: verified changes (sources checked 2026-12-07). Upsert keeps the seed idempotent.
insert into public.law_updates (id, country, title, summary, source_url, effective_date, published_at) values
(
  'kz-qazeta-eta-pilot', 'kz',
  jsonb_build_object(
    'ru', 'Казахстан запустил электронное разрешение на въезд QazETA (пилот)',
    'en', 'Kazakhstan launches QazETA electronic travel authorisation (pilot)',
    'kk', 'Қазақстан QazETA электрондық кіруге рұқсатын іске қосты (пилот)',
    'tr', 'Kazakistan QazETA elektronik giriş iznini başlattı (pilot)',
    'zh', '哈萨克斯坦推出 QazETA 电子入境许可（试点）',
    'hi', 'कज़ाख़स्तान ने QazETA इलेक्ट्रॉनिक प्रवेश अनुमति शुरू की (पायलट)'),
  jsonb_build_object(
    'ru', 'Для граждан безвизовых стран в пилотном режиме доступно электронное разрешение на въезд (ETA) через мобильное приложение QazETA. Заявку рекомендуется подавать не позднее чем за 72 часа до поездки; разрешение действует 180 дней и не гарантирует въезд — решение принимает пограничный контроль. На этапе пилота оформление носит рекомендательный характер, обязательность будет вводиться поэтапно.',
    'en', 'Citizens of visa-exempt countries can now obtain an electronic travel authorisation (ETA) through the QazETA mobile app in pilot mode. Apply at least 72 hours before travel; the authorisation is valid for 180 days and does not guarantee entry — border control makes the final decision. During the pilot it is advisory; it will become mandatory in stages.',
    'kk', 'Визасыз елдердің азаматтары үшін QazETA мобильді қосымшасы арқылы электрондық кіруге рұқсат (ETA) пилоттық режимде қолжетімді. Өтінімді сапарға дейін кемінде 72 сағат бұрын берген жөн; рұқсат 180 күн жарамды және елге кіруге кепілдік бермейді — түпкілікті шешімді шекаралық бақылау қабылдайды. Пилоттық кезеңде рұқсат алу ұсынымдық сипатта, міндетті талап кезең-кезеңімен енгізіледі.',
    'tr', 'Vizesiz ülke vatandaşları, QazETA mobil uygulaması üzerinden pilot uygulama kapsamında elektronik giriş izni (ETA) alabiliyor. Başvurunun seyahatten en az 72 saat önce yapılması gerekiyor; izin 180 gün geçerli ve girişi garanti etmiyor — son kararı sınır kontrolü veriyor. Pilot dönemde izin tavsiye niteliğinde, zorunluluk aşamalı olarak getirilecek.',
    'zh', '免签国家公民现可通过 QazETA 手机应用以试点方式申请电子入境许可（ETA）。应至少在出行前 72 小时提交申请；许可有效期 180 天，但不保证入境，最终由边检决定。试点期间申请为建议性质，强制要求将分阶段实施。',
    'hi', 'वीज़ा-मुक्त देशों के नागरिक अब पायलट मोड में QazETA मोबाइल ऐप से इलेक्ट्रॉनिक प्रवेश अनुमति (ETA) ले सकते हैं। यात्रा से कम से कम 72 घंटे पहले आवेदन करें; अनुमति 180 दिन वैध है और प्रवेश की गारंटी नहीं देती — अंतिम निर्णय सीमा नियंत्रण लेता है। पायलट के दौरान यह सलाहकारी है; अनिवार्यता चरणबद्ध रूप से लागू होगी।'),
  'https://www.gov.kz/memleket/entities/mfa-minsk/documents/details/957662?lang=ru', null, '2026-01-22T12:00:00Z'
),
(
  'us-civics-test-2025', 'us',
  jsonb_build_object(
    'ru', 'США: новый тест по гражданским знаниям для натурализации (2025)',
    'en', 'US: new naturalization civics test (2025)',
    'kk', 'АҚШ: натурализацияға арналған жаңа азаматтық тест (2025)',
    'tr', 'ABD: Yeni vatandaşlık bilgisi (civics) testi (2025)',
    'zh', '美国：2025 年新版入籍公民测试',
    'hi', 'अमेरिका: नागरिकता के लिए नया सिविक्स टेस्ट (2025)'),
  jsonb_build_object(
    'ru', 'Для заявлений N-400, поступивших в USCIS 20 октября 2025 года или позже, применяется тест 2025 года: офицер задаёт до 20 вопросов из списка 128, для сдачи нужно правильно ответить минимум на 12. Подавшие заявление раньше сдают тест 2008 года (до 10 вопросов из 100, нужно 6 правильных ответов).',
    'en', 'N-400 applications received by USCIS on or after 20 October 2025 use the 2025 civics test: the officer asks up to 20 questions from a list of 128, and you must answer at least 12 correctly. Applicants who filed earlier take the 2008 test (up to 10 of 100 questions, 6 correct to pass).',
    'kk', 'USCIS-ке 2025 жылғы 20 қазанда немесе одан кейін түскен N-400 өтініштеріне 2025 жылғы тест қолданылады: офицер 128 сұрақ тізімінен 20-ға дейін сұрақ қояды, тапсыру үшін кемінде 12-сіне дұрыс жауап беру керек. Ертерек өтініш бергендер 2008 жылғы тестті тапсырады (100 сұрақтың 10-ына дейін, 6 дұрыс жауап).',
    'tr', 'USCIS''e 20 Ekim 2025 veya sonrasında ulaşan N-400 başvurularında 2025 testi uygulanıyor: memur 128 soruluk listeden en fazla 20 soru soruyor, geçmek için en az 12 doğru cevap gerekiyor. Daha önce başvuranlar 2008 testine giriyor (100 sorudan en fazla 10, 6 doğru).',
    'zh', 'USCIS 于 2025 年 10 月 20 日及之后收到的 N-400 申请适用 2025 年版公民测试：移民官从 128 道题中最多提问 20 道，至少答对 12 道才算通过。此前递交申请者仍参加 2008 年版测试（100 道题中最多问 10 道，答对 6 道通过）。',
    'hi', '20 अक्टूबर 2025 या उसके बाद USCIS को मिले N-400 आवेदनों पर 2025 का सिविक्स टेस्ट लागू है: अधिकारी 128 प्रश्नों की सूची से अधिकतम 20 प्रश्न पूछते हैं और पास होने के लिए कम से कम 12 सही उत्तर ज़रूरी हैं। पहले आवेदन करने वाले 2008 का टेस्ट देते हैं (100 में से अधिकतम 10 प्रश्न, 6 सही)।'),
  'https://www.uscis.gov/citizenship/testupdates', '2025-10-20', '2025-09-18T12:00:00Z'
),
(
  'us-alien-registration-2025', 'us',
  jsonb_build_object(
    'ru', 'США: обязательная регистрация иностранцев (форма G-325R)',
    'en', 'US: mandatory alien registration (Form G-325R)',
    'kk', 'АҚШ: шетелдіктерді міндетті тіркеу (G-325R нысаны)',
    'tr', 'ABD: Yabancılar için zorunlu kayıt (G-325R formu)',
    'zh', '美国：外国人强制登记（G-325R 表）',
    'hi', 'अमेरिका: विदेशियों का अनिवार्य पंजीकरण (फ़ॉर्म G-325R)'),
  jsonb_build_object(
    'ru', 'С 11 апреля 2025 года DHS требует исполнять обязанность регистрации: иностранцы от 14 лет, которые находятся в США 30 дней и дольше и не были зарегистрированы иначе (например, при получении визы, через I-94 или I-485), должны подать форму G-325R онлайн в аккаунте USCIS. За детей до 14 лет регистрацию подают родители; при достижении 14 лет нужно перерегистрироваться в течение 30 дней. Правила оспариваются в суде — проверяйте актуальный статус на uscis.gov.',
    'en', 'Since 11 April 2025 DHS has enforced the registration requirement: non-citizens aged 14 or older who stay in the US for 30 days or more and are not already registered (e.g. via visa issuance, I-94 or I-485) must file Form G-325R online through a USCIS account. Parents register children under 14; on turning 14 a child must re-register within 30 days. The rules are being litigated — check the current status on uscis.gov.',
    'kk', '2025 жылғы 11 сәуірден бастап DHS тіркелу міндетін талап етеді: АҚШ-та 30 күн және одан көп болатын, басқа жолмен тіркелмеген (мысалы, виза алғанда, I-94 немесе I-485 арқылы) 14 жастан асқан шетелдіктер USCIS аккаунтында G-325R нысанын онлайн толтыруы тиіс. 14 жасқа дейінгі балаларды ата-аналары тіркейді; 14 жасқа толғанда 30 күн ішінде қайта тіркелу қажет. Ережелер сотта дауланып жатыр — өзекті мәртебені uscis.gov сайтынан тексеріңіз.',
    'tr', 'DHS, 11 Nisan 2025''ten itibaren kayıt yükümlülüğünü uyguluyor: ABD''de 30 gün veya daha uzun kalan, başka yolla (ör. vize, I-94 veya I-485) kaydı yapılmamış 14 yaş ve üzeri yabancılar G-325R formunu USCIS hesabı üzerinden çevrim içi doldurmalı. 14 yaş altındaki çocukları ebeveynleri kaydeder; 14 yaşına giren çocuk 30 gün içinde yeniden kayıt olmalı. Kurallar yargıya taşındı — güncel durumu uscis.gov''dan kontrol edin.',
    'zh', '自 2025 年 4 月 11 日起，DHS 执行外国人登记义务：在美国停留 30 天及以上、且未通过其他方式（如签证签发、I-94 或 I-485）登记的 14 岁及以上非公民，须通过 USCIS 账户在线提交 G-325R 表。14 岁以下儿童由父母登记；年满 14 岁后须在 30 天内重新登记。相关规定正处于诉讼中，请在 uscis.gov 查看最新状态。',
    'hi', '11 अप्रैल 2025 से DHS पंजीकरण की बाध्यता लागू कर रहा है: 14 वर्ष या उससे अधिक आयु के वे गैर-नागरिक जो अमेरिका में 30 दिन या अधिक रहते हैं और पहले से (जैसे वीज़ा, I-94 या I-485 के ज़रिए) पंजीकृत नहीं हैं, उन्हें USCIS खाते से फ़ॉर्म G-325R ऑनलाइन भरना होगा। 14 वर्ष से छोटे बच्चों का पंजीकरण माता-पिता करते हैं; 14 वर्ष होने पर 30 दिनों के भीतर दोबारा पंजीकरण करना होता है। नियमों पर मुक़दमा चल रहा है — ताज़ा स्थिति uscis.gov पर देखें।'),
  'https://www.uscis.gov/alienregistration', '2025-04-11', '2025-04-11T12:00:00Z'
),
(
  'gb-skilled-worker-rqf6-2025', 'gb',
  jsonb_build_object(
    'ru', 'Великобритания: Skilled Worker — только должности уровня RQF 6 и выше',
    'en', 'UK: Skilled Worker visas limited to RQF 6+ jobs',
    'kk', 'Ұлыбритания: Skilled Worker — тек RQF 6 және одан жоғары лауазымдар',
    'tr', 'Birleşik Krallık: Skilled Worker vizesi yalnızca RQF 6 ve üzeri işler için',
    'zh', '英国：技术工人签证仅限 RQF 6 级及以上职位',
    'hi', 'ब्रिटेन: Skilled Worker वीज़ा अब केवल RQF 6+ नौकरियों के लिए'),
  jsonb_build_object(
    'ru', 'С 22 июля 2025 года (Statement of Changes HC 997) минимальный уровень квалификации для новых виз Skilled Worker повышен с RQF 3 до RQF 6 (уровень бакалавра), общий порог зарплаты вырос до £41 700. Должности уровней 3–5 доступны только по временному списку дефицитных профессий, набор новых работников по уходу из-за рубежа закрыт. Тех, кого спонсировали до 22 июля 2025 года, защищают переходные правила.',
    'en', 'From 22 July 2025 (Statement of Changes HC 997) the minimum skill level for new Skilled Worker visas rose from RQF 3 to RQF 6 (degree level) and the general salary threshold to £41,700. Roles at levels 3–5 are eligible only via the Temporary Shortage List, and overseas recruitment of care workers has closed. Transitional rules protect workers sponsored before 22 July 2025.',
    'kk', '2025 жылғы 22 шілдеден бастап (Statement of Changes HC 997) жаңа Skilled Worker визаларына қойылатын ең төменгі біліктілік деңгейі RQF 3-тен RQF 6-ға (бакалавр деңгейі) көтерілді, жалақының жалпы шегі £41 700-ге дейін өсті. 3–5 деңгейлі лауазымдар тек уақытша тапшы мамандықтар тізімі бойынша қолжетімді, шетелден күтім жұмыскерлерін жалдау жабылды. 2025 жылғы 22 шілдеге дейін демеушілік алғандарды өтпелі ережелер қорғайды.',
    'tr', '22 Temmuz 2025''ten itibaren (Statement of Changes HC 997) yeni Skilled Worker vizeleri için asgari beceri seviyesi RQF 3''ten RQF 6''ya (lisans düzeyi), genel maaş eşiği ise 41.700 £''a yükseltildi. 3–5. seviye pozisyonlar yalnızca Geçici Eksik Meslekler Listesi kapsamında uygun; yurt dışından bakım çalışanı alımı kapatıldı. 22 Temmuz 2025''ten önce sponsorluk alanlar geçiş kurallarıyla korunuyor.',
    'zh', '自 2025 年 7 月 22 日起（移民规则变更声明 HC 997），新申请技术工人（Skilled Worker）签证的最低技能等级由 RQF 3 提高到 RQF 6（本科水平），一般薪资门槛升至 41,700 英镑。3–5 级职位仅可通过临时短缺职业清单申请，海外招聘护理人员的渠道已关闭。2025 年 7 月 22 日前已获担保者受过渡规则保护。',
    'hi', '22 जुलाई 2025 से (Statement of Changes HC 997) नए Skilled Worker वीज़ा के लिए न्यूनतम कौशल स्तर RQF 3 से बढ़ाकर RQF 6 (डिग्री स्तर) और सामान्य वेतन सीमा £41,700 कर दी गई। स्तर 3–5 की नौकरियाँ केवल अस्थायी कमी सूची (Temporary Shortage List) के तहत पात्र हैं, और विदेश से केयर वर्कर्स की भर्ती बंद कर दी गई है। 22 जुलाई 2025 से पहले प्रायोजित कर्मचारियों पर संक्रमणकालीन नियम लागू होते हैं।'),
  'https://www.gov.uk/government/publications/statement-of-changes-to-the-immigration-rules-hc-997-1-july-2025', '2025-07-22', '2025-07-01T12:00:00Z'
),
(
  'gb-english-b2-2026', 'gb',
  jsonb_build_object(
    'ru', 'Великобритания: для рабочих виз требуется английский уровня B2',
    'en', 'UK: work visas now require B2 English',
    'kk', 'Ұлыбритания: жұмыс визалары үшін B2 деңгейіндегі ағылшын тілі талап етіледі',
    'tr', 'Birleşik Krallık: Çalışma vizeleri için B2 İngilizce şartı',
    'zh', '英国：工作签证英语要求提高至 B2',
    'hi', 'ब्रिटेन: वर्क वीज़ा के लिए अब B2 स्तर की अंग्रेज़ी ज़रूरी'),
  jsonb_build_object(
    'ru', 'Для новых заявлений, поданных с 8 января 2026 года, требование к английскому по маршрутам Skilled Worker, Scale-up и High Potential Individual повышено с B1 до B2. Исключение — заявители, чьё предыдущее разрешение Skilled Worker или Scale-up выдавалось с требованием B1.',
    'en', 'For new applications made from 8 January 2026, the English requirement for the Skilled Worker, Scale-up and High Potential Individual routes rose from B1 to B2. The exception is applicants whose previous Skilled Worker or Scale-up permission was subject to a B1 requirement.',
    'kk', '2026 жылғы 8 қаңтардан бастап берілген жаңа өтініштер үшін Skilled Worker, Scale-up және High Potential Individual бағыттары бойынша ағылшын тіліне қойылатын талап B1-ден B2-ге көтерілді. Ерекшелік — алдыңғы Skilled Worker немесе Scale-up рұқсаты B1 талабымен берілген өтініш берушілер.',
    'tr', '8 Ocak 2026''dan itibaren yapılan yeni başvurularda Skilled Worker, Scale-up ve High Potential Individual yolları için İngilizce şartı B1''den B2''ye yükseltildi. İstisna: önceki Skilled Worker veya Scale-up izni B1 şartına tabi olan başvuru sahipleri.',
    'zh', '自 2026 年 1 月 8 日起提交的新申请，技术工人（Skilled Worker）、Scale-up 和高潜力人才（HPI）签证的英语要求由 B1 提高到 B2。例外：此前的技术工人或 Scale-up 许可适用 B1 要求的申请人。',
    'hi', '8 जनवरी 2026 से किए गए नए आवेदनों के लिए Skilled Worker, Scale-up और High Potential Individual रूट पर अंग्रेज़ी की आवश्यकता B1 से बढ़ाकर B2 कर दी गई है। अपवाद: वे आवेदक जिनकी पिछली Skilled Worker या Scale-up अनुमति B1 आवश्यकता के तहत थी।'),
  'https://www.gov.uk/government/publications/english-language-requirement-levels-for-immigration-applications/english-language-requirement-levels-for-immigration-applications', '2026-01-08', '2026-01-08T12:00:00Z'
),
(
  'gb-eta-fee-20-2026', 'gb',
  jsonb_build_object(
    'ru', 'Великобритания: электронное разрешение ETA подорожало до £20',
    'en', 'UK: ETA fee rises to £20',
    'kk', 'Ұлыбритания: ETA электрондық рұқсатының құны £20-ға дейін өсті',
    'tr', 'Birleşik Krallık: ETA ücreti 20 £''a yükseldi',
    'zh', '英国：电子旅行许可（ETA）费用涨至 20 英镑',
    'hi', 'ब्रिटेन: ETA शुल्क बढ़कर £20 हुआ'),
  jsonb_build_object(
    'ru', 'С 8 апреля 2026 года электронное разрешение на поездку (ETA) для безвизовых путешественников стоит £20 вместо £16. ETA позволяет приезжать в Великобританию на срок до 6 месяцев; оно нужно каждому путешественнику, включая детей. Подавайте заявку на gov.uk или в приложении UK ETA — сторонние сайты берут больше.',
    'en', 'From 8 April 2026 the Electronic Travel Authorisation (ETA) for visa-exempt visitors costs £20 instead of £16. An ETA lets you visit the UK for up to 6 months; every traveller, including children, needs one. Apply on gov.uk or in the UK ETA app — third-party sites charge more.',
    'kk', '2026 жылғы 8 сәуірден бастап визасыз саяхатшыларға арналған электрондық сапар рұқсаты (ETA) £16 орнына £20 тұрады. ETA Ұлыбританияға 6 айға дейін келуге мүмкіндік береді; ол әр саяхатшыға, оның ішінде балаларға да қажет. Өтінімді gov.uk сайтында немесе UK ETA қосымшасында беріңіз — үшінші тарап сайттары қымбатырақ алады.',
    'tr', '8 Nisan 2026''dan itibaren vizeden muaf ziyaretçiler için Elektronik Seyahat İzni (ETA) 16 £ yerine 20 £. ETA ile Birleşik Krallık''ı 6 aya kadar ziyaret edebilirsiniz; çocuklar dahil her yolcunun ayrı ETA''sı olmalı. Başvuruyu gov.uk veya UK ETA uygulamasından yapın — aracı siteler daha fazla ücret alır.',
    'zh', '自 2026 年 4 月 8 日起，免签旅客的电子旅行许可（ETA）费用由 16 英镑上调至 20 英镑。持 ETA 可赴英国停留最长 6 个月；包括儿童在内的每位旅客都需单独申请。请通过 gov.uk 或 UK ETA 应用申请，第三方网站收费更高。',
    'hi', '8 अप्रैल 2026 से वीज़ा-मुक्त यात्रियों के लिए इलेक्ट्रॉनिक ट्रैवल ऑथराइज़ेशन (ETA) का शुल्क £16 से बढ़कर £20 हो गया है। ETA से आप ब्रिटेन में 6 महीने तक रह सकते हैं; बच्चों सहित हर यात्री को अलग ETA चाहिए। आवेदन gov.uk या UK ETA ऐप पर करें — तीसरे पक्ष की वेबसाइटें ज़्यादा शुल्क लेती हैं।'),
  'https://www.gov.uk/eta', '2026-04-08', '2026-04-08T12:00:00Z'
),
(
  'fr-examen-civique-2026', 'fr',
  jsonb_build_object(
    'ru', 'Франция: гражданский экзамен и французский A2/B1 для многолетних карт',
    'en', 'France: civic exam and A2/B1 French for multi-year cards',
    'kk', 'Франция: көпжылдық карталар үшін азаматтық емтихан және A2/B1 француз тілі',
    'tr', 'Fransa: Çok yıllık kartlar için vatandaşlık sınavı ve A2/B1 Fransızca',
    'zh', '法国：多年居留卡须通过公民考试并具备 A2/B1 法语',
    'hi', 'फ़्रांस: बहुवर्षीय कार्ड के लिए नागरिक परीक्षा और A2/B1 फ़्रेंच'),
  jsonb_build_object(
    'ru', 'С 1 января 2026 года для первой многолетней карты пребывания (carte de séjour pluriannuelle) нужно подтвердить французский на уровне A2, для первой карты резидента — B1, а также до подачи заявления сдать гражданский экзамен (examen civique). Требования не касаются продлений и заявителей старше 65 лет.',
    'en', 'From 1 January 2026, a first multi-year residence card (carte de séjour pluriannuelle) requires French at level A2 and a first resident card requires B1; applicants must also pass the civic exam (examen civique) before applying. Renewals and applicants aged 65 or over are not affected.',
    'kk', '2026 жылғы 1 қаңтардан бастап алғашқы көпжылдық тұру картасы (carte de séjour pluriannuelle) үшін француз тілін A2 деңгейінде, алғашқы резидент картасы үшін B1 деңгейінде растау және өтініш бергенге дейін азаматтық емтиханды (examen civique) тапсыру қажет. Талаптар ұзартуларға және 65 жастан асқан өтініш берушілерге қолданылмайды.',
    'tr', '1 Ocak 2026''dan itibaren ilk çok yıllık oturma kartı (carte de séjour pluriannuelle) için A2, ilk yerleşik kartı (carte de résident) için B1 seviyesinde Fransızca belgelemek ve başvurudan önce vatandaşlık sınavını (examen civique) geçmek gerekiyor. Uzatmalar ve 65 yaş üstü başvuru sahipleri kapsam dışında.',
    'zh', '自 2026 年 1 月 1 日起，首次申请多年居留卡（carte de séjour pluriannuelle）须证明法语达到 A2 水平，首次申请常居卡（carte de résident）须达到 B1，并须在递交申请前通过公民考试（examen civique）。续签及 65 岁以上申请人不受影响。',
    'hi', '1 जनवरी 2026 से पहले बहुवर्षीय निवास कार्ड (carte de séjour pluriannuelle) के लिए A2 स्तर की और पहले निवासी कार्ड (carte de résident) के लिए B1 स्तर की फ़्रेंच साबित करनी होगी, साथ ही आवेदन से पहले नागरिक परीक्षा (examen civique) पास करनी होगी। नवीनीकरण और 65 वर्ष से अधिक आयु के आवेदकों पर यह लागू नहीं है।'),
  'https://www.service-public.gouv.fr/particuliers/vosdroits/F34501', '2026-01-01', '2026-01-01T12:00:00Z'
),
(
  'tr-investor-residence-2026', 'tr',
  jsonb_build_object(
    'ru', 'Турция: ВНЖ для иностранных инвесторов на 3 или 5 лет',
    'en', 'Türkiye: 3- or 5-year residence permits for foreign investors',
    'kk', 'Түркия: шетелдік инвесторларға 3 немесе 5 жылға ықтиярхат',
    'tr', 'Türkiye: Yabancı yatırımcılara 3 veya 5 yıllık ikamet izni',
    'zh', '土耳其：外国投资者可获 3 年或 5 年居留许可',
    'hi', 'तुर्किये: विदेशी निवेशकों के लिए 3 या 5 साल का निवास परमिट'),
  jsonb_build_object(
    'ru', 'Решение Президента № 11994 (Resmî Gazete № 33434 от 18 ноября 2026 года) позволяет иностранцам, не работающим в Турции, получить ВНЖ на 3 года при инвестициях от 150 000 долларов США и на 5 лет — от 200 000 долларов (например, банковский вклад, государственные долговые бумаги или взносы в частную пенсионную систему). Вложения нужно сохранять не менее половины срока ВНЖ; право распространяется на супруга и детей, но не даёт гражданства.',
    'en', 'Presidential Decision No. 11994 (Official Gazette No. 33434, 18 November 2026) lets foreigners who do not work in Türkiye obtain a 3-year residence permit with an investment of at least USD 150,000, or a 5-year permit from USD 200,000 (e.g. bank deposits, government debt instruments or private pension contributions). The investment must be kept for at least half of the permit period; spouses and children are covered, but the permit does not grant citizenship.',
    'kk', 'Президенттің № 11994 шешімі (Resmî Gazete № 33434, 2026 жылғы 18 қараша) Түркияда жұмыс істемейтін шетелдіктерге кемінде 150 000 АҚШ доллары инвестициямен 3 жылдық, 200 000 доллардан бастап 5 жылдық ықтиярхат алуға мүмкіндік береді (мысалы, банк салымы, мемлекеттік борыштық құралдар немесе жеке зейнетақы жүйесіне жарналар). Инвестицияны ықтиярхат мерзімінің кемінде жартысында сақтау қажет; құқық жұбайы мен балаларына да таралады, бірақ азаматтық бермейді.',
    'tr', '11994 sayılı Cumhurbaşkanı Kararı (18 Kasım 2026 tarihli ve 33434 sayılı Resmî Gazete), Türkiye''de çalışmayan yabancılara en az 150.000 ABD doları yatırımla 3 yıllık, 200.000 ABD dolarından itibaren 5 yıllık ikamet izni imkânı tanıyor (ör. banka mevduatı, devlet borçlanma araçları veya bireysel emeklilik katkı payı). Yatırımın izin süresinin en az yarısı boyunca korunması gerekiyor; eş ve çocuklar kapsamda, ancak izin vatandaşlık hakkı vermiyor.',
    'zh', '第 11994 号总统令（2026 年 11 月 18 日第 33434 号《官方公报》）规定，不在土耳其工作的外国人投资至少 15 万美元可获 3 年居留许可，投资 20 万美元起可获 5 年许可（如银行存款、政府债券或个人养老金缴款）。投资须至少保持居留期限的一半；配偶和子女同样适用，但该许可不赋予国籍。',
    'hi', 'राष्ट्रपति निर्णय संख्या 11994 (आधिकारिक राजपत्र संख्या 33434, 18 नवंबर 2026) के तहत तुर्किये में काम न करने वाले विदेशी कम से कम 150,000 अमेरिकी डॉलर के निवेश पर 3 साल का और 200,000 डॉलर से 5 साल का निवास परमिट ले सकते हैं (जैसे बैंक जमा, सरकारी ऋण-पत्र या निजी पेंशन अंशदान)। निवेश को परमिट अवधि के कम से कम आधे समय तक बनाए रखना होगा; जीवनसाथी और बच्चे भी शामिल हैं, लेकिन इससे नागरिकता नहीं मिलती।'),
  'https://www.resmigazete.gov.tr/eskiler/2026/11/20261118-3.pdf', '2026-11-18', '2026-11-18T12:00:00Z'
),
(
  'ae-new-visit-visas-2025', 'ae',
  jsonb_build_object(
    'ru', 'ОАЭ: четыре новые гостевые визы и новые условия приглашения родственников',
    'en', 'UAE: four new visit visas and new rules for sponsoring relatives',
    'kk', 'БАӘ: төрт жаңа қонақ визасы және туыстарды шақырудың жаңа шарттары',
    'tr', 'BAE: Dört yeni ziyaret vizesi ve akraba davetinde yeni şartlar',
    'zh', '阿联酋：新增四类访问签证并更新亲属担保条件',
    'hi', 'यूएई: चार नए विज़िट वीज़ा और रिश्तेदारों को बुलाने के नए नियम'),
  jsonb_build_object(
    'ru', '29 сентября 2025 года ICP добавило гостевые визы для специалистов по ИИ, развлекательных поездок, мероприятий и круизного туризма. Чтобы пригласить родственников первой степени, спонсор должен получать от 4 000 AED в месяц, второй–третьей степени — от 8 000 AED, друзей — от 15 000 AED; также обновлены правила гуманитарного ВНЖ (на 1 год).',
    'en', 'On 29 September 2025 ICP added visit visas for AI specialists, entertainment, events, and cruise and leisure-boat tourism. To sponsor first-degree relatives a resident must earn at least AED 4,000 a month, second- or third-degree relatives AED 8,000, and friends AED 15,000; rules for the humanitarian residence permit (1 year) were also updated.',
    'kk', '2025 жылғы 29 қыркүйекте ICP жасанды интеллект мамандарына, ойын-сауық сапарларына, іс-шараларға және круиздік туризмге арналған қонақ визаларын қосты. Бірінші дәрежелі туыстарды шақыру үшін демеушінің айлық табысы кемінде 4 000 AED, екінші–үшінші дәрежелі туыстар үшін 8 000 AED, достар үшін 15 000 AED болуы керек; гуманитарлық ықтиярхат (1 жылға) ережелері де жаңартылды.',
    'tr', 'ICP, 29 Eylül 2025''te yapay zekâ uzmanları, eğlence, etkinlikler ve kruvaziyer/tekne turizmi için ziyaret vizeleri ekledi. Birinci derece akrabaları davet etmek için sponsorun aylık en az 4.000 AED, ikinci-üçüncü derece akrabalar için 8.000 AED, arkadaşlar için 15.000 AED geliri olmalı; insani ikamet izni (1 yıl) kuralları da güncellendi.',
    'zh', '2025 年 9 月 29 日，ICP 新增人工智能专家、娱乐、活动以及邮轮和游艇旅游访问签证。担保一级亲属的居民月收入须不低于 4,000 迪拉姆，二、三级亲属不低于 8,000 迪拉姆，朋友不低于 15,000 迪拉姆；人道主义居留许可（1 年）的规定也已更新。',
    'hi', '29 सितंबर 2025 को ICP ने AI विशेषज्ञों, मनोरंजन, आयोजनों तथा क्रूज़ और लेज़र-बोट पर्यटन के लिए विज़िट वीज़ा जोड़े। प्रथम श्रेणी के रिश्तेदारों को प्रायोजित करने के लिए निवासी की मासिक आय कम से कम AED 4,000, दूसरी-तीसरी श्रेणी के लिए AED 8,000 और दोस्तों के लिए AED 15,000 होनी चाहिए; मानवीय निवास परमिट (1 वर्ष) के नियम भी अपडेट किए गए।'),
  'https://icp.gov.ae/en/media-center/identity-citizenship-customs-and-port-security-adds-four-new-visit-visa-categories-and-updates-conditions-and-durations-of-existing-visas/', '2025-09-29', '2025-09-29T12:00:00Z'
)
on conflict (id) do update set
  country = excluded.country, title = excluded.title, summary = excluded.summary, source_url = excluded.source_url,
  effective_date = excluded.effective_date, published_at = excluded.published_at;

-- ---------------------------------------------------------------------------------------------------------
-- 2. Community Q&A
-- ---------------------------------------------------------------------------------------------------------

create table if not exists public.community_questions (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text check (author_name is null or char_length(author_name) <= 40),
  country text not null check (country in ('kz', 'us', 'gb', 'fr', 'tr', 'ae')),
  city text check (city is null or char_length(btrim(city)) between 1 and 80),
  title text not null check (char_length(btrim(title)) between 5 and 150),
  body text not null default '' check (char_length(body) <= 3000),
  lang text not null default 'ru' check (lang in ('ru', 'en', 'kk', 'tr', 'zh', 'hi')),
  answer_count integer not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists community_questions_recent_idx on public.community_questions (created_at desc) where not hidden;
create index if not exists community_questions_country_idx on public.community_questions (country, created_at desc) where not hidden;
create index if not exists community_questions_owner_idx on public.community_questions (owner_id, created_at desc);

create table if not exists public.community_answers (
  id uuid primary key default extensions.gen_random_uuid(),
  question_id uuid not null references public.community_questions(id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text check (author_name is null or char_length(author_name) <= 40),
  body text not null check (char_length(btrim(body)) between 2 and 3000),
  vote_count integer not null default 0,
  is_accepted boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists community_answers_question_idx on public.community_answers (question_id, created_at);
create index if not exists community_answers_owner_idx on public.community_answers (owner_id, created_at desc);

create table if not exists public.community_votes (
  answer_id uuid not null references public.community_answers(id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (answer_id, owner_id)
);

create index if not exists community_votes_owner_idx on public.community_votes (owner_id);

create table if not exists public.community_reports (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('question', 'answer')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'abuse', 'fraud', 'personal_data', 'other')),
  details text check (details is null or char_length(details) <= 500),
  created_at timestamptz not null default now(),
  unique (owner_id, target_type, target_id)
);

create index if not exists community_reports_target_idx on public.community_reports (target_type, target_id);

alter table public.community_questions enable row level security;
alter table public.community_answers enable row level security;
alter table public.community_votes enable row level security;
alter table public.community_reports enable row level security;

-- Questions: anyone reads visible rows (owners also see their own hidden rows); signed-in users write their own.
drop policy if exists "community_questions read" on public.community_questions;
create policy "community_questions read" on public.community_questions
  for select to anon, authenticated using (not hidden or owner_id = (select auth.uid()));

drop policy if exists "community_questions insert own" on public.community_questions;
create policy "community_questions insert own" on public.community_questions
  for insert to authenticated with check (owner_id = (select auth.uid()));

drop policy if exists "community_questions update own" on public.community_questions;
create policy "community_questions update own" on public.community_questions
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop policy if exists "community_questions delete own" on public.community_questions;
create policy "community_questions delete own" on public.community_questions
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Answers: visible when the answer and its question are visible.
drop policy if exists "community_answers read" on public.community_answers;
create policy "community_answers read" on public.community_answers
  for select to anon, authenticated using (
    owner_id = (select auth.uid())
    or (not hidden and exists (select 1 from public.community_questions q where q.id = question_id and not q.hidden))
  );

drop policy if exists "community_answers insert own" on public.community_answers;
create policy "community_answers insert own" on public.community_answers
  for insert to authenticated with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.community_questions q where q.id = question_id and not q.hidden)
  );

drop policy if exists "community_answers update own" on public.community_answers;
create policy "community_answers update own" on public.community_answers
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop policy if exists "community_answers delete own" on public.community_answers;
create policy "community_answers delete own" on public.community_answers
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Votes: a user sees, adds and removes only their own votes (totals live in community_answers.vote_count).
drop policy if exists "community_votes read own" on public.community_votes;
create policy "community_votes read own" on public.community_votes
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "community_votes insert own" on public.community_votes;
create policy "community_votes insert own" on public.community_votes
  for insert to authenticated with check (owner_id = (select auth.uid()));

drop policy if exists "community_votes delete own" on public.community_votes;
create policy "community_votes delete own" on public.community_votes
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Reports: write-only for users (moderation reads them with the service role).
drop policy if exists "community_reports insert own" on public.community_reports;
create policy "community_reports insert own" on public.community_reports
  for insert to authenticated with check (owner_id = (select auth.uid()));

-- Column-level grants: clients can never set hidden, counters, author_name or is_accepted directly.
revoke all on public.community_questions, public.community_answers, public.community_votes, public.community_reports from anon, authenticated;
grant select on public.community_questions, public.community_answers to anon, authenticated;
grant insert (country, city, title, body, lang) on public.community_questions to authenticated;
grant update (city, title, body) on public.community_questions to authenticated;
grant delete on public.community_questions to authenticated;
grant insert (question_id, body) on public.community_answers to authenticated;
grant update (body) on public.community_answers to authenticated;
grant delete on public.community_answers to authenticated;
grant select, delete on public.community_votes to authenticated;
grant insert (answer_id) on public.community_votes to authenticated;
grant insert (target_type, target_id, reason, details) on public.community_reports to authenticated;

-- Public display name: first word of profiles.display_name (profiles itself is owner-only), else null → "Участник".
create or replace function public.community_author_name(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(left(split_part(btrim(coalesce(p.display_name, '')), ' ', 1), 40), '')
  from public.profiles p where p.id = p_user;
$$;

revoke execute on function public.community_author_name(uuid) from public, anon, authenticated;

-- Before insert: stamp author, enforce daily rate limits. Before update: bump updated_at.
create or replace function public.community_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent integer;
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    return new;
  end if;

  if new.owner_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if tg_table_name = 'community_questions' then
    select count(*) into recent from public.community_questions
      where owner_id = new.owner_id and created_at > now() - interval '1 day';
    if recent >= 5 then
      raise exception 'community_rate_limit: questions' using errcode = 'P0001';
    end if;
    new.title := btrim(new.title);
    new.city := nullif(btrim(coalesce(new.city, '')), '');
    new.author_name := public.community_author_name(new.owner_id);
  elsif tg_table_name = 'community_answers' then
    select count(*) into recent from public.community_answers
      where owner_id = new.owner_id and created_at > now() - interval '1 day';
    if recent >= 30 then
      raise exception 'community_rate_limit: answers' using errcode = 'P0001';
    end if;
    new.body := btrim(new.body);
    new.author_name := public.community_author_name(new.owner_id);
  elsif tg_table_name = 'community_reports' then
    select count(*) into recent from public.community_reports
      where owner_id = new.owner_id and created_at > now() - interval '1 day';
    if recent >= 20 then
      raise exception 'community_rate_limit: reports' using errcode = 'P0001';
    end if;
  elsif tg_table_name = 'community_votes' then
    if exists (select 1 from public.community_answers a where a.id = new.answer_id and a.owner_id = new.owner_id) then
      raise exception 'cannot vote for own answer' using errcode = 'P0001';
    end if;
    select count(*) into recent from public.community_votes
      where owner_id = new.owner_id and created_at > now() - interval '1 day';
    if recent >= 200 then
      raise exception 'community_rate_limit: votes' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.community_before_write() from public, anon, authenticated;

drop trigger if exists community_questions_before_write on public.community_questions;
create trigger community_questions_before_write before insert or update on public.community_questions
  for each row execute function public.community_before_write();
drop trigger if exists community_answers_before_write on public.community_answers;
create trigger community_answers_before_write before insert or update on public.community_answers
  for each row execute function public.community_before_write();
drop trigger if exists community_votes_before_write on public.community_votes;
create trigger community_votes_before_write before insert on public.community_votes
  for each row execute function public.community_before_write();
drop trigger if exists community_reports_before_write on public.community_reports;
create trigger community_reports_before_write before insert on public.community_reports
  for each row execute function public.community_before_write();

-- Keep questions.answer_count = number of visible answers.
create or replace function public.community_sync_answer_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  qid uuid := coalesce(new.question_id, old.question_id);
begin
  update public.community_questions q
    set answer_count = (select count(*) from public.community_answers a where a.question_id = qid and not a.hidden)
    where q.id = qid;
  return null;
end;
$$;

revoke execute on function public.community_sync_answer_count() from public, anon, authenticated;

drop trigger if exists community_answers_count on public.community_answers;
create trigger community_answers_count after insert or delete or update of hidden on public.community_answers
  for each row execute function public.community_sync_answer_count();

-- Keep answers.vote_count = number of votes.
create or replace function public.community_sync_vote_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  aid uuid := coalesce(new.answer_id, old.answer_id);
begin
  update public.community_answers a
    set vote_count = (select count(*) from public.community_votes v where v.answer_id = aid)
    where a.id = aid;
  return null;
end;
$$;

revoke execute on function public.community_sync_vote_count() from public, anon, authenticated;

drop trigger if exists community_votes_count on public.community_votes;
create trigger community_votes_count after insert or delete on public.community_votes
  for each row execute function public.community_sync_vote_count();

-- Auto-hide content reported by 3 different users until a moderator reviews it (service role can unhide).
create or replace function public.community_apply_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.community_reports r where r.target_type = new.target_type and r.target_id = new.target_id) >= 3 then
    if new.target_type = 'question' then
      update public.community_questions set hidden = true where id = new.target_id;
    else
      update public.community_answers set hidden = true where id = new.target_id;
    end if;
  end if;
  return null;
end;
$$;

revoke execute on function public.community_apply_report() from public, anon, authenticated;

drop trigger if exists community_reports_apply on public.community_reports;
create trigger community_reports_apply after insert on public.community_reports
  for each row execute function public.community_apply_report();

-- The question's author marks one answer as accepted (or clears it with accept = false).
create or replace function public.community_accept_answer(p_answer_id uuid, p_accept boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  qid uuid;
begin
  select a.question_id into qid
  from public.community_answers a
  join public.community_questions q on q.id = a.question_id
  where a.id = p_answer_id and q.owner_id = auth.uid();

  if qid is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  update public.community_answers set is_accepted = false where question_id = qid and is_accepted and id <> p_answer_id;
  update public.community_answers set is_accepted = p_accept where id = p_answer_id;
end;
$$;

revoke execute on function public.community_accept_answer(uuid, boolean) from public, anon;
grant execute on function public.community_accept_answer(uuid, boolean) to authenticated;
