-- Add profile_photo to users
ALTER TABLE users ADD COLUMN profile_photo VARCHAR(255);
-- Add image_url to posts
ALTER TABLE posts ADD COLUMN image_url VARCHAR(255);
