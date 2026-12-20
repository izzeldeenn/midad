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

insert into public.posts (id, user_id, body, visibility, video_url)
values
  ('dddddddd-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Alice public post', 'public', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
  ('dddddddd-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Alice unlisted post', 'unlisted', null),
  ('dddddddd-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Alice private post', 'private', null);
select tests.expect_error(
  $$ insert into public.posts (user_id, body, visibility, video_url)
     values (
       '11111111-1111-4111-8111-111111111111',
       'Invalid video URL',
       'public',
       'https://example.com/video'
     ) $$,
  'posts_video_url_check',
  'post video_url only accepts canonical YouTube or Vimeo links'
);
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
  (select count(*) from public.get_post_detail('dddddddd-0000-4000-8000-000000000001')) = 1
  and (
    select video_url from public.get_post_detail('dddddddd-0000-4000-8000-000000000001')
  ) = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
  and (
    select video_url
    from public.get_feed_posts(10, 0, null, null, false, false)
    where id = 'dddddddd-0000-4000-8000-000000000001'
  ) = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  'anon can read public post detail with its external video link'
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

-- 8. Phase 5: challenges, voting, achievements & critique ----------------------
-- (Carol (3333…) was deleted above; her artwork rows cascaded away, so the
-- private-profile submission check below uses a fresh private-profile user.)

reset role;
insert into auth.users (id, email, raw_user_meta_data)
values ('77777777-7777-4777-8777-777777777777', 'admin1@example.test', '{"username":"adminone","display_name":"Admin One","membership_type":"artist"}');
insert into public.user_roles (user_id, role_id)
select '77777777-7777-4777-8777-777777777777', r.id
from public.roles r
where r.slug = 'administrator';

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);

-- A university-scoped moderator cannot create a global challenge.
select tests.expect_denied(
  $$ insert into public.challenges (
       id, created_by, university_id, title, description, status, submissions_deadline_at
     ) values (
       'a1000000-0000-4000-8000-000000000003',
       '44444444-4444-4444-8444-444444444444',
       null,
       'Scoped mod global attempt',
       'Should be denied',
       'draft',
       now() + interval '7 days'
     ) $$,
  'university moderator cannot create a global challenge'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '77777777-7777-4777-8777-777777777777', true);
insert into public.challenges (
  id, created_by, university_id, title, description, status, submissions_deadline_at
) values (
  'a1000000-0000-4000-8000-000000000003',
  '77777777-7777-4777-8777-777777777777',
  null,
  'Admin global challenge',
  'Created by a global administrator',
  'draft',
  now() + interval '7 days'
);
select tests.assert_true(
  (select count(*) from public.get_challenge_detail('a1000000-0000-4000-8000-000000000003')) = 1,
  'administrator can create and read a global challenge'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);

insert into public.challenges (
  id, created_by, university_id, category_id, title, description,
  status, starts_at, submissions_deadline_at, voting_deadline_at, max_votes_per_user
)
select
  'a1000000-0000-4000-8000-000000000001',
  '44444444-4444-4444-8444-444444444444',
  '10000000-0000-4000-8000-000000000001',
  id,
  'Painting challenge',
  'A scoped painting challenge',
  'open',
  now() - interval '1 day',
  now() + interval '7 days',
  now() + interval '14 days',
  1
from public.artwork_categories where slug = 'painting';

