CREATE TABLE public.user_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  is_flagship boolean NOT NULL DEFAULT false,
  start_date date,
  target_date date,
  repo_url text NOT NULL DEFAULT '',
  deploy_url text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  links jsonb NOT NULL DEFAULT '[]'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'todo',
  priority text NOT NULL DEFAULT 'medium',
  category text NOT NULL DEFAULT 'security_lab',
  due_date date,
  recurrence_rule text NOT NULL DEFAULT 'none',
  notes text NOT NULL DEFAULT '',
  minutes integer,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tasks_project_id_idx ON public.tasks (project_id);

CREATE TABLE public.pins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  label text NOT NULL,
  url text NOT NULL,
  group_name text NOT NULL DEFAULT '',
  page text NOT NULL DEFAULT 'home',
  icon text NOT NULL DEFAULT 'link',
  shortcut text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL,
  parent_id uuid,
  group_label text NOT NULL DEFAULT '',
  title text NOT NULL,
  detail text NOT NULL DEFAULT '',
  metric_key text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX checklist_items_parent_idx ON public.checklist_items (parent_id);

CREATE TABLE public.checklist_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  item_id uuid NOT NULL REFERENCES public.checklist_items(id) ON DELETE CASCADE,
  completed_on date NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX checklist_completions_item_idx ON public.checklist_completions (item_id);

CREATE TABLE public.weekly_diagnostics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  week_start date NOT NULL,
  metric text NOT NULL,
  cause text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL,
  title text NOT NULL,
  category text NOT NULL DEFAULT '',
  minutes integer,
  ref_id uuid,
  occurred_on date NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.experiments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  version text NOT NULL DEFAULT 'v1',
  model text NOT NULL DEFAULT '',
  objective text NOT NULL DEFAULT '',
  prompt text NOT NULL DEFAULT '',
  config text NOT NULL DEFAULT '',
  observations text NOT NULL DEFAULT '',
  run_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  system text NOT NULL,
  version text NOT NULL DEFAULT '',
  pass_rate numeric,
  latency_ms numeric,
  cost_per_task numeric,
  failure_rate numeric,
  source text NOT NULL DEFAULT 'manual',
  notes text NOT NULL DEFAULT '',
  run_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.red_team_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  target_system text NOT NULL,
  category text NOT NULL DEFAULT 'prompt_injection',
  technique text NOT NULL DEFAULT '',
  attempt text NOT NULL DEFAULT '',
  result text NOT NULL DEFAULT 'blocked',
  observations text NOT NULL DEFAULT '',
  tested_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.lab_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL,
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  url text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  code text NOT NULL,
  title text NOT NULL DEFAULT '',
  classroom_url text NOT NULL DEFAULT '',
  next_deadline_title text NOT NULL DEFAULT '',
  next_deadline date,
  exam_title text NOT NULL DEFAULT '',
  exam_date date,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.outreach_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  company text NOT NULL DEFAULT '',
  channel text NOT NULL DEFAULT 'LinkedIn',
  date_sent date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'sent',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.update_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  item_key text NOT NULL,
  read_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, item_key)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['user_settings','projects','tasks','pins','checklist_items','checklist_completions','weekly_diagnostics','activity_log','experiments','evaluations','red_team_entries','lab_items','courses','outreach_leads','update_reads']
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "Owner reads" ON public.%I FOR SELECT TO authenticated USING (user_id = (select auth.uid()))', t);
    EXECUTE format('CREATE POLICY "Owner inserts" ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()))', t);
    EXECUTE format('CREATE POLICY "Owner updates" ON public.%I FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()))', t);
    EXECUTE format('CREATE POLICY "Owner deletes" ON public.%I FOR DELETE TO authenticated USING (user_id = (select auth.uid()))', t);
    IF t <> 'user_settings' AND t <> 'update_reads' THEN
      EXECUTE format('CREATE INDEX %I ON public.%I (user_id)', t || '_user_idx', t);
    END IF;
  END LOOP;
END $$;