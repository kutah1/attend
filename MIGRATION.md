# Migration Guide - September 2025 Update

## Overview
This document outlines the major changes made to update the attendance system for Node.js 22 compatibility and to replace deprecated packages with modern alternatives.

## Major Changes

### Privacy Engine
1. **Database Layer Migration**
   - Replaced `better-sqlite3` with `TypeORM`
   - Added encryption support for database files
   - Introduced proper migration system
   - Added entity definitions for all tables

2. **Updated Dependencies**
   - Added `typeorm` and `reflect-metadata`
   - Removed deprecated packages
   - Updated Node.js requirement to >=22.0.0

### Backend System
1. **Database Layer Updates**
   - Migrated from `better-sqlite3` to `TypeORM`
   - Removed `knex` and `objection` dependencies
   - Added proper TypeORM entity definitions

2. **Dependency Updates**
   - Removed deprecated packages
   - Updated Node.js requirement to >=22.0.0
   - Added `@node-rs/xxhash` for better hashing performance

### Frontend System
1. **Node.js Version Update**
   - Updated Node.js requirement to >=22.0.0
   - Updated npm requirement to >=10.0.0

## Required Actions

1. **Install Python**
   - Python is required for building native modules
   - During installation, check "Add Python to PATH"
   - After installation, run:
     ```powershell
     npm config set python "C:\Path\To\Your\Python\python.exe"
     ```

2. **Clean Installation**
   For each project directory (privacy-engine, attendance-backend, attendance-system):
   ```bash
   rm -rf node_modules
   npm cache clean --force
   npm install
   ```

3. **Database Migration**
   ```bash
   # In privacy-engine directory
   npm run migration:run

   # In attendance-backend directory
   npm run migrate:latest
   ```

## Breaking Changes

1. **Database Schema**
   - All tables now use TypeORM entity definitions
   - Added new indices for better performance
   - Added proper foreign key constraints

2. **API Changes**
   - Database operations now return promises consistently
   - Enhanced error handling with TypeORM exceptions
   - Added transaction support

## New Features

1. **Enhanced Security**
   - Better database encryption
   - Proper password hashing
   - Enhanced audit logging

2. **Performance Improvements**
   - Better query optimization with TypeORM
   - Improved transaction handling
   - Better connection pooling

## Troubleshooting

1. **Python-related Issues**
   - Ensure Python is installed and in PATH
   - Try installing with `--build-from-source` flag if needed

2. **Database Migration Issues**
   - Backup your database before migration
   - Use `migration:revert` if needed
   - Check logs in case of failures

## Support

For any issues or questions, please:
1. Check the troubleshooting section
2. Review the detailed logs
3. Create an issue in the repository with details about your problem