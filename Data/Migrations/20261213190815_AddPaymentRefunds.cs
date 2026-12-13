using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KicksMvc.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddPaymentRefunds : Migration
    {
        /// <inheritdoc />
        // Check-first: safe on any copy, whether or not it already has these changes.
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF COL_LENGTH('dbo.gateway_payments','RefundId') IS NULL
    ALTER TABLE dbo.gateway_payments ADD RefundId varchar(64) NULL;
IF COL_LENGTH('dbo.gateway_payments','RefundedAt') IS NULL
    ALTER TABLE dbo.gateway_payments ADD RefundedAt datetimeoffset NULL;");
            migrationBuilder.Sql(@"
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name='CK_gateway_status' AND parent_object_id=OBJECT_ID('dbo.gateway_payments') AND definition LIKE '%Refunded%')
BEGIN
    IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name='CK_gateway_status' AND parent_object_id=OBJECT_ID('dbo.gateway_payments'))
        ALTER TABLE dbo.gateway_payments DROP CONSTRAINT CK_gateway_status;
    ALTER TABLE dbo.gateway_payments ADD CONSTRAINT CK_gateway_status CHECK ([Status] IN ('Pending','Paid','Expired','Cancelled','Refunded'));
END");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Refunded rows go back to Paid and stay flagged for review, so no record is lost.
            migrationBuilder.Sql(@"
IF COL_LENGTH('dbo.gateway_payments','RefundId') IS NOT NULL
    EXEC('UPDATE dbo.gateway_payments SET Status=''Paid'', FinancialReview=1 WHERE Status=''Refunded''');
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name='CK_gateway_status' AND parent_object_id=OBJECT_ID('dbo.gateway_payments'))
    ALTER TABLE dbo.gateway_payments DROP CONSTRAINT CK_gateway_status;
ALTER TABLE dbo.gateway_payments ADD CONSTRAINT CK_gateway_status CHECK ([Status] IN ('Pending','Paid','Expired','Cancelled'));
IF COL_LENGTH('dbo.gateway_payments','RefundId') IS NOT NULL
    ALTER TABLE dbo.gateway_payments DROP COLUMN RefundId;
IF COL_LENGTH('dbo.gateway_payments','RefundedAt') IS NOT NULL
    ALTER TABLE dbo.gateway_payments DROP COLUMN RefundedAt;");
        }
    }
}
