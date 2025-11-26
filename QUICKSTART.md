# DAS RTM Quick Reference

## 🚀 Get Started Immediately

### 1. Start Application
```bash
docker-compose up -d
```

### 2. Access Application
- **Dashboard**: http://localhost:3009
- **API Docs**: http://localhost:3009/api
- **Health Check**: http://localhost:3009/health

### 3. Stop Application
```bash
docker-compose down
```

## 📋 Common Tasks

### View Logs
```bash
docker-compose logs -f app
```

### Execute Commands in Container
```bash
docker-compose exec app <command>
```

### Database Backup
```bash
make backup
```

### Database Restore
```bash
make restore
```

### Restart Application
```bash
docker-compose restart app
```

### Check Health Status
```bash
curl http://localhost:3009/health
```

## 🔧 Configuration

### Change Port
Edit `.env` and modify:
```env
PORT=3001
```

### Set Production Mode
```env
NODE_ENV=production
LOG_LEVEL=info
```

### Enable SSL/TLS
Use a reverse proxy (nginx, Traefik) with certificates.

## 📊 Monitoring

### Container Status
```bash
docker-compose ps
```

### Resource Usage
```bash
docker-compose stats
```

### View Specific Logs
```bash
docker-compose logs --tail=100 app
```

## 🆘 Troubleshooting

### Application not responding
```bash
# Check if running
docker-compose ps

# View logs
docker-compose logs app

# Restart
docker-compose restart app
```

### Port already in use
```bash
# Find process using port 3000
lsof -i :3000

# Kill process or change PORT in .env
```

### Database issues
```bash
# Check database
docker-compose exec app sqlite3 /app/data/test-platform.db ".tables"

# Reset (WARNING: deletes data)
docker-compose exec app rm /app/data/test-platform.db
docker-compose restart app
```

## 📚 Documentation

- **Full Deployment Guide**: `DEPLOYMENT.md`
- **Production Setup**: `PRODUCTION.md`
- **API Endpoints**: http://localhost:3000/api
- **Available Commands**: `make help`

## 🐳 Docker Commands

| Command | Purpose |
|---------|---------|
| `make up` | Start containers |
| `make down` | Stop containers |
| `make logs` | View logs |
| `make shell` | Open container shell |
| `make health` | Check health status |
| `make stats` | Show resource usage |
| `make build` | Build Docker image |
| `make dev` | Start in development mode |
| `make backup` | Create database backup |
| `make restore` | Restore from backup |

## 🔌 API Quick Reference

### Upload Swagger Spec
```bash
curl -X POST http://localhost:3000/api/specs \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My API",
    "content": "openapi: 3.0.0...",
    "type": "yaml"
  }'
```

### Generate Tests
```bash
curl -X POST http://localhost:3000/api/generate-api-tests \
  -H "Content-Type: application/json" \
  -d '{
    "swaggerJson": {...},
    "swaggerSpecId": "spec-123"
  }'
```

### List Tests
```bash
curl http://localhost:3000/api/api-tests/tests
```

### Create Test Chain
```bash
curl -X POST http://localhost:3000/api/chains \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Chain",
    "steps": [...]
  }'
```

## 📦 Project Structure

```
das-rtm/
├── Dockerfile              # Container image
├── docker-compose.yml      # Production config
├── docker-compose.dev.yml  # Development config
├── Makefile               # Common commands
├── config.js              # Configuration
├── server.js              # Local development
├── server-prod.js         # Production server
├── models/                # Business logic
├── routes/                # API endpoints
├── public/                # Frontend
├── database.js            # Database manager
├── DEPLOYMENT.md          # Deployment guide
└── PRODUCTION.md          # Production setup
```

## ✅ Production Checklist

Before deploying to production:

- [ ] Set `NODE_ENV=production`
- [ ] Configure `CORS_ORIGIN` to trusted domain
- [ ] Enable reverse proxy with SSL/TLS
- [ ] Set up health monitoring
- [ ] Configure database backups
- [ ] Set appropriate resource limits
- [ ] Enable logging and monitoring
- [ ] Document deployment process
- [ ] Test graceful shutdown
- [ ] Verify data persistence

## 🎯 Next Steps

1. **Development**: `docker-compose -f docker-compose.yml -f docker-compose.dev.yml up`
2. **Testing**: Upload Swagger specs and generate tests
3. **Execution**: Run tests and view results
4. **Production**: Deploy with `docker-compose up -d`
5. **Monitoring**: Check health status regularly

## 💡 Tips

- Use `make help` to see all available commands
- Check `docker-compose logs` for troubleshooting
- Database persists in `./data/` directory
- Screenshots saved in `./screenshots/`
- Reports available in `./reports/`
- Backups stored in `./backups/`

## 🔐 Security Reminders

- Always use HTTPS in production
- Configure CORS properly
- Keep Docker images updated
- Use environment variables for secrets
- Enable firewall rules
- Monitor logs for suspicious activity
- Regular backups are critical
- Use strong database passwords (if using external DB)