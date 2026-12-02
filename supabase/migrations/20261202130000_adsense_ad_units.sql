-- =============================================================================
-- Google AdSense ad units created by the owner (02/12/2026), one per public placement
-- (publisher ca-pub-4180830143130482). Ads stay off: ads.enabled remains false until Google
-- approves tamurtjobs.com and the owner turns them on from the back-office.
-- A value already edited in the back-office is kept: only the empty default is replaced.
-- =============================================================================

update public.platform_settings
   set value = jsonb_build_object(
         'home', '2383932127',
         'jobs', '5250427758',
         'job', '744687116',
         'companies', '6019924809',
         'company', '5915983026'
       ),
       updated_at = now()
 where key = 'ads.slots'
   and value = '{}'::jsonb;
