#nullable enable
using System.Net.Http;
using System.Collections.Concurrent;
using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace NomadExeMonitor;

internal static class MonitorService
{
    public static async Task<Snapshot> BuildSnapshotAsync(
        NomadClient client,
        Options options,
        CancellationToken cancellationToken)
    {
        var warnings = new ConcurrentQueue<string>();

        var allocations = await client.GetAllocationsAsync(options.Namespace, cancellationToken);
        var currentAllocations = SelectCurrentAllocations(allocations);

        if (!string.IsNullOrWhiteSpace(options.JobFilter))
        {
            currentAllocations = currentAllocations
                .Where(a => ContainsIgnoreCase(a.JobID, options.JobFilter!))
                .ToList();
        }

        if (!string.IsNullOrWhiteSpace(options.ServerFilter))
        {
            currentAllocations = currentAllocations
                .Where(a => ContainsIgnoreCase(a.NodeName ?? string.Empty, options.ServerFilter!))
                .ToList();
        }

        var jobKeys = currentAllocations
            .Select(a => new JobKey(a.Namespace ?? "default", a.JobID))
            .Distinct()
            .ToList();

        var versionsByJob = new ConcurrentDictionary<JobKey, JobVersionsResponse>();

        await AsyncUtil.ForEachBoundedAsync(
            jobKeys,
            options.Parallelism,
            async key =>
            {
                try
                {
                    var versions = await client.GetJobVersionsAsync(key.Namespace, key.JobID, cancellationToken);
                    versionsByJob[key] = versions;
                }
                catch (NomadApiException ex) when (ex.StatusCode == HttpStatusCode.NotFound)
                {
                    warnings.Enqueue($"Job versions not found: {key.Namespace}/{key.JobID}; allocation snapshot fallback will be used.");
                }
            },
            cancellationToken);

        // Normally the exact JobVersion is available from /versions. If it is not
        // (for example after deregistration/GC timing), fetch only those allocations
        // individually and use the Job snapshot embedded in the allocation.
        var fallbackJobByAllocation = new ConcurrentDictionary<string, JobDefinition>();
        var unresolved = currentAllocations
            .Where(a => !TryResolveJob(a, versionsByJob, out _))
            .ToList();

        await AsyncUtil.ForEachBoundedAsync(
            unresolved,
            options.Parallelism,
            async alloc =>
            {
                try
                {
                    var detail = await client.GetAllocationAsync(alloc.ID, cancellationToken);
                    if (detail.Job is not null)
                        fallbackJobByAllocation[alloc.ID] = detail.Job;
                }
                catch (NomadApiException ex) when (ex.StatusCode == HttpStatusCode.NotFound)
                {
                    warnings.Enqueue($"Allocation detail no longer exists: {ShortId(alloc.ID)} ({alloc.Name}).");
                }
            },
            cancellationToken);

        var rows = new List<AppRow>();
        bool incomplete = false;

        foreach (var alloc in currentAllocations)
        {
            JobDefinition? job = null;
            if (!TryResolveJob(alloc, versionsByJob, out job))
                fallbackJobByAllocation.TryGetValue(alloc.ID, out job);

            if (job is null)
            {
                incomplete = true;
                warnings.Enqueue($"Could not resolve job definition for allocation {ShortId(alloc.ID)} ({alloc.Namespace}/{alloc.JobID}, version {alloc.JobVersion}).");
                continue;
            }

            var group = job.TaskGroups?.FirstOrDefault(g =>
                string.Equals(g.Name, alloc.TaskGroup, StringComparison.Ordinal));

            if (group?.Tasks is null) { incomplete=true; continue; }

            foreach (var task in group.Tasks)
            {
                if (!string.Equals(task.Driver, "raw_exec", StringComparison.OrdinalIgnoreCase))
                    continue;

                var command = TaskConfig.GetString(task.Config, "command");
                if (string.IsNullOrWhiteSpace(command))
                    continue;

                TaskState? taskState = null;
                alloc.TaskStates?.TryGetValue(task.Name, out taskState);

                var status = StatusClassifier.Classify(alloc, taskState);
                var lastEvent = taskState?.Events?
                    .OrderByDescending(e => e.Time)
                    .FirstOrDefault();

                var row = new AppRow
                {
                    Slot = JsonSerializer.Serialize(new[]{alloc.Namespace??"default",alloc.JobID,alloc.TaskGroup,
                        string.IsNullOrWhiteSpace(alloc.Name)?alloc.ID:alloc.Name,task.Name,
                        IsPerNodeJob(alloc.JobType)?NodeIdentity(alloc):""}),
                    Exe = TaskConfig.GetExecutableName(command),
                    Command = command,
                    Job = alloc.JobID,
                    Namespace = alloc.Namespace ?? "default",
                    Group = alloc.TaskGroup,
                    Task = task.Name,
                    Server = alloc.NodeName ?? "(unknown)",
                    Status = status,
                    Restarts = taskState?.Restarts ?? 0,
                    StartedAt = NormalizeDate(taskState?.StartedAt),
                    FinishedAt = NormalizeDate(taskState?.FinishedAt),
                    LastEvent = lastEvent?.Type ?? string.Empty,
                    LastEventMessage = EventText(lastEvent),
                    AllocationId = alloc.ID,
                    AllocationName = alloc.Name,
                    JobVersion = alloc.JobVersion,
                    DesiredStatus = alloc.DesiredStatus,
                    ClientStatus = alloc.ClientStatus
                };

                if (options.OnlyProblems && row.Status == AppStatus.Running)
                    continue;

                rows.Add(row);
            }
        }

        rows = rows
            .OrderBy(r => StatusClassifier.SortOrder(r.Status))
            .ThenBy(r => r.Exe, StringComparer.OrdinalIgnoreCase)
            .ThenBy(r => r.Job, StringComparer.OrdinalIgnoreCase)
            .ThenBy(r => r.Server, StringComparer.OrdinalIgnoreCase)
            .ToList();

        return new Snapshot
        {
            Incomplete = incomplete,
            GeneratedAt = DateTimeOffset.Now,
            NomadAddress = client.Address,
            Namespace = options.Namespace,
            Rows = rows,
            Warnings = warnings.Distinct().OrderBy(x => x).ToList()
        };
    }

