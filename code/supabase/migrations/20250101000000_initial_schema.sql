-- ===========================================
-- Enable Required Extensions
-- ===========================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ===========================================
-- BRANDS TABLE (Multi-tenant root)
-- ===========================================
CREATE TABLE brands (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  industry TEXT,
  website TEXT,

  -- Brand Voice & Guidelines
  brand_voice JSONB DEFAULT '{
    "tone": "professional",
    "personality": [],
    "forbidden_words": []
  }'::jsonb,

  -- Hormozi Customization
  hormozi_preferences JSONB DEFAULT '{
    "preferred_frameworks": [],
    "offer_types": [],
    "urgency_level": "medium"
  }'::jsonb,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_brands_created ON brands(created_at DESC);

-- ===========================================
-- PRODUCTS TABLE (per brand)
-- ===========================================
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,

  name TEXT NOT NULL,
  description TEXT,
  price DECIMAL(10,2),
  category TEXT,

  -- Hormozi Offer Components
  value_props JSONB DEFAULT '[]'::jsonb,  -- value stack items
  dream_outcome TEXT,                      -- what customer wants
  unique_mechanism TEXT,                   -- what makes it different

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_products_brand ON products(brand_id);
CREATE INDEX idx_products_category ON products(category);

-- ===========================================
-- CAMPAIGNS TABLE (isolated per brand)
-- ===========================================
CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,

  name TEXT NOT NULL,
  campaign_type TEXT, -- 'launch', 'promotion', 'nurture', 'winback'
  status TEXT DEFAULT 'draft', -- 'draft', 'active', 'completed', 'paused'

  -- Campaign Goal
  goal JSONB DEFAULT '{
    "objective": "sales",
    "target_metric": "conversions",
    "target_value": 0
  }'::jsonb,

  -- Hormozi Strategy Used
  hormozi_framework JSONB DEFAULT '{
    "primary_framework": "grand_slam_offer",
    "scarcity_type": "limited_quantity",
    "urgency_type": "limited_time",
    "guarantee": "60_day_money_back"
  }'::jsonb,

  -- Multi-Channel Content (all in one table!)
  channels JSONB DEFAULT '{
    "email": [],
    "sms": [],
    "push": [],
    "chatbot": []
  }'::jsonb,

  -- Sequence & Timing
  sequence JSONB DEFAULT '[]'::jsonb,  -- [{step: 1, channel: "email", delay: "0h", condition: null}]

  -- Performance Metrics
  metrics JSONB DEFAULT '{
    "sent": 0,
    "delivered": 0,
    "opened": 0,
    "clicked": 0,
    "converted": 0,
    "revenue": 0
  }'::jsonb,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_campaigns_brand ON campaigns(brand_id);
CREATE INDEX idx_campaigns_status ON campaigns(status);
CREATE INDEX idx_campaigns_created ON campaigns(created_at DESC);

-- ===========================================
-- CONTACTS TABLE (per brand)
-- ===========================================
CREATE TABLE contacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,

  email TEXT,
  phone TEXT,
  first_name TEXT,
  last_name TEXT,

  -- Segmentation
  tags TEXT[] DEFAULT '{}',
  segment TEXT, -- 'hot', 'warm', 'cold'

  -- Preferences
  preferences JSONB DEFAULT '{
    "email_opt_in": true,
    "sms_opt_in": false,
    "push_opt_in": false
  }'::jsonb,

  -- Engagement Score
  engagement_score INTEGER DEFAULT 0,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_contacts_brand ON contacts(brand_id);
CREATE INDEX idx_contacts_email ON contacts(email);
CREATE INDEX idx_contacts_tags ON contacts USING GIN(tags);
CREATE INDEX idx_contacts_segment ON contacts(segment);

-- ===========================================
-- HORMOZI KNOWLEDGE BASE (Vector Storage)
-- ===========================================
CREATE TABLE hormozi_knowledge (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Source
  book TEXT, -- '100m_offers', '100m_leads', '100m_money'
  chapter TEXT,
  framework_name TEXT,

  -- Content
  content TEXT NOT NULL,
  chunk_index INTEGER,

  -- Vector Embedding (for RAG)
  embedding vector(1536),  -- OpenAI ada-002 size

  -- Metadata
  metadata JSONB DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Vector similarity search index (using ivfflat)
CREATE INDEX idx_hormozi_embedding ON hormozi_knowledge
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

CREATE INDEX idx_hormozi_framework ON hormozi_knowledge(framework_name);
CREATE INDEX idx_hormozi_book ON hormozi_knowledge(book);

-- ===========================================
-- CAMPAIGN GENERATIONS (AI Agent Logs)
-- ===========================================
CREATE TABLE campaign_generations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,

  agent_name TEXT, -- 'email_agent', 'sms_agent', etc.
  input JSONB,
  output JSONB,

  -- RAG Context Used
  hormozi_context JSONB DEFAULT '[]'::jsonb, -- frameworks retrieved from RAG

  -- Performance
  tokens_used INTEGER,
  generation_time_ms INTEGER,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_generations_campaign ON campaign_generations(campaign_id);
CREATE INDEX idx_generations_agent ON campaign_generations(agent_name);

-- ===========================================
-- EXPORTS (Client Deliverables)
-- ===========================================
CREATE TABLE exports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,

  export_type TEXT, -- 'pdf_report', 'html_email', 'csv_contacts', 'zip_package'
  file_path TEXT,   -- Supabase Storage path
  file_size INTEGER,

  metadata JSONB DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_exports_campaign ON exports(campaign_id);

-- ===========================================
-- FUNCTIONS
-- ===========================================

-- Vector Similarity Search Function
CREATE OR REPLACE FUNCTION match_hormozi_knowledge(
  query_embedding vector(1536),
  match_threshold float DEFAULT 0.7,
  match_count int DEFAULT 5
)
RETURNS TABLE (
  id uuid,
  content text,
  framework_name text,
  book text,
  similarity float
)
LANGUAGE sql STABLE
AS $$
  SELECT
    id,
    content,
    framework_name,
    book,
    1 - (embedding <=> query_embedding) as similarity
  FROM hormozi_knowledge
  WHERE 1 - (embedding <=> query_embedding) > match_threshold
  ORDER BY embedding <=> query_embedding
  LIMIT match_count;
$$;

-- Auto-update timestamp function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for auto-updating timestamps
CREATE TRIGGER update_brands_updated_at BEFORE UPDATE ON brands
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON campaigns
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ===========================================
-- ROW LEVEL SECURITY (Optional - for multi-user access)
-- ===========================================

-- Enable RLS (commented out for now - can enable later)
-- ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE products ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
