const express = require('express');
const multer = require('multer');
const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs');
const path = require('path');

const execAsync = promisify(exec);
const router = express.Router();

// Configure multer for file uploads
const upload = multer({ dest: 'uploads/' });

/**
 * Endpoint to download a CSV roster template.
 * Executes the privacy-engine CLI to generate the template.
 */
router.get('/roster-template', async (req, res) => {
    const templatePath = path.join(__dirname, '..', '..', 'roster-template.csv');
    try {
        // Ensure the privacy-engine CLI path is correct
        const cliPath = path.join(__dirname, '..', '..', '..', 'privacy-engine', 'src', 'cli.js');
        
        // Execute the command to generate the template
        await execAsync(`node ${cliPath} generate-template --output ${templatePath}`);

        // Send the file for download
        res.download(templatePath, 'roster-template.csv', (err) => {
            if (err) {
                console.error('Error sending template file:', err);
            }
            // Clean up the generated file after sending
            fs.unlinkSync(templatePath);
        });
    } catch (error) {
        console.error('Failed to generate roster template:', error);
        res.status(500).json({ success: false, error: 'Failed to generate roster template' });
    }
});

/**
 * Endpoint to import a student roster from a CSV file.
 * Executes the privacy-engine CLI to perform the import.
 */
router.post('/import-roster', upload.single('roster'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: false, error: 'No roster file uploaded.' });
    }

    const filePath = req.file.path;

    try {
        // Ensure the privacy-engine CLI path is correct
        const cliPath = path.join(__dirname, '..', '..', '..', 'privacy-engine', 'src', 'cli.js');
        
        // Execute the import command with the --json flag for machine-readable output
        const { stdout } = await execAsync(`node ${cliPath} import-roster ${filePath} --json`);

        // Since we used the --json flag, stdout should be a JSON string.
        // The CLI now exits with a non-zero code on critical failure, which execAsync will throw as an error.
        const result = JSON.parse(stdout);

        // The CLI handles distinguishing between critical and non-critical errors.
        // If we get here, the import was transactionally successful, even if some rows had parsing errors.
        res.json({ success: true, data: result });

    } catch (error) {
        // This block now reliably catches all critical failures.
        // 'error.stdout' from execAsync will contain the JSON error output from the CLI.
        console.error('A critical error occurred during roster import:', error);
        
        try {
            // Attempt to parse the JSON error output from the failed process
            const result = JSON.parse(error.stdout);
            return res.status(500).json({ success: false, error: 'Roster import failed.', data: result });
        } catch (parseError) {
            // If parsing the error output fails, return a generic error
            return res.status(500).json({ success: false, error: 'A critical and un-parseable error occurred during import.', details: error.stderr || error.message });
        }

    } finally {
        // Clean up the uploaded file
        fs.unlink(filePath, (err) => {
            if (err) console.error('Failed to delete temporary upload file:', filePath, err);
        });
    }
});

// This function is no longer needed as we are parsing JSON directly.
// function parseImportOutput(output) { ... }


module.exports = router;
