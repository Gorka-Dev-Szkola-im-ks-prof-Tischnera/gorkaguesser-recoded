-- Who caused a notification: the friend who sent the request, the player who
-- sent the gift. The notification panel draws that player's chip (avatar with
-- frame, styled name, tag) next to the text. Null for system notifications
-- (moderation, announcements, rewards) and for every row written before this.
--
-- No foreign key, like the User.equipped*Id slots: the panel resolves the id
-- through lib/cosmetics.ts and simply shows no chip when the account is gone,
-- so deleting a user never has to touch other people's notifications.
-- Idempotent: a no-op where the column already exists.
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "actorId" INTEGER;
