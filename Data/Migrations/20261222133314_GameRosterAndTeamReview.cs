using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KicksMvc.Data.Migrations
{
    /// <inheritdoc />
    public partial class GameRosterAndTeamReview : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF COL_LENGTH('dbo.teams','PendingApproval') IS NULL
                    ALTER TABLE dbo.teams ADD PendingApproval bit NOT NULL DEFAULT 0;
                IF COL_LENGTH('dbo.open_games','RecruitmentSent') IS NULL
                    ALTER TABLE dbo.open_games ADD RecruitmentSent bit NOT NULL DEFAULT 0;
                IF COL_LENGTH('dbo.game_participants','WaitingForRoster') IS NULL
                    ALTER TABLE dbo.game_participants ADD WaitingForRoster bit NOT NULL DEFAULT 0;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "PendingApproval",
                schema: "dbo",
                table: "teams");

            migrationBuilder.DropColumn(
                name: "RecruitmentSent",
                schema: "dbo",
                table: "open_games");

            migrationBuilder.DropColumn(
                name: "WaitingForRoster",
                schema: "dbo",
                table: "game_participants");
        }
    }
}
