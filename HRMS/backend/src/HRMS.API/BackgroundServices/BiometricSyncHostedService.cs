using HRMS.Application.Interfaces;

namespace HRMS.API.BackgroundServices;

/// <summary>
/// Periodic background heartbeat worker for Pull-mode Biometric Terminals (Hikvision ISAPI / Suprema BioStar).
/// </summary>
public class BiometricSyncHostedService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<BiometricSyncHostedService> _logger;

    public BiometricSyncHostedService(IServiceScopeFactory scopeFactory, ILogger<BiometricSyncHostedService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(25), stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var m2 = scope.ServiceProvider.GetRequiredService<IMilestone2Service>();
                var devices = await m2.GetBiometricDevicesAsync(stoppingToken);
                foreach (var dev in devices.Where(d => d.IsActive && string.Equals(d.ConnectionProtocol, "Pull", StringComparison.OrdinalIgnoreCase)))
                {
                    await m2.PollDeviceNowAsync(dev.Id, "BiometricSyncDaemon", stoppingToken);
                }
            }
            catch (Exception ex)
            {
                _logger.LogDebug(ex, "Biometric sync cycle skipped.");
            }

            try
            {
                await Task.Delay(TimeSpan.FromMinutes(10), stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }
}
