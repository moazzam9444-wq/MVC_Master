using KicksMvc.Data;
using KicksMvc.Services.WorldFootball;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.AspNetCore.Identity;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Authentication;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authentication;
using System.Threading.RateLimiting;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Bookings;
using Microsoft.AspNetCore.DataProtection;
var builder = WebApplication.CreateBuilder(args);
// Keys that sign the login cookie, booking quotes and protected links survive restarts and redeploys.
// They live in App_Data/keys (never committed) unless DataProtection:KeysPath points elsewhere, and are encrypted for this Windows account.
var keyFolder = builder.Configuration["DataProtection:KeysPath"] is { Length: > 0 } configuredKeys ? configuredKeys : Path.Combine(builder.Environment.ContentRootPath, "App_Data", "keys");
var dataProtection = builder.Services.AddDataProtection().SetApplicationName("KicksMvc").PersistKeysToFileSystem(new DirectoryInfo(keyFolder));
if (OperatingSystem.IsWindows()) dataProtection.ProtectKeysWithDpapi();
// Database documentation and demo pages (which list demo accounts) are open on the local presentation only; elsewhere they are for administrators.
builder.Services.AddAuthorizationBuilder().AddPolicy("InternalPages", policy => policy.RequireAssertion(context =>
    builder.Environment.IsDevelopment() || context.User.IsInRole("admin")));
if(args.Contains("--stripe-test-listener")||args.Contains("--stripe-local-listener"))
{
    Environment.ExitCode=await KicksMvc.Services.Payments.StripeTestListener.RunAsync(builder.Configuration,builder.Environment,args.Contains("--stripe-test-listener"));
    return;
}
// Read-only sandbox preflight. Exits before database registration or web hosting.
if (args.Contains("--verify-stripe-sandbox"))
{
    Environment.ExitCode = await KicksMvc.Services.Payments.StripeSandboxPreflight.RunAsync(
        builder.Configuration, builder.Environment);
    return;
}
builder.Services.AddControllersWithViews(options =>
{
    options.Filters.Add(new AutoValidateAntiforgeryTokenAttribute());
    options.Filters.Add(new ResponseCacheAttribute { NoStore = true, Location = ResponseCacheLocation.None });
});
if (args.Contains("--verify-model") || args.Contains("--verify-model-details"))
{
    using var db = new KicksDbContext(new DbContextOptionsBuilder<KicksDbContext>().UseSqlServer("Server=unused;Database=Kicks;Integrated Security=True").Options);
    if (args.Contains("--verify-model-details"))
    {
        Console.WriteLine(KicksMvc.Data.Diagnostics.KicksModelInspection.Describe(db, args.Contains("--verify-model-behavior")));
        return;
    }
    var entities = db.Model.GetEntityTypes().ToList();
    Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(new { Tables = entities.Count, Columns = entities.Sum(e => e.GetProperties().Count()), Relationships = entities.Sum(e => e.GetForeignKeys().Count()) }));
    return;
}
var connection = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("Configure ConnectionStrings:DefaultConnection before starting KICKS.");
builder.Services.AddDbContext<KicksDbContext>(options => options.UseSqlServer(connection));
builder.Services.AddIdentity<User, IdentityRole<int>>(options =>
{
    options.Stores.SchemaVersion = IdentitySchemaVersions.Version2;
    options.User.RequireUniqueEmail = true;
    options.Password.RequiredLength = 8;
    options.Password.RequireDigit = true;
    options.Password.RequireLowercase = false;
    options.Password.RequireUppercase = false;
    options.Password.RequireNonAlphanumeric = false;
    // Lockout stops password guessing without letting a stranger keep someone else locked out for long:
    // 10 wrong passwords lock the account for 5 minutes (sign-in is also limited per address by the rate limiter).
    options.Lockout.MaxFailedAccessAttempts = 10;
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
    options.Lockout.AllowedForNewUsers = true;
}).AddEntityFrameworkStores<KicksDbContext>().AddDefaultTokenProviders()
    .AddSignInManager<KicksSignInManager>().AddPasswordValidator<LetterPasswordValidator>()
    .AddClaimsPrincipalFactory<KicksClaimsPrincipalFactory>();
