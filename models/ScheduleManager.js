import cron from 'node-cron';
import { v4 as uuidv4 } from 'uuid';
import DatabaseManager from '../database.js';

export default class ScheduleManager {
    constructor(testRunner) {
        this.schedules = new Map();
        this.testRunner = testRunner;
        this.loadSchedulesFromDatabase();
    }

    async loadSchedulesFromDatabase() {
        try {
            const schedules = await DatabaseManager.getAllSchedules();
            
            // Load existing schedules into memory for cron jobs
            schedules.forEach(dbSchedule => {
                const schedule = {
                    id: dbSchedule.id,
                    name: dbSchedule.name,
                    suiteId: dbSchedule.suite_id,
                    cronExpression: dbSchedule.cron_expression,
                    enabled: dbSchedule.enabled === 1,
                    lastRun: dbSchedule.last_run,
                    nextRun: dbSchedule.next_run,
                    created: dbSchedule.created,
                    cronJob: null
                };
                
                this.schedules.set(schedule.id, schedule);
                
                if (schedule.enabled) {
                    this.scheduleCronJob(schedule);
                }
            });
            
            // Sample data initialization disabled for production use
            // if (schedules.length === 0) {
            //     await this.initializeSampleSchedules();
            // }
        } catch (error) {
            console.error('Error loading schedules from database:', error);
            // Sample data initialization disabled for production use
            // await this.initializeSampleSchedules();
        }
    }
    
    async initializeSampleSchedules() {
        // Add a sample schedule
        const sampleSchedule = {
            name: 'Daily Health Check',
            suiteId: 'sample-suite-1', // This will be updated when real suites exist
            cronExpression: '0 9 * * *', // 9 AM daily
            enabled: false, // Disabled by default to avoid auto-execution
        };
        await this.createSchedule(sampleSchedule);
    }

    async getAllSchedules() {
        const schedules = await DatabaseManager.getAllSchedules();
        return schedules.map(schedule => ({
            id: schedule.id,
            name: schedule.name,
            suiteId: schedule.suite_id,
            suiteName: schedule.suite_name,
            cronExpression: schedule.cron_expression,
            enabled: schedule.enabled === 1,
            lastRun: schedule.last_run,
            nextRun: schedule.next_run,
            created: schedule.created
        }));
    }

    async getSchedule(id) {
        const schedule = await DatabaseManager.getSchedule(id);
        if (!schedule) return null;
        return {
            id: schedule.id,
            name: schedule.name,
            suiteId: schedule.suite_id,
            suiteName: schedule.suite_name,
            cronExpression: schedule.cron_expression,
            enabled: schedule.enabled === 1,
            lastRun: schedule.last_run,
            nextRun: schedule.next_run,
            created: schedule.created
        };
    }

    async createSchedule(scheduleData) {
        const scheduleDbData = {
            name: scheduleData.name,
            suiteId: scheduleData.suiteId,
            cronExpression: scheduleData.cronExpression,
            enabled: scheduleData.enabled !== false,
            nextRun: this.calculateNextRun(scheduleData.cronExpression)
        };

        const schedule = await DatabaseManager.createSchedule(scheduleDbData);

        // Create in-memory representation for cron job (necessary for active cron processes)
        const memorySchedule = {
            id: schedule.id,
            name: schedule.name,
            suiteId: schedule.suite_id,
            cronExpression: schedule.cron_expression,
            enabled: schedule.enabled === 1,
            lastRun: schedule.last_run,
            nextRun: schedule.next_run,
            created: schedule.created,
            cronJob: null
        };

        this.schedules.set(schedule.id, memorySchedule);

        if (memorySchedule.enabled) {
            this.scheduleCronJob(memorySchedule);
        }

        console.log(`Schedule created: ${memorySchedule.name} (${memorySchedule.id})`);
        return await this.getSchedule(schedule.id);
    }

    async updateSchedule(id, scheduleData) {
        const existingSchedule = this.schedules.get(id);
        if (!existingSchedule) {
            throw new Error(`Schedule with id ${id} not found`);
        }

        // Stop existing cron job
        if (existingSchedule.cronJob) {
            existingSchedule.cronJob.stop();
            existingSchedule.cronJob = null;
        }

        // Update in database
        const updateData = {
            name: scheduleData.name,
            cronExpression: scheduleData.cronExpression,
            enabled: scheduleData.enabled,
            nextRun: scheduleData.cronExpression
                ? this.calculateNextRun(scheduleData.cronExpression)
                : existingSchedule.nextRun
        };
        await DatabaseManager.updateSchedule(id, updateData);

        // Update in-memory for cron jobs
        const updatedSchedule = {
            ...existingSchedule,
            ...scheduleData,
            nextRun: updateData.nextRun,
            cronJob: null
        };

        this.schedules.set(id, updatedSchedule);

        if (updatedSchedule.enabled) {
            this.scheduleCronJob(updatedSchedule);
        }

        console.log(`Schedule updated: ${updatedSchedule.name}`);
        return this.getSchedule(id);
    }

