#!/usr/bin/env node

const { Command } = require('commander');
const chalk = require('chalk');
const ora = require('ora');
const path = require('path');
const fs = require('fs-extra');

const PrivacyEngine = require('./privacyEngine');
const RosterImporter = require('./rosterImporter');

const program = new Command();

program
  .name('privacy-engine')
  .description('Privacy-preserving tokenization for school attendance data')
  .version('1.0.0');

/**
 * Initialize privacy engine
 */
program
  .command('init')
  .description('Initialize privacy engine with salt and local database')
  .option('--data-dir <path>', 'Data directory path', './data')
  .option('--force', 'Force reinitialize even if already exists')
  .action(async (options) => {
    const spinner = ora('Initializing privacy engine...').start();
    
    try {
      const engine = new PrivacyEngine(options.dataDir);
      
      if (options.force) {
        await engine.reset();
        spinner.text = 'Cleaned existing data...';
      }
      
      await engine.initialize();
      
      spinner.succeed('Privacy engine initialized successfully!');
      
      console.log('\n' + chalk.bold.green('✨ Privacy Engine Ready!'));
      console.log('═'.repeat(40));
      console.log(`📁 Data directory: ${chalk.gray(options.dataDir)}`);
      console.log(`🔑 Salt file: ${chalk.gray(path.join(options.dataDir, 'salt.txt'))}`);
      console.log(`📊 Database: ${chalk.gray(path.join(options.dataDir, 'local.db'))}`);
      console.log('\n' + chalk.bold('Next steps:'));
      console.log('  1. Prepare your student roster CSV file');
      console.log('  2. Run "privacy-engine import-roster <file.csv>" to import data');
      console.log('  3. Use "privacy-engine status" to check system status');
      
    } catch (error) {
      spinner.fail('Initialization failed');
      console.error('\n' + chalk.red('❌ Error:'), error.message);
      process.exit(1);
    }
  });

/**
 * Import roster command
 */
program
  .command('import-roster')
  .description('Import student roster from CSV file')
  .argument('<csv-file>', 'Path to CSV file')
  .option('--data-dir <path>', 'Data directory path', './data')
  .option('-d, --dry-run', 'Preview import without making changes')
  .option('-r, --replace', 'Replace existing records with changes')
  .action(async (csvFile, options) => {
    const spinner = ora('Initializing import...').start();
    
    try {
      const engine = new PrivacyEngine(options.dataDir);
      await engine.initialize();
      
      const importer = new RosterImporter(engine);
      
      spinner.text = `${options.dryRun ? 'Analyzing' : 'Importing'} CSV file...`;
      
      const result = await importer.importFromCsv(csvFile, {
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
      
      console.log(`📝 Total records: ${chalk.green(result.totalRecords)}`);
      console.log(`👥 Students: ${chalk.green(result.studentsProcessed)}`);
      console.log(`🏫 Classes: ${chalk.cyan(result.classesProcessed)}`);
      
      if (!options.dryRun) {
        if (result.recordsUpdated > 0) {
          console.log(`🔄 Updated: ${chalk.blue(result.recordsUpdated)}`);
        }
        if (result.recordsSkipped > 0) {
          console.log(`⏭️  Skipped: ${chalk.gray(result.recordsSkipped)}`);
        }
      }
      
      if (result.errors && result.errors.length > 0) {
        console.log('\n' + chalk.bold.yellow('⚠️  Warnings:'));
        result.errors.forEach(error => {
          console.log(chalk.yellow(`  • ${error}`));
        });
      }
      
      if (!options.dryRun) {
        console.log('\n' + chalk.bold.green('✨ Next steps:'));
        console.log('  1. Use "privacy-engine status" to verify import');
        console.log('  2. The data is tokenized and ready for sync');
      } else {
        console.log('\n' + chalk.bold.blue('🚀 To complete import:'));
        console.log(`  privacy-engine import-roster "${csvFile}" ${options.replace ? '--replace' : ''}`);
      }
      
    } catch (error) {
      spinner.fail('Import failed');
      console.error('\n' + chalk.red('❌ Error:'), error.message);
      process.exit(1);
    }
  });

/**
 * Status command
 */
program
  .command('status')
  .description('Show privacy engine status and statistics')
  .option('--data-dir <path>', 'Data directory path', './data')
  .action(async (options) => {
    const spinner = ora('Checking status...').start();
    
    try {
      const engine = new PrivacyEngine(options.dataDir);
      await engine.initialize();
      
      const stats = await engine.getStats();
      const health = await engine.healthCheck();
      
      spinner.succeed('Status check completed');
      
      console.log('\n' + chalk.bold('📊 Privacy Engine Status'));
      console.log('═'.repeat(50));
      
      // Engine health
      const healthIcon = health.status === 'healthy' ? '✅' : '❌';
      console.log(`${healthIcon} Engine: ${chalk[health.status === 'healthy' ? 'green' : 'red'](health.status)}`);
      
      // Salt file status
      const saltIcon = health.saltExists ? '🔑' : '⚠️ ';
      console.log(`${saltIcon} Salt file: ${chalk[health.saltExists ? 'green' : 'yellow'](health.saltExists ? 'present' : 'missing')}`);
      
      // Data statistics
      console.log('\n' + chalk.bold('📈 Data Summary:'));
      console.log(`👥 Students: ${chalk.green(stats.students)}`);
      console.log(`🏫 Classes: ${chalk.cyan(stats.classes)}`);
      console.log(`📝 Attendance records: ${chalk.blue(stats.attendance)}`);
      
      if (stats.lastImport) {
        console.log(`📅 Last import: ${chalk.gray(stats.lastImport)}`);
      }
      
      // Tokenization status
      console.log('\n' + chalk.bold('🔐 Privacy Status:'));
      console.log(`🎯 Tokenized students: ${chalk.green(stats.students)}`);
      console.log(`🎯 Tokenized classes: ${chalk.cyan(stats.classes)}`);
      console.log(`🔒 PII protection: ${chalk.green('ACTIVE')}`);
      
    } catch (error) {
      spinner.fail('Status check failed');
      console.error(chalk.red('❌ Error:'), error.message);
      process.exit(1);
    }
  });

/**
 * Generate tokens command
 */
program
  .command('tokenize')
  .description('Generate tokens for given identifiers')
  .argument('<type>', 'Type: student or class')
  .argument('<identifier>', 'Identifier to tokenize')
  .option('--data-dir <path>', 'Data directory path', './data')
  .action(async (type, identifier, options) => {
    try {
      const engine = new PrivacyEngine(options.dataDir);
      await engine.initialize();
      
      let token;
      if (type === 'student') {
        token = await engine.generateStudentToken(identifier);
      } else if (type === 'class') {
        token = await engine.generateClassToken(identifier);
      } else {
        throw new Error('Type must be "student" or "class"');
      }
      
      console.log('\n' + chalk.bold('🎯 Token Generated'));
      console.log('═'.repeat(30));
      console.log(`Type: ${chalk.cyan(type)}`);
      console.log(`Input: ${chalk.yellow(identifier)}`);
      console.log(`Token: ${chalk.green(token)}`);
      
    } catch (error) {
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
