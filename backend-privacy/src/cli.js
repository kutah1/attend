#!/usr/bin/env node

const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');
const chalk = require('chalk');
const ora = require('ora');
const path = require('path');
const fs = require('fs-extra');
const archiver = require('archiver');
const unzipper = require('unzipper');
const inquirer = require('inquirer');

const PrivacyEngine = require('./privacyEngine');
const RosterImporter = require('./rosterImporter');
const { encryptFile, decryptFile } = require('./cryptoUtils');

const DATA_DIR_OPTION = {
  alias: 'd',
  describe: 'Data directory path',
  default: './data',
  type: 'string',
};

/**
 * Main CLI handler
 */
async function main() {
  yargs(hideBin(process.argv))
    .scriptName('privacy-engine')
    .usage('$0 <cmd> [args]')
    .command(
      'init',
      'Initialize privacy engine with salt and local database',
      (yargs) => {
        yargs
          .option('data-dir', DATA_DIR_OPTION)
          .option('force', {
            alias: 'f',
            describe: 'Force re-initialize even if already exists',
            type: 'boolean',
          });
      },
      handleInit
    )
    .command(
      'import-roster <csv-file>',
      'Import student roster from CSV file',
      (yargs) => {
        yargs
          .positional('csv-file', {
            describe: 'Path to CSV file',
            type: 'string',
          })
          .option('data-dir', DATA_DIR_OPTION)
          .option('dry-run', {
            describe: 'Preview import without making changes',
            type: 'boolean',
          })
          .option('replace', {
            alias: 'r',
            describe: 'Replace existing records with changes',
            type: 'boolean',
          })
          .option('json', {
            describe: 'Output result as JSON',
            type: 'boolean',
          });
      },
      handleImportRoster
    )
    .command(
      'status',
      'Show privacy engine status and statistics',
      (yargs) => {
        yargs.option('data-dir', DATA_DIR_OPTION);
      },
      handleStatus
    )
    .command(
      'tokenize <type> <identifier>',
      'Generate tokens for given identifiers',
      (yargs) => {
        yargs
          .positional('type', {
            describe: 'Type to tokenize',
            choices: ['student', 'class'],
          })
          .positional('identifier', {
            describe: 'Identifier to tokenize',
            type: 'string',
          })
          .option('data-dir', DATA_DIR_OPTION);
      },
      handleTokenize
    )
    .command(
      'backup <output-file>',
      'Create a secure, encrypted backup of the database and salt',
      (yargs) => {
        yargs
          .positional('output-file', {
            describe: 'Path to save the encrypted backup file',
            type: 'string',
          })
          .option('data-dir', DATA_DIR_OPTION);
      },
      handleBackup
    )
    .command(
      'restore <input-file>',
      'Restore the database and salt from an encrypted backup',
      (yargs) => {
        yargs
          .positional('input-file', {
            describe: 'Path to the encrypted backup file',
            type: 'string',
          })
          .option('data-dir', DATA_DIR_OPTION)
          .option('force', {
            alias: 'f',
            describe: 'Overwrite existing data directory if it exists',
            type: 'boolean',
          });
      },
      handleRestore
    )
    .command(
      'generate-template',
      'Generate a sample CSV roster template file',
      (yargs) => {
        yargs.option('output', {
          alias: 'o',
          describe: 'Path to save the template file',
          default: './roster-template.csv',
          type: 'string',
        });
      },
      handleGenerateTemplate
    )
    .demandCommand(1, 'You need at least one command before moving on')
    .strict()
    .help()
    .alias('h', 'help')
    .fail((msg, err, yargs) => {
      if (err) throw err; // Preserve stack
      console.error(chalk.red('❌ Error:'), msg);
      console.error('\n' + yargs.help());
      process.exit(1);
    }).argv;
}

/**
 * Handle init command
 */
async function handleInit(argv) {
  const spinner = ora('Initializing privacy engine...').start();
  try {
    const engine = new PrivacyEngine(argv.dataDir);
    if (argv.force) {
      await engine.reset();
      spinner.text = 'Cleaned existing data...';
    }
    await engine.initialize();
    spinner.succeed('Privacy engine initialized successfully!');
    // ... (rest of the success message)
  } catch (error) {
    spinner.fail('Initialization failed');
    console.error('\n' + chalk.red('❌ Error:'), error.message);
    process.exit(1);
  }
}

