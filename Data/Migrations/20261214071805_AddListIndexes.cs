using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KicksMvc.Data.Migrations
{
    /// <inheritdoc />
    // Check-first: safe on any copy, whether or not it already has these indexes.
    public partial class AddListIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Opening a conversation and marking it read look up one sender/recipient pair, newest first.
            migrationBuilder.Sql(@"
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_messages_pair' AND object_id=OBJECT_ID('dbo.messages'))
    CREATE INDEX IX_messages_pair ON dbo.messages (sender_id, recipient_id, id);");
            // The public Open Games list keeps scheduled games that start later, soonest first.
            migrationBuilder.Sql(@"
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_open_games_status_starts' AND object_id=OBJECT_ID('dbo.open_games'))
    CREATE INDEX IX_open_games_status_starts ON dbo.open_games (status, starts_at) INCLUDE (field_id);");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP INDEX IF EXISTS IX_messages_pair ON dbo.messages;");
            migrationBuilder.Sql("DROP INDEX IF EXISTS IX_open_games_status_starts ON dbo.open_games;");
        }
    }
}
