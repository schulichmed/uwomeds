-- The finance team's club reimbursement form (Noor, 2026-12-21). Only filled in while the
-- setting is still empty, so a link a community admin set on /admin/club-forms/ wins.
update public.site_settings
set value = to_jsonb('https://forms.cloud.microsoft/pages/responsepage.aspx?id=TaaTrQ2tzU6y_eU84VllvtPHnnut5KVEq4CJYACizClUNDJPWElCSTZGSUNKUFFQQzJCR0JYWjQ3RC4u'::text)
where key = 'reimbursement_form_url' and value = '""'::jsonb;

notify pgrst, 'reload schema';
