create or replace function public.reject_sensitive_review()
returns trigger
language plpgsql
as $$
declare
  normalized text;
  word text;
  blocked_words text[] := array[
    '傻逼',
    '傻b',
    'sb',
    '去死',
    '死全家',
    '操你',
    '草你',
    '滚',
    '色情',
    '赌博',
    '诈骗',
    '代考',
    '代写',
    '刷单',
    '加微信',
    '联系方式'
  ];
begin
  normalized := lower(regexp_replace(coalesce(new.content, ''), '\s+', '', 'g'));

  foreach word in array blocked_words loop
    if normalized like '%' || lower(word) || '%' then
      raise exception 'review contains sensitive word';
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists reject_sensitive_review_before_write on public.reviews;
create trigger reject_sensitive_review_before_write
before insert or update on public.reviews
for each row execute function public.reject_sensitive_review();
