-- Daily-life modules: medicine analogues by active ingredient, phrasebook, education directory, partner offers.
-- All reference tables are public read-only reference data; writes happen through migrations or the service role.

-- 1. Medicines: a home-country brand name is matched to its active ingredient (INN). The app then searches
--    Kazakhstan's registry/pharmacies by that INN. We deliberately do not list which brands are sold in Kazakhstan.
create table if not exists public.medicines (
  id uuid primary key default extensions.gen_random_uuid(),
  inn text not null unique,                       -- International Nonproprietary Name, English
  inn_ru text not null,                           -- МНН на русском, as used on Kazakhstan packaging
  atc_code text check (atc_code ~ '^[A-Z][0-9]{2}[A-Z]{2}[0-9]{2}$'),
  therapeutic_group text not null check (therapeutic_group in (
    'pain_fever', 'allergy', 'digestion', 'antibiotic', 'antiviral', 'cold_cough',
    'cardio', 'diabetes', 'thyroid', 'respiratory', 'mental_health', 'blood')),
  brand_names text[] not null default '{}',       -- international / CIS brand names used as search aliases
  prescription_usually boolean not null default false,
  is_active boolean not null default true,
  reviewed_at date,
  created_at timestamptz not null default now()
);

create or replace function public.search_medicines(p_query text)
returns setof public.medicines
language sql stable security invoker set search_path = public as $$
  with q as (
    select lower(trim(p_query)) as term,
           '%' || replace(replace(replace(lower(trim(p_query)), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
  )
  select m.* from public.medicines m, q
  where m.is_active and length(q.term) >= 2 and (
    lower(m.inn) like q.pattern or lower(m.inn_ru) like q.pattern
    or exists (select 1 from unnest(m.brand_names) b where lower(b) like q.pattern))
  order by (lower(m.inn) = q.term or lower(m.inn_ru) = q.term
            or exists (select 1 from unnest(m.brand_names) b where lower(b) = q.term)) desc, m.inn_ru
  limit 20;
$$;

-- 2. Phrasebook: Russian and Kazakh phrases with Latin transcription. Audio is synthesized on the device;
--    the audio_url columns allow recorded audio later without an app update.
create table if not exists public.phrasebook_phrases (
  id uuid primary key default extensions.gen_random_uuid(),
  category text not null check (category in ('basics', 'public_services', 'bank', 'police', 'hospital')),
  position int not null,
  phrase_ru text not null,
  translit_ru text not null,
  phrase_kk text not null,
  translit_kk text not null,
  meaning jsonb not null default '{}'::jsonb,     -- {"en": "...", "tr": "...", "zh-Hans": "..."}
  audio_url_ru text check (audio_url_ru ~ '^https://'),
  audio_url_kk text check (audio_url_kk ~ '^https://'),
  is_active boolean not null default true,
  unique (category, position)
);

-- 3. Education directory (universities now; schools and kindergartens can be added as verified records).
create table if not exists public.education_institutions (
  id uuid primary key default extensions.gen_random_uuid(),
  kind text not null check (kind in ('university', 'college', 'school', 'kindergarten')),
  name_ru text not null unique,
  name_en text not null,
  city text not null,
  website text not null check (website ~ '^https://'),
  is_active boolean not null default true,
  verified_at date,
  created_at timestamptz not null default now()
);

-- 4. B2B partner offers shown in modules, always labelled as partner content in the app.
create table if not exists public.partner_offers (
  id uuid primary key default extensions.gen_random_uuid(),
  module text not null check (module in ('health', 'work', 'family', 'language', 'auto', 'general')),
  partner_name text not null,
  title jsonb not null,                            -- {"ru": "...", "en": "...", ...}
  description jsonb not null default '{}'::jsonb,
  url text not null check (url ~ '^https://'),
  position int not null default 100,
  is_active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

-- Anonymous click counts for partner reporting: no user id, device id or IP is stored.
create table if not exists public.partner_offer_clicks (
  id bigint generated always as identity primary key,
  offer_id uuid not null references public.partner_offers(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists partner_offer_clicks_offer_time_idx on public.partner_offer_clicks (offer_id, created_at);

alter table public.medicines enable row level security;
alter table public.phrasebook_phrases enable row level security;
alter table public.education_institutions enable row level security;
alter table public.partner_offers enable row level security;
alter table public.partner_offer_clicks enable row level security;

create policy "medicines_public_read" on public.medicines for select to anon, authenticated using (is_active);
create policy "phrases_public_read" on public.phrasebook_phrases for select to anon, authenticated using (is_active);
create policy "education_public_read" on public.education_institutions for select to anon, authenticated using (is_active);
create policy "partner_offers_public_read" on public.partner_offers for select to anon, authenticated
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
create policy "partner_clicks_insert" on public.partner_offer_clicks for insert to anon, authenticated
  with check (exists (select 1 from public.partner_offers o where o.id = offer_id and o.is_active));

grant select on public.medicines, public.phrasebook_phrases, public.education_institutions, public.partner_offers to anon, authenticated;
grant insert on public.partner_offer_clicks to anon, authenticated;
grant execute on function public.search_medicines(text) to anon, authenticated;

-- Seed: common medicines. INN, ATC and brand aliases are international reference data, not Kazakhstan availability.
insert into public.medicines (inn, inn_ru, atc_code, therapeutic_group, brand_names, prescription_usually, reviewed_at) values
  ('paracetamol', 'парацетамол', 'N02BE01', 'pain_fever', '{Panadol,Tylenol,Efferalgan,Calpol,Acetaminophen}', false, '2026-10-11'),
  ('ibuprofen', 'ибупрофен', 'M01AE01', 'pain_fever', '{Nurofen,Advil,Motrin,Brufen}', false, '2026-10-11'),
  ('acetylsalicylic acid', 'ацетилсалициловая кислота', 'N02BA01', 'pain_fever', '{Aspirin,Aspro}', false, '2026-10-11'),
  ('naproxen', 'напроксен', 'M01AE02', 'pain_fever', '{Aleve,Naprosyn,Nalgesin}', false, '2026-10-11'),
  ('diclofenac', 'диклофенак', 'M01AB05', 'pain_fever', '{Voltaren,Diclac,Ortofen}', false, '2026-10-11'),
  ('loratadine', 'лоратадин', 'R06AX13', 'allergy', '{Claritin,Clarityne,Lomilan}', false, '2026-10-11'),
  ('cetirizine', 'цетиризин', 'R06AE07', 'allergy', '{Zyrtec,Reactine,Zodak,Cetrine}', false, '2026-10-11'),
  ('desloratadine', 'дезлоратадин', 'R06AX27', 'allergy', '{Aerius,Clarinex,Erius}', false, '2026-10-11'),
  ('fexofenadine', 'фексофенадин', 'R06AX26', 'allergy', '{Allegra,Telfast}', false, '2026-10-11'),
  ('omeprazole', 'омепразол', 'A02BC01', 'digestion', '{Losec,Prilosec,Omez,Ultop}', false, '2026-10-11'),
  ('pantoprazole', 'пантопразол', 'A02BC02', 'digestion', '{Nolpaza,Protonix,Controloc}', false, '2026-10-11'),
  ('famotidine', 'фамотидин', 'A02BA03', 'digestion', '{Pepcid,Kvamatel}', false, '2026-10-11'),
  ('loperamide', 'лоперамид', 'A07DA03', 'digestion', '{Imodium}', false, '2026-10-11'),
  ('drotaverine', 'дротаверин', 'A03AD02', 'digestion', '{No-Spa,Nospa}', false, '2026-10-11'),
  ('domperidone', 'домперидон', 'A03FA03', 'digestion', '{Motilium}', false, '2026-10-11'),
  ('simeticone', 'симетикон', 'A03AX13', 'digestion', '{Espumisan,Gas-X}', false, '2026-10-11'),
  ('mebeverine', 'мебеверин', 'A03AA04', 'digestion', '{Duspatalin,Colofac}', false, '2026-10-11'),
  ('amoxicillin', 'амоксициллин', 'J01CA04', 'antibiotic', '{Amoxil,Flemoxin Solutab}', true, '2026-10-11'),
  ('amoxicillin and clavulanic acid', 'амоксициллин + клавулановая кислота', 'J01CR02', 'antibiotic', '{Augmentin,Amoxiclav,Co-amoxiclav}', true, '2026-10-11'),
  ('azithromycin', 'азитромицин', 'J01FA10', 'antibiotic', '{Zithromax,Sumamed}', true, '2026-10-11'),
  ('oseltamivir', 'осельтамивир', 'J05AH02', 'antiviral', '{Tamiflu}', true, '2026-10-11'),
  ('aciclovir', 'ацикловир', 'J05AB01', 'antiviral', '{Zovirax,Acyclovir}', false, '2026-10-11'),
  ('xylometazoline', 'ксилометазолин', 'R01AA07', 'cold_cough', '{Otrivin,Xymelin,Galazolin}', false, '2026-10-11'),
  ('ambroxol', 'амброксол', 'R05CB06', 'cold_cough', '{Lasolvan,Mucosolvan}', false, '2026-10-11'),
  ('acetylcysteine', 'ацетилцистеин', 'R05CB01', 'cold_cough', '{ACC,Fluimucil}', false, '2026-10-11'),
  ('salbutamol', 'сальбутамол', 'R03AC02', 'respiratory', '{Ventolin,Albuterol}', true, '2026-10-11'),
  ('montelukast', 'монтелукаст', 'R03DC03', 'respiratory', '{Singulair}', true, '2026-10-11'),
  ('metformin', 'метформин', 'A10BA02', 'diabetes', '{Glucophage,Siofor}', true, '2026-10-11'),
  ('levothyroxine sodium', 'левотироксин натрия', 'H03AA01', 'thyroid', '{Euthyrox,L-Thyroxin,Synthroid}', true, '2026-10-11'),
  ('atorvastatin', 'аторвастатин', 'C10AA05', 'cardio', '{Lipitor,Atoris,Torvacard}', true, '2026-10-11'),
  ('amlodipine', 'амлодипин', 'C08CA01', 'cardio', '{Norvasc,Norvask}', true, '2026-10-11'),
  ('lisinopril', 'лизиноприл', 'C09AA03', 'cardio', '{Zestril,Prinivil,Diroton}', true, '2026-10-11'),
  ('losartan', 'лозартан', 'C09CA01', 'cardio', '{Cozaar,Lorista,Lozap}', true, '2026-10-11'),
  ('bisoprolol', 'бисопролол', 'C07AB07', 'cardio', '{Concor,Coronal}', true, '2026-10-11'),
  ('clopidogrel', 'клопидогрел', 'B01AC04', 'blood', '{Plavix,Zilt}', true, '2026-10-11'),
  ('warfarin', 'варфарин', 'B01AA03', 'blood', '{Coumadin,Marevan}', true, '2026-10-11'),
  ('sertraline', 'сертралин', 'N06AB06', 'mental_health', '{Zoloft,Asentra}', true, '2026-10-11'),
  ('escitalopram', 'эсциталопрам', 'N06AB10', 'mental_health', '{Cipralex,Lexapro}', true, '2026-10-11')
on conflict (inn) do nothing;

-- Seed: phrasebook.
insert into public.phrasebook_phrases (category, position, phrase_ru, translit_ru, phrase_kk, translit_kk, meaning) values
  ('basics', 1, 'Здравствуйте', 'Zdrávstvuyte', 'Сәлеметсіз бе', 'Sälemetsiz be', '{"en":"Hello","tr":"Merhaba","zh-Hans":"您好"}'),
  ('basics', 2, 'Спасибо', 'Spasíbo', 'Рақмет', 'Raqmet', '{"en":"Thank you","tr":"Teşekkür ederim","zh-Hans":"谢谢"}'),
  ('basics', 3, 'Я не понимаю', 'Ya ne ponimáyu', 'Түсінбеймін', 'Tüsinbeimin', '{"en":"I don''t understand","tr":"Anlamıyorum","zh-Hans":"我听不懂"}'),
  ('basics', 4, 'Говорите, пожалуйста, медленнее', 'Govoríte, pozháluysta, médlenneye', 'Баяуырақ сөйлеңізші', 'Baiauyraq söileñizşi', '{"en":"Please speak more slowly","tr":"Lütfen daha yavaş konuşun","zh-Hans":"请说慢一点"}'),
  ('basics', 5, 'Вы говорите по-английски?', 'Vy govoríte po-angliyski?', 'Сіз ағылшынша сөйлейсіз бе?', 'Siz ağylşynşa söileisiz be?', '{"en":"Do you speak English?","tr":"İngilizce konuşuyor musunuz?","zh-Hans":"您会说英语吗？"}'),
  ('public_services', 1, 'Мне нужно получить ИИН', 'Mne núzhno poluchít IIN', 'Маған ЖСН алу керек', 'Mağan JSN alu kerek', '{"en":"I need to get an IIN (individual ID number)","tr":"IIN (bireysel kimlik numarası) almam gerekiyor","zh-Hans":"我需要办理个人识别号（IIN）"}'),
  ('public_services', 2, 'Где взять талон в очередь?', 'Gde vzyat talón v óchered?', 'Кезекке талонды қайдан алуға болады?', 'Kezekke talondy qaidan aluğa bolady?', '{"en":"Where do I get a queue ticket?","tr":"Sıra numarasını nereden alabilirim?","zh-Hans":"在哪里取排队号？"}'),
  ('public_services', 3, 'Какие документы нужны?', 'Kakíye dokuménty nuzhný?', 'Қандай құжаттар керек?', 'Qandai qūjattar kerek?', '{"en":"Which documents are required?","tr":"Hangi belgeler gerekli?","zh-Hans":"需要哪些文件？"}'),
  ('public_services', 4, 'Нужен ли перевод документа?', 'Núzhen li perevód dokuménta?', 'Құжаттың аудармасы керек пе?', 'Qūjattyñ audarmasy kerek pe?', '{"en":"Is a translation of the document needed?","tr":"Belgenin tercümesi gerekli mi?","zh-Hans":"文件需要翻译吗？"}'),
  ('public_services', 5, 'Когда будет готово?', 'Kogdá búdet gotóvo?', 'Қашан дайын болады?', 'Qaşan daiyn bolady?', '{"en":"When will it be ready?","tr":"Ne zaman hazır olur?","zh-Hans":"什么时候能办好？"}'),
  ('bank', 1, 'Я хочу открыть счёт', 'Ya khochú otkrýt schyot', 'Мен шот ашқым келеді', 'Men şot aşqym keledi', '{"en":"I want to open an account","tr":"Hesap açmak istiyorum","zh-Hans":"我想开一个账户"}'),
  ('bank', 2, 'Я нерезидент', 'Ya nerezidént', 'Мен резидент емеспін', 'Men rezident emespin', '{"en":"I am a non-resident","tr":"Yerleşik değilim","zh-Hans":"我是非居民"}'),
  ('bank', 3, 'Как пополнить карту?', 'Kak popólnit kártu?', 'Картаны қалай толтыруға болады?', 'Kartany qalai toltyruğa bolady?', '{"en":"How can I top up my card?","tr":"Kartıma nasıl para yükleyebilirim?","zh-Hans":"怎么给卡充值？"}'),
  ('bank', 4, 'Где ближайший банкомат?', 'Gde blizháyshiy bankomát?', 'Ең жақын банкомат қайда?', 'Eñ jaqyn bankomat qaida?', '{"en":"Where is the nearest ATM?","tr":"En yakın ATM nerede?","zh-Hans":"最近的取款机在哪里？"}'),
  ('bank', 5, 'Моя карта заблокирована', 'Moyá kárta zablokírovana', 'Менің картам бұғатталды', 'Meniñ kartam būğattaldy', '{"en":"My card is blocked","tr":"Kartım bloke oldu","zh-Hans":"我的卡被冻结了"}'),
  ('police', 1, 'Мне нужна помощь', 'Mne nuzhná pómoshch', 'Маған көмек керек', 'Mağan kömek kerek', '{"en":"I need help","tr":"Yardıma ihtiyacım var","zh-Hans":"我需要帮助"}'),
  ('police', 2, 'Вот мой паспорт', 'Vot moy pásport', 'Міне, менің паспортым', 'Mine, meniñ pasportym', '{"en":"Here is my passport","tr":"İşte pasaportum","zh-Hans":"这是我的护照"}'),
  ('police', 3, 'Я потерял документы', 'Ya poteryál dokuménty', 'Мен құжаттарымды жоғалтып алдым', 'Men qūjattarymdy joğaltyp aldym', '{"en":"I have lost my documents","tr":"Belgelerimi kaybettim","zh-Hans":"我的证件丢了"}'),
  ('police', 4, 'У меня украли вещи', 'U menyá ukráli veshchí', 'Менің заттарымды ұрлап кетті', 'Meniñ zattarymdy ūrlap ketti', '{"en":"My belongings were stolen","tr":"Eşyalarım çalındı","zh-Hans":"我的东西被偷了"}'),
  ('police', 5, 'Мне нужен переводчик', 'Mne núzhen perevódchik', 'Маған аудармашы керек', 'Mağan audarmaşy kerek', '{"en":"I need an interpreter","tr":"Tercümana ihtiyacım var","zh-Hans":"我需要翻译"}'),
  ('police', 6, 'Я хочу связаться с консульством', 'Ya khochú svyazátsya s kónsulstvom', 'Мен консулдықпен байланысқым келеді', 'Men konsuldyqpen bailanysqym keledi', '{"en":"I want to contact my consulate","tr":"Konsolosluğumla görüşmek istiyorum","zh-Hans":"我想联系我的领事馆"}'),
  ('hospital', 1, 'Вызовите скорую помощь', 'Výzovite skóruyu pómoshch', 'Жедел жәрдем шақырыңызшы', 'Jedel järdem şaqyryñyzşy', '{"en":"Please call an ambulance","tr":"Lütfen ambulans çağırın","zh-Hans":"请叫救护车"}'),
  ('hospital', 2, 'Мне нужен врач', 'Mne núzhen vrach', 'Маған дәрігер керек', 'Mağan däriger kerek', '{"en":"I need a doctor","tr":"Doktora ihtiyacım var","zh-Hans":"我需要看医生"}'),
  ('hospital', 3, 'У меня болит здесь', 'U menyá bolít zdes', 'Менің осы жерім ауырады', 'Meniñ osy jerim auyrady', '{"en":"It hurts here","tr":"Burası ağrıyor","zh-Hans":"我这里疼"}'),
  ('hospital', 4, 'У меня высокая температура', 'U menyá vysókaya temperatúra', 'Менің қызуым көтерілді', 'Meniñ qyzuym köterildi', '{"en":"I have a high fever","tr":"Yüksek ateşim var","zh-Hans":"我发高烧了"}'),
  ('hospital', 5, 'У меня аллергия на лекарства', 'U menyá allergíya na lekárstva', 'Менде дәріге аллергия бар', 'Mende därige allergiya bar', '{"en":"I am allergic to medicines","tr":"İlaçlara alerjim var","zh-Hans":"我对药物过敏"}'),
  ('hospital', 6, 'Где ближайшая аптека?', 'Gde blizháyshaya aptéka?', 'Ең жақын дәріхана қайда?', 'Eñ jaqyn därihana qaida?', '{"en":"Where is the nearest pharmacy?","tr":"En yakın eczane nerede?","zh-Hans":"最近的药店在哪里？"}'),
  ('hospital', 7, 'У меня есть медицинская страховка', 'U menyá yest meditsínskaya strakhóvka', 'Менде медициналық сақтандыру бар', 'Mende medisinalyq saqtandyru bar', '{"en":"I have health insurance","tr":"Sağlık sigortam var","zh-Hans":"我有医疗保险"}')
on conflict (category, position) do nothing;

-- Seed: universities (official websites).
insert into public.education_institutions (kind, name_ru, name_en, city, website, verified_at) values
  ('university', 'Казахский национальный университет им. аль-Фараби', 'Al-Farabi Kazakh National University', 'Алматы', 'https://www.kaznu.kz', '2026-10-11'),
  ('university', 'Satbayev University', 'Satbayev University', 'Алматы', 'https://satbayev.university', '2026-10-11'),
  ('university', 'Казахстанско-Британский технический университет', 'Kazakh-British Technical University', 'Алматы', 'https://kbtu.edu.kz', '2026-10-11'),
  ('university', 'Университет КИМЭП', 'KIMEP University', 'Алматы', 'https://www.kimep.kz', '2026-10-11'),
  ('university', 'Almaty Management University', 'Almaty Management University', 'Алматы', 'https://almau.edu.kz', '2026-10-11'),
  ('university', 'Университет «Туран»', 'Turan University', 'Алматы', 'https://turan-edu.kz', '2026-10-11'),
  ('university', 'Казахский национальный медицинский университет им. С. Д. Асфендиярова', 'Asfendiyarov Kazakh National Medical University', 'Алматы', 'https://kaznmu.edu.kz', '2026-10-11'),
  ('university', 'SDU University', 'SDU University', 'Каскелен', 'https://sdu.edu.kz', '2026-10-11'),
  ('university', 'Назарбаев Университет', 'Nazarbayev University', 'Астана', 'https://nu.edu.kz', '2026-10-11'),
  ('university', 'Евразийский национальный университет им. Л. Н. Гумилёва', 'L.N. Gumilyov Eurasian National University', 'Астана', 'https://enu.kz', '2026-10-11'),
  ('university', 'Astana IT University', 'Astana IT University', 'Астана', 'https://astanait.edu.kz', '2026-10-11'),
  ('university', 'Карагандинский университет им. Е. А. Букетова', 'Buketov Karaganda University', 'Караганда', 'https://buketov.edu.kz', '2026-10-11')
on conflict (name_ru) do nothing;
