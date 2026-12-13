using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KicksMvc.Data.Migrations
{
    /// <summary>
    /// Brings any KICKS database up to the payment schema the code expects: Open Game payments
    /// (database/migrations/AddOpenGamePayments.sql) and the CliQ demo ledger
    /// (database/migrations/AddCliqDemoPayments.sql). Every step checks first, so databases that
    /// already ran those scripts are left as they are. The CliQ demo itself stays switched off
    /// unless CliqDemo:Enabled is set in Development; the table only has to exist because
    /// bookings, commission and payment pages look it up.
    /// </summary>
    public partial class SyncPaymentSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF COL_LENGTH('dbo.gateway_payments','GameParticipantId') IS NULL
                    ALTER TABLE dbo.gateway_payments ADD GameParticipantId int NULL;
                """);
            migrationBuilder.Sql("""
                IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_gateway_payments_game_participants_GameParticipantId')
                    ALTER TABLE dbo.gateway_payments WITH CHECK ADD CONSTRAINT FK_gateway_payments_game_participants_GameParticipantId
                        FOREIGN KEY (GameParticipantId) REFERENCES dbo.game_participants(id);
                IF OBJECT_ID('dbo.CK_gateway_target','C') IS NOT NULL
                    ALTER TABLE dbo.gateway_payments DROP CONSTRAINT CK_gateway_target;
                ALTER TABLE dbo.gateway_payments WITH CHECK ADD CONSTRAINT CK_gateway_target CHECK
                    ((CASE WHEN BookingId IS NULL THEN 0 ELSE 1 END) + (CASE WHEN RegistrationId IS NULL THEN 0 ELSE 1 END) + (CASE WHEN GameParticipantId IS NULL THEN 0 ELSE 1 END) = 1);
                IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.gateway_payments') AND name='IX_gateway_payments_GameParticipantId')
                    CREATE UNIQUE INDEX IX_gateway_payments_GameParticipantId ON dbo.gateway_payments(GameParticipantId)
                        WHERE GameParticipantId IS NOT NULL AND Status='Pending';
                IF OBJECT_ID('dbo.CK_game_participants_status_enum','C') IS NOT NULL
                    ALTER TABLE dbo.game_participants DROP CONSTRAINT CK_game_participants_status_enum;
                ALTER TABLE dbo.game_participants WITH CHECK ADD CONSTRAINT CK_game_participants_status_enum CHECK (status IN ('Joined','Left','Pending'));
                """);
            migrationBuilder.Sql("""
                IF OBJECT_ID(N'dbo.cliq_demo_payments', N'U') IS NULL
                CREATE TABLE dbo.cliq_demo_payments (
                    PaymentId uniqueidentifier NOT NULL CONSTRAINT PK_cliq_demo_payments PRIMARY KEY,
                    MessageId nvarchar(80) NOT NULL CONSTRAINT UQ_cliq_demo_message UNIQUE,
                    Status nvarchar(16) NOT NULL,
                    IsSimulated bit NOT NULL CONSTRAINT DF_cliq_demo_simulated DEFAULT 1,
                    Attempts int NOT NULL CONSTRAINT DF_cliq_demo_attempts DEFAULT 0,
                    CreatedAt datetimeoffset(7) NOT NULL,
                    UpdatedAt datetimeoffset(7) NOT NULL,
                    CONSTRAINT FK_cliq_demo_gateway FOREIGN KEY (PaymentId) REFERENCES dbo.gateway_payments(Id),
                    CONSTRAINT CK_cliq_demo_status CHECK (Status IN (N'Pending',N'Failed',N'SimulatedPaid',N'Cancelled',N'Expired')),
                    CONSTRAINT CK_cliq_demo_simulated CHECK (IsSimulated = 1),
                    CONSTRAINT CK_cliq_demo_attempts CHECK (Attempts >= 0)
                );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF OBJECT_ID(N'dbo.cliq_demo_payments', N'U') IS NOT NULL DROP TABLE dbo.cliq_demo_payments;
                IF OBJECT_ID('dbo.CK_game_participants_status_enum','C') IS NOT NULL
                    ALTER TABLE dbo.game_participants DROP CONSTRAINT CK_game_participants_status_enum;
                ALTER TABLE dbo.game_participants WITH CHECK ADD CONSTRAINT CK_game_participants_status_enum CHECK (status IN ('Joined','Left'));
                IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.gateway_payments') AND name='IX_gateway_payments_GameParticipantId')
                    DROP INDEX IX_gateway_payments_GameParticipantId ON dbo.gateway_payments;
                IF OBJECT_ID('dbo.CK_gateway_target','C') IS NOT NULL
                    ALTER TABLE dbo.gateway_payments DROP CONSTRAINT CK_gateway_target;
                ALTER TABLE dbo.gateway_payments WITH CHECK ADD CONSTRAINT CK_gateway_target CHECK
                    ((CASE WHEN BookingId IS NULL THEN 0 ELSE 1 END) + (CASE WHEN RegistrationId IS NULL THEN 0 ELSE 1 END) = 1);
                IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_gateway_payments_game_participants_GameParticipantId')
                    ALTER TABLE dbo.gateway_payments DROP CONSTRAINT FK_gateway_payments_game_participants_GameParticipantId;
                """);
            migrationBuilder.Sql("""
                IF COL_LENGTH('dbo.gateway_payments','GameParticipantId') IS NOT NULL
                    ALTER TABLE dbo.gateway_payments DROP COLUMN GameParticipantId;
                """);
        }
    }
}
