# Parallel LiteLLM Health Check Runner (PowerShell version)
#
# This script runs multiple health check containers in parallel.
#
# Usage:
#   $env:AI_SECURITYGW_BASE_URL="https://litellm.example.com"
#   $env:AI_SECURITYGW_API_KEY="<your-virtual-key>"
#   .\run_parallel_health_checks.ps1 [num_parallel_jobs] [image_name]
#
# Defaults:
#   - num_parallel_jobs: 16
#   - image_name: litellm/litellm-health-check:latest

param(
    [int]$NumParallelJobs = 16,
    [string]$ImageName = "litellm/litellm-health-check:latest",
    [string]$ContainerRuntime = "docker"
)

# Require credentials for the target proxy
if (-not $env:AI_SECURITYGW_BASE_URL) {
    $env:AI_SECURITYGW_BASE_URL = "https://litellm-perf-cache-and-router.onrender.com"
    Write-Warning "AI_SECURITYGW_BASE_URL not set, using default: $env:AI_SECURITYGW_BASE_URL"
}

if (-not $env:AI_SECURITYGW_API_KEY) {
    throw "AI_SECURITYGW_API_KEY must be set"
}

# Check if container runtime is available
$runtimeExists = Get-Command $ContainerRuntime -ErrorAction SilentlyContinue
if (-not $runtimeExists) {
    Write-Error "Error: $ContainerRuntime is not installed"
    exit 1
}

Write-Host "Running $NumParallelJobs parallel health check containers..." -ForegroundColor Yellow
Write-Host "Using image: $ImageName" -ForegroundColor Yellow
Write-Host "Container runtime: $ContainerRuntime" -ForegroundColor Yellow
Write-Host "AI-SecurityGw Base URL: $env:AI_SECURITYGW_BASE_URL" -ForegroundColor Cyan
Write-Host ""
Write-Host "NOTE: This will run continuously. Press Ctrl+C to stop." -ForegroundColor Red
Write-Host ""
Write-Host "Troubleshooting:" -ForegroundColor Yellow
Write-Host "  - If you see 'All connection attempts failed', check:" -ForegroundColor Yellow
Write-Host "    1. Is the AI-SecurityGw proxy running on the expected port?" -ForegroundColor Yellow
Write-Host "    2. Set AI_SECURITYGW_BASE_URL to the correct URL (e.g., http://host.docker.internal:PORT)" -ForegroundColor Yellow
Write-Host "    3. On Linux, you may need to use the host IP instead of host.docker.internal" -ForegroundColor Yellow
Write-Host ""

# Capture environment variables in parent scope for use in parallel block
$baseUrl = $env:AI_SECURITYGW_BASE_URL
$apiKey = $env:AI_SECURITYGW_API_KEY
$customAuthHeader = $env:AI_SECURITYGW_CUSTOM_AUTH_HEADER

# Run parallel health checks
# This creates an infinite loop that keeps spawning containers
# Each container tests all models, then exits, and a new one starts
while ($true) {
    # Start up to NumParallelJobs containers in parallel
    1..$NumParallelJobs | ForEach-Object -Parallel {
        $runtime = $using:ContainerRuntime
        $imageName = $using:ImageName
        $baseUrl = $using:baseUrl
        $apiKey = $using:apiKey
        $customAuthHeader = $using:customAuthHeader
        
        $envVars = @(
            "-e", "AI_SECURITYGW_BASE_URL=$baseUrl",
            "-e", "AI_SECURITYGW_API_KEY=$apiKey",
            "-e", "AI_SECURITYGW_JSON_OUTPUT=true"
        )
        
        if ($customAuthHeader) {
            $envVars += "-e", "AI_SECURITYGW_CUSTOM_AUTH_HEADER=$customAuthHeader"
        }
        
        & $runtime run --rm $envVars $imageName
    } -ThrottleLimit $NumParallelJobs
}
