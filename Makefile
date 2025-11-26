.PHONY: help build up down logs clean restart ps shell migrate backup restore health

# Default target
help:
	@echo "DAS RTM Docker Commands"
	@echo "======================="
	@echo ""
	@echo "Production:"
	@echo "  make build       - Build Docker image"
	@echo "  make up          - Start containers (production)"
	@echo "  make down        - Stop containers"
	@echo "  make restart     - Restart containers"
	@echo "  make logs        - View logs"
	@echo "  make ps          - Show running containers"
	@echo "  make shell       - Open shell in app container"
	@echo ""
	@echo "Development:"
	@echo "  make dev         - Start containers (development mode)"
	@echo "  make dev-down    - Stop development containers"
	@echo "  make dev-logs    - View development logs"
	@echo ""
	@echo "Database:"
	@echo "  make migrate     - Run database migrations"
	@echo "  make backup      - Create database backup"
	@echo "  make restore     - Restore from backup"
	@echo "  make db-reset    - Reset database (WARNING: deletes data)"
	@echo ""
	@echo "Maintenance:"
	@echo "  make clean       - Clean up containers and volumes"
	@echo "  make health      - Check application health"
	@echo "  make stats       - Show container resource usage"
	@echo ""

# Production commands
build:
	docker-compose build

up:
	docker-compose up -d
	@echo "Application started. Access at http://localhost:3009"

down:
	docker-compose down

restart:
	docker-compose restart app
	@sleep 2
	@make health

logs:
	docker-compose logs -f app

ps:
	docker-compose ps

shell:
	docker-compose exec app sh

# Development commands
dev:
	docker-compose -f docker-compose.yml -f docker-compose.dev.yml up

dev-down:
	docker-compose -f docker-compose.yml -f docker-compose.dev.yml down

dev-logs:
	docker-compose -f docker-compose.yml -f docker-compose.dev.yml logs -f app

# Database commands
migrate:
	docker-compose exec app npm run db:migrate

backup:
	@mkdir -p backups
	docker-compose exec app tar czf - /app/data | gzip > backups/backup-$$(date +%Y%m%d-%H%M%S).tar.gz
	@echo "Backup created: backups/backup-$$(date +%Y%m%d-%H%M%S).tar.gz"

restore:
	@read -p "Enter backup file path: " backup; \
	gunzip -c $$backup | docker-compose exec -T app tar xzf -; \
	echo "Backup restored from: $$backup"

db-reset:
	@read -p "WARNING: This will delete all data. Continue? [y/N] " confirm; \
	if [ "$$confirm" = "y" ] || [ "$$confirm" = "Y" ]; then \
		docker-compose exec app rm -f /app/data/test-platform.db; \
		docker-compose restart app; \
		echo "Database reset completed"; \
	else \
		echo "Cancelled"; \
	fi

# Maintenance commands
clean:
	docker-compose down -v
	docker system prune -f

health:
	@echo "Checking application health..."
	@curl -s http://localhost:3000/health | jq . || echo "Application is not responding"

ready:
	@echo "Checking application readiness..."
	@curl -s http://localhost:3000/ready | jq . || echo "Application is not ready"

stats:
	docker-compose stats --no-stream app

# Build optimization
build-no-cache:
	docker-compose build --no-cache

# Image management
push:
	@read -p "Enter image registry (e.g., myregistry.com): " registry; \
	docker tag das-rtm:latest $$registry/das-rtm:latest; \
	docker push $$registry/das-rtm:latest

pull:
	docker-compose pull

# Development utilities
format:
	docker-compose exec app npm run format 2>/dev/null || echo "Formatter not configured"

lint:
	docker-compose exec app npm run lint 2>/dev/null || echo "Linter not configured"

test:
	docker-compose exec app npm test 2>/dev/null || echo "Tests not configured"

# Monitoring
tail-logs:
	docker-compose logs --tail=50 -f app

errors-only:
	docker-compose logs app | grep ERROR

# Version
version:
	@echo "Docker version:"
	docker --version
	@echo "Docker Compose version:"
	docker-compose --version
	@echo "Node version (in container):"
	docker-compose exec app node --version 2>/dev/null || echo "Container not running"