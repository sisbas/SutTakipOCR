-- Create table for storing OCR data as key-value pairs with JSON values
CREATE TABLE IF NOT EXISTS ocr_data (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  value JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index on key for faster lookups
CREATE INDEX IF NOT EXISTS idx_ocr_data_key ON ocr_data(key);

-- Create index on created_at for time-based queries
CREATE INDEX IF NOT EXISTS idx_ocr_data_created_at ON ocr_data(created_at);

-- Create function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger to automatically update updated_at on row updates
DROP TRIGGER IF EXISTS update_ocr_data_updated_at ON ocr_data;
CREATE TRIGGER update_ocr_data_updated_at
    BEFORE UPDATE ON ocr_data
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
