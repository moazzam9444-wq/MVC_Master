using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KicksMvc.Data.Migrations
{
    /// <inheritdoc />
    public partial class AllowUnscheduledTournamentAdvancement : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_tournament_matches_phase6_result",
                schema: "dbo",
                table: "tournament_matches");

            migrationBuilder.AddCheckConstraint(
                name: "CK_tournament_matches_phase6_result",
                schema: "dbo",
                table: "tournament_matches",
                sql: "[status] <> 'Completed' OR ([winner_registration_id] IS NOT NULL AND ([is_bye]=1 OR ([home_score] IS NULL AND [away_score] IS NULL AND [home_penalties] IS NULL AND [away_penalties] IS NULL) OR ([starts_at] IS NOT NULL AND [duration_minutes] IS NOT NULL AND [home_score] IS NOT NULL AND [away_score] IS NOT NULL AND (([home_score]<>[away_score] AND [home_penalties] IS NULL AND [away_penalties] IS NULL) OR ([home_score]=[away_score] AND [home_penalties] IS NOT NULL AND [away_penalties] IS NOT NULL AND [home_penalties]<>[away_penalties])))))");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_tournament_matches_phase6_result",
                schema: "dbo",
                table: "tournament_matches");

            migrationBuilder.AddCheckConstraint(
                name: "CK_tournament_matches_phase6_result",
                schema: "dbo",
                table: "tournament_matches",
                sql: "[status] <> 'Completed' OR ([winner_registration_id] IS NOT NULL AND ([is_bye]=1 OR ([starts_at] IS NOT NULL AND [duration_minutes] IS NOT NULL AND (([home_score] IS NULL AND [away_score] IS NULL AND [home_penalties] IS NULL AND [away_penalties] IS NULL) OR ([home_score] IS NOT NULL AND [away_score] IS NOT NULL AND (([home_score]<>[away_score] AND [home_penalties] IS NULL AND [away_penalties] IS NULL) OR ([home_score]=[away_score] AND [home_penalties] IS NOT NULL AND [away_penalties] IS NOT NULL AND [home_penalties]<>[away_penalties])))))))");
        }
    }
}
