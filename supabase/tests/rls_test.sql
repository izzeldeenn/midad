-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — Executable RLS & permissions tests
-- Run with scripts/test-rls.sh (disposable local PostgreSQL 16 cluster).
-- All fixtures and assertions run inside one transaction that is rolled back.
-- ---------------------------------------------------------------------------

\set ON_ERROR_STOP on

begin;

-- Fixtures ------------------------------------------------------------------

insert into public.universities (id, slug, name_ar, name_en)
values
  ('10000000-0000-4000-8000-000000000001', 'uni-one', 'جامعة أولى', 'University One'),
  ('10000000-0000-4000-8000-000000000002', 'uni-two', 'جامعة ثانية', 'University Two');

insert into public.faculties (id, university_id, slug, name_ar, name_en)
values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'arts', 'الفنون', 'Arts'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'arts', 'الفنون', 'Arts');

insert into public.departments (id, faculty_id, slug, name_ar, name_en)
values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'painting', 'التصوير', 'Painting'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'painting', 'التصوير', 'Painting');

insert into auth.users (id, email, raw_user_meta_data)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test', '{"username":"alice","display_name":"Alice","membership_type":"student"}'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test', '{"username":"bob","display_name":"Bob","membership_type":"artist"}'),
  ('33333333-3333-4333-8333-333333333333', 'carol@example.test', '{"username":"carol","display_name":"Carol","membership_type":"graduate"}'),
  ('44444444-4444-4444-8444-444444444444', 'mod1@example.test', '{"username":"modone","display_name":"Mod One"}'),
  ('55555555-5555-4555-8555-555555555555', 'mod2@example.test', '{"username":"modtwo","display_name":"Mod Two"}');

update public.profiles
set is_public = false
where id = '33333333-3333-4333-8333-333333333333';

update public.profiles
set university_id = '10000000-0000-4000-8000-000000000001',
    faculty_id = '20000000-0000-4000-8000-000000000001',
    department_id = '30000000-0000-4000-8000-000000000001',
    academic_year = '3',
    show_university = false
where id = '11111111-1111-4111-8111-111111111111';

update public.profiles
set university_id = '10000000-0000-4000-8000-000000000001',
    faculty_id = '20000000-0000-4000-8000-000000000001',
    department_id = '30000000-0000-4000-8000-000000000001',
    academic_year = '2'
where id = '22222222-2222-4222-8222-222222222222';

insert into public.user_roles (user_id, role_id, university_id)
select '44444444-4444-4444-8444-444444444444', r.id, '10000000-0000-4000-8000-000000000001'
from public.roles r
where r.slug = 'university_moderator';

insert into public.user_roles (user_id, role_id, university_id)
select '55555555-5555-4555-8555-555555555555', r.id, '10000000-0000-4000-8000-000000000002'
from public.roles r
where r.slug = 'university_moderator';

insert into public.verification_requests (
  id, user_id, university_id, faculty_id, department_id, academic_year, method, note
) values (
  '40000000-0000-4000-8000-000000000001',
  '22222222-2222-4222-8222-222222222222',
  '10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000001',
  '2',
  'manual',
  'test request'
);

-- 1. Structural checks ------------------------------------------------------

select tests.assert_true(
  (
    select count(*) = 0
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relrowsecurity = false
  ),
  'RLS must be enabled on every table in public'
);

-- 2. Anon: profile privacy & public RPCs ------------------------------------

set local role anon;
select set_config('request.jwt.claim.sub', '', true);