    private static bool TryResolveJob(
        Allocation alloc,
        ConcurrentDictionary<JobKey, JobVersionsResponse> versionsByJob,
        out JobDefinition? job)
    {
        var key = new JobKey(alloc.Namespace ?? "default", alloc.JobID);
        job = null;

        if (!versionsByJob.TryGetValue(key, out var response) || response.Versions is null)
            return false;

        job = response.Versions.FirstOrDefault(v => v.Version == alloc.JobVersion);
        return job is not null;
    }

    private static List<Allocation> SelectCurrentAllocations(List<Allocation> allocations)
    {
        // Allocation names are stable logical slots such as job.group[0].
        // For system/sysbatch jobs, however, the same logical slot exists once per
        // eligible node, so the node must also be part of the identity. For other job
        // types it must not be included, otherwise a reschedule to another node would
        // leave the old allocation visible as another current row.
        //
        // During rolling updates/reschedules several historical allocations can exist
        // for the same identity. Prefer the leaf of NextAllocation if that relationship
        // is available; otherwise select the newest ModifyIndex/ModifyTime.
        return allocations
            .GroupBy(a => new
            {
                Namespace = a.Namespace ?? "default",
                a.JobID,
                a.TaskGroup,
                Node = IsPerNodeJob(a.JobType) ? NodeIdentity(a) : string.Empty,
                Identity = string.IsNullOrWhiteSpace(a.Name) ? a.ID : a.Name
            })
            .Select(group =>
            {
                var ids = group.Select(a => a.ID).ToHashSet(StringComparer.OrdinalIgnoreCase);
                var leaves = group
                    .Where(a => string.IsNullOrWhiteSpace(a.NextAllocation) || !ids.Contains(a.NextAllocation!))
                    .ToList();

                var candidates = leaves.Count > 0 ? leaves : group.ToList();
                return candidates
                    .OrderByDescending(a => a.ModifyIndex)
                    .ThenByDescending(a => a.ModifyTime)
                    .ThenByDescending(a => a.CreateIndex)
                    .First();
            })
            .ToList();
    }