/**
 * Handle import-roster command
 */
async function handleImportRoster(argv) {
  const spinner = ora('Initializing import...').start();
  const lockfilePath = path.join(argv.dataDir, 'import.lock');

  try {
    // Implement a file-based lock to prevent concurrent imports
    if (fs.existsSync(lockfilePath)) {
      const lockTime = fs.statSync(lockfilePath).mtime;
      // If lock is older than 5 minutes, consider it stale
      if (Date.now() - lockTime.getTime() < 5 * 60 * 1000) {
        throw new Error('An import process is already running. Please wait for it to complete.');
      }
    }
    fs.writeFileSync(lockfilePath, `PID: ${process.pid}`);

    const engine = new PrivacyEngine(argv.dataDir);
    await engine.initialize();
    const importer = new RosterImporter(engine);
    
    spinner.text = `${argv.dryRun ? 'Analyzing' : 'Importing'} CSV file...`;
    
    // The importer will now throw an exception on catastrophic failure
    const result = await importer.importFromCsv(argv.csvFile, {
      dryRun: argv.dryRun,
      replaceExisting: argv.replace,
    });

    // If we reach here, the transaction was successful. Now, handle reporting.
    if (argv.json) {
      console.log(JSON.stringify(result));
      return;
    }

    // Human-readable output for a successful import, potentially with row-level errors
    if (result.errors.length > 0) {
        let summary = chalk.yellow.bold(`Import completed with ${result.errors.length} non-critical errors:\n`);
        summary += result.errors.slice(0, 10).join('\n');
        if (result.errors.length > 10) {
            summary += `\n...and ${result.errors.length - 10} more.`;
        }
        spinner.warn(summary);
    } else {
        let summary = `${argv.dryRun ? 'Analysis' : 'Import'} completed successfully.\n`;
        summary += chalk.green(`  - ${result.studentsAdded} students added\n`);
        summary += chalk.yellow(`  - ${result.studentsUpdated} students updated\n`);
        summary += chalk.red(`  - ${result.studentsDeactivated} students marked as inactive\n`);
        summary += chalk.blue(`  - ${result.classesProcessed} classes processed`);
        spinner.succeed(summary);
    }
    
  } catch (error) {
    // This block now catches ALL critical failures, including transaction rollbacks.
    spinner.fail('A critical error occurred during import.');
    
    if (argv.json) {
        // For machine consumers, output the error as JSON
        console.log(JSON.stringify({ success: false, error: error.message, stack: error.stack }));
    } else {
        // For human consumers, output a clean error message
        console.error('\n' + chalk.red('❌ Error:'), error.message);
    }
    process.exit(1);
  } finally {
    // Always remove the lock file
    if (fs.existsSync(lockfilePath)) {
      fs.unlinkSync(lockfilePath);
    }
  }
}

/**
 * Handle status command
 */
async function handleStatus(argv) {
  const spinner = ora('Checking status...').start();
  try {
    const engine = new PrivacyEngine(argv.dataDir);
    await engine.initialize();
    const stats = await engine.getStats();
    const health = await engine.healthCheck();
    spinner.succeed('Status check completed');
    // ... (rest of the success message)
  } catch (error) {
    spinner.fail('Status check failed');
    console.error(chalk.red('❌ Error:'), error.message);
    process.exit(1);
  }
}

/**
 * Handle tokenize command
 */
async function handleTokenize(argv) {
  try {
    const engine = new PrivacyEngine(argv.dataDir);
    await engine.initialize();
    let token;
    if (argv.type === 'student') {
      token = await engine.generateStudentToken(argv.identifier);
    } else {
      token = await engine.generateClassToken(argv.identifier);
    }
    console.log('\n' + chalk.bold('🎯 Token Generated'));
    // ... (rest of the success message)
  } catch (error) {
    console.error(chalk.red('❌ Error:'), error.message);
    process.exit(1);
  }
}

