-- Additive, idempotent academic-demo ledger. Run explicitly on an isolated demo database.
SET XACT_ABORT ON;
IF DB_NAME() NOT LIKE N'Kicks[_]BookingTest[_]%'
    THROW 51000, 'CliQ demo installation requires an isolated Kicks_BookingTest database.', 1;
BEGIN TRANSACTION;
IF OBJECT_ID(N'dbo.cliq_demo_payments', N'U') IS NULL
BEGIN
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
END;
COMMIT;
