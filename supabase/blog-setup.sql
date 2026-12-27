-- ============================================================
-- 蔚蓝之家 · Supabase 文章库初始化
-- 项目：hkljstgxxefxqxgclxmm
-- 用法：Supabase Dashboard → SQL Editor → New query → 整段粘贴 → Run
-- 这个脚本可以重复执行，不会重复建对象或丢文章。
-- ============================================================

-- ------------------------------------------------------------
-- 1) 发帖管理员白名单
--    RLS 强制限制：只有白名单里的登录账号可以写入、修改、删除文章。
--    这张表不开放给 anon / authenticated 直接读写。
-- ------------------------------------------------------------
create table if not exists public.ark_blog_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.ark_blog_admins enable row level security;
revoke all on table public.ark_blog_admins from anon, authenticated;

create or replace function public.ark_blog_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.ark_blog_admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.ark_blog_is_admin() from public;
grant execute on function public.ark_blog_is_admin() to anon, authenticated;

-- ------------------------------------------------------------
-- 2) 把发帖账号加入白名单
--    把下面的 your-netdisk-username 换成你的网盘用户名（登录用户名，不是密码）。
--    如需增加管理员，复制本段并把用户名换成另一个网盘用户名后执行。
--    注意：如果管理员已经在白名单里，重复运行不会删除已有管理员。
-- ------------------------------------------------------------
insert into public.ark_blog_admins (user_id)
select id
from auth.users
where lower(coalesce(raw_user_meta_data->>'username', split_part(email, '@', 1))) = lower('your-netdisk-username')
on conflict (user_id) do nothing;

-- ------------------------------------------------------------
-- 3) 公开文章桶
--    文章以 application/json 保存到 posts/<id>.json；
--    public=true 让首页访客不需要登录即可阅读。
--    写权限仍由 storage.objects 的 RLS 策略和上面的白名单控制。
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ark-blog', 'ark-blog', true, 2097152, array['application/json'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- ------------------------------------------------------------
-- 4) 清理同名旧策略，保证脚本可重复执行
-- ------------------------------------------------------------
drop policy if exists "ark_blog_public_read" on storage.objects;
drop policy if exists "ark_blog_admin_insert" on storage.objects;
drop policy if exists "ark_blog_admin_update" on storage.objects;
drop policy if exists "ark_blog_admin_delete" on storage.objects;

-- ------------------------------------------------------------
-- 5) 所有人可以读；只有白名单管理员可以新增 / 覆盖 / 删除
-- ------------------------------------------------------------
create policy "ark_blog_public_read"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'ark-blog');

create policy "ark_blog_admin_insert"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'ark-blog'
  and (storage.foldername(name))[1] = 'posts'
  and public.ark_blog_is_admin()
);

create policy "ark_blog_admin_update"
on storage.objects for update
to authenticated
using (
  bucket_id = 'ark-blog'
  and (storage.foldername(name))[1] = 'posts'
  and public.ark_blog_is_admin()
)
with check (
  bucket_id = 'ark-blog'
  and (storage.foldername(name))[1] = 'posts'
  and public.ark_blog_is_admin()
);

create policy "ark_blog_admin_delete"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'ark-blog'
  and (storage.foldername(name))[1] = 'posts'
  and public.ark_blog_is_admin()
);

-- ------------------------------------------------------------
-- 6) 自检：应看到 public 桶、管理员 arkadmin2026、4 条策略
-- ------------------------------------------------------------
select 'bucket'::text as kind, id::text as name, public::text as info
from storage.buckets
where id = 'ark-blog'

union all

select 'admin'::text as kind,
       coalesce(u.raw_user_meta_data->>'username', u.email)::text as name,
       u.id::text as info
from public.ark_blog_admins a
join auth.users u on u.id = a.user_id

union all

select 'policy'::text as kind,
       policyname::text as name,
       cmd::text as info
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname like 'ark_blog_%'

order by kind, name;