/**
 * Handle generate-template command
 */
async function handleGenerateTemplate(argv) {
  const spinner = ora('Generating CSV template...').start();
  try {
    const templateContent = [
      'local_id,full_name,class_name,status',
      'STU-001,"John Doe",Math-101,active',
      'STU-002,"Jane Smith",Physics-101,active',
      'STU-003,"Peter Jones",Math-101,active',
      'STU-004,"Mary Williams",English-202,inactive',
    ].join('\\n');

    await fs.writeFile(argv.output, templateContent);
    spinner.succeed(`Template file created successfully at ${argv.output}`);
  } catch (error) {
    spinner.fail('Failed to generate template');
    console.error(chalk.red('❌ Error:'), error.message);
    process.exit(1);
  }
}

/**
 * Handle backup command
 */
async function handleBackup(argv) {
  const spinner = ora('Starting backup...').start();
  const tempZipFile = path.join(argv.dataDir, 'backup-temp.zip');
  try {
    const engine = new PrivacyEngine(argv.dataDir);
    if (!(await engine.healthCheck()).dbExists) {
      throw new Error('Data directory has not been initialized. Run "init" first.');
    }

    const { password } = await inquirer.prompt([
      {
        type: 'password',
        name: 'password',
        message: 'Enter a strong password for the backup:',
        mask: '*',
      },
    ]);

    if (!password) {
      throw new Error('Password cannot be empty.');
    }

    spinner.text = 'Archiving data...';
    const output = fs.createWriteStream(tempZipFile);
    const archive = archiver('zip', { zlib: { level: 9 } });

    archive.pipe(output);
    archive.file(engine.dbPath, { name: 'local.db' });
    archive.file(engine.saltPath, { name: 'salt.txt' });
    await archive.finalize();

    spinner.text = 'Encrypting backup...';
    await encryptFile(tempZipFile, argv.outputFile, password);

    spinner.succeed(`Secure backup created successfully at ${argv.outputFile}`);
  } catch (error) {
    spinner.fail('Backup failed');
    console.error(chalk.red('❌ Error:'), error.message);
    process.exit(1);
  } finally {
    // Ensure temporary file is always cleaned up
    if (fs.existsSync(tempZipFile)) {
      await fs.remove(tempZipFile);
    }
  }
}

/**
 * Handle restore command
 */
async function handleRestore(argv) {
  const spinner = ora('Starting restore...').start();
  const tempZipFile = path.join(argv.dataDir, 'restore-temp.zip');
  try {
    if (!fs.existsSync(argv.inputFile)) {
      throw new Error(`Backup file not found at ${argv.inputFile}`);
    }

    if (fs.existsSync(argv.dataDir) && !argv.force) {
      const { confirm } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'confirm',
          message: `Data directory ${argv.dataDir} already exists. Overwrite?`,
          default: false,
        },
      ]);
      if (!confirm) {
        throw new Error('Restore cancelled by user.');
      }
    }

    const { password } = await inquirer.prompt([
      {
        type: 'password',
        name: 'password',
        message: 'Enter the password for the backup file:',
        mask: '*',
      },
    ]);

    if (!password) {
      throw new Error('Password cannot be empty.');
    }

    spinner.text = 'Decrypting backup...';
    await fs.ensureDir(path.dirname(tempZipFile));
    await decryptFile(argv.inputFile, tempZipFile, password);

    spinner.text = 'Extracting data...';
    await fs.remove(argv.dataDir);
    await fs.ensureDir(argv.dataDir);

    await fs.createReadStream(tempZipFile)
      .pipe(unzipper.Extract({ path: argv.dataDir }))
      .promise();

    spinner.succeed(`System restored successfully to ${argv.dataDir}`);
  } catch (error) {
    spinner.fail('Restore failed');
    console.error(chalk.red('❌ Error:'), error.message);
    process.exit(1);
  } finally {
    // Ensure temporary file is always cleaned up
    if (fs.existsSync(tempZipFile)) {
      await fs.remove(tempZipFile);
    }
  }
}

main();
