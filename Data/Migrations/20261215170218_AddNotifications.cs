using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KicksMvc.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddNotifications : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF OBJECT_ID(N'dbo.notifications', N'U') IS NULL
                CREATE TABLE dbo.notifications (
                    Id bigint IDENTITY PRIMARY KEY,
                    UserId int NOT NULL REFERENCES dbo.users(id) ON DELETE CASCADE,
                    Type varchar(48) NOT NULL,
                    Data nvarchar(4000) NOT NULL CHECK (ISJSON(Data) = 1),
                    Link nvarchar(256) NOT NULL,
                    ReadAt datetimeoffset NULL,
                    CreatedAt datetimeoffset NOT NULL
                );
                IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.notifications')
                    AND name = N'IX_notifications_UserId_ReadAt_CreatedAt')
                CREATE INDEX IX_notifications_UserId_ReadAt_CreatedAt ON dbo.notifications(UserId, ReadAt, CreatedAt DESC);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "notifications",
                schema: "dbo");
        }
    }
}
