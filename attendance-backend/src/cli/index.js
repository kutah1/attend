#!/usr/bin/env node

const { Command } = require('commander');
const chalk = require('chalk');
const ora = require('ora');
const path = require('path');
const fs = require('fs');

// Import our services
const config = require('../config');
const LocalDatabase = require('../models/LocalDatabase');
const CryptoHelpers = require('../utils/cryptoHelpers');
const CSVImportService = require('../services/CSVImportService');
const SyncService = require('../services/SyncService');
const SupabaseService = require('../services/SupabaseService');

const program = new Command();

program
  .name('attendance-cli')
  .description('Privacy-first attendance system CLI')
  .version('1.0.0');

/**
 * Import roster command
 */
program
  .command('import-roster')
  .description('Import student roster from CSV file')
  .argument('<csv-file>', 'Path to CSV file')
  .option('-d, --dry-run', 'Preview import without making changes')
  .option('-r, --replace', 'Replace existing records with changes')
  .option('--db-path <path>', 'Custom database path', config.database.localDbPath)
  .option('--salt-path <path>', 'Custom salt file path', config.database.saltFilePath)
  .action(async (csvFile, options) => {
    const spinner = ora('Initializing import...').start();
    
    try {
      // Initialize services
      const localDb = new LocalDatabase(options.dbPath);
      const cryptoHelpers = new CryptoHelpers(options.saltPath);
      const importService = new CSVImportService(localDb, cryptoHelpers);
      
      spinner.text = 'Connecting to local database...';
      await localDb.initialize();
      
      spinner.text = 'Loading encryption salt...';
      await cryptoHelpers.getSalt();
      
      spinner.text = `${options.dryRun ? 'Analyzing' : 'Importing'} CSV file...`;
      
      const result = await importService.importRecords(csvFile, {
        dryRun: options.dryRun,
        replaceExisting: options.replace
      });
      
      spinner.succeed(`${options.dryRun ? 'Analysis' : 'Import'} completed successfully!`);
      
      // Display results
      console.log('\n' + chalk.bold('📊 Import Summary'));
      console.log('═'.repeat(50));
      
      if (options.dryRun) {
        console.log(chalk.yellow('🧪 DRY RUN - No changes made'));
      }
      
      console.log(`📝 Total records: ${chalk.green(result.recordsProcessed || result.summary.totalRecords)}`);
      
      if (!options.dryRun) {
        if (result.recordsUpdated > 0) {
          console.log(`🔄 Updated: ${chalk.blue(result.recordsUpdated)}`);
        }
        if (result.recordsSkipped > 0) {
          console.log(`⏭️  Skipped: ${chalk.gray(result.recordsSkipped)}`);
        }
      }
      
      console.log(`🏫 Classes: ${chalk.cyan(result.summary.classCount)}`);
      console.log(`✅ Active students: ${chalk.green(result.summary.statusCounts.active)}`);
      
      if (result.summary.statusCounts.inactive > 0) {
        console.log(`❌ Inactive students: ${chalk.red(result.summary.statusCounts.inactive)}`);
      }
      
      // Show class breakdown
      if (Object.keys(result.summary.classCounts).length <= 10) {
        console.log('\n' + chalk.bold('📚 Class Breakdown:'));
        Object.entries(result.summary.classCounts).forEach(([className, count]) => {
          console.log(`  ${className}: ${chalk.green(count)} students`);
        });
      }
      
      if (result.errors && result.errors.length > 0) {
        console.log('\n' + chalk.bold.yellow('⚠️  Warnings:'));
        result.errors.forEach(error => {
          console.log(chalk.yellow(`  • ${error}`));
        });
      }
      
      if (!options.dryRun) {
        console.log('\n' + chalk.bold.green('✨ Next steps:'));
        console.log('  1. Run "npm run cli sync" to upload anonymized data to cloud');
        console.log('  2. Check sync status with "npm run cli status"');
      } else {
        console.log('\n' + chalk.bold.blue('🚀 To complete import:'));
        console.log(`  npm run cli import-roster "${csvFile}" ${options.replace ? '--replace' : ''}`);
      }
      
      await localDb.close();
      
    } catch (error) {
      spinner.fail('Import failed');
      console.error('\n' + chalk.red('❌ Error:'), error.message);
      
      if (process.env.NODE_ENV === 'development') {
        console.error('\n' + chalk.gray('Stack trace:'));
        console.error(chalk.gray(error.stack));
      }
      
      process.exit(1);
    }
  });

