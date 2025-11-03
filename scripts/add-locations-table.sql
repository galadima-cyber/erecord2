-- ============================================================================
-- Add Locations Table for Attendance Sessions
-- ============================================================================

-- Create locations table
CREATE TABLE IF NOT EXISTS locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lecturer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  radius INTEGER DEFAULT 50, -- in meters
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(lecturer_id, name)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_locations_lecturer ON locations(lecturer_id);
CREATE INDEX IF NOT EXISTS idx_locations_active ON locations(is_active);
CREATE INDEX IF NOT EXISTS idx_locations_created ON locations(created_at DESC);

-- Enable RLS on locations table
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "locations_select_own" ON locations;
DROP POLICY IF EXISTS "locations_insert_own" ON locations;
DROP POLICY IF EXISTS "locations_update_own" ON locations;
DROP POLICY IF EXISTS "locations_delete_own" ON locations;
DROP POLICY IF EXISTS "locations_select_admin" ON locations;

-- Lecturers can view their own locations
CREATE POLICY "locations_select_own" ON locations
  FOR SELECT USING (lecturer_id = auth.uid());

-- Admins can view all locations
CREATE POLICY "locations_select_admin" ON locations
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Lecturers can create locations
CREATE POLICY "locations_insert_own" ON locations
  FOR INSERT WITH CHECK (
    lecturer_id = auth.uid() AND EXISTS (
      SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('lecturer', 'admin')
    )
  );

-- Lecturers can update their own locations
CREATE POLICY "locations_update_own" ON locations
  FOR UPDATE USING (lecturer_id = auth.uid());

-- Lecturers can delete their own locations
CREATE POLICY "locations_delete_own" ON locations
  FOR DELETE USING (lecturer_id = auth.uid());

-- Add trigger for updated_at
CREATE TRIGGER IF NOT EXISTS update_locations_updated_at BEFORE UPDATE ON locations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Grant permissions
GRANT ALL ON locations TO authenticated;

-- Success message
DO $$
BEGIN
  RAISE NOTICE '✅ Locations table created successfully!';
  RAISE NOTICE '🔒 RLS policies applied';
  RAISE NOTICE '📍 Ready to manage class locations!';
END $$;