insert into public.challenges (
  id, created_by, university_id, title, description,
  status, submissions_deadline_at
)
values (
  'a1000000-0000-4000-8000-000000000002',
  '44444444-4444-4444-8444-444444444444',
  '10000000-0000-4000-8000-000000000001',
  'Draft challenge',
  'Not published yet',
  'draft',
  now() + interval '30 days'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select tests.expect_denied(
  $$ insert into public.challenges (created_by, title, description, submissions_deadline_at)
     values ('11111111-1111-4111-8111-111111111111', 'Hijacked', 'x', now() + interval '1 day') $$,
  'regular user cannot create a challenge'
);
insert into public.artworks (id, user_id, category_id, title, visibility)
select 'aaaaaaaa-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', id, 'Alpha Drawing', 'public'
from public.artwork_categories where slug = 'drawing';

-- Submissions ----------------------------------------------------------------

select public.submit_challenge_entry(
  'a1000000-0000-4000-8000-000000000001',
  'aaaaaaaa-0000-4000-8000-000000000001',
  'Alice entry'
);
select tests.assert_true(
  (select count(*) from public.challenge_submissions
   where challenge_id = 'a1000000-0000-4000-8000-000000000001') = 1,
  'submission is recorded for the open challenge'
);
select tests.assert_true(
  (select count(*) from public.get_user_achievements('11111111-1111-4111-8111-111111111111')) = 3,
  'first artwork plus first submission awards first_artwork, first_entry and participant achievements'
);
select tests.expect_error(
  $$ select public.submit_challenge_entry(
       'a1000000-0000-4000-8000-000000000001',
       'aaaaaaaa-0000-4000-8000-000000000001',
       null
     ) $$,
  'challenge_already_submitted',
  'second submission to the same challenge is rejected'
);
select tests.expect_error(
  $$ select public.submit_challenge_entry(
       'a1000000-0000-4000-8000-000000000001',
       'bbbbbbbb-0000-4000-8000-000000000001',
       null
     ) $$,
  'artwork_not_found',
  'cannot submit another user artwork'
);
select tests.expect_error(
  $$ select public.submit_challenge_entry(
       'a1000000-0000-4000-8000-000000000001',
       'aaaaaaaa-0000-4000-8000-000000000004',
       null
     ) $$,
  'challenge_category_mismatch',
  'artwork category must match a categorized challenge'
);

reset role;
insert into auth.users (id, email, raw_user_meta_data)
values ('66666666-6666-4666-8666-666666666666', 'dave@example.test', '{"username":"dave","display_name":"Dave","membership_type":"artist"}');
insert into public.artworks (id, user_id, category_id, title, visibility)
select '66660000-0000-4000-8000-000000000001', '66666666-6666-4666-8666-666666666666', id, 'Dave Public', 'public'
from public.artwork_categories where slug = 'painting';
update public.profiles set is_public = false
where id = '66666666-6666-4666-8666-666666666666';

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '66666666-6666-4666-8666-666666666666', true);
select tests.expect_error(
  $$ select public.submit_challenge_entry(
       'a1000000-0000-4000-8000-000000000001',
       '66660000-0000-4000-8000-000000000001',
       null
     ) $$,
  'challenge_artwork_not_public',
  'private profile cannot submit a public artwork to a challenge'
);
update public.profiles set is_public = true
where id = '66666666-6666-4666-8666-666666666666';
select public.submit_challenge_entry(
  'a1000000-0000-4000-8000-000000000001',
  '66660000-0000-4000-8000-000000000001',
  'Dave entry'
);
select public.withdraw_challenge_submission(
  (select id from public.challenge_submissions
   where user_id = '66666666-6666-4666-8666-666666666666')
);
select tests.assert_true(
  (select count(*) from public.challenge_submissions
   where user_id = '66666666-6666-4666-8666-666666666666') = 0,
  'owner can withdraw an entry while entries are open'
);
select public.submit_challenge_entry(
  'a1000000-0000-4000-8000-000000000001',
  '66660000-0000-4000-8000-000000000001',
  'Dave re-entry'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select public.submit_challenge_entry(
  'a1000000-0000-4000-8000-000000000001',
  'bbbbbbbb-0000-4000-8000-000000000001',
  'Bob entry'
);

-- Draft visibility & management ----------------------------------------------

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.get_challenge_detail('a1000000-0000-4000-8000-000000000002')) = 0,
  'anon cannot read a draft challenge'
);
select tests.assert_true(
  (select count(*) from public.get_challenges('draft', 24)) = 0,
  'anon draft list is empty'
);
select tests.assert_true(
  (select count(*) from public.get_challenges('open', 24)) >= 1,
  'anon can list open challenges'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select tests.assert_true(
  (select count(*) from public.get_challenge_detail('a1000000-0000-4000-8000-000000000002')) = 0,
  'regular user cannot read a draft challenge'
);
select tests.expect_error(
  $$ select public.set_challenge_status('a1000000-0000-4000-8000-000000000001', 'voting') $$,
  'not_authorized',
  'regular user cannot change challenge status'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select tests.assert_true(
  (select count(*) from public.get_challenge_detail('a1000000-0000-4000-8000-000000000002')) = 1,
  'scoped moderator can read own draft challenge'
);
select public.set_challenge_status('a1000000-0000-4000-8000-000000000001', 'voting');
select tests.expect_error(
  $$ select public.set_challenge_status('a1000000-0000-4000-8000-000000000001', 'open') $$,
  'challenge_invalid_transition',
  'voting challenge cannot reopen'
);

-- Voting -----------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select tests.expect_error(
  $$ select * from public.toggle_challenge_vote(
       (select id from public.challenge_submissions
        where user_id = '22222222-2222-4222-8222-222222222222')
     ) $$,
  'challenge_cannot_vote_own',
  'voter cannot vote for own entry'
);
select tests.assert_true(
  (select voted from public.toggle_challenge_vote(
     (select id from public.challenge_submissions
      where user_id = '11111111-1111-4111-8111-111111111111'))) is true,
  'bob votes for alice entry'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '66666666-6666-4666-8666-666666666666', true);
select tests.assert_true(
  (select voted from public.toggle_challenge_vote(
     (select id from public.challenge_submissions
      where user_id = '11111111-1111-4111-8111-111111111111'))) is true,
  'dave votes for alice entry'
);
select tests.expect_error(
  $$ select * from public.toggle_challenge_vote(
       (select id from public.challenge_submissions
        where user_id = '22222222-2222-4222-8222-222222222222')
     ) $$,
  'challenge_vote_limit_reached',
  'voter cannot exceed max votes per user'
);
select tests.assert_true(
  (select vote_count from public.get_challenge_submissions('a1000000-0000-4000-8000-000000000001')
   where author_username = 'alice') = 2,
  'alice entry has two votes'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select public.set_challenge_status('a1000000-0000-4000-8000-000000000001', 'closed');

reset role;
select tests.assert_true(
  exists (
    select 1
    from public.user_achievements ua
    join public.achievements a on a.id = ua.achievement_id
    where ua.user_id = '11111111-1111-4111-8111-111111111111'
      and a.slug = 'challenge_winner'
      and ua.reference_id = 'a1000000-0000-4000-8000-000000000001'
  ),
  'closing a challenge awards the winner achievement'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select tests.expect_error(
  $$ select * from public.toggle_challenge_vote(
       (select id from public.challenge_submissions
        where user_id = '11111111-1111-4111-8111-111111111111')
     ) $$,
  'challenge_voting_not_open',
  'votes are rejected after the challenge closes'
);

-- Critique ---------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select public.create_critique_request(
  'aaaaaaaa-0000-4000-8000-000000000001',
  'composition',
  'Please focus on composition'
);
select tests.expect_error(
  $$ select public.create_critique_request(
       'aaaaaaaa-0000-4000-8000-000000000001',
       'color',
       null
     ) $$,
  'critique_request_exists',
  'only one open critique request per artwork'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select public.add_artwork_critique(
  (select id from public.critique_requests
   where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000001' and status = 'open'),
  'composition',
  'The triangular composition guides the eye well.'
);
select tests.assert_true(
  (select count(*) from public.get_artwork_critiques('aaaaaaaa-0000-4000-8000-000000000001')) = 1,
  'critique is listed for the artwork'
);
select tests.expect_error(
  $$ select public.toggle_critique_helpful(
       (select id from public.artwork_critiques
        where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000001')
     ) $$,
  'not_authorized',
  'only the artwork owner can mark a critique helpful'
);
select tests.expect_error(
  $$ select public.close_critique_request(
       (select id from public.critique_requests
        where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000001' and status = 'open')
     ) $$,
  'not_authorized',
  'only the request owner can close a critique request'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select tests.assert_true(
  (select public.toggle_critique_helpful(
     (select id from public.artwork_critiques
      where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000001'))) is true,
  'owner marks critique helpful'
);
select tests.assert_true(
  exists (
    select 1
    from public.user_achievements ua
    join public.achievements a on a.id = ua.achievement_id
    where ua.user_id = '22222222-2222-4222-8222-222222222222'
      and a.slug = 'helpful_critique'
  ),
  'helpful mark awards the critique author'
);
select tests.expect_error(
  $$ select public.delete_artwork_critique(
       (select id from public.artwork_critiques
        where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000001')
     ) $$,
  'not_authorized',
  'artwork owner cannot delete another user critique'
);
select public.create_critique_request(
  'aaaaaaaa-0000-4000-8000-000000000003',
  'overall',
  'Private artwork request'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select public.delete_artwork_critique(
  (select id from public.artwork_critiques
   where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000001')
);
select public.add_artwork_critique(
  (select id from public.critique_requests
   where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000001' and status = 'open'),
  'color',
  'The warm palette works beautifully.'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.get_critique_request('aaaaaaaa-0000-4000-8000-000000000003')) = 0,
  'anon cannot read critique request of a private artwork'
);
select tests.assert_true(
  (select count(*) from public.get_artwork_critiques('aaaaaaaa-0000-4000-8000-000000000001')) >= 1,
  'anon can read critiques of a public artwork'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select public.close_critique_request(
  (select id from public.critique_requests
   where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000001' and status = 'open')
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select tests.expect_error(
  $$ select public.add_artwork_critique(
       (select id from public.critique_requests
        where artwork_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
       'general',
       'Late critique'
     ) $$,
  'critique_request_closed',
  'closed critique requests reject new critiques'
);

-- 9. Exhibitions & department ambassadors (Phase 5) ---------------------------

reset role;
insert into auth.users (id, email, raw_user_meta_data)
values (
  '88888888-8888-4888-8888-888888888888',
  'dana@example.test',
  '{"username":"dana","display_name":"Dana","membership_type":"graduate"}'
);
update public.profiles set is_public = false
where id = '88888888-8888-4888-8888-888888888888';
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);

insert into public.exhibitions (id, created_by, university_id, title, description)
values (
  'e1000000-0000-4000-8000-000000000001',
  '44444444-4444-4444-8444-444444444444',
  '10000000-0000-4000-8000-000000000001',
  'Uni One Show',
  'Curated artworks from University One'
);
select tests.expect_denied(
  $$ insert into public.exhibitions (created_by, university_id, title, description)
     values (
       '44444444-4444-4444-8444-444444444444',
       '10000000-0000-4000-8000-000000000002',
       'Wrong scope',
       'Not allowed'
     ) $$,
  'scoped moderator cannot create an exhibition for another university'
);
select tests.expect_denied(
  $$ insert into public.exhibitions (created_by, university_id, title, description)
     values (
       '44444444-4444-4444-8444-444444444444',
       null,
       'Global attempt',
       'Not allowed'
     ) $$,
  'scoped moderator cannot create a global exhibition'
);
select tests.expect_error(
  $$ select public.set_exhibition_status(
       'e1000000-0000-4000-8000-000000000001', 'published'
     ) $$,
  'exhibition_empty',
  'empty exhibition cannot be published'
);
select tests.expect_error(
  $$ select public.set_exhibition_status(
       'e1000000-0000-4000-8000-000000000001', 'archived'
     ) $$,
  'exhibition_invalid_transition',
  'draft exhibition cannot be archived directly'
);

select public.add_exhibition_artwork(
  'e1000000-0000-4000-8000-000000000001',
  'aaaaaaaa-0000-4000-8000-000000000001',
  null
);
select public.add_exhibition_artwork(
  'e1000000-0000-4000-8000-000000000001',
  'aaaaaaaa-0000-4000-8000-000000000004',
  null
);
select tests.expect_error(
  $$ select public.add_exhibition_artwork(
       'e1000000-0000-4000-8000-000000000001',
       'aaaaaaaa-0000-4000-8000-000000000002',
       null
     ) $$,
  'exhibition_artwork_not_public',
  'unlisted artwork cannot be added to an exhibition'
);
select tests.expect_error(
  $$ select public.add_exhibition_artwork(
       'e1000000-0000-4000-8000-000000000001',
       'aaaaaaaa-0000-4000-8000-000000000001',
       null
     ) $$,
  'exhibition_artwork_exists',
  'duplicate exhibition artwork is rejected'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select tests.expect_error(
  $$ select public.add_exhibition_artwork(
       'e1000000-0000-4000-8000-000000000001',
       'bbbbbbbb-0000-4000-8000-000000000001',
       null
     ) $$,
  'not_authorized',
  'non-manager cannot add artworks to an exhibition'
);
select tests.expect_denied(
  $$ insert into public.exhibitions (created_by, university_id, title, description)
     values (
       '22222222-2222-4222-8222-222222222222',
       '10000000-0000-4000-8000-000000000001',
       'Member show',
       'Not allowed'
     ) $$,
  'regular member cannot create an exhibition'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', true);
select tests.assert_true(
  (select count(*) from public.exhibitions
   where id = 'e1000000-0000-4000-8000-000000000001') = 0,
  'draft exhibition hidden from out-of-scope moderator'
);
select tests.assert_true(
  (select count(*) from public.exhibition_artworks
   where exhibition_id = 'e1000000-0000-4000-8000-000000000001') = 0,
  'draft exhibition artworks hidden from out-of-scope moderator'
);
select tests.expect_error(
  $$ select public.set_exhibition_status(
       'e1000000-0000-4000-8000-000000000001', 'published'
     ) $$,
  'not_authorized',
  'out-of-scope moderator cannot publish an exhibition'
);
select tests.expect_error(
  $$ select public.add_exhibition_artwork(
       'e1000000-0000-4000-8000-000000000001',
       'bbbbbbbb-0000-4000-8000-000000000001',
       null
     ) $$,
  'not_authorized',
  'out-of-scope moderator cannot add to an exhibition'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '77777777-7777-4777-8777-777777777777', true);
insert into public.exhibitions (id, created_by, university_id, title, description)
values (
  'e1000000-0000-4000-8000-000000000002',
  '77777777-7777-4777-8777-777777777777',
  null,
  'Global Show',
  'Global curated exhibition'
);
select tests.assert_true(
  (select count(*) from public.exhibitions
   where id = 'e1000000-0000-4000-8000-000000000002') = 1,
  'administrator can create a global exhibition'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select public.set_exhibition_status(
  'e1000000-0000-4000-8000-000000000001', 'published'
);
select tests.expect_error(
  $$ select public.set_exhibition_status(
       'e1000000-0000-4000-8000-000000000001', 'published'
     ) $$,
  'exhibition_invalid_transition',
  'published exhibition cannot be published again'
);

reset role;
select tests.assert_true(
  exists (
    select 1
    from public.user_achievements ua
    join public.achievements a on a.id = ua.achievement_id
    where ua.user_id = '11111111-1111-4111-8111-111111111111'
      and a.slug = 'exhibition_featured'
      and ua.reference_id = 'e1000000-0000-4000-8000-000000000001'
  ),
  'publishing an exhibition awards exhibition_featured to artwork owners'
);

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  exists (
    select 1
    from public.get_exhibitions('published', 24) g
    where g.id = 'e1000000-0000-4000-8000-000000000001'
      and g.artwork_count = 2
      and g.university_name_en = 'University One'
      and g.cover_path is not null
      and not g.is_manager
  ),
  'anon reads published exhibition card details via RPC'
);
select tests.assert_true(
  (select count(*) from public.exhibitions
   where id = 'e1000000-0000-4000-8000-000000000001') = 1
  and (select count(*) from public.exhibitions
       where id = 'e1000000-0000-4000-8000-000000000002') = 0,
  'published exhibition is readable and draft exhibition is hidden from anon'
);
select tests.assert_true(
  exists (
    select 1
    from public.get_exhibition_detail('e1000000-0000-4000-8000-000000000001') d
    where d.title = 'Uni One Show' and not d.is_manager
  )
  and (select count(*) from public.get_exhibition_detail(
         'e1000000-0000-4000-8000-000000000002')) = 0,
  'exhibition detail RPC hides drafts from anon'
);
select tests.assert_true(
  (select count(*) from public.get_exhibition_artworks(
     'e1000000-0000-4000-8000-000000000001')) = 2,
  'anon reads all public linked artworks of a published exhibition'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
update public.artworks set visibility = 'private'
where id = 'aaaaaaaa-0000-4000-8000-000000000004';

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.get_exhibition_artworks(
     'e1000000-0000-4000-8000-000000000001')) = 1
  and exists (
    select 1
    from public.get_exhibitions('published', 24) g
    where g.id = 'e1000000-0000-4000-8000-000000000001'
      and g.artwork_count = 1
  ),
  'artwork made private is hidden from public exhibition RPCs'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select tests.assert_true(
  (select count(*) from public.get_exhibition_artworks(
     'e1000000-0000-4000-8000-000000000001')) = 2,
  'exhibition manager still sees linked artwork that became private'
);
select public.set_exhibition_status(
  'e1000000-0000-4000-8000-000000000001', 'archived'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  exists (
    select 1
    from public.get_exhibitions('archived', 24) g
    where g.id = 'e1000000-0000-4000-8000-000000000001'
  ),
  'archived exhibition remains readable in archived listings'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select public.set_exhibition_status(
  'e1000000-0000-4000-8000-000000000001', 'published'
);

-- Department ambassadors ----------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select tests.expect_error(
  $$ select public.appoint_department_ambassador(
       '22222222-2222-4222-8222-222222222222',
       '30000000-0000-4000-8000-000000000001',
       'Self appointment',
       null
     ) $$,
  'not_authorized',
  'regular member cannot appoint an ambassador'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', true);
select tests.expect_error(
  $$ select public.appoint_department_ambassador(
       '22222222-2222-4222-8222-222222222222',
       '30000000-0000-4000-8000-000000000001',
       null,
       null
     ) $$,
  'not_authorized',
  'moderator cannot appoint in another university department'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select tests.expect_error(
  $$ select public.appoint_department_ambassador(
       '22222222-2222-4222-8222-222222222222',
       '30000000-0000-4000-8000-000000000099',
       null,
       null
     ) $$,
  'ambassador_department_not_found',
  'appointing to a missing department fails clearly'
);
select tests.expect_error(
  $$ select public.appoint_department_ambassador(
       '99999999-9999-4999-8999-999999999999',
       '30000000-0000-4000-8000-000000000001',
       null,
       null
     ) $$,
  'ambassador_user_not_found',
  'appointing a missing user fails clearly'
);
select tests.expect_error(
  $$ select public.appoint_department_ambassador(
       '22222222-2222-4222-8222-222222222222',
       '30000000-0000-4000-8000-000000000001',
       null,
       current_date - 1
     ) $$,
  'ambassador_term_invalid',
  'appointment with a past end date is rejected'
);
select public.appoint_department_ambassador(
  '22222222-2222-4222-8222-222222222222',
  '30000000-0000-4000-8000-000000000001',
  'Painting department rep',
  null
);
select tests.expect_error(
  $$ select public.appoint_department_ambassador(
       '22222222-2222-4222-8222-222222222222',
       '30000000-0000-4000-8000-000000000001',
       null,
       null
     ) $$,
  'ambassador_already_appointed',
  'duplicate active appointment is rejected'
);
select public.appoint_department_ambassador(
  '88888888-8888-4888-8888-888888888888',
  '30000000-0000-4000-8000-000000000001',
  'Graduate rep',
  null
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.get_department_ambassadors(
     '10000000-0000-4000-8000-000000000001',
     '30000000-0000-4000-8000-000000000001',
     false,
     60
   )) = 1
  and exists (
    select 1
    from public.get_department_ambassadors(
      '10000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000001',
      false,
      60
    ) g
    where g.user_id = '22222222-2222-4222-8222-222222222222'
      and g.username = 'bob'
      and g.is_active
      and g.department_name_en = 'Painting'
      and g.university_name_en = 'University One'
  ),
  'anon reads active public-profile ambassador and not private-profile one'
);
select tests.assert_true(
  (select count(*) from public.get_profile_ambassadors(
     '22222222-2222-4222-8222-222222222222')) = 1
  and (select count(*) from public.get_profile_ambassadors(
         '88888888-8888-4888-8888-888888888888')) = 0,
  'profile ambassador RPC respects profile privacy'
);
select tests.assert_true(
  (select count(*) from public.department_ambassadors
   where department_id = '30000000-0000-4000-8000-000000000001') = 1,
  'anon direct read exposes only the active public-profile ambassador'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '88888888-8888-4888-8888-888888888888', true);
select tests.assert_true(
  (select count(*) from public.get_profile_ambassadors(
     '88888888-8888-4888-8888-888888888888')) = 1,
  'private-profile ambassador sees own appointment via profile RPC'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', true);
select tests.expect_error(
  $$ select public.remove_department_ambassador(
       (select id from public.department_ambassadors
        where user_id = '22222222-2222-4222-8222-222222222222'
          and department_id = '30000000-0000-4000-8000-000000000001')
     ) $$,
  'not_authorized',
  'out-of-scope moderator cannot remove an ambassador'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select public.remove_department_ambassador(
  (select id from public.department_ambassadors
   where user_id = '22222222-2222-4222-8222-222222222222'
     and department_id = '30000000-0000-4000-8000-000000000001')
);

reset role;
select tests.assert_true(
  (select not is_active from public.department_ambassadors
   where user_id = '22222222-2222-4222-8222-222222222222'
     and department_id = '30000000-0000-4000-8000-000000000001'),
  'removing an ambassador deactivates instead of deleting the record'
);

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.get_department_ambassadors(
     '10000000-0000-4000-8000-000000000001',
     '30000000-0000-4000-8000-000000000001',
     false,
     60
   )) = 0
  and (select count(*) from public.department_ambassadors
       where user_id = '22222222-2222-4222-8222-222222222222'
         and department_id = '30000000-0000-4000-8000-000000000001') = 0,
  'inactive ambassador hidden from public RPC and direct reads'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', true);
select tests.assert_true(
  (select count(*) from public.get_department_ambassadors(
     '10000000-0000-4000-8000-000000000001',
     '30000000-0000-4000-8000-000000000001',
     true,
     60
   )) = 0
  and (select count(*) from public.department_ambassadors
       where user_id = '22222222-2222-4222-8222-222222222222'
         and department_id = '30000000-0000-4000-8000-000000000001') = 0,
  'out-of-scope moderator cannot read inactive ambassadors'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select tests.assert_true(
  exists (
    select 1
    from public.get_department_ambassadors(
      '10000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000001',
      true,
      60
    ) g
    where g.user_id = '22222222-2222-4222-8222-222222222222'
      and not g.is_active
  ),
  'scoped moderator can read inactive ambassadors in own department'
);
select public.appoint_department_ambassador(
  '22222222-2222-4222-8222-222222222222',
  '30000000-0000-4000-8000-000000000001',
  'Returned as rep',
  null
);

reset role;
select tests.assert_true(
  (select count(*) from public.department_ambassadors
   where user_id = '22222222-2222-4222-8222-222222222222'
     and department_id = '30000000-0000-4000-8000-000000000001') = 1
  and (select is_active from public.department_ambassadors
       where user_id = '22222222-2222-4222-8222-222222222222'
         and department_id = '30000000-0000-4000-8000-000000000001'),
  'reappointing reactivates the existing ambassador row'
);

-- 10. Phase 6: learning, marketplace, collaboration, events & games -------------

reset role;
insert into auth.users (id, email, raw_user_meta_data)
values
  ('c0000000-0000-4000-8000-000000000001', 'eva@example.test', '{"username":"eva","display_name":"Eva","membership_type":"educator"}'),
  ('c0000000-0000-4000-8000-000000000002', 'frank@example.test', '{"username":"frank","display_name":"Frank","membership_type":"artist"}'),
  ('c0000000-0000-4000-8000-000000000003', 'gina@example.test', '{"username":"gina","display_name":"Gina","membership_type":"artist"}'),
  ('c0000000-0000-4000-8000-000000000004', 'hank@example.test', '{"username":"hank","display_name":"Hank","membership_type":"artist"}');

update public.profiles set is_public = false
where id = 'c0000000-0000-4000-8000-000000000004';

-- Learning ---------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000001', true);

select tests.expect_denied(
  $$ insert into public.learning_paths (created_by, title)
     values ('c0000000-0000-4000-8000-000000000002', 'Hijacked path') $$,
  'cannot create a learning path on behalf of another user'
);

insert into public.learning_paths (id, created_by, title, description, status)
values
  ('b1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Foundations path', 'Public learning path', 'published'),
  ('b1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Draft path', 'Hidden learning path', 'draft');

insert into public.courses (id, path_id, created_by, title, description, level, status)
values
  ('b2000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Drawing basics', 'Public course', 'beginner', 'published'),
  ('b2000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Draft course', 'Hidden course', 'beginner', 'draft');

insert into public.lessons (id, course_id, created_by, title, content, duration_minutes)
values
  ('b3000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'First marks', 'Lesson content here', 20),
  ('b3000000-0000-4000-8000-000000000002', 'b2000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Hidden lesson', 'Hidden content', 10);

insert into public.resources (lesson_id, created_by, title, url)
values ('b3000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Reference sheet', 'https://example.test/sheet');

select tests.assert_true(
  exists (
    select 1 from public.get_user_achievements('c0000000-0000-4000-8000-000000000001') a
    where a.slug = 'learning_contributor'
  ),
  'creating a lesson awards the learning_contributor achievement'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000002', true);

select tests.expect_denied(
  $$ insert into public.learning_paths (created_by, title)
     values ('c0000000-0000-4000-8000-000000000002', 'Unauthorized path') $$,
  'regular user cannot author a learning path'
);
select tests.assert_true(
  (select count(*) from public.learning_paths) = 1,
  'draft learning path is hidden from regular users'
);
select tests.assert_true(
  (select count(*) from public.courses) = 1,
  'draft course is hidden from regular users'
);
select tests.assert_true(
  (select count(*) from public.get_lesson_detail('b3000000-0000-4000-8000-000000000002')) = 0,
  'draft course lesson is hidden from regular users'
);
select tests.assert_true(
  (select count(*) from public.get_learning_paths(24)) = 1
  and (select count(*) from public.get_lesson_resources('b3000000-0000-4000-8000-000000000001')) = 1,
  'published learning path and resources are readable'
);

insert into public.learning_progress (user_id, lesson_id)
values ('c0000000-0000-4000-8000-000000000002', 'b3000000-0000-4000-8000-000000000001');
insert into public.lesson_bookmarks (user_id, lesson_id)
values ('c0000000-0000-4000-8000-000000000002', 'b3000000-0000-4000-8000-000000000001');
insert into public.lesson_ratings (user_id, lesson_id, rating)
values ('c0000000-0000-4000-8000-000000000002', 'b3000000-0000-4000-8000-000000000001', 5);

select tests.assert_true(
  (select count(*) from public.get_my_learning_bookmarks()) = 1,
  'learner sees own saved lesson through bookmarks RPC'
);
select tests.assert_true(
  exists (
    select 1 from public.get_lesson_detail('b3000000-0000-4000-8000-000000000001') l
    where l.completed and l.bookmarked and l.viewer_rating = 5 and l.rating_count = 1 and not l.is_manager
  ),
  'lesson detail reflects learner completion, bookmark and rating'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
select tests.assert_true(
  (select count(*) from public.learning_progress) = 0
  and (select count(*) from public.lesson_bookmarks) = 0
  and (select count(*) from public.lesson_ratings) = 0,
  'learning progress and bookmarks are private to their owner'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.get_learning_path_detail('b1000000-0000-4000-8000-000000000002')) = 0
  and (select count(*) from public.learning_paths where status = 'draft') = 0,
  'anon cannot read draft learning paths'
);
select tests.assert_true(
  (select count(*) from public.get_lesson_resources('b3000000-0000-4000-8000-000000000002')) = 0,
  'anon cannot read resources of a hidden lesson'
);

-- Marketplace ------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000002', true);

insert into public.products (id, created_by, title, description, product_type, price, status)
values
  ('c1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', 'Framed print', 'Published product', 'print', 120, 'published'),
  ('c1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'Draft artwork', 'Hidden product', 'artwork', 300, 'draft');

insert into public.product_media (id, product_id, storage_path, position)
values ('c2000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002/c1000000-0000-4000-8000-000000000001/p.webp', 0);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.products where status = 'draft') = 0
  and (select count(*) from public.get_product_detail('c1000000-0000-4000-8000-000000000002')) = 0,
  'anon cannot read draft products'
);
select tests.assert_true(
  (select count(*) from public.get_product_detail('c1000000-0000-4000-8000-000000000001')) = 1
  and (select count(*) from public.get_products(null, null, 24)) = 1,
  'anon can read published products'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000001', true);
insert into public.product_inquiries (product_id, buyer_id, message)
values ('c1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Is this available?');
select tests.expect_denied(
  $$ insert into public.product_inquiries (product_id, buyer_id, message)
     values ('c1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Draft inquiry') $$,
  'buyer cannot inquire about a draft product'
);
select tests.assert_true(
  (select count(*) from public.get_product_inquiries('c1000000-0000-4000-8000-000000000001')) = 1,
  'buyer can read own product inquiry'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
select tests.assert_true(
  (select count(*) from public.product_inquiries) = 0
  and (select count(*) from public.get_product_inquiries('c1000000-0000-4000-8000-000000000001')) = 0,
  'unrelated users cannot read product inquiries'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000002', true);
select tests.assert_true(
  (select count(*) from public.get_product_inquiries('c1000000-0000-4000-8000-000000000001')) = 1,
  'seller can read inquiries for own product'
);

-- Product reports --------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000001', true);
insert into public.reports (id, reporter_id, target_type, target_id, reason)
values (
  'c9000000-0000-4000-8000-000000000001',
  'c0000000-0000-4000-8000-000000000001',
  'product',
  'c1000000-0000-4000-8000-000000000001',
  'spam'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select public.review_report(
  'c9000000-0000-4000-8000-000000000001',
  'remove_content',
  'product archived'
);
select tests.assert_true(
  (select status = 'archived' from public.products where id = 'c1000000-0000-4000-8000-000000000001'),
  'remove_content archives a reported product'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.get_product_detail('c1000000-0000-4000-8000-000000000001')) = 0,
  'archived product is hidden from anon'
);

-- Collaboration ----------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000001', true);

insert into public.projects (id, created_by, title, description, status, max_members, deadline)
values
  ('d1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Mural project', 'Open collaboration', 'open', 2, current_date + 14),
  ('d1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Draft project', 'Hidden collaboration', 'draft', 5, null);

insert into public.project_skills (project_id, name)
values ('d1000000-0000-4000-8000-000000000001', 'Mural painting');

select tests.assert_true(
  (select count(*) from public.project_members
   where project_id = 'd1000000-0000-4000-8000-000000000001'
     and user_id = 'c0000000-0000-4000-8000-000000000001'
     and role = 'owner') = 1,
  'project owner is added as owner member automatically'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000002', true);
select tests.assert_true(
  (select count(*) from public.get_project_detail('d1000000-0000-4000-8000-000000000002')) = 0,
  'draft project is hidden from regular users'
);
select public.apply_to_project('d1000000-0000-4000-8000-000000000001', 'I would love to help.');
select tests.expect_error(
  $$ select public.apply_to_project('d1000000-0000-4000-8000-000000000001', 'Again') $$,
  'project_application_exists',
  'duplicate project application is rejected'
);
select tests.expect_error(
  $$ select public.review_project_application(
       (select id from public.project_applications
        where applicant_id = 'c0000000-0000-4000-8000-000000000002'),
       'accept'
     ) $$,
  'not_authorized',
  'non-owner cannot review a project application'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
select tests.assert_true(
  (select count(*) from public.project_applications) = 0
  and (select count(*) from public.get_project_applications('d1000000-0000-4000-8000-000000000001')) = 0,
  'unrelated users cannot read project applications'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000001', true);
select public.review_project_application(
  (select id from public.project_applications
   where applicant_id = 'c0000000-0000-4000-8000-000000000002'),
  'accept'
);
select tests.assert_true(
  (select status = 'in_progress' from public.projects where id = 'd1000000-0000-4000-8000-000000000001')
  and (select count(*) from public.project_members where project_id = 'd1000000-0000-4000-8000-000000000001') = 2,
  'accepting the final applicant fills the project and moves it in progress'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.get_projects('draft', 24)) = 0
  and (select count(*) from public.get_projects('open', 24)) = 0
  and (select count(*) from public.get_project_detail('d1000000-0000-4000-8000-000000000001')) = 1,
  'anon cannot see draft projects and sees the public project'
);

-- Events -----------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000001', true);

insert into public.events (id, created_by, university_id, title, description, location, starts_at, ends_at, capacity, status)
values
  ('e5000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Open studio day', 'Community art event', 'Main hall', now() + interval '7 days', now() + interval '7 days 3 hours', 1, 'published'),
  ('e5000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', null, 'Draft event', 'Hidden event', 'Studio B', now() + interval '10 days', null, 5, 'draft');

select tests.assert_true(
  exists (
    select 1 from public.get_user_achievements('c0000000-0000-4000-8000-000000000001') a
    where a.slug = 'event_organizer'
  ),
  'publishing an event awards event_organizer'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000002', true);
select tests.expect_error(
  $$ select public.register_for_event('e5000000-0000-4000-8000-000000000002') $$,
  'event_not_open',
  'cannot register for a draft event'
);
select public.register_for_event('e5000000-0000-4000-8000-000000000001');
select tests.assert_true(
  (select exists(select 1 from public.get_user_achievements('c0000000-0000-4000-8000-000000000002') where slug = 'active_member')),
  'registering for an event awards active_member'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
select tests.expect_error(
  $$ select public.register_for_event('e5000000-0000-4000-8000-000000000001') $$,
  'event_full',
  'registration respects event capacity'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000002', true);
select public.cancel_event_registration('e5000000-0000-4000-8000-000000000001');
select tests.assert_true(
  (select count(*) from public.event_registrations
   where event_id = 'e5000000-0000-4000-8000-000000000001') = 0,
  'participant can cancel own event registration'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.get_event_detail('e5000000-0000-4000-8000-000000000002')) = 0
  and (select count(*) from public.events where status = 'draft') = 0,
  'anon cannot read draft events'
);
select tests.assert_true(
  (select count(*) from public.get_event_detail('e5000000-0000-4000-8000-000000000001')) = 1,
  'anon can read published events'
);

-- Art games & leaderboards ------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000002', true);
select public.record_game_score('color_master', 650);
select public.record_game_score('art_quiz', 850);
select tests.assert_true(
  (select count(*) from public.game_scores where user_id = 'c0000000-0000-4000-8000-000000000002') = 2,
  'player records scores for their own account'
);
select tests.assert_true(
  (select exists(select 1 from public.get_user_achievements('c0000000-0000-4000-8000-000000000002') where slug = 'game_player'))
  and (select exists(select 1 from public.get_user_achievements('c0000000-0000-4000-8000-000000000002') where slug = 'game_master')),
  'recording a score awards game_player and high scores award game_master'
);
select tests.expect_error(
  $$ select public.record_game_score('unknown_game', 100) $$,
  'game_invalid',
  'invalid game keys are rejected'
);
select tests.expect_error(
  $$ select public.record_game_score('color_master', 1001) $$,
  'game_score_invalid',
  'out-of-range game scores are rejected'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000004', true);
select public.record_game_score('color_master', 900);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
select tests.assert_true(
  (select count(*) from public.game_scores) = 0,
  'game scores are private to their owner'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from public.get_game_leaderboard('color_master', 10)) = 1
  and (select max(g.best_score) from public.get_game_leaderboard('color_master', 10) g) = 650,
  'leaderboard hides private-profile scores from anon and keeps public scores'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000004', true);
select tests.assert_true(
  (select count(*) from public.get_game_leaderboard('color_master', 10)) = 2
  and (select max(g.best_score) from public.get_game_leaderboard('color_master', 10) g) = 900,
  'private-profile player still sees own leaderboard row'
);

-- Phase 6 storage policies ------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000001', true);
insert into storage.objects (bucket_id, name)
values ('learning', 'c0000000-0000-4000-8000-000000000001/b3000000-0000-4000-8000-000000000001/guide.pdf');
select tests.expect_denied(
  $$ insert into storage.objects (bucket_id, name)
     values ('learning', 'c0000000-0000-4000-8000-000000000002/b3000000-0000-4000-8000-000000000001/other.pdf') $$,
  'learning author cannot upload into another user folder'
);
insert into storage.objects (bucket_id, name)
values ('events', 'c0000000-0000-4000-8000-000000000001/e5000000-0000-4000-8000-000000000001/cover.webp');

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000002', true);
select tests.expect_denied(
  $$ insert into storage.objects (bucket_id, name)
     values ('learning', 'c0000000-0000-4000-8000-000000000001/b3000000-0000-4000-8000-000000000001/other.pdf') $$,
  'other users cannot upload into a learning author folder'
);
insert into storage.objects (bucket_id, name)
values ('products', 'c0000000-0000-4000-8000-000000000002/c1000000-0000-4000-8000-000000000001/p2.webp');

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select tests.assert_true(
  (select count(*) from storage.objects where bucket_id = 'products') = 0
  and (select count(*) from storage.objects where bucket_id = 'learning') = 1
  and (select count(*) from storage.objects where bucket_id = 'events') = 1,
  'public storage reads only expose media under visible resources'
);

rollback;

\echo 'RLS test suite finished.'