    private static bool IsPerNodeJob(string? jobType) =>
        string.Equals(jobType, "system", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(jobType, "sysbatch", StringComparison.OrdinalIgnoreCase);

    private static string NodeIdentity(Allocation allocation)
    {
        if (!string.IsNullOrWhiteSpace(allocation.NodeID))
            return allocation.NodeID;

        if (!string.IsNullOrWhiteSpace(allocation.NodeName))
            return allocation.NodeName;

        // Do not collapse allocations when Nomad omitted both node fields.
        return allocation.ID;
    }

    private static DateTimeOffset? NormalizeDate(DateTimeOffset? value)
    {
        if (value is null || value.Value.Year <= 1)
            return null;
        return value;
    }

    private static string EventText(TaskEvent? e)
    {
        if (e is null)
            return string.Empty;

        var value = FirstNonEmpty(
            e.DisplayMessage,
            e.DriverError,
            e.SetupError,
            e.RestartReason,
            e.Message,
            e.KillReason);

        return SingleLine(value ?? string.Empty);
    }

    private static string? FirstNonEmpty(params string?[] values) =>
        values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));

    private static string SingleLine(string value) =>
        value.Replace('\r', ' ').Replace('\n', ' ').Trim();

    private static bool ContainsIgnoreCase(string source, string value) =>
        source.Contains(value, StringComparison.OrdinalIgnoreCase);

    private static string ShortId(string id) => id.Length <= 8 ? id : id[..8];
}

internal static class StatusClassifier
{
    public static AppStatus Classify(Allocation allocation, TaskState? task)
    {
        if (task?.Failed == true)
            return AppStatus.Failed;

        if (EqualsAny(allocation.ClientStatus, "failed", "lost"))
            return AppStatus.Failed;

        if (task is not null)
        {
            if (EqualsAny(task.State, "running"))
                return AppStatus.Running;

            if (EqualsAny(task.State, "pending"))
                return AppStatus.Pending;

            if (EqualsAny(task.State, "dead"))
            {
                if (EqualsAny(allocation.DesiredStatus, "stop") ||
                    EqualsAny(allocation.ClientStatus, "complete"))
                    return AppStatus.Stopped;

                return AppStatus.Failed;
            }
        }

        if (EqualsAny(allocation.DesiredStatus, "stop"))
            return AppStatus.Stopped;

        if (EqualsAny(allocation.ClientStatus, "pending"))
            return AppStatus.Pending;

        if (EqualsAny(allocation.ClientStatus, "unknown"))
            return AppStatus.Unknown;

        return AppStatus.Unknown;
    }

    public static int SortOrder(AppStatus status) => status switch
    {
        AppStatus.Failed => 0,
        AppStatus.Unknown => 1,
        AppStatus.Pending => 2,
        AppStatus.Stopped => 3,
        AppStatus.Running => 4,
        _ => 9
    };

    private static bool EqualsAny(string? value, params string[] expected) =>
        expected.Any(x => string.Equals(value, x, StringComparison.OrdinalIgnoreCase));
}

internal static class TaskConfig
{
    public static string? GetString(Dictionary<string, JsonElement>? config, string name)
    {
        if (config is null || !config.TryGetValue(name, out var element))
            return null;

        return element.ValueKind switch
        {
            JsonValueKind.String => element.GetString(),
            JsonValueKind.Number => element.ToString(),
            _ => element.ToString()
        };
    }

    public static string GetExecutableName(string command)
    {
        var value = command.Trim().Trim('"', '\'');
        value = value.Replace('\\', '/');
        var slash = value.LastIndexOf('/');
        return slash >= 0 ? value[(slash + 1)..] : value;
    }
}

internal sealed class NomadClient : IDisposable
{
    private readonly HttpClient _http;
    private readonly JsonSerializerOptions _jsonOptions;

    public string Address { get; }

    public NomadClient(Options options, JsonSerializerOptions jsonOptions)
    {
        _jsonOptions = jsonOptions;
        Address = options.Address.TrimEnd('/');

        var handler = BuildHandler(options);
        _http = new HttpClient(handler)
        {
            BaseAddress = new Uri(Address + "/", UriKind.Absolute),
            Timeout = TimeSpan.FromSeconds(options.TimeoutSeconds)
        };

        _http.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        _http.DefaultRequestHeaders.UserAgent.ParseAdd("NomadExeMonitor/1.0");

        if (!string.IsNullOrWhiteSpace(options.Token))
            _http.DefaultRequestHeaders.Add("X-Nomad-Token", options.Token);
    }

