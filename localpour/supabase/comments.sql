-- Comments on reviews
create table if not exists review_comments (
  id uuid primary key default uuid_generate_v4(),
  review_id uuid not null references reviews(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index review_comments_review_id_idx on review_comments (review_id);

alter table review_comments enable row level security;
create policy "Comments are viewable by everyone" on review_comments for select using (true);
create policy "Users can insert own comments" on review_comments for insert with check (auth.uid() = user_id);
create policy "Users can delete own comments" on review_comments for delete using (auth.uid() = user_id);

-- Add comment_count to reviews table
alter table reviews add column if not exists comment_count integer not null default 0;

-- Trigger to keep comment_count in sync
create or replace function update_comment_count()
returns trigger language plpgsql as $$
begin
  if TG_OP = 'INSERT' then
    update reviews set comment_count = comment_count + 1 where id = NEW.review_id;
  elsif TG_OP = 'DELETE' then
    update reviews set comment_count = greatest(comment_count - 1, 0) where id = OLD.review_id;
  end if;
  return null;
end;
$$;

create trigger on_comment_change
after insert or delete on review_comments
for each row execute function update_comment_count();
