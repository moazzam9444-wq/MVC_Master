-- READ-ONLY inspection of a payment YOU selected in Postman.
-- Choose the current demo catalog in SSMS. No resets, schema changes or data writes.
-- Paste identifiers locally. Never paste Stripe API keys or webhook secrets here.
SET NOCOUNT ON;
DECLARE @ExpectedDatabase sysname = N'Kicks_BookingTest_20261204_b28f2026';
DECLARE @PaymentId uniqueidentifier = NULL; -- e.g. 'GUID copied from paymentId'
DECLARE @BookingId int = NULL;             -- optional booking ID, including a free booking
DECLARE @EventId varchar(255) = NULL;      -- optional actual Stripe TEST EventId (evt_...)

IF DB_NAME() <> @ExpectedDatabase OR DB_NAME() = N'Kicks'
    THROW 51000, 'Select the explicit demo catalog named in @ExpectedDatabase first.', 1;
IF @PaymentId IS NULL AND @BookingId IS NULL
    THROW 51000, 'Set your own selected paymentId or bookingId before running SELECTs.', 1;

IF @PaymentId IS NULL AND @BookingId IS NOT NULL
    SELECT @PaymentId = Id FROM dbo.gateway_payments WHERE BookingId = @BookingId;

-- 1. Merchant obligation, authoritative amounts and linked business state.
SELECT p.Id AS PaymentId, p.PayerId, p.BookingId, p.RegistrationId, p.GameParticipantId,
       p.AmountJod, p.UsdPerJod, p.AmountUsdCents, p.Currency,
       CAST(ROUND(p.AmountJod * p.UsdPerJod * 100, 0) AS bigint) AS ExpectedUsdCents,
       CASE WHEN p.AmountUsdCents = CAST(ROUND(p.AmountJod * p.UsdPerJod * 100, 0) AS bigint)
            THEN 'Matches stored conversion' ELSE 'Investigate conversion' END AS ConversionCheck,
       p.Status AS GatewayStatus, p.HoldExpiresAt, p.CreatedAt, p.PaidAt, p.FinancialReview,
       CASE WHEN p.Status = 'Pending' AND p.HoldExpiresAt > SYSDATETIMEOFFSET()
            THEN 1 ELSE 0 END AS HoldActiveNow,
       CASE WHEN p.BookingId IS NULL THEN 0 ELSE 1 END
       + CASE WHEN p.RegistrationId IS NULL THEN 0 ELSE 1 END
       + CASE WHEN p.GameParticipantId IS NULL THEN 0 ELSE 1 END AS TargetCountMustBeOne,
       b.status AS BookingStatus, b.user_id AS BookingPlayerId, b.price AS BookingPriceJod,
       b.starts_at AS BookingStartsAt, b.ends_at AS BookingEndsAt,
       b.payment_deadline AS BookingDeadline, b.challenge_id AS ChallengeId,
       c.status AS ChallengeStatus,
       r.status AS RegistrationStatus, r.tournament_id AS TournamentId,
       r.captain_id AS RegistrationCaptainId, r.payment_deadline AS RegistrationDeadline,
       gp.status AS ParticipantStatus, gp.user_id AS ParticipantPlayerId,
       gp.game_id AS GameId, g.player_fee AS PublishedPlayerFeeJod,
       d.MessageId AS LocalSimulationReference, d.Status AS SimulationStatus,
       d.IsSimulated, d.Attempts AS SimulationOutcomeAttempts
FROM dbo.gateway_payments p
LEFT JOIN dbo.bookings b ON b.id = p.BookingId
LEFT JOIN dbo.challenges c ON c.id = b.challenge_id
LEFT JOIN dbo.tournament_registrations r ON r.id = p.RegistrationId
LEFT JOIN dbo.game_participants gp ON gp.id = p.GameParticipantId
LEFT JOIN dbo.open_games g ON g.id = gp.game_id
LEFT JOIN dbo.cliq_demo_payments d ON d.PaymentId = p.Id
WHERE p.Id = @PaymentId;

-- 2. Stripe references. Session/intent IDs are transaction references, not API keys.
-- A normal CliQ-only obligation should have zero rows here.
SELECT Id AS CheckoutAttemptId, PaymentId, SessionId, PaymentIntentId,
       Status AS AttemptStatus, CreatedAt
FROM dbo.stripe_checkout_attempts
WHERE PaymentId = @PaymentId
ORDER BY CreatedAt, Id;

-- 3. Explicit local simulation state. Not proof of a bank transfer or Stripe capture.
SELECT PaymentId, MessageId, Status, IsSimulated, Attempts, CreatedAt, UpdatedAt
FROM dbo.cliq_demo_payments
WHERE PaymentId = @PaymentId;

-- 4. All obligations for this SAME business target (historical re-registration/rejoin may add rows).
SELECT q.Id, q.PayerId, q.BookingId, q.RegistrationId, q.GameParticipantId,
       q.Status, q.AmountJod, q.CreatedAt, q.HoldExpiresAt
FROM dbo.gateway_payments p
JOIN dbo.gateway_payments q ON
      (p.BookingId IS NOT NULL AND q.BookingId = p.BookingId)
   OR (p.RegistrationId IS NOT NULL AND q.RegistrationId = p.RegistrationId)
   OR (p.GameParticipantId IS NOT NULL AND q.GameParticipantId = p.GameParticipantId)
WHERE p.Id = @PaymentId
ORDER BY q.CreatedAt, q.Id;

-- For a booking there must be one obligation total; for a registration/seat, at most one Pending.
SELECT COUNT(*) AS ObligationsForSameTarget,
       SUM(CASE WHEN q.Status = 'Pending' THEN 1 ELSE 0 END) AS PendingObligationsMustBeAtMostOne
FROM dbo.gateway_payments p
JOIN dbo.gateway_payments q ON
      (p.BookingId IS NOT NULL AND q.BookingId = p.BookingId)
   OR (p.RegistrationId IS NOT NULL AND q.RegistrationId = p.RegistrationId)
   OR (p.GameParticipantId IS NOT NULL AND q.GameParticipantId = p.GameParticipantId)
WHERE p.Id = @PaymentId;

-- 5. Optional free/paid booking inspection, bounded to the explicit booking/payment selected above.
SELECT b.id, b.user_id, b.field_id, b.starts_at, b.ends_at, b.duration_minutes,
       b.price, b.status, b.payment_deadline, b.cancellation_reason,
       (SELECT COUNT(*) FROM dbo.gateway_payments p WHERE p.BookingId = b.id) AS PaymentObligations
FROM dbo.bookings b
WHERE b.id = @BookingId OR b.id = (SELECT BookingId FROM dbo.gateway_payments WHERE Id = @PaymentId);

-- 6. Optional exact event audit. There is no payment FK on this table;
-- supply a known event tied to the selected test session, rather than guessing a recent global event.
SELECT EventId, EventType, ProcessedAt, Outcome
FROM dbo.stripe_webhook_events
WHERE @EventId IS NOT NULL AND EventId = @EventId;

-- Natural expiry/webhook delivery is asynchronous. Re-read after maintenance has run.
-- Later legitimate business cancellation/completion can change target status after payment.