    async deleteSchedule(id) {
        const schedule = this.schedules.get(id);
        if (schedule && schedule.cronJob) {
            schedule.cronJob.stop();
        }

        // Delete from database
        await DatabaseManager.deleteSchedule(id);

        // Delete from in-memory
        const deleted = this.schedules.delete(id);
        if (deleted) {
            console.log(`Schedule deleted: ${id}`);
        }
        return deleted;
    }

    scheduleCronJob(schedule) {
        try {
            const task = cron.schedule(schedule.cronExpression, async () => {
                console.log(`[CRON] Executing scheduled test: ${schedule.name}`);

                try {
                    const result = await this.testRunner.runTestSuite(schedule.suiteId);
                    const lastRun = new Date().toISOString();
                    const nextRun = this.calculateNextRun(schedule.cronExpression);

                    schedule.lastRun = lastRun;
                    schedule.nextRun = nextRun;

                    // Update database
                    try {
                        await DatabaseManager.updateSchedule(schedule.id, { lastRun, nextRun });
                    } catch (dbError) {
                        console.error(`[CRON] Error updating schedule run times in database: ${dbError.message}`);
                    }

                    console.log(`[CRON] Scheduled test completed: ${result.status}`);
                } catch (error) {
                    console.error(`[CRON] Scheduled test failed: ${error.message}`);
                }
            });

            schedule.cronJob = task;
            console.log(`[CRON] Scheduled job "${schedule.name}" with expression: ${schedule.cronExpression}`);
        } catch (error) {
            console.error(`Failed to schedule cron job: ${error.message}`);
            throw error;
        }
    }

    calculateNextRun(cronExpression) {
        try {
            const now = new Date();
            
            // Simple cron expression parser for common patterns
            const parts = cronExpression.split(' ');
            
            if (parts.length !== 5) {
                return null;
            }

            const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;
            
            const nextRun = new Date(now);
            
            // Handle daily at specific time (e.g., "0 9 * * *")
            if (dayOfMonth === '*' && month === '*' && dayOfWeek === '*') {
                nextRun.setDate(nextRun.getDate() + 1);
                nextRun.setHours(parseInt(hour), parseInt(minute), 0, 0);
            }
            // Handle every X minutes (e.g., "*/5 * * * *")
            else if (minute.startsWith('*/')) {
                const interval = parseInt(minute.substring(2));
                nextRun.setMinutes(nextRun.getMinutes() + interval);
            }
            // Default: add 1 hour
            else {
                nextRun.setHours(nextRun.getHours() + 1);
            }
            
            return nextRun.toISOString();
        } catch (error) {
            console.warn(`Could not calculate next run for cron expression: ${cronExpression}`);
            const nextRun = new Date();
            nextRun.setHours(nextRun.getHours() + 1);
            return nextRun.toISOString();
        }
    }

    async triggerSchedule(id) {
        const schedule = this.schedules.get(id);
        if (!schedule) {
            throw new Error(`Schedule with id ${id} not found`);
        }

        console.log(`Manually triggering schedule: ${schedule.name}`);
        const result = await this.testRunner.runTestSuite(schedule.suiteId);

        const lastRun = new Date().toISOString();
        const nextRun = this.calculateNextRun(schedule.cronExpression);

        schedule.lastRun = lastRun;
        schedule.nextRun = nextRun;

        // Update database
        try {
            await DatabaseManager.updateSchedule(id, { lastRun, nextRun });
        } catch (error) {
            console.error('Error updating schedule run times in database:', error);
        }

        return result;
    }

    async enableSchedule(id) {
        const schedule = this.schedules.get(id);
        if (!schedule) {
            throw new Error(`Schedule with id ${id} not found`);
        }

        if (!schedule.enabled) {
            schedule.enabled = true;
            this.scheduleCronJob(schedule);

            // Update database
            try {
                await DatabaseManager.updateSchedule(id, { enabled: 1 });
            } catch (error) {
                console.error('Error updating schedule in database:', error);
            }

            console.log(`Schedule enabled: ${schedule.name}`);
        }

        return this.getSchedule(id);
    }

    async disableSchedule(id) {
        const schedule = this.schedules.get(id);
        if (!schedule) {
            throw new Error(`Schedule with id ${id} not found`);
        }

        if (schedule.enabled) {
            schedule.enabled = false;
            if (schedule.cronJob) {
                schedule.cronJob.stop();
                schedule.cronJob = null;
            }

            // Update database
            try {
                await DatabaseManager.updateSchedule(id, { enabled: 0 });
            } catch (error) {
                console.error('Error updating schedule in database:', error);
            }

            console.log(`Schedule disabled: ${schedule.name}`);
        }

        return this.getSchedule(id);
    }
}
