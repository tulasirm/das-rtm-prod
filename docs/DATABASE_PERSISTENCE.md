# Database Persistence Configuration

## Database File Location
**File**: `test-platform.db` (in project root)

## Persistence Guarantee

### ✅ Data is Persistent Across Server Restarts

The database is configured to persist all data across server restarts. Here's how:

### 1. **Database File**
- Location: `/Users/thulasiram.siripired/Documents/DAS/das-rtm/test-platform.db`
- Type: SQLite database file
- Persistence: File-based storage (not in-memory)

### 2. **Table Creation Strategy**
All tables use `CREATE TABLE IF NOT EXISTS`, which means:
- ✅ On first run: Tables are created
- ✅ On subsequent runs: Existing tables are preserved
- ✅ Existing data: Never deleted or overwritten
- ✅ Schema: Only created if tables don't exist

```sql
CREATE TABLE IF NOT EXISTS test_suites (...)
CREATE TABLE IF NOT EXISTS scenarios (...)
CREATE TABLE IF NOT EXISTS test_steps (...)
CREATE TABLE IF NOT EXISTS test_results (...)  -- Reports data stored here
CREATE TABLE IF NOT EXISTS schedules (...)
CREATE TABLE IF NOT EXISTS api_tests (...)
```

### 3. **Initialization Logic**

#### Database Initialization (database.js:14-29)
```javascript
async initialize() {
    return new Promise((resolve, reject) => {
        this.db = new sqlite3.Database(join(__dirname, 'test-platform.db'), (err) => {
            if (err) {
                reject(err);
                return;
            }
            this.createTables()  // Creates tables only if they don't exist
                .then(() => {
                    console.log('Database initialized');
                    resolve();
                })
                .catch(reject);
        });
    });
}
```

#### Server Startup (server.js:37-39)
```javascript
// Initialize database first
await DatabaseManager.initialize().catch(error => {
    console.error('Database initialization error:', error);
});
```

### 4. **Sample Data Logic**
Sample data is only created if the database is empty:

```javascript
async loadDataFromDatabase() {
    try {
        const suites = await DatabaseManager.getAllTestSuites();
        if (suites.length === 0) {
            // Only initialize sample data if database is completely empty
            await this.initializeSampleData();
        }
    } catch (error) {
        console.error('Error loading data from database:', error);
        throw error;
    }
}
```

### 5. **No Data Deletion on Startup**

The codebase has been verified to NOT contain:
- ❌ `DROP TABLE` statements
- ❌ File deletion (`fs.unlink` on .db file)
- ❌ Database file removal on startup
- ❌ Table truncation on initialization
- ✅ Only specific record deletion via DELETE statements (user-initiated)

### 6. **Git Ignore Configuration**

Database files are properly excluded from version control:

```gitignore
# Database files
*.db
*.db-journal
*.db-shm
*.db-wal
```

## Data That Persists

All of the following data persists across server restarts:

1. **Test Suites** - Test suite definitions and configurations
2. **Scenarios** - Test scenarios within suites
3. **Test Steps** - Individual test step definitions
4. **Test Results** - All test run reports (critical for reports page)
5. **Schedules** - Scheduled test run configurations
6. **API Tests** - API test definitions

## Testing Persistence

To verify data persistence:

1. **Start the server**:
   ```bash
   npm start
   ```

2. **Create some test data**:
   - Create test suites
   - Run tests to generate reports
   - Create schedules

3. **Stop the server** (Ctrl+C)

4. **Restart the server**:
   ```bash
   npm start
   ```

5. **Verify data is still there**:
   - Check test suites page
   - Check reports page - all reports should still be visible
   - Check schedules page

## Database Backup

To backup your database:

```bash
# Backup
cp test-platform.db test-platform.db.backup

# Restore
cp test-platform.db.backup test-platform.db
```

## Troubleshooting

### Issue: Data disappears after restart
**Cause**: Database file was manually deleted
**Solution**: Don't delete the `test-platform.db` file

### Issue: Sample data keeps appearing
**Cause**: Sample data is initialized when database is empty
**Solution**: This is expected behavior - sample data only appears once when the database is first created

### Issue: Old reports don't show up
**Cause**: Reports are fetched from `test_results` table in database
**Solution**: All reports are stored in the database and will persist. If you don't see old reports, they may not have been saved to the database.

## Summary

✅ **Database persists across server restarts**
✅ **All data is stored in SQLite file**
✅ **No data is lost on restart**
✅ **Delete functionality works correctly**
✅ **Reports page shows all historical data**
✅ **No in-memory fallbacks that lose data**
