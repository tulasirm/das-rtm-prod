# DAS RTM - Production Ready Test Automation Platform

[![Docker](https://img.shields.io/badge/Docker-Supported-2496ED?logo=docker)](https://www.docker.com/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-MIT-blue)](LICENSE)

## 📋 Overview

DAS RTM is a production-ready, containerized test automation platform featuring:

- **API Test Generation** - Automatic test generation from Swagger/OpenAPI specs
- **Test Execution** - Headless browser automation with Playwright
- **Test Chaining** - Create complex multi-step test workflows
- **Database Persistence** - SQLite with automatic schema management
- **Docker Support** - Complete containerization with Docker Compose
- **Health Checks** - Built-in monitoring and readiness endpoints
- **Graceful Shutdown** - Safe cleanup and resource management
- **Production Security** - CORS, request validation, error handling

## 🚀 Quick Start

### Using Docker Compose (Recommended)

```bash
# Clone repository
git clone https://github.com/yourusername/das-rtm.git
cd das-rtm

# Copy environment configuration
cp .env.example .env

# Start application
docker-compose up -d

# Verify application
curl http://localhost:3009/health
```

### Local Development

```bash
# Install dependencies
npm install

# Set environment
export NODE_ENV=development

# Start server
npm run dev

# Application will be available at http://localhost:3000
```

## 📁 Project Structure

```
das-rtm/
├── models/                  # Core business logic
│   ├── APITestGenerator.js # API test generation
│   ├── PlaywrightRunner.js # Test execution engine
│   ├── ScheduleManager.js  # Test scheduling
│   └── SettingsManager.js  # Application settings
├── routes/                  # API endpoints
│   ├── apiTests.js
│   ├── testSuites.js
│   ├── schedules.js
│   └── ...
├── public/                  # Frontend assets
│   ├── api-tests-enhanced.html
│   ├── assets/
│   └── ...
├── database.js              # SQLite database manager
├── server.js                # Application entry point
├── server-prod.js           # Production server with health checks
├── config.js                # Configuration management
├── Dockerfile               # Container image definition
├── docker-compose.yml       # Production container setup
├── docker-compose.dev.yml   # Development container setup
├── Makefile                 # Common commands
└── DEPLOYMENT.md            # Detailed deployment guide
```

## 🔧 Configuration

### Environment Variables

All configuration is managed through environment variables. See `.env.example` for all options:

```env
# Server
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# Database
DATABASE_PATH=/app/data/test-platform.db

# Security
CORS_ORIGIN=*
TRUST_PROXY=1

# Test Execution
HEADLESS_MODE=true
MAX_PARALLEL_TESTS=5
BROWSER_TIMEOUT=60000
```

## 🐳 Docker Deployment

### Building Image

```bash
docker build -t das-rtm:1.0.0 .
```

### Running Container

```bash
# Production
docker-compose up -d

# Development
docker-compose -f docker-compose.yml -f docker-compose.dev.yml up
```

### Managing Containers

```bash
# View logs
docker-compose logs -f app

# Execute commands in container
docker-compose exec app npm run db:migrate

# Stop containers
docker-compose down

# See available commands
make help
```

## 📊 Health Monitoring

### Health Check Endpoints

```bash
# Application health status
curl http://localhost:3009/health

# Readiness check
curl http://localhost:3009/ready
```

### Docker Health Check

The container includes built-in health checks:

```bash
# Check container health
docker-compose ps
# Output shows "healthy" or "unhealthy"
```

## 🔌 API Endpoints

### Swagger Specifications
- `POST /api/specs` - Upload new specification
- `GET /api/specs` - List all specifications
- `GET /api/specs/:id` - Get specific specification

### API Tests
- `POST /api/generate-api-tests` - Generate tests from spec
- `GET /api/api-tests/tests` - List generated tests
- `POST /api/run-api-test` - Execute single test
- `POST /api/run-api-tests` - Execute multiple tests

### Test Chains
- `POST /api/chains` - Create test chain
- `GET /api/chains` - List all chains
- `GET /api/api-tests/chains` - List test chains
- `POST /api/chains/:id/execute` - Execute chain

### System
- `GET /health` - Health status
- `GET /ready` - Readiness status

## 📦 Persistence

### Data Volumes

All data is persisted to the host machine:

- **Database**: `./data/test-platform.db` - Application database
- **Screenshots**: `./screenshots/` - Test execution screenshots
- **Reports**: `./reports/` - Test reports

### Backup & Restore

```bash
# Create backup
make backup

# Restore from backup
make restore

# List backups
ls backups/
```

## 🔒 Security

### CORS Configuration
```env
CORS_ORIGIN=https://trusted-domain.com
```

### Reverse Proxy (Nginx)
```nginx
upstream das_rtm {
    server localhost:3000;
}

server {
    listen 80;
    server_name api.example.com;
    
    location / {
        proxy_pass http://das_rtm;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

### SSL/TLS
Use a reverse proxy like Traefik or nginx with Let's Encrypt certificates.

## 📈 Scaling

### Horizontal Scaling (Multiple Containers)
```bash
docker-compose up --scale app=3
```

### Kubernetes Deployment
See `DEPLOYMENT.md` for Kubernetes manifest examples.

## 🧪 Testing

### Run Tests
```bash
npm test
```

### Local Development
```bash
make dev
```

### Database Operations
```bash
make migrate      # Run migrations
make backup       # Backup database
make restore      # Restore database
make db-reset     # Reset database (WARNING!)
```

## 📝 Logging

### View Logs
```bash
# All logs
docker-compose logs -f

# App logs only
docker-compose logs -f app

# Last 100 lines
docker-compose logs --tail=100 app

# Errors only
docker-compose logs app | grep ERROR
```

### Log Configuration
```env
LOG_LEVEL=info      # debug, info, warn, error
LOG_FORMAT=json     # json, text
```

## 🚨 Troubleshooting

### Container won't start
```bash
docker-compose logs app
```

### Database connection issues
```bash
docker-compose exec app sqlite3 /app/data/test-platform.db ".schema"
```

### Port conflicts
```bash
# Change port in .env
PORT=3001

# Restart
docker-compose down
docker-compose up -d
```

### High memory usage
```bash
# Check resource usage
docker-compose stats app

# Adjust limits in docker-compose.yml
# deploy:
#   resources:
#     limits:
#       memory: 512M
```

## 🔄 Updates

### Pull Latest Changes
```bash
git pull
docker-compose pull
docker-compose up -d
```

### Database Migrations
Migrations run automatically on startup. For manual migration:
```bash
make migrate
```

## 📚 Documentation

- **Deployment Guide**: See `DEPLOYMENT.md`
- **API Documentation**: Available at `http://localhost:3009/api`
- **Dashboard**: Available at `http://localhost:3009`

## 🤝 Contributing

1. Create feature branch: `git checkout -b feature/my-feature`
2. Commit changes: `git commit -am 'Add feature'`
3. Push to branch: `git push origin feature/my-feature`
4. Submit pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 📞 Support

For issues and questions:
- Create an issue on GitHub
- Check existing documentation in `DEPLOYMENT.md`
- Review server logs: `docker-compose logs app`

## 🎯 Roadmap

- [ ] Kubernetes Helm charts
- [ ] Advanced reporting and analytics
- [ ] Test result history and trends
- [ ] Performance profiling
- [ ] Integration with CI/CD pipelines
- [ ] Multi-tenancy support

## 🏆 Production Checklist

- [x] Docker containerization
- [x] Health check endpoints
- [x] Graceful shutdown handling
- [x] Error handling and logging
- [x] Database persistence
- [x] CORS configuration
- [x] Security headers
- [x] Configuration management
- [x] Backup and restore
- [x] Monitoring endpoints

Ready for production deployment! 🚀