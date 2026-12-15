using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KicksMvc.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddJopaccPayments : Migration
    {
        /// <inheritdoc />
        // Check-first: safe on any copy, whether or not it already has this table.
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF OBJECT_ID(N'dbo.jopacc_payments', N'U') IS NULL
                CREATE TABLE dbo.jopacc_payments (
                    PaymentId uniqueidentifier NOT NULL CONSTRAINT PK_jopacc_payments PRIMARY KEY,
                    EndToEndId varchar(64) NOT NULL,
                    MessageId varchar(100) NULL,
                    InstructionId varchar(100) NULL,
                    ConfirmationId varchar(100) NULL,
                    Status varchar(16) NOT NULL,
                    Attempts int NOT NULL,
                    LastError nvarchar(200) NULL,
                    CreatedAt datetimeoffset NOT NULL,
                    UpdatedAt datetimeoffset NOT NULL,
                    CONSTRAINT FK_jopacc_payments_gateway_payments_PaymentId FOREIGN KEY (PaymentId) REFERENCES dbo.gateway_payments(Id),
                    CONSTRAINT CK_jopacc_attempts CHECK ([Attempts] >= 1),
                    CONSTRAINT CK_jopacc_status CHECK ([Status] IN ('Creating','Initiated','Confirming','Paid','Failed','Cancelled','Expired'))
                );
                """);
            migrationBuilder.Sql("""
                IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_jopacc_payments_EndToEndId' AND object_id = OBJECT_ID(N'dbo.jopacc_payments'))
                    CREATE UNIQUE INDEX IX_jopacc_payments_EndToEndId ON dbo.jopacc_payments(EndToEndId);
                IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_jopacc_payments_MessageId' AND object_id = OBJECT_ID(N'dbo.jopacc_payments'))
                    CREATE UNIQUE INDEX IX_jopacc_payments_MessageId ON dbo.jopacc_payments(MessageId) WHERE [MessageId] IS NOT NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("IF OBJECT_ID(N'dbo.jopacc_payments', N'U') IS NOT NULL DROP TABLE dbo.jopacc_payments;");
        }
    }
}
