#!/usr/bin/env node

/**
 * Migration script to enhance test_results table with detailed metrics
 * Run this script to upgrade existing databases to support comprehensive test analytics
 */

import DatabaseManager from './database.js';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function migrateTestResults() {
    console.log('🔄 Starting test_results table migration...');
    
    try {
        await DatabaseManager.initialize();
        
        // Check if new columns exist
        const tableInfo = await DatabaseManager.all(`PRAGMA table_info(test_results)`);
        const existingColumns = tableInfo.map(col => col.name);
        
        const newColumns = [
            'duration INTEGER DEFAULT 0',
            'total_scenarios INTEGER DEFAULT 0',
            'passed_scenarios INTEGER DEFAULT 0',
            'failed_scenarios INTEGER DEFAULT 0',
            'total_steps INTEGER DEFAULT 0',
            'passed_steps INTEGER DEFAULT 0',
            'failed_steps INTEGER DEFAULT 0',
            'execution_mode TEXT DEFAULT \'headless\'',
            'scenarios_data TEXT'
        ];
        
        const columnsToAdd = newColumns.filter(col => {
            const columnName = col.split(' ')[0];
            return !existingColumns.includes(columnName);
        });
        
        if (columnsToAdd.length === 0) {
            console.log('✅ Table is already up to date!');
            return;
        }
        
        console.log(`📝 Adding ${columnsToAdd.length} new columns...`);
        
        for (const column of columnsToAdd) {
            const columnName = column.split(' ')[0];
            try {
                await DatabaseManager.run(`ALTER TABLE test_results ADD COLUMN ${column}`);
                console.log(`  ✅ Added column: ${columnName}`);
            } catch (error) {
                if (error.message.includes('duplicate column name')) {
                    console.log(`  ⏭️  Column already exists: ${columnName}`);
                } else {
                    throw error;
                }
            }
        }
        
        // Migrate existing data to populate new fields
        console.log('🔄 Migrating existing test results data...');
        
        const existingResults = await DatabaseManager.all(`
            SELECT id, steps_data, scenarios_data 
            FROM test_results 
            WHERE total_scenarios = 0 OR total_scenarios IS NULL
        `);
        
        console.log(`📊 Found ${existingResults.length} records to migrate`);
        
        for (const result of existingResults) {
            try {
                let totalScenarios = 0, passedScenarios = 0, failedScenarios = 0;
                let totalSteps = 0, passedSteps = 0, failedSteps = 0;
                let scenariosData = '[]';
                
                // Parse scenarios data if available
                if (result.scenarios_data) {
                    try {
                        const scenarios = JSON.parse(result.scenarios_data);
                        totalScenarios = scenarios.length;
                        passedScenarios = scenarios.filter(s => s.status === 'passed').length;
                        failedScenarios = scenarios.filter(s => s.status === 'failed').length;
                        
                        // Count steps from scenarios
                        scenarios.forEach(scenario => {
                            if (scenario.steps && Array.isArray(scenario.steps)) {
                                totalSteps += scenario.steps.length;
                                passedSteps += scenario.steps.filter(s => s.status === 'passed').length;
                                failedSteps += scenario.steps.filter(s => s.status === 'failed').length;
                            }
                        });
                    } catch (e) {
                        console.warn(`  ⚠️  Could not parse scenarios_data for ${result.id}`);
                    }
                }
                
                // Fallback to steps data
                if (totalSteps === 0 && result.steps_data) {
                    try {
                        const steps = JSON.parse(result.steps_data);
                        if (Array.isArray(steps)) {
                            totalSteps = steps.length;
                            passedSteps = steps.filter(s => s.status === 'passed').length;
                            failedSteps = steps.filter(s => s.status === 'failed').length;
                        }
                    } catch (e) {
                        console.warn(`  ⚠️  Could not parse steps_data for ${result.id}`);
                    }
                }
                
                // Update the record
                await DatabaseManager.run(`
                    UPDATE test_results 
                    SET 
                        total_scenarios = ?,
                        passed_scenarios = ?,
                        failed_scenarios = ?,
                        total_steps = ?,
                        passed_steps = ?,
                        failed_steps = ?,
                        execution_mode = 'headless',
                        scenarios_data = COALESCE(scenarios_data, '[]')
                    WHERE id = ?
                `, [
                    totalScenarios, passedScenarios, failedScenarios,
                    totalSteps, passedSteps, failedSteps,
                    result.id
                ]);
                
            } catch (error) {
                console.warn(`  ⚠️  Failed to migrate record ${result.id}:`, error.message);
            }
        }
        
        console.log('✅ Migration completed successfully!');
        console.log('📈 Enhanced test analytics are now available');
        
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

// Run migration if this script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    migrateTestResults()
        .then(() => process.exit(0))
        .catch((error) => {
            console.error('Migration failed:', error);
            process.exit(1);
        });
}

export default migrateTestResults;