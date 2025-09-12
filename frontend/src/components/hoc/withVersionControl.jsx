import React, { useState } from 'react';
import { useVersionControl } from '../contexts/VersionControlContext';
import ConflictResolutionDialog from './ConflictResolutionDialog';

/**
 * Higher-order component that adds version control capabilities to existing components
 * without modifying their original functionality
 */
const withVersionControl = (WrappedComponent, entityType) => {
  return function VersionControlledComponent(props) {
    const {
      trackVersion,
      getVersion,
      setConflict,
      resolveConflict,
      conflicts
    } = useVersionControl();

    const [showConflictDialog, setShowConflictDialog] = useState(false);
    const [currentConflict, setCurrentConflict] = useState(null);

    // Wrap the onSubmit/onSave/onChange handler to add version control
    const handleVersionedUpdate = async (data, originalHandler) => {
      const id = data.id || props.id;
      if (!id) {
        // If no ID, it's a new record, proceed normally
        return originalHandler(data);
      }

      const version = getVersion(entityType, id);
      try {
        // Add version information to the update
        const response = await props.onUpdate({
          ...data,
          version
        });

        if (response.conflict) {
          // Store conflict information and show dialog
          setConflict(entityType, id, response);
          setCurrentConflict({
            id,
            clientData: data,
            serverData: response.serverData,
            baseData: response.baseData
          });
          setShowConflictDialog(true);
          return false;
        }

        // Update was successful, track the new version
        if (response.version) {
          trackVersion(entityType, id, response.version);
        }
        
        // Call the original handler with the result
        return originalHandler ? originalHandler(response) : response;
      } catch (error) {
        console.error('Version control error:', error);
        return false;
      }
    };

    const handleConflictResolution = async (resolution) => {
      if (!currentConflict) return;

      try {
        const result = await resolveConflict(
          entityType,
          currentConflict.id,
          resolution
        );

        if (result.success) {
          setShowConflictDialog(false);
          setCurrentConflict(null);
          // Refresh the component data if needed
          if (props.onRefresh) {
            props.onRefresh();
          }
        }
      } catch (error) {
        console.error('Failed to resolve conflict:', error);
      }
    };

    // Enhanced props with version control capabilities
    const enhancedProps = {
      ...props,
      onSubmit: (data) => handleVersionedUpdate(data, props.onSubmit),
      onSave: (data) => handleVersionedUpdate(data, props.onSave),
      onChange: (data) => handleVersionedUpdate(data, props.onChange),
      getVersion: (id) => getVersion(entityType, id),
      hasConflict: (id) => conflicts.has(`${entityType}:${id}`)
    };

    return (
      <>
        <WrappedComponent {...enhancedProps} />
        {showConflictDialog && currentConflict && (
          <ConflictResolutionDialog
            open={showConflictDialog}
            onClose={() => setShowConflictDialog(false)}
            conflictData={currentConflict}
            onResolve={handleConflictResolution}
          />
        )}
      </>
    );
  };
};

export default withVersionControl;