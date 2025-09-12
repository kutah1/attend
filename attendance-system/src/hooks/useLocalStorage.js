import { useState, useEffect } from 'react';
import debug from 'debug';

const log = debug('app:hooks:useLocalStorage');

/**
 * A custom hook to synchronize state with localStorage.
 * It retrieves the stored value on initialization and updates it whenever the state changes.
 *
 * @param {string} key The key to use in localStorage.
 * @param {*} initialValue The initial value to use if nothing is stored.
 * @returns {[*, function]} A stateful value, and a function to update it.
 */
function useLocalStorage(key, initialValue) {
    const [storedValue, setStoredValue] = useState(() => {
        try {
            const item = window.localStorage.getItem(key);
            const value = item ? JSON.parse(item) : initialValue;
            log('Initialized state for key "%s" from localStorage: %o', key, value);
            return value;
        } catch (error) {
            log('Error reading localStorage key "%s": %o', key, error);
            return initialValue;
        }
    });

    useEffect(() => {
        try {
            if (storedValue === undefined || storedValue === null) {
                window.localStorage.removeItem(key);
                log('Removed key "%s" from localStorage', key);
            } else {
                const valueToStore = JSON.stringify(storedValue);
                window.localStorage.setItem(key, valueToStore);
                log('Saved state for key "%s" to localStorage: %o', key, storedValue);
            }
        } catch (error) {
            log('Error saving to localStorage key "%s": %o', key, error);
        }
    }, [key, storedValue]);

    return [storedValue, setStoredValue];
}

export default useLocalStorage;