// Google credentials are loaded from configuration (User Secrets locally).
var googleClientId = builder.Configuration["Authentication:Google:ClientId"];
var googleClientSecret = builder.Configuration["Authentication:Google:ClientSecret"];
if (!string.IsNullOrWhiteSpace(googleClientId) && !string.IsNullOrWhiteSpace(googleClientSecret))
{
    builder.Services.AddAuthentication().AddGoogle(options =>
    {
        options.ClientId = googleClientId;
        options.ClientSecret = googleClientSecret;
        options.SignInScheme = IdentityConstants.ExternalScheme;
        options.UsePkce = true;
        options.SaveTokens = false;
        options.ClaimActions.MapJsonKey("google:email_verified", "email_verified", System.Security.Claims.ClaimValueTypes.Boolean);
        options.Events.OnRemoteFailure = context =>
        {
            context.HandleResponse();
            context.Response.Redirect("/auth/login?googleError=1");
            return Task.CompletedTask;
        };
    });
}
builder.Services.ConfigureExternalCookie(options => options.ExpireTimeSpan = TimeSpan.FromMinutes(10));
builder.Services.AddScoped<OwnershipDocumentStore>();
builder.Services.AddScoped<FieldService>();
builder.Services.AddScoped<KicksMvc.Services.Teams.TeamService>();
builder.Services.AddScoped<KicksMvc.Services.Teams.TeamLogoStore>();
builder.Services.AddScoped<KicksMvc.Services.Activities.ActivityRules>();
builder.Services.AddScoped<KicksMvc.Services.Activities.OpenGameService>();
builder.Services.AddScoped<KicksMvc.Services.Activities.ChallengeService>();
builder.Services.AddScoped<KicksMvc.Services.Tournaments.TournamentService>();
builder.Services.AddScoped<FieldImageStore>();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddMemoryCache();
builder.Services.AddSingleton(sp => FootballDataSettings.Load(sp.GetRequiredService<IConfiguration>()));
builder.Services.AddSingleton<WorldCache>();
builder.Services.AddHttpClient<FootballDataClient>(http => http.Timeout = TimeSpan.FromSeconds(10))
    .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { AllowAutoRedirect = false, UseCookies = false })
    .RemoveAllLoggers();
