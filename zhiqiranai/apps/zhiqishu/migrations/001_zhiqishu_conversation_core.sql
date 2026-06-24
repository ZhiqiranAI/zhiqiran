create table if not exists public.zhiqishu_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  title text not null default '',
  subject text not null default 'math',
  mode text not null default 'text_plus',
  status text not null default 'running',
  latest_question text,
  latest_response_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_zhiqishu_sessions_user_updated_at
  on public.zhiqishu_sessions (user_id, updated_at desc);

create table if not exists public.zhiqishu_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.zhiqishu_sessions(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  role text not null,
  content text not null default '',
  mode text,
  created_at timestamptz not null default now()
);

create index if not exists idx_zhiqishu_messages_session_created_at
  on public.zhiqishu_messages (session_id, created_at asc);

create table if not exists public.zhiqishu_responses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.zhiqishu_sessions(id) on delete cascade,
  question_message_id uuid references public.zhiqishu_messages(id) on delete set null,
  answer_message_id uuid references public.zhiqishu_messages(id) on delete set null,
  protocol_version text not null default '1.0',
  subject text not null default 'math',
  difficulty text,
  strategy_summary text,
  has_verification boolean not null default false,
  has_summary boolean not null default false,
  status text not null default 'completed',
  tokens_input integer not null default 0,
  tokens_output integer not null default 0,
  duration_ms integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_zhiqishu_responses_session_created_at
  on public.zhiqishu_responses (session_id, created_at asc);

create table if not exists public.zhiqishu_response_blocks (
  id uuid primary key default gen_random_uuid(),
  response_id uuid not null references public.zhiqishu_responses(id) on delete cascade,
  block_type text not null,
  block_order integer not null,
  title text not null,
  content jsonb not null default '{}'::jsonb,
  render_hints jsonb not null default '{}'::jsonb,
  status text not null default 'completed',
  created_at timestamptz not null default now()
);

create unique index if not exists idx_zhiqishu_response_blocks_response_order
  on public.zhiqishu_response_blocks (response_id, block_order);
