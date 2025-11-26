import DatabaseManager from './database.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function migrateDatabase() {
    try {
        console.log('Starting database migration...');
        
        // Initialize database with new schema
        await DatabaseManager.initialize();
        
        console.log('✓ Database schema created/updated successfully');
        
        // Get current database path
        const dbPath = path.join(__dirname, 'test-platform.db');
        console.log(`✓ Database location: ${dbPath}`);
        
        // Load initial data
        const suites = await DatabaseManager.getAllTestSuites();
        console.log(`✓ Found ${suites.length} test suites in database`);
        
        console.log('✓ Database migration completed successfully');
        process.exit(0);
    } catch (error) {
        console.error('✗ Database migration failed:', error);
        process.exit(1);
    }
}

migrateDatabase();
