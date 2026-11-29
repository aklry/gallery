-- Existing picture.tags holds the final selection, including manually entered words.
ALTER TABLE tag MODIFY tagName VARCHAR(512) NOT NULL;
CREATE TEMPORARY TABLE tag_digit (n INT PRIMARY KEY);
INSERT INTO tag_digit VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9);
-- MySQL 5.7 cannot open one temporary table twice in a join.
CREATE TEMPORARY TABLE tag_tens AS SELECT n FROM tag_digit;
CREATE TEMPORARY TABLE tag_positions AS
SELECT units.n + 10 * tens.n + 100 * hundreds.n AS n
FROM tag_digit units CROSS JOIN tag_tens tens CROSS JOIN (SELECT 0 n UNION ALL SELECT 1) hundreds;
-- A VARCHAR(512) JSON array can hold at most 170 string elements.
CREATE TEMPORARY TABLE saved_picture_tags (
    pictureId VARCHAR(256) NOT NULL,
    userId VARCHAR(256) NOT NULL,
    tagName VARCHAR(512) NOT NULL,
    PRIMARY KEY (pictureId, tagName)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;
INSERT INTO saved_picture_tags (pictureId, userId, tagName)
SELECT DISTINCT id, userId, TRIM(JSON_UNQUOTE(item))
FROM (
    SELECT p.id, p.userId, JSON_EXTRACT(IF(JSON_VALID(p.tags), p.tags, '[]'), CONCAT('$[', pos.n, ']')) AS item
    FROM picture p JOIN tag_positions pos
      ON pos.n < JSON_LENGTH(IF(JSON_VALID(p.tags), p.tags, '[]'))
    WHERE JSON_TYPE(IF(JSON_VALID(p.tags), p.tags, '[]')) = 'ARRAY'
) extracted
WHERE JSON_TYPE(item) = 'STRING' AND TRIM(JSON_UNQUOTE(item)) <> ''
ON DUPLICATE KEY UPDATE pictureId = saved_picture_tags.pictureId;

INSERT INTO tag (id, tagName, userId)
SELECT UUID(), tagName, MIN(userId) FROM saved_picture_tags GROUP BY tagName
ON DUPLICATE KEY UPDATE isDelete = 0;
DELETE pt FROM picture_tag pt
LEFT JOIN tag t ON t.id = pt.tagId
LEFT JOIN saved_picture_tags s ON s.pictureId = pt.pictureId AND s.tagName = t.tagName
WHERE s.pictureId IS NULL;
INSERT INTO picture_tag (id, pictureId, tagId)
SELECT UUID(), s.pictureId, t.id FROM saved_picture_tags s JOIN tag t ON t.tagName = s.tagName
LEFT JOIN picture_tag pt ON pt.pictureId = s.pictureId AND pt.tagId = t.id
WHERE pt.id IS NULL;
COMMIT;

DROP TEMPORARY TABLE saved_picture_tags, tag_positions, tag_tens, tag_digit;
-- Usage is now counted from visible pictures at query time.
ALTER TABLE tag DROP INDEX idx_useCount, DROP COLUMN useCount;