    public Task<List<Allocation>> GetAllocationsAsync(string ns, CancellationToken ct) =>
        GetAsync<List<Allocation>>(
            "v1/allocations",
            new Dictionary<string, string?>
            {
                ["namespace"] = ns,
                ["task_states"] = "true",
                ["reverse"] = "true"
            },
            ct);

    public Task<JobVersionsResponse> GetJobVersionsAsync(string ns, string jobId, CancellationToken ct) =>
        GetAsync<JobVersionsResponse>(
            $"v1/job/{Uri.EscapeDataString(jobId)}/versions",
            new Dictionary<string, string?> { ["namespace"] = ns, ["diffs"] = "false" },
            ct);

    public Task<AllocationDetail> GetAllocationAsync(string allocationId, CancellationToken ct) =>
        GetAsync<AllocationDetail>(
            $"v1/allocation/{Uri.EscapeDataString(allocationId)}",
            null,
            ct);

    private async Task<T> GetAsync<T>(
        string path,
        Dictionary<string, string?>? query,
        CancellationToken ct)
    {
        var uri = BuildUri(path, query);
        using var response = await _http.GetAsync(uri, HttpCompletionOption.ResponseHeadersRead, ct);
        var body = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            var snippet = body.Length > 500 ? body[..500] + "…" : body;
            throw new NomadApiException(response.StatusCode, $"GET {uri} -> {(int)response.StatusCode} {response.ReasonPhrase}. {snippet}");
        }

        try
        {
            return JsonSerializer.Deserialize<T>(body, _jsonOptions)
                ?? throw new NomadApiException(response.StatusCode, $"GET {uri} returned an empty JSON payload.");
        }
        catch (JsonException ex)
        {
            throw new NomadApiException(response.StatusCode, $"Invalid JSON from GET {uri}: {ex.Message}", ex);
        }
    }

    private static string BuildUri(string path, Dictionary<string, string?>? query)
    {
        if (query is null || query.Count == 0)
            return path;

        var items = query
            .Where(kv => kv.Value is not null)
            .Select(kv => $"{Uri.EscapeDataString(kv.Key)}={Uri.EscapeDataString(kv.Value!)}");
        return path + "?" + string.Join("&", items);
    }

    private static HttpClientHandler BuildHandler(Options options)
    {
        var handler = new HttpClientHandler {AllowAutoRedirect=false,UseCookies=false};

        if (!string.IsNullOrWhiteSpace(options.ClientCert) || !string.IsNullOrWhiteSpace(options.ClientKey))
        {
            if (string.IsNullOrWhiteSpace(options.ClientCert) || string.IsNullOrWhiteSpace(options.ClientKey))
                throw new UsageException("Both NOMAD_CLIENT_CERT/--client-cert and NOMAD_CLIENT_KEY/--client-key are required together.");

            var cert = X509Certificate2.CreateFromPemFile(options.ClientCert, options.ClientKey);
            handler.ClientCertificates.Add(cert);
        }

        if (options.SkipTlsVerify)throw new UsageException("NOMAD_SKIP_VERIFY を解除してください。");
        if (!string.IsNullOrWhiteSpace(options.CaCert))
        {
            var root = X509Certificate2.CreateFromPem(File.ReadAllText(options.CaCert));
            handler.ServerCertificateCustomValidationCallback = (_, certificate, provided, errors) =>
            {
                if (certificate is null || (errors & System.Net.Security.SslPolicyErrors.RemoteCertificateNameMismatch)!=0)
                    return false;

                using var chain = new X509Chain();
                chain.ChainPolicy.ApplicationPolicy.Add(new System.Security.Cryptography.Oid("1.3.6.1.5.5.7.3.1"));
                if(provided!=null)foreach(var item in provided.ChainElements.Cast<X509ChainElement>().Skip(1))chain.ChainPolicy.ExtraStore.Add(item.Certificate);
                chain.ChainPolicy.TrustMode = X509ChainTrustMode.CustomRootTrust;
                chain.ChainPolicy.CustomTrustStore.Add(root);
                return chain.Build(certificate);
            };
        }

        return handler;
    }

    public void Dispose() => _http.Dispose();
}

