import ReportService from '../services/ReportService.js';
import { v4 as uuidv4 } from 'uuid';
import UsageCounterService from '../services/usageCounterService.js';

export const getClassReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { from, to } = req.query;
    
    const report = await ReportService.getClassReport(id, from, to);
    
    res.status(200).json(report);
  } catch (error) {
    console.error('Error in getClassReport:', error);
    res.status(error.message === 'Class not found' ? 404 : 500).json({ error: error.message });
  }
};

export const getStudentReport = async (req, res) => {
  try {
    const { id } = req.params;
    
    const report = await ReportService.getStudentReport(id);
    
    res.status(200).json(report);
  } catch (error) {
    console.error('Error in getStudentReport:', error);
    res.status(error.message === 'Student not found' ? 404 : 500).json({ error: error.message });
  }
};

export const exportCsv = async (req, res) => {
  try {
    const { class_id } = req.query;
    const { from, to } = req.query;
    
    if (!class_id) {
      return res.status(400).json({ error: 'Class ID is required' });
    }

    // Verify user and school_id are present
    if (!req.user || !req.user.school_id) {
      return res.status(401).json({ 
        error: 'Unauthorized: Valid authentication required' 
      });
    }

    // Get school_id from params (set by middleware)
    const schoolId = req.params.schoolId;
    
    // Check if school has exceeded CSV exports limit
    const hasExceededLimit = await UsageCounterService.hasExceededLimit(schoolId, 'csv_exports');
    if (hasExceededLimit) {
      return res.status(403).json({ 
        error: 'Monthly CSV export limit exceeded. Please upgrade your plan to export more reports.' 
      });
    }
    
    const csvExport = await ReportService.generateCsvExport(class_id, from, to);
    
    // Set headers for file download
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=${csvExport.filename}`);
    
    // Track CSV export in usage counter
    await UsageCounterService.incrementCounter(schoolId, 'csv_exports');
    
    res.status(200).send(csvExport.content);
  } catch (error) {
    console.error('Error in exportCsv:', error);
    res.status(error.message === 'Class not found' ? 404 : 500).json({ error: error.message });
  }
};

export const getDashboardSummary = async (req, res) => {
  try {
    const { school_id } = req.query;

    if (!school_id) {
      return res.status(400).json({ error: 'School ID is required' });
    }

    const summary = await ReportService.getDashboardSummary(school_id);

    res.status(200).json(summary);
  } catch (error) {
    console.error('Error in getDashboardSummary:', error);
    res.status(500).json({ error: error.message });
  }
};

export const importCsv = async (req, res) => {
  try {
    const { school_id } = req.query;
    
    if (!school_id) {
      return res.status(400).json({ error: 'School ID is required' });
    }
    
    if (!req.body || !req.body.csv) {
      return res.status(400).json({ error: 'CSV content is required in request body' });
    }
    
    const csvContent = req.body.csv;
    
    const result = await ReportService.importCsv(csvContent, school_id);
    
    res.status(200).json(result);
  } catch (error) {
    console.error('Error in importCsv:', error);
    res.status(500).json({ error: error.message });
  }
};