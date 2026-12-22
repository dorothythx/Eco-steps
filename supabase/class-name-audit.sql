-- Read-only audit of existing student class labels.
-- Run this first before normalizing any existing profiles.
select
  coalesce(nullif(trim(class_name), ''), '[ว่าง]') as class_name,
  count(*) as student_count
from public.profiles
group by coalesce(nullif(trim(class_name), ''), '[ว่าง]')
order by class_name;