/**
 * Sync command
 */
program
  .command('sync')
  .description('Sync local data to cloud')
  .option('--students-only', 'Sync only student records')
  .option('--attendance-only', 'Sync only attendance records')
  .option('--force', 'Force sync even if recently synced')
  .option('--db-path <path>', 'Custom database path', config.database.localDbPath)
  .action(async (options) => {
    const spinner = ora('Initializing sync...').start();
    
    try {
      // Initialize services
      const localDb = new LocalDatabase(options.dbPath);
      const syncService = new SyncService(localDb, config);
      
      spinner.text = 'Connecting to local database...';
      await localDb.initialize();
      
      spinner.text = 'Testing cloud connection...';
      const healthCheck = await syncService.supabaseService.testConnection();
      
      if (!healthCheck.database.success) {
        throw new Error(`Cloud connection failed: ${healthCheck.database.error}`);
      }
      
      // Get pending items count
      const stats = await localDb.getStats();
      const pendingCount = stats.pending_sync || 0;
      
      if (pendingCount === 0 && !options.force) {
        spinner.succeed('No changes to sync');
        console.log(chalk.green('✅ All data is already synced'));
        await localDb.close();
        return;
      }
      
      spinner.text = `Syncing ${pendingCount} items to cloud...`;
      
      // Perform sync
      const syncOptions = {
        types: options.studentsOnly ? ['student'] : options.attendanceOnly ? ['attendance'] : ['student', 'attendance', 'class'],
        force: options.force
      };
      
      const result = await syncService.syncAll(syncOptions);
      
      spinner.succeed('Sync completed successfully!');
      
      // Display results
      console.log('\n' + chalk.bold('🔄 Sync Summary'));
      console.log('═'.repeat(50));
      
      if (result.students) {
        console.log(`� Students synced: ${chalk.green(result.students.synced)}`);
        if (result.students.skipped > 0) {
          console.log(`   Skipped: ${chalk.gray(result.students.skipped)}`);
        }
        if (result.students.errors > 0) {
          console.log(`   Errors: ${chalk.red(result.students.errors)}`);
        }
      }
      
      if (result.attendance) {
        console.log(`📝 Attendance synced: ${chalk.green(result.attendance.synced)}`);
        if (result.attendance.skipped > 0) {
          console.log(`   Skipped: ${chalk.gray(result.attendance.skipped)}`);
        }
        if (result.attendance.errors > 0) {
          console.log(`   Errors: ${chalk.red(result.attendance.errors)}`);
        }
      }
      
      console.log(`⏱️  Total time: ${chalk.blue(result.duration)}ms`);
      
      if (result.errors && result.errors.length > 0) {
        console.log('\n' + chalk.bold.yellow('⚠️  Sync Warnings:'));
        result.errors.slice(0, 5).forEach(error => {
          console.log(chalk.yellow(`  • ${error}`));
        });
        
        if (result.errors.length > 5) {
          console.log(chalk.yellow(`  ... and ${result.errors.length - 5} more`));
        }
      }
      
      console.log('\n' + chalk.bold.green('✨ Data successfully synced to cloud!'));
      console.log('  Run "npm run cli status" to verify sync status');
      
      await localDb.close();
      
    } catch (error) {
      spinner.fail('Sync failed');
      console.error('\n' + chalk.red('❌ Error:'), error.message);
      
      if (process.env.NODE_ENV === 'development') {
        console.error('\n' + chalk.gray('Stack trace:'));
        console.error(chalk.gray(error.stack));
      }
      
      process.exit(1);
    }
  });

/**
 * Status command
 */