select tests.assert_true(
  (select count(*) from public.profiles) = 0,
  'anon cannot select profiles directly'
);
select tests.assert_true(
  (select count(*) from public.get_public_profile('alice')) = 1,
  'anon can read public profile via RPC'
);
select tests.assert_true(
  (select university_id from public.get_public_profile('alice')) is null,
  'get_public_profile masks academic fields when show_university = false'
);
select tests.assert_true(
  (select count(*) from public.get_public_profile('carol')) = 0,
  'private profile is hidden from get_public_profile'
);
select tests.assert_true(
  (select count(*) from public.search_public_profiles('carol')) = 0,
  'private profile is hidden from search_public_profiles'
);
select tests.assert_true(
  (select count(*) from public.search_public_profiles('alice')) = 1,
  'public profile appears in search_public_profiles'
);
select tests.assert_true(
  (
    select count(*) from public.memberships
    where user_id = '33333333-3333-4333-8333-333333333333'
  ) = 0,
  'memberships of a private profile are hidden from anon'
);

-- 3. Profile & role protections ---------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

select tests.assert_true(
  (select count(*) from public.profiles) = 1
  and (select id from public.profiles) = '11111111-1111-4111-8111-111111111111',
  'authenticated user reads only their own profile row'
);
select tests.assert_affected(
  $$ update public.profiles set display_name = 'Hacked' where id = '22222222-2222-4222-8222-222222222222' $$,
  0,
  'user cannot update another profile'
);
select tests.assert_affected(
  $$ update public.profiles set bio = 'Updated bio' where id = '11111111-1111-4111-8111-111111111111' $$,
  1,
  'user can update own profile'
);
select tests.expect_denied(
  $$ insert into public.user_roles (user_id, role_id)
     select '11111111-1111-4111-8111-111111111111', id from public.roles where slug = 'administrator' $$,
  'user cannot self-grant administrator role'
);
select tests.expect_denied(
  $$ insert into public.memberships (user_id, type, is_primary, verified_at)
     values ('11111111-1111-4111-8111-111111111111', 'artist', false, now()) $$,
  'user cannot insert a verified membership directly'
);
select tests.assert_affected(
  $$ update public.memberships set type = 'artist'
     where user_id = '11111111-1111-4111-8111-111111111111' $$,
  0,
  'direct membership update is denied'
);
select public.set_my_memberships(
  array['artist', 'educator']::public.membership_type[]
);
select tests.assert_true(
  (
    select count(*) = 2
      and count(*) filter (where is_primary) = 1
      and bool_or(type = 'artist' and is_primary)
    from public.memberships
    where user_id = '11111111-1111-4111-8111-111111111111'
  ),
  'set_my_memberships replaces unverified memberships with a single primary'
);
select tests.assert_true(
  (select count(*) from public.verification_requests) = 0,
  'regular user cannot read another user verification request'
);
select tests.expect_error(
  $$ select public.review_verification_request(
       '40000000-0000-4000-8000-000000000001',
       'approved'::public.verification_status,
       'nope'
     ) $$,
  'not_authorized',
  'regular user cannot review a verification request'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', true);
select tests.expect_error(
  $$ select public.review_verification_request(
       '40000000-0000-4000-8000-000000000001',
       'approved'::public.verification_status,
       'wrong university'
     ) $$,
  'not_authorized',
  'university moderator cannot review a request outside their university'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select public.review_verification_request(
  '40000000-0000-4000-8000-000000000001',
  'approved'::public.verification_status,
  'verified'
);
select tests.assert_true(
  (
    select status::text = 'approved'
    from public.verification_requests
    where id = '40000000-0000-4000-8000-000000000001'
  ),
  'scoped university moderator approves the verification request'
);
select tests.assert_true(
  exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = '22222222-2222-4222-8222-222222222222'
      and r.slug = 'verified_student'
  ),
  'approval grants verified_student role'
);

reset role;
select tests.assert_true(
  (
    select count(*) = 1
    from public.audit_logs
    where entity_id = '40000000-0000-4000-8000-000000000001'
      and action = 'verification.approved'
  ),
  'verification approval writes an audit log'
);

-- 4. Artworks & portfolio ---------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

insert into public.artworks (id, user_id, category_id, title, visibility)
select 'aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', id, 'Alpha Public', 'public'
from public.artwork_categories where slug = 'painting';
insert into public.artworks (id, user_id, category_id, title, visibility)
select 'aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', id, 'Alpha Unlisted', 'unlisted'
from public.artwork_categories where slug = 'painting';
insert into public.artworks (id, user_id, category_id, title, visibility)
select 'aaaaaaaa-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', id, 'Alpha Private', 'private'
from public.artwork_categories where slug = 'painting';
select tests.expect_denied(
  $$ insert into public.artworks (user_id, category_id, title, visibility)
     select '22222222-2222-4222-8222-222222222222', id, 'Spoofed', 'public'
     from public.artwork_categories where slug = 'painting' $$,
  'user cannot create an artwork owned by someone else'
);

insert into public.artwork_media (artwork_id, storage_path, position)
values
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111/aaaaaaaa-0000-4000-8000-000000000001/a.webp', 0),
  ('aaaaaaaa-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111/aaaaaaaa-0000-4000-8000-000000000003/c.webp', 0);
select tests.expect_denied(
  $$ insert into public.artwork_media (artwork_id, storage_path, position)
     values (
       'bbbbbbbb-0000-4000-8000-000000000001',
       '22222222-2222-4222-8222-222222222222/bbbbbbbb-0000-4000-8000-000000000001/x.webp',
       0
     ) $$,
  'user cannot insert media for another user artwork'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

insert into public.artworks (id, user_id, category_id, title, visibility)
select 'bbbbbbbb-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', id, 'Beta Public', 'public'
from public.artwork_categories where slug = 'painting';
insert into public.artworks (id, user_id, category_id, title, visibility)
select 'bbbbbbbb-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', id, 'Beta Unlisted', 'unlisted'
from public.artwork_categories where slug = 'painting';
insert into public.artworks (id, user_id, category_id, title, visibility)
select 'bbbbbbbb-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', id, 'Beta Private', 'private'
from public.artwork_categories where slug = 'painting';
select tests.assert_affected(
  $$ update public.artworks set title = 'Stolen' where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  0,
  'user cannot update another user artwork'
);
select tests.assert_affected(
  $$ delete from public.artworks where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  0,
  'user cannot delete another user artwork'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
insert into public.artworks (id, user_id, category_id, title, visibility)
select 'cccccccc-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', id, 'Gamma Public', 'public'
from public.artwork_categories where slug = 'painting';

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.artworks) = 2
  and not exists (
    select 1 from public.artworks
    where id in (
      'aaaaaaaa-0000-4000-8000-000000000002',
      'aaaaaaaa-0000-4000-8000-000000000003',
      'bbbbbbbb-0000-4000-8000-000000000002',
      'bbbbbbbb-0000-4000-8000-000000000003',
      'cccccccc-0000-4000-8000-000000000001'
    )
  ),
  'anon sees only public artworks on public profiles'
);
select tests.assert_true(
  (select count(*) from public.get_artwork_detail('aaaaaaaa-0000-4000-8000-000000000001')) = 1,
  'anon can read public artwork detail'
);
select tests.assert_true(
  (select count(*) from public.get_artwork_detail('aaaaaaaa-0000-4000-8000-000000000002')) = 1,
  'anon can read unlisted artwork detail via direct link on public profile'
);
select tests.assert_true(
  (select count(*) from public.get_artwork_detail('aaaaaaaa-0000-4000-8000-000000000003')) = 0,
  'anon cannot read private artwork detail'
);
select tests.assert_true(
  (select count(*) from public.get_artwork_detail('cccccccc-0000-4000-8000-000000000001')) = 0,
  'anon cannot read artwork on a private profile'
);
select tests.assert_true(
  (select count(*) from public.get_artwork_detail('bbbbbbbb-0000-4000-8000-000000000003')) = 0,
  'anon cannot read extra private artwork detail'
);
select tests.assert_true(
  (select count(*) from public.search_artworks('alpha', 10, 0)) = 1,
  'search_artworks returns only public visible works to anon'
);
select tests.assert_true(
  (
    select count(*) from public.artwork_media
    where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000003'
  ) = 0,
  'anon cannot select private artwork media metadata'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select tests.assert_true(
  (select count(*) from public.artworks) = 4,
  'user sees own artworks plus public artworks from public profiles'
);
select tests.assert_true(
  (select count(*) from public.search_artworks('alpha', 10, 0)
   where visibility in ('public', 'unlisted', 'private')) = 3,
  'owner search includes all own artwork visibilities'
);
select tests.assert_true(
  (select count(*) from public.get_artwork_detail('aaaaaaaa-0000-4000-8000-000000000003')) = 1,
  'owner can read own private artwork detail'
);
select tests.assert_true(
  (select count(*) from public.artwork_media
   where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000003') = 1,
  'owner can select own private artwork media metadata'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select tests.assert_true(
  (select count(*) from public.artworks
   where id in (
     'aaaaaaaa-0000-4000-8000-000000000002',
     'aaaaaaaa-0000-4000-8000-000000000003'
   )) = 0,
  'other user cannot read unlisted/private artworks via table'
);
select tests.assert_true(
  (select count(*) from public.get_artwork_detail('aaaaaaaa-0000-4000-8000-000000000003')) = 0,
  'other user cannot read private artwork detail'
);
select tests.assert_true(
  (select count(*) from public.artwork_media
   where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000003') = 0,
  'other user cannot read private artwork media metadata'
);

-- 5. Community: posts, comments, reactions, follows, reports ---------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

insert into public.posts (id, user_id, body, visibility)
values
  ('dddddddd-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Alice public post', 'public'),
  ('dddddddd-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Alice unlisted post', 'unlisted'),
  ('dddddddd-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Alice private post', 'private');
select tests.expect_denied(
  $$ insert into public.posts (user_id, body, visibility)
     values ('22222222-2222-4222-8222-222222222222', 'Spoofed', 'public') $$,
  'user cannot create a post owned by someone else'
);
select tests.expect_error(
  $$ insert into public.posts (user_id, body, visibility, artwork_id)
     values (
       '11111111-1111-4111-8111-111111111111',
       'Linked to another artwork',
       'public',
       'bbbbbbbb-0000-4000-8000-000000000001'
     ) $$,
  'artwork_not_found',
  'post cannot link another user artwork'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
insert into public.posts (id, user_id, body, visibility)
values
  ('eeeeeeee-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'Bob public post', 'public'),
  ('eeeeeeee-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'Bob reported post', 'public');
select tests.assert_affected(
  $$ update public.posts set body = 'Hijacked'
     where id = 'dddddddd-0000-4000-8000-000000000001' $$,
  0,
  'user cannot update another user post'
);
select tests.assert_affected(
  $$ delete from public.posts where id = 'dddddddd-0000-4000-8000-000000000001' $$,
  0,
  'user cannot delete another user post'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
insert into public.posts (id, user_id, body, visibility)
values ('ffffffff-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'Carol public post on private profile', 'public');

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.posts) = 3
  and not exists (
    select 1 from public.posts
    where id in (
      'dddddddd-0000-4000-8000-000000000002',
      'dddddddd-0000-4000-8000-000000000003',
      'ffffffff-0000-4000-8000-000000000001'
    )
  ),
  'anon sees only public posts on public profiles'
);
select tests.assert_true(
  (select count(*) from public.get_feed_posts(10, 0, null, null, false, false)) = 3,
  'feed excludes unlisted/private posts and private-profile posts'
);
select tests.assert_true(
  (select count(*) from public.get_feed_posts(1000, 0, null, null, false, false)) <= 30,
  'feed limit is clamped'
);
select tests.assert_true(
  (select count(*) from public.get_post_detail('dddddddd-0000-4000-8000-000000000001')) = 1,
  'anon can read public post detail'
);
select tests.assert_true(
  (select count(*) from public.get_post_detail('dddddddd-0000-4000-8000-000000000002')) = 1,
  'anon can read unlisted post detail on public profile'
);
select tests.assert_true(
  (select count(*) from public.get_post_detail('dddddddd-0000-4000-8000-000000000003')) = 0,
  'anon cannot read private post detail'
);
select tests.assert_true(
  (select count(*) from public.get_post_detail('ffffffff-0000-4000-8000-000000000001')) = 0,
  'anon cannot read post detail on private profile'
);

-- Comments ----------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
insert into public.comments (id, post_id, user_id, body)
values (
  'c0000000-0000-4000-8000-000000000001',
  'dddddddd-0000-4000-8000-000000000001',
  '22222222-2222-4222-8222-222222222222',
  'Bob comment on public post'
);
select tests.expect_denied(
  $$ insert into public.comments (post_id, user_id, body)
     values (
       'dddddddd-0000-4000-8000-000000000003',
       '22222222-2222-4222-8222-222222222222',
       'Sneaky comment on private post'
     ) $$,
  'user cannot comment on a private post they cannot view'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
insert into public.comments (id, post_id, user_id, body)
values (
  'c0000000-0000-4000-8000-000000000002',
  'dddddddd-0000-4000-8000-000000000003',
  '11111111-1111-4111-8111-111111111111',
  'Owner comment on private post'
);
select tests.assert_affected(
  $$ delete from public.comments where id = 'c0000000-0000-4000-8000-000000000001' $$,
  0,
  'user cannot delete another user comment'
);
select tests.assert_true(
  (select count(*) from public.comments) = 2,
  'owner sees comments on own posts and visible posts'
);
select tests.assert_true(
  (select count(*) from public.get_post_comments('dddddddd-0000-4000-8000-000000000003')) = 1,
  'owner reads comments on own private post'
);
select tests.assert_true(
  (select count(*) from public.get_feed_posts(10, 0, null, null, false, false)) = 5,
  'authenticated feed includes own posts and public posts'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.comments) = 1
  and (select id from public.comments) = 'c0000000-0000-4000-8000-000000000001',
  'anon sees comments only on public posts'
);
select tests.assert_true(
  (select count(*) from public.get_post_comments('dddddddd-0000-4000-8000-000000000003')) = 0,
  'anon cannot read comments on private post'
);

-- Reactions, bookmarks & follows -------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select tests.assert_true(
  (select reacted from public.toggle_post_reaction('dddddddd-0000-4000-8000-000000000001')) is true,
  'reaction toggle reacts on visible post'
);
select tests.expect_error(
  $$ select * from public.toggle_post_reaction('dddddddd-0000-4000-8000-000000000003') $$,
  'post_not_found',
  'reaction RPC rejects inaccessible/private post'
);
select tests.assert_true(
  (select bookmarked from public.toggle_post_bookmark('dddddddd-0000-4000-8000-000000000001')) is true,
  'bookmark toggle saves visible post'
);
select tests.assert_true(
  (select count(*) from public.get_feed_posts(10, 0, null, null, false, true)) = 1
  and (select id from public.get_feed_posts(10, 0, null, null, false, true)) = 'dddddddd-0000-4000-8000-000000000001',
  'bookmarked_only feed returns viewer bookmarks only'
);
select tests.assert_true(
  (select count(*) from public.reactions where user_id = '22222222-2222-4222-8222-222222222222') = 1,
  'user can read own reaction'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select tests.assert_true(
  (select count(*) from public.reactions where user_id = '22222222-2222-4222-8222-222222222222') = 0,
  'other user reactions are hidden'
);
select tests.assert_true(
  (select count(*) from public.get_feed_posts(10, 0, null, null, false, true)) = 0,
  'bookmarked_only never leaks other users bookmarks'
);
select tests.assert_true(
  (select following from public.toggle_follow('22222222-2222-4222-8222-222222222222')) is true,
  'follow toggle follows a public profile'
);
select tests.expect_error(
  $$ select * from public.toggle_follow('11111111-1111-4111-8111-111111111111') $$,
  'invalid_input',
  'self-follow is rejected'
);
select tests.expect_error(
  $$ select * from public.toggle_follow('33333333-3333-4333-8333-333333333333') $$,
  'profile_not_found',
  'following a private profile is rejected'
);
select tests.assert_true(
  (select follower_count from public.get_profile_follow_info('22222222-2222-4222-8222-222222222222')) = 1,
  'follow counts are updated'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.expect_denied(
  $$ select * from public.toggle_post_reaction('dddddddd-0000-4000-8000-000000000001') $$,
  'anon cannot call interaction RPCs'
);
select tests.expect_denied(
  $$ select * from public.toggle_follow('22222222-2222-4222-8222-222222222222') $$,
  'anon cannot call follow RPC'
);

-- Reports & moderation -----------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
insert into public.reports (id, reporter_id, target_type, target_id, reason)
values (
  '90000000-0000-4000-8000-000000000001',
  '22222222-2222-4222-8222-222222222222',
  'post',
  'dddddddd-0000-4000-8000-000000000001',
  'spam'
);
select tests.expect_denied(
  $$ insert into public.reports (reporter_id, target_type, target_id, reason)
     values ('11111111-1111-4111-8111-111111111111', 'post', 'dddddddd-0000-4000-8000-000000000001', 'spam') $$,
  'user cannot submit a report as another reporter'
);
select tests.expect_error(
  $$ insert into public.reports (reporter_id, target_type, target_id, reason)
     values ('22222222-2222-4222-8222-222222222222', 'post', 'dddddddd-0000-4000-8000-000000000001', 'spam') $$,
  'duplicate key',
  'duplicate open report per reporter/target is rejected'
);
select tests.assert_true(
  (select count(*) from public.reports) = 1,
  'reporter sees own report'
);
select tests.assert_true(
  (select count(*) from public.get_moderation_reports('open', 50)) = 0,
  'non-moderator gets no moderation reports'
);
select tests.expect_error(
  $$ select public.review_report(
       '90000000-0000-4000-8000-000000000001',
       'dismiss',
       'no'
     ) $$,
  'not_authorized',
  'non-moderator cannot review a report'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select tests.assert_true(
  (select count(*) from public.reports) = 0,
  'reported user cannot see reports against their content'
);
insert into public.reports (id, reporter_id, target_type, target_id, reason)
values (
  '90000000-0000-4000-8000-000000000002',
  '11111111-1111-4111-8111-111111111111',
  'post',
  'eeeeeeee-0000-4000-8000-000000000002',
  'harassment'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select tests.assert_true(
  (select count(*) from public.get_moderation_reports('open', 50)) = 2,
  'moderator can list open reports'
);
select public.review_report(
  '90000000-0000-4000-8000-000000000002',
  'remove_content',
  'removed'
);
select tests.assert_true(
  (select count(*) from public.posts where id = 'eeeeeeee-0000-4000-8000-000000000002') = 0,
  'remove_content deletes the reported post'
);
select tests.assert_true(
  (
    select status = 'resolved'
    from public.reports
    where id = '90000000-0000-4000-8000-000000000002'
  ),
  'remove_content marks the report resolved'
);
select tests.assert_true(
  (select count(*) from public.moderation_actions
   where report_id = '90000000-0000-4000-8000-000000000002') = 1,
  'review_report records a moderation action'
);

reset role;
select tests.assert_true(
  (select count(*) from public.audit_logs
   where entity_id = '90000000-0000-4000-8000-000000000002'
     and action = 'report.content_removed') = 1,
  'review_report writes an audit log'
);

-- 6. Storage policies -------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
insert into storage.objects (bucket_id, name)
values ('avatars', '11111111-1111-4111-8111-111111111111/avatar.webp');
select tests.expect_denied(
  $$ insert into storage.objects (bucket_id, name)
     values ('avatars', '22222222-2222-4222-8222-222222222222/avatar.webp') $$,
  'user cannot upload an avatar in another user folder'
);
insert into storage.objects (bucket_id, name)
values
  ('artworks', '11111111-1111-4111-8111-111111111111/aaaaaaaa-0000-4000-8000-000000000001/p.webp'),
  ('artworks', '11111111-1111-4111-8111-111111111111/aaaaaaaa-0000-4000-8000-000000000002/u.webp'),
  ('artworks', '11111111-1111-4111-8111-111111111111/aaaaaaaa-0000-4000-8000-000000000003/v.webp');
select tests.expect_denied(
  $$ insert into storage.objects (bucket_id, name)
     values ('artworks', '22222222-2222-4222-8222-222222222222/bbbbbbbb-0000-4000-8000-000000000001/evil.webp') $$,
  'user cannot upload into another user artwork folder'
);
insert into storage.objects (bucket_id, name)
values
  ('posts', '11111111-1111-4111-8111-111111111111/dddddddd-0000-4000-8000-000000000001/pub.webp'),
  ('posts', '11111111-1111-4111-8111-111111111111/dddddddd-0000-4000-8000-000000000003/priv.webp');
select tests.expect_denied(
  $$ insert into storage.objects (bucket_id, name)
     values ('posts', '11111111-1111-4111-8111-111111111111/aaaaaaaa-0000-4000-8000-000000000001/evil.webp') $$,
  'user cannot upload into their folder for a nonexistent post'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select tests.expect_denied(
  $$ insert into storage.objects (bucket_id, name)
     values ('artworks', '22222222-2222-4222-8222-222222222222/aaaaaaaa-0000-4000-8000-000000000001/steal.webp') $$,
  'user cannot upload under own folder for another user artwork id'
);
insert into storage.objects (bucket_id, name)
values
  ('artworks', '22222222-2222-4222-8222-222222222222/bbbbbbbb-0000-4000-8000-000000000001/b.webp'),
  ('posts', '22222222-2222-4222-8222-222222222222/eeeeeeee-0000-4000-8000-000000000001/b.webp');
select tests.assert_true(
  (select count(*) from storage.objects
   where bucket_id = 'artworks'
     and name = '11111111-1111-4111-8111-111111111111/aaaaaaaa-0000-4000-8000-000000000003/v.webp') = 0,
  'other user cannot read private artwork storage object'
);
select tests.assert_true(
  (select count(*) from storage.objects where bucket_id = 'avatars') >= 1,
  'avatars bucket objects are publicly selectable'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from storage.objects
   where bucket_id = 'artworks'
     and name = '11111111-1111-4111-8111-111111111111/aaaaaaaa-0000-4000-8000-000000000001/p.webp') = 1,
  'anon can read public artwork storage object on public profile'
);
select tests.assert_true(
  (select count(*) from storage.objects
   where bucket_id = 'artworks'
     and name = '11111111-1111-4111-8111-111111111111/aaaaaaaa-0000-4000-8000-000000000003/v.webp') = 0,
  'anon cannot read private artwork storage object'
);
select tests.assert_true(
  (select count(*) from storage.objects
   where bucket_id = 'posts'
     and name = '11111111-1111-4111-8111-111111111111/dddddddd-0000-4000-8000-000000000001/pub.webp') = 1,
  'anon can read public post storage object on public profile'
);
select tests.assert_true(
  (select count(*) from storage.objects
   where bucket_id = 'posts'
     and name = '11111111-1111-4111-8111-111111111111/dddddddd-0000-4000-8000-000000000003/priv.webp') = 0,
  'anon cannot read private post storage object'
);

-- 7. Account deletion cascade ----------------------------------------------

reset role;
delete from auth.users where id = '33333333-3333-4333-8333-333333333333';
select tests.assert_true(
  (select count(*) from public.profiles where id = '33333333-3333-4333-8333-333333333333') = 0,
  'deleting auth user cascades to profile'
);
select tests.assert_true(
  (select count(*) from public.artworks
   where user_id = '33333333-3333-4333-8333-333333333333') = 0,
  'deleting auth user cascades to artworks'
);
select tests.assert_true(
  (select count(*) from public.posts
   where user_id = '33333333-3333-4333-8333-333333333333') = 0,
  'deleting auth user cascades to posts'
);

rollback;

\echo 'RLS test suite finished.'
