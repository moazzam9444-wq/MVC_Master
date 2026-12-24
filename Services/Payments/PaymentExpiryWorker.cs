namespace KicksMvc.Services.Payments;

public sealed class PaymentExpiryWorker(IServiceScopeFactory scopes,ILogger<PaymentExpiryWorker> logger):BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer=new PeriodicTimer(TimeSpan.FromSeconds(15));
        while(!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var recruitment = scopes.CreateScope();
                await recruitment.ServiceProvider.GetRequiredService<KicksMvc.Services.Activities.OpenGameService>().Recruit();
            }
            catch (Exception ex) { logger.LogError(ex, "Open game recruitment failed"); }
            try{using var scope=scopes.CreateScope();await scope.ServiceProvider.GetRequiredService<StripePaymentService>().Sweep();await scope.ServiceProvider.GetRequiredService<CliqDemoPaymentService>().Sweep();await scope.ServiceProvider.GetRequiredService<JopaccPaymentService>().Sweep();}
            catch(OperationCanceledException)when(stoppingToken.IsCancellationRequested){break;}
            catch(Exception e){logger.LogWarning("Sandbox hold maintenance will retry. No payment success was inferred. {Reason}",PaymentLog.Describe(e));}
            try{using var scope=scopes.CreateScope();var sp=scope.ServiceProvider;await KicksMvc.Services.Bookings.BookingService.CompleteEndedAsync(sp.GetRequiredService<KicksMvc.Data.KicksDbContext>(),sp.GetRequiredService<TimeProvider>().GetUtcNow());}
            catch(OperationCanceledException)when(stoppingToken.IsCancellationRequested){break;}
            catch(Exception e){logger.LogWarning("Completing ended bookings will retry. {Reason}",e.Message);}
            try{if(!await timer.WaitForNextTickAsync(stoppingToken))break;}catch(OperationCanceledException){break;}
        }
    }
}
