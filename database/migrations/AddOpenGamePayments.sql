-- Additive upgrade: existing bookings, tournament entries and participants stay intact.
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
BEGIN TRANSACTION;
IF COL_LENGTH('dbo.gateway_payments','GameParticipantId') IS NULL
    ALTER TABLE dbo.gateway_payments ADD GameParticipantId int NULL;
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_gateway_payments_game_participants_GameParticipantId')
    ALTER TABLE dbo.gateway_payments WITH CHECK ADD CONSTRAINT FK_gateway_payments_game_participants_GameParticipantId
        FOREIGN KEY (GameParticipantId) REFERENCES dbo.game_participants(id);
ALTER TABLE dbo.gateway_payments DROP CONSTRAINT CK_gateway_target;
ALTER TABLE dbo.gateway_payments WITH CHECK ADD CONSTRAINT CK_gateway_target CHECK
    ((CASE WHEN BookingId IS NULL THEN 0 ELSE 1 END) + (CASE WHEN RegistrationId IS NULL THEN 0 ELSE 1 END) + (CASE WHEN GameParticipantId IS NULL THEN 0 ELSE 1 END) = 1);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.gateway_payments') AND name='IX_gateway_payments_GameParticipantId')
    CREATE UNIQUE INDEX IX_gateway_payments_GameParticipantId ON dbo.gateway_payments(GameParticipantId)
        WHERE GameParticipantId IS NOT NULL AND Status='Pending';
ALTER TABLE dbo.game_participants DROP CONSTRAINT CK_game_participants_status_enum;
ALTER TABLE dbo.game_participants WITH CHECK ADD CONSTRAINT CK_game_participants_status_enum CHECK (status IN ('Joined','Left','Pending'));
COMMIT;
