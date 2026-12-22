-- v0.108.34 诸葛孔明传账号跨设备云存档（每账号 3 个槽位）
CREATE TABLE IF NOT EXISTS kongming_save (
  userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL,
  payload TEXT NOT NULL,
  savedAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL,
  PRIMARY KEY (userId, slot)
);