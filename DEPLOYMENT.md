# DAS RTM Production Deployment Guide

## Overview
DAS RTM (Test Automation Platform) is now production-ready with Docker containerization, health checks, graceful shutdown, and comprehensive error handling.

## Quick Start with Docker Compose

### Prerequisites
- Docker 20.10+
- Docker Compose 2.0+
- 2GB+ RAM
- 2+ CPU cores

### Deployment

1. **Clone the repository**
```bash
cd /path/to/das-rtm
```

2. **Create environment file**
```bash
cp .env.example .env
```

3. **Edit environment variables** (optional)
```bash
nano .env
```

4. **Build and start containers**
```bash
docker-compose up -d
```

5. **Verify the application is running**
```bash
docker-compose ps
curl http://localhost:3009/health
```

### Stopping the Application
```bash
docker-compose down
```

### Viewing Logs
```bash
# View all logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f app
```

## Production Configuration

### Environment Variables

Create a `.env` file with the following variables:

```env
# Server
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# Database
DATABASE_PATH=/app/data/test-platform.db

# Test Execution
HEADLESS_MODE=true
BROWSER_TIMEOUT=60000
MAX_PARALLEL_TESTS=5

# Security
CORS_ORIGIN=https://yourdomain.com
TRUST_PROXY=1

# Logging
LOG_LEVEL=info
LOG_FORMAT=json
```

## Health Checks

The application provides two health check endpoints:

### Health Status
```bash
curl http://localhost:3009/health
```

Response:
```json
{
  "status": "ok",
  "timestamp": "2025-11-26T10:00:00.000Z",
  "uptime": 3600,
  "environment": "production"
}
```

### Readiness Check
```bash
curl http://localhost:3009/ready
```

Response:
```json
{
  "status": "ready"
}
```

## Docker Images

### Building Custom Image
```bash
docker build -t das-rtm:latest .
docker tag das-rtm:latest das-rtm:1.0.0
```

### Pushing to Registry
```bash
docker tag das-rtm:latest myregistry.com/das-rtm:latest
docker push myregistry.com/das-rtm:latest
```

## Scaling

### Using Docker Compose with Multiple Containers

Create a `docker-compose.override.yml`:

```yaml
version: '3.8'

services:
  app:
    deploy:
      replicas: 3
    environment:
      NODE_ENV: production
```

### Using Kubernetes

Example deployment file:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: das-rtm
spec:
  replicas: 3
  selector:
    matchLabels:
      app: das-rtm
  template:
    metadata:
      labels:
        app: das-rtm
    spec:
      containers:
      - name: das-rtm
        image: das-rtm:latest
        ports:
        - containerPort: 3000
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /ready
            port: 3000
          initialDelaySeconds: 10
          periodSeconds: 5
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
```

## Persistence

### Data Volumes

The application uses Docker volumes for persistence:

- **Data**: `/app/data` - Contains SQLite database
- **Screenshots**: `/app/screenshots` - Test execution screenshots
- **Reports**: `/app/reports` - Test reports

These volumes are mounted on the host machine at:
- `./data`
- `./screenshots`
- `./reports`

### Backup

To backup your data:

```bash
# Create backup
docker-compose exec app tar czf - /app/data | gzip > backup-$(date +%Y%m%d).tar.gz

# Restore backup
gunzip -c backup-20250126.tar.gz | docker-compose exec -T app tar xzf -
```

## Reverse Proxy Configuration

### Nginx

```nginx
upstream das_rtm {
    server localhost:3009;
}
}

server {
    listen 80;
    server_name api.example.com;

    location / {
        proxy_pass http://das_rtm;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /health {
        access_log off;
        proxy_pass http://das_rtm;
    }
}
```

### Apache

```apache
ProxyPreserveHost On
ProxyPass / http://localhost:3009/
ProxyPassReverse / http://localhost:3009/

# Health check
<Location "/health">
    ProxyPass http://localhost:3009/health
    SetHandler proxy-server
</Location>
```

## Monitoring

### Docker Stats
```bash
docker-compose stats app
```

### Logs Analysis
```bash
# View errors only
docker-compose logs app | grep ERROR

# View last 100 lines
docker-compose logs --tail=100 app
```

## SSL/TLS Configuration

### Using Let's Encrypt with Docker

```yaml
version: '3.8'

services:
  app:
    # ... existing config
    environment:
      TRUST_PROXY: "1"
    networks:
      - das-network

  traefik:
    image: traefik:latest
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ./acme.json:/acme.json
    command:
      - "--api.insecure=true"
      - "--providers.docker=true"
      - "--entrypoints.web.address=:80"
      - "--entrypoints.websecure.address=:443"
      - "--certificatesresolvers.letsencrypt.acme.email=admin@example.com"
      - "--certificatesresolvers.letsencrypt.acme.storage=/acme.json"
      - "--certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint=web"
    networks:
      - das-network

networks:
  das-network:
    driver: bridge
```

## Troubleshooting

### Container won't start
```bash
docker-compose logs app
```

### Database errors
```bash
# Check database connectivity
docker-compose exec app sqlite3 /app/data/test-platform.db ".schema"

# Reset database (WARNING: deletes all data)
docker-compose exec app rm /app/data/test-platform.db
docker-compose restart app
```

### Performance issues
```bash
# Check resource usage
docker-compose stats

# Increase resource limits in docker-compose.yml
# Add under 'app' service:
# deploy:
#   resources:
#     limits:
#       cpus: '1.0'
#       memory: 1G
```

## Security Best Practices

1. **Use strong CORS origins**
```env
CORS_ORIGIN=https://trusted-domain.com
```

2. **Set trust proxy for reverse proxy setups**
```env
TRUST_PROXY=1
```

3. **Keep Docker images updated**
```bash
docker-compose pull
docker-compose up -d
```

4. **Use secrets management**
```bash
docker secret create api_key -
```

5. **Enable HTTPS/TLS** - Use reverse proxy with SSL certificates

6. **Regular backups**
```bash
# Daily backup script
0 2 * * * /path/to/backup.sh
```

## Performance Optimization

### Database Indexing
Indexes are automatically created on frequently queried columns.

### Connection Pooling
SQLite max connections: 10 (configurable via `MAX_CONNECTIONS`)

### Parallel Test Execution
Default: 5 parallel tests (adjustable via `MAX_PARALLEL_TESTS`)

## Version Updates

### Checking Current Version
```bash
docker-compose exec app npm list das-rtm 2>/dev/null || echo "Custom build"
```

### Updating to Latest Version
```bash
# Pull latest image
docker-compose pull

# Restart services
docker-compose up -d
```

## Support & Documentation

- API Documentation: http://localhost:3000/api
- Dashboard: http://localhost:3000/dashboard
- Health: http://localhost:3000/health

## License

See LICENSE file for details.