program
  .command('status')
  .description('Show local database and sync status')
  .option('--db-path <path>', 'Custom database path', config.database.localDbPath)
  .option('--salt-path <path>', 'Custom salt file path', config.database.saltFilePath)
  .action(async (options) => {
    const spinner = ora('Checking status...').start();
    
    try {
      const localDb = new LocalDatabase(options.dbPath);
      await localDb.initialize();
      
      const stats = await localDb.getStats();
      const health = await localDb.healthCheck();
      
      spinner.succeed('Status check completed');
      
      console.log('\n' + chalk.bold('📊 System Status'));
      console.log('═'.repeat(50));
      
      // Database health
      const healthIcon = health.status === 'healthy' ? '✅' : '❌';
      console.log(`${healthIcon} Database: ${chalk[health.status === 'healthy' ? 'green' : 'red'](health.status)}`);
      console.log(`📁 Database path: ${chalk.gray(health.dbPath)}`);
      
      // Salt file status
      const saltExists = fs.existsSync(options.saltPath);
      const saltIcon = saltExists ? '🔑' : '⚠️ ';
      console.log(`${saltIcon} Salt file: ${chalk[saltExists ? 'green' : 'yellow'](saltExists ? 'present' : 'missing')}`);
      
      // Data statistics
      console.log('\n' + chalk.bold('📈 Data Summary:'));
      console.log(`👥 Total students: ${chalk.green(stats.students)}`);
      console.log(`✅ Active students: ${chalk.green(stats.active_students)}`);
      console.log(`🏫 Classes: ${chalk.cyan(stats.classes)}`);
      console.log(`📝 Attendance records: ${chalk.blue(stats.attendance_records)}`);
      
      if (stats.last_attendance) {
        console.log(`📅 Last attendance: ${chalk.gray(stats.last_attendance)}`);
      }
      
      // Sync status
      console.log('\n' + chalk.bold('🔄 Sync Status:'));
      if (stats.pending_sync > 0) {
        console.log(`⏳ Pending sync: ${chalk.yellow(stats.pending_sync)} items`);
        console.log(chalk.yellow('   Run "npm run cli sync" to upload changes'));
      } else {
        console.log(`✅ Sync queue: ${chalk.green('empty')}`);
      }
      
      await localDb.close();
      
    } catch (error) {
      spinner.fail('Status check failed');
      console.error(chalk.red('❌ Error:'), error.message);
      process.exit(1);
    }
  });

/**
 * Init command - initialize database and salt
 */
program
  .command('init')
  .description('Initialize local database and encryption')
  .option('--db-path <path>', 'Custom database path', config.database.localDbPath)
  .option('--salt-path <path>', 'Custom salt file path', config.database.saltFilePath)
  .option('--force', 'Reinitialize even if already exists')
  .action(async (options) => {
    const spinner = ora('Initializing system...').start();
    
    try {
      const cryptoHelpers = new CryptoHelpers(options.saltPath);
      const localDb = new LocalDatabase(options.dbPath);
      
      if (options.force) {
        // Remove existing files
        if (fs.existsSync(options.dbPath)) {
          fs.unlinkSync(options.dbPath);
          spinner.text = 'Removed existing database...';
        }
        
        if (fs.existsSync(options.saltPath)) {
          fs.unlinkSync(options.saltPath);
          spinner.text = 'Removed existing salt...';
        }
        
        cryptoHelpers.clearSaltCache();
      }
      
      spinner.text = 'Creating database tables...';
      await localDb.initialize();
      
      spinner.text = 'Generating encryption salt...';
      await cryptoHelpers.getSalt();
      
      spinner.succeed('System initialized successfully!');
      
      console.log('\n' + chalk.bold.green('✨ System Ready!'));
      console.log('═'.repeat(40));
      console.log(`📁 Database: ${chalk.gray(options.dbPath)}`);
      console.log(`🔑 Salt file: ${chalk.gray(options.saltPath)}`);
      console.log('\n' + chalk.bold('Next steps:'));
      console.log('  1. Prepare your student roster CSV file');
      console.log('  2. Run "npm run cli import-roster <file.csv>" to import data');
      console.log('  3. Use "npm run cli status" to check system status');
      
      await localDb.close();
      
    } catch (error) {
      spinner.fail('Initialization failed');
      console.error(chalk.red('❌ Error:'), error.message);
      process.exit(1);
    }
  });

// Parse command line arguments
program.parse();

// If no command provided, show help
if (!process.argv.slice(2).length) {
  program.outputHelp();
}
