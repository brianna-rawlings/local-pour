-- ============================================================
-- Local Pour — Supabase Database Schema
-- Run this in your Supabase SQL Editor (dashboard > SQL Editor)
-- ============================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================================
-- PROFILES
-- ============================================================
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  bio text,
  follower_count integer not null default 0,
  following_count integer not null default 0,
  review_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;
create policy "Public profiles are viewable by everyone" on profiles for select using (true);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);
create policy "Users can insert own profile" on profiles for insert with check (auth.uid() = id);

-- ============================================================
-- COFFEE SHOPS
-- ============================================================
create table coffee_shops (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  address text not null,
  city text not null,
  state text not null,
  lat double precision not null,
  lng double precision not null,
  google_place_id text unique,
  phone text,
  website text,
  hours jsonb,
  photo_url text,
  avg_rating numeric(3,1),
  review_count integer not null default 0,
  is_chain boolean not null default false,
  created_at timestamptz not null default now()
);

create index coffee_shops_location_idx on coffee_shops (lat, lng);
create index coffee_shops_is_chain_idx on coffee_shops (is_chain);

alter table coffee_shops enable row level security;
create policy "Coffee shops are viewable by everyone" on coffee_shops for select using (true);
create policy "Authenticated users can insert shops" on coffee_shops for insert with check (auth.role() = 'authenticated');

-- ============================================================
-- REVIEWS
-- ============================================================
create table reviews (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  shop_id uuid not null references coffee_shops(id) on delete cascade,
  rating integer not null check (rating >= 1 and rating <= 10),
  body text,
  photo_url text,
  like_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, shop_id)
);

create index reviews_shop_id_idx on reviews (shop_id);
create index reviews_user_id_idx on reviews (user_id);
create index reviews_created_at_idx on reviews (created_at desc);

alter table reviews enable row level security;
create policy "Reviews are viewable by everyone" on reviews for select using (true);
create policy "Users can insert own reviews" on reviews for insert with check (auth.uid() = user_id);
create policy "Users can update own reviews" on reviews for update using (auth.uid() = user_id);
create policy "Users can delete own reviews" on reviews for delete using (auth.uid() = user_id);

-- ============================================================
-- FOLLOWS
-- ============================================================
create table follows (
  follower_id uuid not null references profiles(id) on delete cascade,
  following_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

alter table follows enable row level security;
create policy "Follows are viewable by everyone" on follows for select using (true);
create policy "Users can manage own follows" on follows for insert with check (auth.uid() = follower_id);
create policy "Users can delete own follows" on follows for delete using (auth.uid() = follower_id);

-- ============================================================
-- REVIEW LIKES
-- ============================================================
create table review_likes (
  user_id uuid not null references profiles(id) on delete cascade,
  review_id uuid not null references reviews(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, review_id)
);

alter table review_likes enable row level security;
create policy "Likes are viewable by everyone" on review_likes for select using (true);
create policy "Users can manage own likes" on review_likes for insert with check (auth.uid() = user_id);
create policy "Users can delete own likes" on review_likes for delete using (auth.uid() = user_id);

-- ============================================================
-- TRIGGERS — keep denormalized counts in sync
-- ============================================================

-- Update coffee_shops.avg_rating and review_count after review insert/delete
create or replace function update_shop_stats()
returns trigger language plpgsql as $$
begin
  if TG_OP = 'INSERT' then
    update coffee_shops
    set
      review_count = review_count + 1,
      avg_rating = (select round(avg(rating)::numeric, 1) from reviews where shop_id = NEW.shop_id)
    where id = NEW.shop_id;
    update profiles set review_count = review_count + 1 where id = NEW.user_id;
  elsif TG_OP = 'DELETE' then
    update coffee_shops
    set
      review_count = greatest(review_count - 1, 0),
      avg_rating = (select round(avg(rating)::numeric, 1) from reviews where shop_id = OLD.shop_id)
    where id = OLD.shop_id;
    update profiles set review_count = greatest(review_count - 1, 0) where id = OLD.user_id;
  end if;
  return null;
end;
$$;

create trigger on_review_change
after insert or delete on reviews
for each row execute function update_shop_stats();

-- Update follow counts
create or replace function update_follow_counts()
returns trigger language plpgsql as $$
begin
  if TG_OP = 'INSERT' then
    update profiles set following_count = following_count + 1 where id = NEW.follower_id;
    update profiles set follower_count = follower_count + 1 where id = NEW.following_id;
  elsif TG_OP = 'DELETE' then
    update profiles set following_count = greatest(following_count - 1, 0) where id = OLD.follower_id;
    update profiles set follower_count = greatest(follower_count - 1, 0) where id = OLD.following_id;
  end if;
  return null;
end;
$$;

create trigger on_follow_change
after insert or delete on follows
for each row execute function update_follow_counts();

-- Update review like counts
create or replace function update_like_count()
returns trigger language plpgsql as $$
begin
  if TG_OP = 'INSERT' then
    update reviews set like_count = like_count + 1 where id = NEW.review_id;
  elsif TG_OP = 'DELETE' then
    update reviews set like_count = greatest(like_count - 1, 0) where id = OLD.review_id;
  end if;
  return null;
end;
$$;

create trigger on_like_change
after insert or delete on review_likes
for each row execute function update_like_count();

-- ============================================================
-- STORAGE BUCKET for review photos
-- Run this separately in Supabase dashboard > Storage
-- ============================================================
-- insert into storage.buckets (id, name, public) values ('review-photos', 'review-photos', true);
-- create policy "Anyone can view review photos" on storage.objects for select using (bucket_id = 'review-photos');
-- create policy "Auth users can upload review photos" on storage.objects for insert with check (bucket_id = 'review-photos' and auth.role() = 'authenticated');