internal static class AsyncUtil
{
    public static async Task ForEachBoundedAsync<T>(
        IEnumerable<T> source,
        int parallelism,
        Func<T, Task> action,
        CancellationToken cancellationToken)
    {
        using var semaphore = new SemaphoreSlim(parallelism);
        var tasks = source.Select(async item =>
        {
            await semaphore.WaitAsync(cancellationToken);
            try
            {
                await action(item);
            }
            finally
            {
                semaphore.Release();
            }
        }).ToList();

        await Task.WhenAll(tasks);
    }
}

internal sealed class Options
{
    public string Address { get; private set; } = Env("NOMAD_ADDR") ?? "http://127.0.0.1:4646";
    public string? Token { get; private set; } = Env("NOMAD_TOKEN");
    public string Namespace { get; private set; } = Env("NOMAD_NAMESPACE") ?? "*";
    public string? CaCert { get; private set; } = Env("NOMAD_CACERT");
    public string? ClientCert { get; private set; } = Env("NOMAD_CLIENT_CERT");
    public string? ClientKey { get; private set; } = Env("NOMAD_CLIENT_KEY");
    public bool SkipTlsVerify { get; private set; } = EnvBool("NOMAD_SKIP_VERIFY");
    public int TimeoutSeconds { get; private set; } = 15;
    public int Parallelism { get; private set; } = 8;
    public int WatchSeconds { get; private set; }
    public OutputFormat Format { get; private set; } = OutputFormat.Table;
    public bool Wide { get; private set; }
    public bool Verbose { get; private set; }
    public bool OnlyProblems { get; private set; }
    public bool NoFailExit { get; private set; }
    public bool Help { get; private set; }
    public string? JobFilter { get; private set; }
    public string? ServerFilter { get; private set; }

    public static Options Parse(string[] args)
    {
        var o = new Options();

        for (var i = 0; i < args.Length; i++)
        {
            var arg = args[i];
            string NextValue()
            {
                if (++i >= args.Length)
                    throw new UsageException($"Missing value after {arg}.");
                return args[i];
            }

            switch (arg)
            {
                case "-h":
                case "--help": o.Help = true; break;
                case "--addr": o.Address = NextValue(); break;
                case "--token": o.Token = NextValue(); break;
                case "--namespace": o.Namespace = NextValue(); break;
                case "--ca-cert": o.CaCert = NextValue(); break;
                case "--client-cert": o.ClientCert = NextValue(); break;
                case "--client-key": o.ClientKey = NextValue(); break;
                case "--skip-tls-verify": o.SkipTlsVerify = true; break;
                case "--timeout": o.TimeoutSeconds = ParsePositiveInt(NextValue(), arg); break;
                case "--parallel": o.Parallelism = ParsePositiveInt(NextValue(), arg); break;
                case "--watch": o.WatchSeconds = ParsePositiveInt(NextValue(), arg); break;
                case "--wide": o.Wide = true; break;
                case "--verbose": o.Verbose = true; break;
                case "--only-problems": o.OnlyProblems = true; break;
                case "--no-fail-exit": o.NoFailExit = true; break;
                case "--job": o.JobFilter = NextValue(); break;
                case "--server": o.ServerFilter = NextValue(); break;
                case "--format":
                    o.Format = NextValue().ToLowerInvariant() switch
                    {
                        "table" => OutputFormat.Table,
                        "json" => OutputFormat.Json,
                        "csv" => OutputFormat.Csv,
                        _ => throw new UsageException("--format must be table, json, or csv.")
                    };
                    break;
                default:
                    throw new UsageException($"Unknown option: {arg}");
            }
        }

        if (!Uri.TryCreate(o.Address, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
            throw new UsageException("Nomad address must be an absolute http:// or https:// URL.");

        return o;
    }

    private static int ParsePositiveInt(string value, string option)
    {
        if (!int.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out var result) || result <= 0)
            throw new UsageException($"{option} must be a positive integer.");
        return result;
    }

    private static string? Env(string name) => Environment.GetEnvironmentVariable(name);

    private static bool EnvBool(string name)
    {
        var value = Env(name);
        return string.Equals(value, "1", StringComparison.OrdinalIgnoreCase) ||
               string.Equals(value, "true", StringComparison.OrdinalIgnoreCase) ||
               string.Equals(value, "yes", StringComparison.OrdinalIgnoreCase);
    }
}

internal sealed class UsageException(string message) : Exception(message) { }

internal sealed class NomadApiException : Exception
{
    public HttpStatusCode StatusCode { get; }

