# Database Management Guide

## Overview
This guide explains how to manage the SQLite database for the DAS Test Automation Platform.

## Database Location
**File**: `test-platform.db` (in project root)

## Available Commands

### 1. Clear All Database Records
Removes all data from all tables while preserving the database structure.

```bash
npm run db:clear
```

**What it does:**
- ✅ Deletes all test results (reports)
- ✅ Deletes all schedules
- ✅ Deletes all test steps
- ✅ Deletes all scenarios
- ✅ Deletes all test suites
- ✅ Deletes all API tests
- ✅ Preserves database schema (tables remain)
- ✅ Database file remains intact

**When to use:**
- Starting fresh with new test data
- Cleaning up after testing
- Resetting the system to initial state

### 2. Migrate/Verify Database
Checks database schema and reports current state.

```bash
npm run db:migrate
```

**What it does:**
- ✅ Initializes database connection
- ✅ Creates tables if they don't exist
- ✅ Reports number of records in database
- ✅ Verifies database integrity

**When to use:**
- After clearing data
- Checking database state
- Troubleshooting database issues

### 3. Start Server
Starts the application server (will auto-initialize sample data if database is empty).

```bash
npm start
```

**What it does:**
- ✅ Initializes database
- ✅ Creates tables if needed
- ✅ Loads existing data
- ✅ Creates sample data if database is empty
- ✅ Starts web server

## Complete Workflow Examples

### Example 1: Start Fresh with Clean Database

```bash
# Step 1: Clear all existing data
npm run db:clear

# Step 2: Start the server (will create sample data)
npm start
```

The server will automatically create sample test suites when it starts with an empty database.

### Example 2: Clear Data and Start with Empty Database

```bash
# Step 1: Clear all data
npm run db:clear

# Step 2: Verify database is empty
npm run db:migrate

# Step 3: Start server
npm start
```

### Example 3: Keep Database Structure, Reset Everything

```bash
# Clear all records
npm run db:clear

# Database tables remain intact, all data deleted
```

## Database Tables

The database contains the following tables:

1. **test_suites** - Test suite definitions
2. **scenarios** - Test scenarios within suites
3. **test_steps** - Individual test step definitions
4. **test_results** - Test run reports (shown on Reports page)
5. **schedules** - Scheduled test run configurations
6. **api_tests** - API test definitions

## Important Notes

### ✅ Data Persistence
- All data is stored in the SQLite file
- Data persists across server restarts
- Only `npm run db:clear` deletes data
- Server restart does NOT delete data

### ⚠️ Clearing vs Deleting Database

**`npm run db:clear`** (Recommended)
- Deletes all records
- Preserves database structure
- Database file remains
- Fast and safe

**Deleting the .db file** (Not recommended)
```bash
# NOT RECOMMENDED - only if necessary
rm test-platform.db
npm start  # Creates new database with sample data
```

### 🔄 Sample Data

Sample data is **only created** when:
- Database is completely empty (0 test suites)
- Server starts

Sample data is **NOT created** when:
- Database already has test suites
- You clear data and don't restart server

## Backup & Restore

### Backup Database
```bash
# Create backup
cp test-platform.db backups/test-platform-$(date +%Y%m%d-%H%M%S).db

# Or simple backup
cp test-platform.db test-platform.db.backup
```

### Restore Database
```bash
# Stop server first (Ctrl+C)

# Restore from backup
cp test-platform.db.backup test-platform.db

# Start server
npm start
```

## Troubleshooting

### Problem: Database locked error
**Cause**: Server is still running
**Solution**: Stop the server before running db:clear

### Problem: Sample data not appearing
**Cause**: Database already has data
**Solution**: Run `npm run db:clear` first, then start server

### Problem: Reports page empty after clearing
**Cause**: All test results were deleted
**Solution**: Run test suites to generate new reports

### Problem: Can't delete database file
**Cause**: Database is locked by running server
**Solution**: Stop server first with Ctrl+C

## Database Schema

Current schema version preserves all table structures. When you run `npm run db:clear`, all tables remain with their proper structure:

- ✅ All indexes preserved
- ✅ All foreign keys intact
- ✅ All column definitions maintained
- ✅ Only data is deleted

## Best Practices

1. **Regular Backups**: Back up database before clearing data
2. **Stop Server**: Always stop server before running db:clear
3. **Verify After Clear**: Run db:migrate to verify clean state
4. **Use npm Commands**: Use provided npm scripts instead of manual SQL

## Scripts Reference

| Command | Purpose | When to Use |
|---------|---------|-------------|
| `npm start` | Start server | Normal operation |
| `npm run db:clear` | Delete all data | Start fresh |
| `npm run db:migrate` | Check database | Verify state |

## Files

- `clear-db.js` - Database clearing script
- `migrate-db.js` - Database migration/verification script
- `database.js` - Database manager with all CRUD operations
- `test-platform.db` - SQLite database file (gitignored)

## Summary

✅ **Clearing data is safe and easy**: `npm run db:clear`
✅ **Data persists across restarts**: Unless you explicitly clear it
✅ **Sample data auto-creates**: When database is empty on server start
✅ **Structure preserved**: Only data is deleted, not tables
✅ **Quick recovery**: Just restart server for sample data

Your database is now ready for fresh records! 🎉