builder.Services.AddTransient<WorldFootballService>();
builder.Services.AddScoped<BookingService>();
builder.Services.AddScoped<KicksMvc.Services.Workspace.WorkspaceService>();
builder.Services.AddScoped<KicksMvc.Services.Payments.SandboxSettings>();
builder.Services.AddScoped<KicksMvc.Services.Payments.PaymentReservations>();
builder.Services.AddScoped<KicksMvc.Services.Payments.StripePaymentService>();
builder.Services.AddSingleton<KicksMvc.Services.Payments.CliqDemoSettings>();
builder.Services.AddScoped<KicksMvc.Services.Payments.CliqDemoPaymentService>();
builder.Services.AddScoped<KicksMvc.Services.Payments.PaymentSelectionService>();
// JoPACC CliQ sandbox: off unless JoPacc:Enabled is true in Development (see JopaccSettings).
builder.Services.AddSingleton<KicksMvc.Services.Payments.JopaccSettings>();
builder.Services.AddHttpClient<KicksMvc.Services.Payments.JopaccClient>((sp,client)=>client.Timeout=TimeSpan.FromSeconds(sp.GetRequiredService<KicksMvc.Services.Payments.JopaccSettings>().TimeoutSeconds));
builder.Services.AddScoped<KicksMvc.Services.Payments.JopaccPaymentService>();
builder.Services.AddHostedService<KicksMvc.Services.Payments.PaymentExpiryWorker>();
// Explicit reference-data initialization only; no account or schema changes.
if(args.Contains("--initialize-field-amenities"))
{
    using var host=builder.Build();
    if(!host.Environment.IsDevelopment())throw new InvalidOperationException("Reference initialization is Development-only.");
    using var scope=host.Services.CreateScope();var db=scope.ServiceProvider.GetRequiredService<KicksDbContext>();
    foreach(var name in new[]{"Floodlights","Parking","Changing rooms","Showers","Seating","Water"})
        if(!db.Amenities.Any(a=>a.Name==name))db.Amenities.Add(new Amenity{Name=name});
    await db.SaveChangesAsync();Console.WriteLine("Field amenity reference data initialized.");return;
}
builder.Services.Configure<SecurityStampValidatorOptions>(options => options.ValidationInterval = TimeSpan.Zero);
builder.Services.ConfigureApplicationCookie(options =>
{
    options.LoginPath = "/auth/login";
    options.AccessDeniedPath = "/auth/access-denied";
    options.ReturnUrlParameter = "returnTo";
    options.Cookie.Name = "Kicks.Identity";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Lax;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
    options.ExpireTimeSpan = TimeSpan.FromHours(2);
    options.SlidingExpiration = true;
    options.Events.OnValidatePrincipal = AccountAccess.ValidateCookieAsync;
    // Page visits still go to the login page; script and API calls get a status code and a JSON message instead.
    static bool WantsPage(HttpContext c) => HttpMethods.IsGet(c.Request.Method) && !c.Request.Path.StartsWithSegments("/api") &&
        c.Request.Headers.Accept.ToString().Contains("text/html", StringComparison.OrdinalIgnoreCase);
    options.Events.OnRedirectToLogin = context =>
    {
        if (WantsPage(context.HttpContext)) { context.Response.Redirect(context.RedirectUri); return Task.CompletedTask; }
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return context.Response.WriteAsJsonAsync(new { message = "Your session has ended. Sign in again to continue." });
    };
    options.Events.OnRedirectToAccessDenied = context =>
    {
        if (WantsPage(context.HttpContext)) { context.Response.Redirect(context.RedirectUri); return Task.CompletedTask; }
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return context.Response.WriteAsJsonAsync(new { message = "Your account cannot do this. Sign in with the right account." });
    };
});
builder.Services.AddAntiforgery(options =>
{
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
});
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        var feedbackRequest=context.HttpContext.Request.Path=="/feedback";
        context.HttpContext.Response.Headers.RetryAfter = feedbackRequest?"300":"60";
        context.HttpContext.Response.ContentType = "text/plain; charset=utf-8";
        await context.HttpContext.Response.WriteAsync(feedbackRequest?"Too many feedback submissions. Wait a few minutes and try again.":"Too many requests. Wait one minute and try again.", cancellationToken);
    };
    options.AddPolicy("authentication", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown", _ => new FixedWindowRateLimiterOptions
        { PermitLimit = 30, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    options.AddPolicy("feedback", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown", _ => new FixedWindowRateLimiterOptions
        { PermitLimit = 5, Window = TimeSpan.FromMinutes(5), QueueLimit = 0 }));
    options.AddPolicy("messages", context => RateLimitPartition.GetFixedWindowLimiter(
        context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? "anonymous", _ => new FixedWindowRateLimiterOptions
        { PermitLimit = 30, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    // New reservations per signed-in player (Bookings:CreatesPerMinute, default 20). Holds are also capped in BookingService.
    options.AddPolicy("bookings", context => RateLimitPartition.GetFixedWindowLimiter(
        context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? "anonymous", _ => new FixedWindowRateLimiterOptions
        { PermitLimit = Math.Max(1, context.RequestServices.GetRequiredService<IConfiguration>().GetValue("Bookings:CreatesPerMinute", 20)), Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
});
// Explicit CLI only. This branch is never invoked by ordinary application startup.
if (args.Contains("--provision-admin"))
{
    using var host = builder.Build();
    Environment.ExitCode = await DevelopmentAdminProvisioning.RunAsync(host.Services, host.Environment);
    return;
}
builder.Services.AddHttpClient<KicksMvc.Services.Assistant.AssistantAiService>(client => { client.BaseAddress=new Uri(builder.Configuration["Assistant:OllamaUrl"] ?? "http://127.0.0.1:11434/"); client.Timeout=TimeSpan.FromSeconds(30); }).ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { UseProxy=false, ConnectTimeout=TimeSpan.FromSeconds(3) }).AddHttpMessageHandler(()=>new KicksMvc.Services.Assistant.AssistantModelGate(builder.Configuration.GetValue("Assistant:MaxConcurrentModelCalls",2)));
builder.Services.AddScoped<KicksMvc.Services.Assistant.PitchPlannerService>();
builder.Services.AddSingleton<KicksMvc.Services.Assistant.AssistantKnowledgeService>();
builder.Services.AddHttpClient("AssistantLocal",c=>{c.BaseAddress=new Uri(builder.Configuration["Assistant:OllamaUrl"]??"http://127.0.0.1:11434/");c.Timeout=TimeSpan.FromSeconds(55);}).ConfigurePrimaryHttpMessageHandler(()=>new SocketsHttpHandler{UseProxy=false,ConnectTimeout=TimeSpan.FromSeconds(3)}).AddHttpMessageHandler(()=>new KicksMvc.Services.Assistant.AssistantModelGate(builder.Configuration.GetValue("Assistant:MaxConcurrentModelCalls",2)));
builder.Services.AddSingleton<KicksMvc.Services.Assistant.AssistantHybridRetrieval>();
builder.Services.AddHttpClient<KicksMvc.Services.Assistant.AssistantPlanner>(client => { client.BaseAddress=new Uri(builder.Configuration["Assistant:OllamaUrl"] ?? "http://127.0.0.1:11434/");client.Timeout=TimeSpan.FromSeconds(35); }).ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { UseProxy=false, ConnectTimeout=TimeSpan.FromSeconds(3) }).AddHttpMessageHandler(()=>new KicksMvc.Services.Assistant.AssistantModelGate(builder.Configuration.GetValue("Assistant:MaxConcurrentModelCalls",2)));
builder.Services.AddScoped<KicksMvc.Services.Assistant.AssistantOrchestrator>();
builder.Services.AddScoped<KicksMvc.Services.Assistant.AssistantConversationService>();
builder.Services.AddSingleton<KicksMvc.Services.Assistant.AssistantDecisionPolicy>();
builder.Services.AddHttpClient<KicksMvc.Services.Assistant.AssistantGroundedWriter>(c=>{c.BaseAddress=new Uri(builder.Configuration["Assistant:OllamaUrl"]??"http://127.0.0.1:11434/");c.Timeout=TimeSpan.FromSeconds(45);}).ConfigurePrimaryHttpMessageHandler(()=>new SocketsHttpHandler{UseProxy=false,ConnectTimeout=TimeSpan.FromSeconds(3)}).AddHttpMessageHandler(()=>new KicksMvc.Services.Assistant.AssistantModelGate(builder.Configuration.GetValue("Assistant:MaxConcurrentModelCalls",2)));
builder.Services.AddSingleton<KicksMvc.Services.Assistant.AssistantConversationStore>();
builder.Services.AddHttpClient<KicksMvc.Services.Assistant.AssistantTurnPlanner>(client=>{client.BaseAddress=new Uri(builder.Configuration["Assistant:OllamaUrl"]??"http://127.0.0.1:11434/");client.Timeout=TimeSpan.FromSeconds(50);}).ConfigurePrimaryHttpMessageHandler(()=>new SocketsHttpHandler{UseProxy=false,ConnectTimeout=TimeSpan.FromSeconds(3)}).AddHttpMessageHandler(()=>new KicksMvc.Services.Assistant.AssistantModelGate(builder.Configuration.GetValue("Assistant:MaxConcurrentModelCalls",2)));
builder.Services.AddScoped<KicksMvc.Services.Assistant.AssistantWebsiteReadService>();
builder.Services.AddSingleton<KicksMvc.Services.Assistant.AssistantReferenceService>();
builder.Services.AddScoped<KicksMvc.Services.Assistant.AssistantDiscoveryService>();
builder.Services.AddRateLimiter(o => o.AddPolicy("assistant", context => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(context.Connection.RemoteIpAddress?.ToString() ?? "local", _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions { PermitLimit=12, Window=TimeSpan.FromMinutes(1), QueueLimit=0 })));
var app = builder.Build();
app.Use(async(context,next)=>
{
    context.Response.Headers.XContentTypeOptions="nosniff";
    context.Response.Headers.XFrameOptions="DENY";
    context.Response.Headers["Referrer-Policy"]="strict-origin-when-cross-origin";
    // Narrow rules that the site's own pages already meet: no plugins, no foreign <base>, no framing,
    // and browser features only where a page uses them (location for "near me", camera and mic for Jitsi meetings).
    var worldImages = context.Request.Path.StartsWithSegments("/world-football") ? "; img-src 'self' data: https://crests.football-data.org" : "";
    context.Response.Headers.ContentSecurityPolicy="object-src 'none'; base-uri 'self'; frame-ancestors 'none'"+worldImages+(context.RequestServices.GetRequiredService<IWebHostEnvironment>().IsDevelopment()?"":"; upgrade-insecure-requests");
    context.Response.Headers["Permissions-Policy"]="geolocation=(self), camera=(self \"https://meet.jit.si\"), microphone=(self \"https://meet.jit.si\"), display-capture=(self \"https://meet.jit.si\"), fullscreen=(self \"https://meet.jit.si\"), payment=(), usb=(), serial=(), bluetooth=()";
    await next();
});
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/error");
    app.UseHsts();
    app.UseHttpsRedirection();
}
// An unexpected error on an API or script request answers in JSON (and is logged) instead of an HTML error page.
app.Use(async (context, next) =>
{
    try { await next(); }
    catch (Exception error) when (!context.Response.HasStarted && !context.RequestAborted.IsCancellationRequested &&
        (context.Request.Path.StartsWithSegments("/api") || !context.Request.Headers.Accept.ToString().Contains("text/html", StringComparison.OrdinalIgnoreCase)))
    {
        context.RequestServices.GetRequiredService<ILogger<Program>>().LogError(error, "Unhandled error on {Method} {Path}", context.Request.Method, context.Request.Path.Value);
        context.Response.Clear();
        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await context.Response.WriteAsJsonAsync(new { message = "Something went wrong on our side. Try again in a moment." });
    }
});
var types = new FileExtensionContentTypeProvider();
app.UseWhen(context=>HttpMethods.IsGet(context.Request.Method) &&
    context.Request.Headers.Accept.ToString().Contains("text/html",StringComparison.OrdinalIgnoreCase) &&
    !context.Request.Path.StartsWithSegments("/api"),
    branch=>branch.UseStatusCodePagesWithReExecute("/status/{0}"));
types.Mappings[".sql"] = "text/plain; charset=utf-8";
// The schema file follows the same rule as the documentation page.
app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/database") && !app.Environment.IsDevelopment() &&
        (await context.AuthenticateAsync(IdentityConstants.ApplicationScheme)).Principal?.IsInRole("admin") != true)
    { context.Response.StatusCode = StatusCodes.Status404NotFound; return; }
    await next();
});
app.Use(async (context, next) =>
{
    var target = KicksMvc.Services.CleanPageRoutes.Canonical(context.Request.Path.Value);
    if (target is not null)
    {
        if (HttpMethods.IsGet(context.Request.Method) || HttpMethods.IsHead(context.Request.Method))
        {
            context.Response.Redirect(context.Request.PathBase + target + context.Request.QueryString, permanent: true);
            return;
        }
        context.Request.Path = target;
    }
    await next();
});
app.UseStaticFiles(new StaticFileOptions { ContentTypeProvider = types });
app.UseRouting();
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();
// After a request that cancelled unpaid payments has committed, close their Stripe Checkout pages right away,
// so nobody can pay for a reservation that was just cancelled. The 15-second sweep stays as the fallback.
app.Use(async (context, next) =>
{
    await next();
    if (HttpMethods.IsGet(context.Request.Method) || HttpMethods.IsHead(context.Request.Method)) return;
    var reservations = context.RequestServices.GetService<KicksMvc.Services.Payments.PaymentReservations>();
    if (reservations is null || reservations.Cancelled.Count == 0) return;
    try { await context.RequestServices.GetRequiredService<KicksMvc.Services.Payments.StripePaymentService>().CloseCancelled(reservations.Cancelled); }
    catch (Exception error) { context.RequestServices.GetRequiredService<ILogger<Program>>().LogWarning(error, "Closing cancelled checkout pages failed; the payment sweep will retry."); }
});
app.MapControllers();
app.Run();

public partial class Program { }
