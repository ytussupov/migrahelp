-- Kandas data fact-check (2026-12-01).
-- 2026 regional quota for kandas (order of the acting Minister of Labour No. 401 of 12.12.2025, per erulik.kz/faq §2.6):
-- 2 281 people across seven regions; Ulytau 155 replaces the Atyrau/West Kazakhstan rows, which are not in the kandas quota.
-- Old egov.kz/cms/... links are dead (redirect to the home page); sources now point to live pages.
-- Step texts are Russian source strings shown through Localizable.strings; keep them in sync with the apps.

update public.kandas_regions set is_active = false, updated_at = now() where code in ('atyrau', 'west_kz');

insert into public.kandas_regions (code, name_ru, admin_center_ru, latitude, longitude, quota_year, quota_kandas, rent_rates_verified_year, source_url) values
  ('ulytau', 'Улытауская область', 'Жезказган', 47.7833, 67.7144, 2026, 155, 2026, 'https://erulik.kz/faq')
on conflict (code) do update set quota_year = excluded.quota_year, quota_kandas = excluded.quota_kandas, is_active = true, updated_at = now();

-- Relocation 70 MRP per family member and rent 20/25/30 (city) and 15/18/21 (village) MRP for up to 12 months: confirmed (erulik.kz/faq §2.7).
update public.kandas_regions set rent_rates_verified_year = 2026, source_url = 'https://erulik.kz/faq', updated_at = now() where is_active;

update public.roadmaps
set source_urls = '["https://egov.kz/ru/services/presale/P663", "https://egov.kz/ru/services/presale/P666", "https://erulik.kz/faq", "https://oq.gov.kz/uploads/guidelines_for_qandastar_ru.pdf"]'::jsonb,
    reviewed_at = '2026-12-01'
where slug = 'kandas_flow';

-- eGov P663: free, assignment within 30 working days; applications also via migration.enbek.kz (erulik.kz/faq §2.3).
update public.roadmap_steps s
set detail = 'Статус присваивают этническим казахам, прибывшим в Казахстан. Заявление подают онлайн на migration.enbek.kz или в приложении Enbek Migration, лично в ЦОН, а за рубежом — в загранучреждениях Казахстана. Услуга бесплатная, присвоение статуса — до 30 рабочих дней.'
from public.roadmaps r
where s.roadmap_id = r.id and r.slug = 'kandas_flow' and s.step_key = 'status.apply';

-- The six-month application deadline is not confirmed by official sources; eGov P666 takes up to 14 working days.
update public.roadmap_steps s
set detail = 'Включение в региональную квоту даёт право на выплату на переезд и компенсацию аренды и коммунальных услуг. Заявление рассматривают до 14 рабочих дней; после решения комиссии обратитесь в центр занятости.'
from public.roadmaps r
where s.roadmap_id = r.id and r.slug = 'kandas_flow' and s.step_key = 'residence.quota';
