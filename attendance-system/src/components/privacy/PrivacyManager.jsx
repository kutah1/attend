import React, { useState, useEffect } from 'react';
import { useApi } from '../../hooks/useApi';
import './PrivacyManager.css';
import LoadingSpinner from '../LoadingSpinner';

const PrivacyManager = () => {
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    // API Hooks
    const { data: statusData, isLoading: statusLoading, error: statusError, call: fetchStatus } = useApi('getSystemStatus');
    const { isLoading: isSettingUp, error: setupError, success: setupSuccess, call: setupDatabase } = useApi('setupSystem');
    const { isLoading: isMigrating, error: migrateError, success: migrateSuccess, call: migrateDatabase } = useApi('migrateSystem');
    const { isLoading: isUnlocking, error: unlockError, success: unlockSuccess, call: unlockDatabase } = useApi('unlockSystem');
    const { isLoading: isLocking, error: lockError, success: lockSuccess, call: lockDatabase } = useApi('lockSystem');

    const status = statusData?.status || 'LOADING';
    const isLoading = statusLoading || isSettingUp || isMigrating || isUnlocking || isLocking;
    const error = statusError || setupError || migrateError || unlockError || lockError;
    const successMessage = setupSuccess || migrateSuccess || unlockSuccess || lockSuccess;

    useEffect(() => {
        fetchStatus();
    }, [fetchStatus, setupSuccess, migrateSuccess, unlockSuccess, lockSuccess]);

    const handleSubmit = (handler) => async (e) => {
        e.preventDefault();
        if (password !== confirmPassword && (status === 'NEEDS_INITIAL_SETUP' || status === 'NEEDS_MIGRATION')) {
            // This should be a form-level error state in a real app
            alert('Passwords do not match.');
            return;
        }
        if (password.length < 8 && (status === 'NEEDS_INITIAL_SETUP' || status === 'NEEDS_MIGRATION')) {
            alert('Password must be at least 8 characters long.');
            return;
        }
        
        const result = await handler({ password });
        if (result?.success) {
            setPassword('');
            setConfirmPassword('');
        }
    };

    const handleLock = async () => {
        await lockDatabase();
    };

    const renderContent = () => {
        if (status === 'LOADING') {
            return <LoadingSpinner />;
        }

        switch (status) {
            case 'NEEDS_MIGRATION':
                return (
                    <div className="privacy-card">
                        <h3>Database Migration Required</h3>
                        <p>An existing unencrypted database was found. It must be migrated to the new encrypted format. Please set a strong password to proceed.</p>
                        <form onSubmit={handleSubmit(migrateDatabase)}>
                            <div className="form-group">
                                <label htmlFor="password">New Password (min. 8 characters)</label>
                                <input type="password" id="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                            </div>
                            <div className="form-group">
                                <label htmlFor="confirmPassword">Confirm New Password</label>
                                <input type="password" id="confirmPassword" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                            </div>
                            <button type="submit" className="btn-primary" disabled={isLoading}>{isLoading ? 'Migrating...' : 'Migrate and Encrypt Database'}</button>
                        </form>
                    </div>
                );
            case 'NEEDS_INITIAL_SETUP':
                return (
                    <div className="privacy-card">
                        <h3>Initial Database Setup Required</h3>
                        <p>The local database has not been created yet. Please set a strong password to create and encrypt the database.</p>
                        <form onSubmit={handleSubmit(setupDatabase)}>
                            <div className="form-group">
                                <label htmlFor="password">Password (min. 8 characters)</label>
                                <input type="password" id="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                            </div>
                            <div className="form-group">
                                <label htmlFor="confirmPassword">Confirm Password</label>
                                <input type="password" id="confirmPassword" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                            </div>
                            <button type="submit" className="btn-primary" disabled={isLoading}>{isLoading ? 'Creating...' : 'Create and Encrypt Database'}</button>
                        </form>
                    </div>
                );
            case 'LOCKED':
                return (
                    <div className="privacy-card">
                        <h3>Database is Locked</h3>
                        <p>Please enter the password to decrypt and unlock the local database.</p>
                        <form onSubmit={handleSubmit(unlockDatabase)}>
                            <div className="form-group">
                                <label htmlFor="password">Password</label>
                                <input type="password" id="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                            </div>
                            <button type="submit" className="btn-primary" disabled={isLoading}>{isLoading ? 'Unlocking...' : 'Unlock Database'}</button>
                        </form>
                    </div>
                );
            case 'UNLOCKED':
                return (
                    <div className="privacy-card">
                        <h3>Database is Unlocked</h3>
                        <p>The local database is currently decrypted and in use. You can lock it to secure the data at rest.</p>
                        <button onClick={handleLock} className="btn-danger" disabled={isLoading}>{isLoading ? 'Locking...' : 'Lock Database Now'}</button>
                    </div>
                );
            case 'ERROR':
                return <p className="error-message">Could not determine system status. Please check the backend server.</p>;
            default:
                return <p>Unknown system status: {status}</p>;
        }
    };

    return (
        <div className="privacy-manager-container">
            <h2>Privacy & Encryption Management</h2>
            <div className="status-bar">
                Current Status: <span className={`status-${(status || 'loading').toLowerCase()}`}>{status || 'LOADING'}</span>
            </div>
            {error && <p className="error-message">{error}</p>}
            {successMessage && <p className="success-message">{successMessage}</p>}
            {renderContent()}
        </div>
    );
};

export default PrivacyManager;
