import DatabaseManager from './database.js';

async function clearDatabase() {
    try {
        console.log('Starting database cleanup...');

        // Initialize database connection
        await DatabaseManager.initialize();

        console.log('✓ Database connection established');

        // Clear all data from tables (in correct order due to foreign key constraints)
        console.log('Clearing test results...');
        await DatabaseManager.run('DELETE FROM test_results');

        console.log('Clearing schedules...');
        await DatabaseManager.run('DELETE FROM schedules');

        console.log('Clearing test steps...');
        await DatabaseManager.run('DELETE FROM test_steps');

        console.log('Clearing scenarios...');
        await DatabaseManager.run('DELETE FROM scenarios');

        console.log('Clearing test suites...');
        await DatabaseManager.run('DELETE FROM test_suites');

        console.log('Clearing API tests...');
        await DatabaseManager.run('DELETE FROM api_tests');

        // Verify cleanup
        const suites = await DatabaseManager.getAllTestSuites();
        const schedules = await DatabaseManager.all('SELECT * FROM schedules');
        const results = await DatabaseManager.all('SELECT * FROM test_results');

        console.log('\n✓ Database cleanup completed successfully!');
        console.log(`  - Test Suites: ${suites.length} records`);
        console.log(`  - Schedules: ${schedules.length} records`);
        console.log(`  - Test Results: ${results.length} records`);
        console.log('\nDatabase is now empty and ready for fresh records.');

        process.exit(0);
    } catch (error) {
        console.error('✗ Database cleanup failed:', error);
        process.exit(1);
    }
}

clearDatabase();
