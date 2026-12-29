-- Keep the generic onboarding route cautious and link only government sources.
update public.procedure_template_steps
set title = 'Уточнить уведомление о прибытии',
    instructions = 'Проверьте, требуется ли уведомление для вашего гражданства, срока и основания пребывания. Сроки и обязанное лицо могут зависеть от ситуации; подтвердите их у принимающей стороны и в официальном сервисе.',
    source_urls = '["https://egov.kz/cms/ru/services/for_foreigners"]'::jsonb
where id = '00000000-0000-4000-8000-000000000011';

update public.procedure_template_steps
set title = 'Проверить необходимость регистрации по адресу',
    instructions = 'Правила зависят от вида проживания и миграционного статуса. Не считайте услугу временной регистрации для постоянно проживающих иностранцев универсальной для каждого приезжего.',
    source_urls = '["https://www.gov.kz/services/5315?lang=ru"]'::jsonb
where id = '00000000-0000-4000-8000-000000000012';

update public.procedure_template_steps
set title = 'Уточнить порядок оформления ИИН',
    instructions = 'Перед обращением проверьте актуальный перечень документов, доступный способ подачи и требования к переводу документов в официальном сервисе.',
    source_urls = '["https://egov.kz/cms/ru/services/for_foreigners"]'::jsonb
where id = '00000000-0000-4000-8000-000000000013';

update public.procedure_template_steps
set instructions = 'Требования банков к нерезидентам и список документов определяет конкретный банк. Уточните их напрямую перед визитом.',
    source_urls = '[]'::jsonb
where id = '00000000-0000-4000-8000-000000000014';

update public.procedure_template_steps
set instructions = 'Проверьте обязательность страхования для вашего основания пребывания и гражданства в официальном сервисе; требования могут различаться.',
    source_urls = '["https://www.gov.kz/services/4631?lang=ru"]'::jsonb
where id = '00000000-0000-4000-8000-000000000015';