    public NomadApiException(HttpStatusCode statusCode, string message) : base(message) => StatusCode = statusCode;
    public NomadApiException(HttpStatusCode statusCode, string message, Exception inner) : base(message, inner) => StatusCode = statusCode;
}

internal enum OutputFormat { Table, Json, Csv }
internal enum AppStatus { Running, Stopped, Failed, Pending, Unknown }
internal readonly record struct JobKey(string Namespace, string JobID);

internal sealed class Snapshot
{
    public bool Incomplete {get; set;}
    public DateTimeOffset GeneratedAt { get; set; }
    public string NomadAddress { get; set; } = "";
    public string Namespace { get; set; } = "";
    public List<AppRow> Rows { get; set; } = [];
    public List<string> Warnings { get; set; } = [];
}

internal sealed class AppRow
{
    public string Slot {get;set;}="";
    public string Exe { get; set; } = "";
    public string Command { get; set; } = "";
    public string Job { get; set; } = "";
    public string Namespace { get; set; } = "";
    public string Group { get; set; } = "";
    public string Task { get; set; } = "";
    public string Server { get; set; } = "";
    public AppStatus Status { get; set; }
    public int Restarts { get; set; }
    public DateTimeOffset? StartedAt { get; set; }
    public DateTimeOffset? FinishedAt { get; set; }
    public string LastEvent { get; set; } = "";
    public string LastEventMessage { get; set; } = "";
    public string AllocationId { get; set; } = "";
    public string AllocationName { get; set; } = "";
    public long JobVersion { get; set; }
    public string DesiredStatus { get; set; } = "";
    public string ClientStatus { get; set; } = "";
}

internal class Allocation
{
    public string ID { get; set; } = "";
    public string Name { get; set; } = "";
    public string JobID { get; set; } = "";
    public string JobType { get; set; } = "";
    public string? Namespace { get; set; }
    public string TaskGroup { get; set; } = "";
    public string? NodeID { get; set; }
    public string? NodeName { get; set; }
    public string DesiredStatus { get; set; } = "";
    public string ClientStatus { get; set; } = "";
    public long JobVersion { get; set; }
    public long CreateIndex { get; set; }
    public long ModifyIndex { get; set; }
    public long ModifyTime { get; set; }
    public string? PreviousAllocation { get; set; }
    public string? NextAllocation { get; set; }
    public Dictionary<string, TaskState>? TaskStates { get; set; }
}

internal sealed class AllocationDetail : Allocation
{
    public JobDefinition? Job { get; set; }
}

internal sealed class TaskState
{
    public string State { get; set; } = "";
    public bool Failed { get; set; }
    public DateTimeOffset? StartedAt { get; set; }
    public DateTimeOffset? FinishedAt { get; set; }
    public DateTimeOffset? LastRestart { get; set; }
    public int Restarts { get; set; }
    public List<TaskEvent>? Events { get; set; }
}

internal sealed class TaskEvent
{
    public string Type { get; set; } = "";
    public long Time { get; set; }
    public string? DisplayMessage { get; set; }
    public string? DriverError { get; set; }
    public string? SetupError { get; set; }
    public string? RestartReason { get; set; }
    public string? Message { get; set; }
    public string? KillReason { get; set; }
    public int ExitCode { get; set; }
    public bool FailsTask { get; set; }
}

internal sealed class JobVersionsResponse
{
    public List<JobDefinition>? Versions { get; set; }
}

internal sealed class JobDefinition
{
    public string ID { get; set; } = "";
    public string? Namespace { get; set; }
    public string Type { get; set; } = "";
    public bool Stop { get; set; }
    public long Version { get; set; }
    public List<TaskGroup>? TaskGroups { get; set; }
}

internal sealed class TaskGroup
{
    public string Name { get; set; } = "";
    public List<NomadTask>? Tasks { get; set; }
}

internal sealed class NomadTask
{
    public string Name { get; set; } = "";
    public string Driver { get; set; } = "";
    public Dictionary<string, JsonElement>? Config { get; set; }
}
