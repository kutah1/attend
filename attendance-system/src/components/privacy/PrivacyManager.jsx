import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/api';
import './PrivacyManager.css';

const PrivacyManager = () => {
  const [status, setStatus] = useState('LOADING');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const fetchStatus = useCallback(async () => {
    try {
      setError('');
      setMessage('');
      const response = await api.get('/system/status');
      setStatus(response.data.status);
    } catch (err) {
      setError('Failed to fetch system status. Is the backend running?');
      setStatus('ERROR');
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleSetup = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    try {
      setError('');
      setMessage('Setting up database... Please wait.');
      await api.post('/system/setup', { password });
      setMessage('Database setup and encrypted successfully!');
      await fetchStatus();
    } catch (err) {
      setError(err.response?.data?.message || 'An error occurred during setup.');
      setMessage('');
    }
  };

  const handleMigration = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    try {
      setError('');
      setMessage('Migrating database to encrypted format... Please wait.');
      await api.post('/system/migrate', { password });
      setMessage('Database migrated and encrypted successfully!');
      await fetchStatus();
    } catch (err) {
      setError(err.response?.data?.message || 'An error occurred during migration.');
      setMessage('');
    }
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    try {
      setError('');
      setMessage('Unlocking database...');
      await api.post('/system/unlock', { password });
      setMessage('Database unlocked successfully!');
      await fetchStatus();
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid password or an error occurred.');
      setMessage('');
    }
  };

  const handleLock = async () => {
    try {
      setError('');
      setMessage('Locking database...');
      await api.post('/system/lock');
      setMessage('Database locked successfully!');
      await fetchStatus();
    } catch (err) {
      setError(err.response?.data?.message || 'An error occurred while locking the database.');
      setMessage('');
    }
  };

  const renderContent = () => {
    switch (status) {
      case 'LOADING':
        return <p>Loading system status...</p>;
      case 'NEEDS_MIGRATION':
        return (
          <div className="privacy-card">
            <h3>Database Migration Required</h3>
            <p>An existing unencrypted database was found. It must be migrated to the new encrypted format. Please set a strong password to proceed.</p>
            <form onSubmit={handleMigration}>
              <div className="form-group">
                <label htmlFor="password">New Password (min. 8 characters)</label>
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="confirmPassword">Confirm New Password</label>
                <input
                  type="password"
                  id="confirmPassword"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn-primary">Migrate and Encrypt Database</button>
            </form>
          </div>
        );
      case 'NEEDS_INITIAL_SETUP':
        return (
          <div className="privacy-card">
            <h3>Initial Database Setup Required</h3>
            <p>The local database has not been created yet. Please set a strong password to create and encrypt the database.</p>
            <form onSubmit={handleSetup}>
              <div className="form-group">
                <label htmlFor="password">Password (min. 8 characters)</label>
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="confirmPassword">Confirm Password</label>
                <input
                  type="password"
                  id="confirmPassword"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn-primary">Create and Encrypt Database</button>
            </form>
          </div>
        );
      case 'LOCKED':
        return (
          <div className="privacy-card">
            <h3>Database is Locked</h3>
            <p>Please enter the password to decrypt and unlock the local database.</p>
            <form onSubmit={handleUnlock}>
              <div className="form-group">
                <label htmlFor="password">Password</label>
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn-primary">Unlock Database</button>
            </form>
          </div>
        );
      case 'UNLOCKED':
        return (
          <div className="privacy-card">
            <h3>Database is Unlocked</h3>
            <p>The local database is currently decrypted and in use. You can lock it to secure the data at rest.</p>
            <button onClick={handleLock} className="btn-danger">Lock Database Now</button>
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
        Current Status: <span className={`status-${status.toLowerCase()}`}>{status}</span>
      </div>
      {error && <p className="error-message">{error}</p>}
      {message && <p className="success-message">{message}</p>}
      {renderContent()}
    </div>
  );
};

export default PrivacyManager;
