-- Kandas module: roadmaps (kandas_flow branch) and resettlement regions with quotas and subsidy rates.
-- Step texts are Russian source strings; the app shows them through Localizable.strings, so keep them in sync.

create table if not exists public.roadmaps (
  id uuid primary key default extensions.gen_random_uuid(),
  slug text not null unique,                 -- e.g. 'kandas_flow'
  country_code char(2) not null default 'KZ',
  title text not null,
  summary text,
  source_urls jsonb not null default '[]'::jsonb,
  reviewed_at date,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.roadmap_steps (
  id uuid primary key default extensions.gen_random_uuid(),
  roadmap_id uuid not null references public.roadmaps(id) on delete cascade,
  stage text not null,                       -- kandas_flow: 'status' | 'residence' | 'citizenship' | 'documents'
  position int not null,
  step_key text not null,                    -- stable id for on-device progress
  title text not null,
  detail text not null,
  documents text[] not null default '{}',
  unique (roadmap_id, step_key),
  unique (roadmap_id, stage, position)
);

-- Resettlement regions. Amounts are in MRP so they follow the annual MRP; quota is per year.
create table if not exists public.kandas_regions (
  id uuid primary key default extensions.gen_random_uuid(),
  code text not null unique,                 -- e.g. 'pavlodar'
  name_ru text not null,
  admin_center_ru text not null,
  latitude double precision not null,
  longitude double precision not null,
  quota_year int not null,
  quota_kandas int not null check (quota_kandas >= 0),
  relocation_payment_mrp numeric not null default 70,      -- one-time, per family member
  rent_months int not null default 12,
  rent_city_mrp jsonb not null default '{"1": 20, "2-4": 25, "5+": 30}'::jsonb,   -- monthly, per family
  rent_rural_mrp jsonb not null default '{"1": 15, "2-4": 18, "5+": 21}'::jsonb,
  mobility_certificate_mrp numeric not null default 1625,  -- housing purchase / mortgage down payment
  rent_rates_verified_year int,             -- year the rent rates were last confirmed
  benefits_note text,
  source_url text not null check (source_url ~ '^https://'),
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.roadmaps enable row level security;
alter table public.roadmap_steps enable row level security;
alter table public.kandas_regions enable row level security;
create policy "roadmaps_public_read" on public.roadmaps for select to anon, authenticated using (is_published);
create policy "roadmap_steps_public_read" on public.roadmap_steps for select to anon, authenticated
  using (exists (select 1 from public.roadmaps r where r.id = roadmap_id and r.is_published));
create policy "kandas_regions_public_read" on public.kandas_regions for select to anon, authenticated using (is_active);
grant select on public.roadmaps, public.roadmap_steps, public.kandas_regions to anon, authenticated;

-- 2026 quota (Ministry of Labour): 2,281 kandas across eight labour-deficit regions.
insert into public.kandas_regions (code, name_ru, admin_center_ru, latitude, longitude, quota_year, quota_kandas, rent_rates_verified_year, source_url) values
  ('pavlodar', 'Павлодарская область', 'Павлодар', 52.2873, 76.9674, 2026, 977, 2025, 'https://egov.kz/cms/ru/articles/kandas_rk'),
  ('akmola', 'Акмолинская область', 'Кокшетау', 53.2833, 69.3833, 2026, 285, 2025, 'https://egov.kz/cms/ru/articles/kandas_rk'),
  ('abai', 'Абайская область', 'Семей', 50.4111, 80.2275, 2026, 264, 2025, 'https://egov.kz/cms/ru/articles/kandas_rk'),
  ('east_kz', 'Восточно-Казахстанская область', 'Усть-Каменогорск', 49.9481, 82.6279, 2026, 200, 2025, 'https://egov.kz/cms/ru/articles/kandas_rk'),
  ('north_kz', 'Северо-Казахстанская область', 'Петропавловск', 54.8667, 69.1500, 2026, 200, 2025, 'https://egov.kz/cms/ru/articles/kandas_rk'),
  ('kostanay', 'Костанайская область', 'Костанай', 53.2144, 63.6246, 2026, 200, 2025, 'https://egov.kz/cms/ru/articles/kandas_rk'),
  ('atyrau', 'Атырауская область', 'Атырау', 47.0945, 51.9238, 2026, 125, 2025, 'https://egov.kz/cms/ru/articles/kandas_rk'),
  ('west_kz', 'Западно-Казахстанская область', 'Уральск', 51.2333, 51.3667, 2026, 30, 2025, 'https://egov.kz/cms/ru/articles/kandas_rk')
on conflict (code) do nothing;

insert into public.roadmaps (slug, title, summary, source_urls, reviewed_at) values
  ('kandas_flow', 'Путь кандаса', 'Статус кандаса → вид на жительство → гражданство РК.',
   '["https://egov.kz/cms/ru/articles/kandas_rk", "https://oq.gov.kz/uploads/guidelines_for_qandastar_ru.pdf"]', '2026-10-12')
on conflict (slug) do nothing;

insert into public.roadmap_steps (roadmap_id, stage, position, step_key, title, detail, documents)
select r.id, s.stage, s.position, s.step_key, s.title, s.detail, s.documents
from public.roadmaps r, (values
  ('status', 1, 'status.apply', 'Подайте заявление на статус кандаса',
   'Статус присваивают этническим казахам, прибывшим в Казахстан. Заявление подают через ЦОН или eGov.kz; при желании переселиться в регион по квоте — также в центр трудовой мобильности.',
   array['Паспорт или иной документ, удостоверяющий личность', 'Документ, подтверждающий казахскую национальность (свидетельство о рождении, паспорт или иной документ с указанием национальности)', 'Фото', 'Документы на членов семьи']),
  ('status', 2, 'status.receive', 'Получите удостоверение кандаса',
   'Статус присваивается на ограниченный срок; его можно продлить. Сохраните решение — оно нужно для ВНЖ и мер поддержки.', '{}'),
  ('residence', 1, 'residence.apply', 'Оформите вид на жительство',
   'Для кандасов предусмотрен упрощённый порядок получения разрешения на постоянное жительство; в ряде случаев его оформляют одной услугой вместе со статусом. Требования к подтверждению платёжеспособности уточните в ЦОН или на eGov.kz.',
   array['Удостоверение кандаса', 'Паспорт', 'Медицинские справки (по требованию)', 'Справка об отсутствии судимости из страны прежнего проживания (по требованию)']),
  ('residence', 2, 'residence.quota', 'Переселитесь в регион по квоте — по желанию',
   'Включение в региональную квоту даёт право на субсидии на переезд, аренду и сертификат на жильё. Подать заявление нужно в течение шести месяцев после включения в квоту.', '{}'),
  ('citizenship', 1, 'citizenship.apply', 'Подайте на гражданство в упрощённом порядке',
   'Кандасы вправе получить гражданство Республики Казахстан в упрощённом порядке. Казахстан не признаёт двойное гражданство — потребуется отказ от прежнего.',
   array['Удостоверение кандаса и вид на жительство', 'Паспорт', 'Заявление и автобиография', 'Документ об отказе от прежнего гражданства или обязательство отказаться', 'Фото']),
  ('citizenship', 2, 'citizenship.passport', 'Получите удостоверение личности и паспорт РК',
   'После решения о приёме в гражданство получите удостоверение личности и паспорт гражданина Казахстана в ЦОН.', '{}'),
  ('documents', 1, 'documents.translation', 'Переведите документы',
   'Документы на иностранном языке, а также на казахском языке арабской графикой (тоте жазу) или в монгольской кириллице, обычно нужно перевести на казахский или русский язык и заверить у нотариуса.', '{}'),
  ('documents', 2, 'documents.apostille', 'Поставьте апостиль или легализуйте',
   'Документы, выданные за рубежом, как правило, требуют апостиля или консульской легализации — в зависимости от страны выдачи.', '{}'),
  ('documents', 3, 'documents.names', 'Проверьте написание ФИО',
   'Убедитесь, что ФИО одинаково написано во всех переводах и совпадает с паспортом — расхождения часто приводят к отказам.', '{}')
) as s(stage, position, step_key, title, detail, documents)
where r.slug = 'kandas_flow'
on conflict (roadmap_id, step_key) do nothing;
