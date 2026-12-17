# ShareHood SecureShip

A neighbourhood item-sharing web app (React + Express + SQLite) delivered through a secure, automated pipeline with live monitoring.

## Pipeline: commit to production to monitoring
git push -> GitHub Actions -> unit tests -> Semgrep code scan -> Docker build -> Trivy image scan (blocks HIGH/CRITICAL) -> deploy container + health check -> publish image to GitHub Container Registry -> Prometheus + Grafana monitoring

## Tools
| Tool | Role | On your "common" list? |
|---|---|---|
| GitHub Actions | Pipeline automation (replaces Jenkins) | No |
| Semgrep | Static code security scan | No |
| Trivy | Image vulnerability scan, blocks the build | No |
| Prometheus | Collects app metrics | No |
| Grafana | Live dashboard | No |
| Docker, Git | Packaging and source control (foundation) | Yes |

## Run it on your laptop (Docker Desktop required)
```
docker compose up --build
```
- App: http://localhost:5000  (health: /api/health, metrics: /metrics)
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3000  (login admin / admin, dashboard "ShareHood Health" opens by default)

## Run the pipeline
1. Create a GitHub repo, push this folder to the `main` branch.
2. Open the Actions tab. Every push runs all stages. The Trivy report is saved as a build artifact.

## Demos
1. **Security gate:** in `server/package.json` pin an old vulnerable package (for example `"express": "4.17.1"`), push, and watch Trivy fail the build. Revert and push to see it pass.
2. **Bad release caught by monitoring:** run `$env:BUG_MODE="true"; docker compose up -d` (PowerShell) then refresh the app a few times. Grafana's "Server errors per second" panel climbs. Run `docker compose up -d` without BUG_MODE to recover.

## Screenshots to capture for the report
Actions run (all green), failed Trivy run, Trivy report artifact, app home page, /api/health JSON, Grafana dashboard (normal and BUG_MODE), `docker ps`.

## Limits and future scope
SQLite keeps data in one container's file, so it does not scale across replicas (PostgreSQL is the next step). Next upgrades: image signing with Cosign, Kubernetes with Argo CD, and canary rollouts with Argo Rollouts.
