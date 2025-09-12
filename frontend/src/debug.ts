// Debug utilities for tracing app initialization
export const debugLog = (step: string, data?: any) => {
  console.log(`[DEBUG] ${new Date().toISOString()} - ${step}`, data || '');
};

export const traceRender = (componentName: string) => {
  debugLog(`Rendering: ${componentName}`);
};

export const traceError = (component: string, error: any) => {
  console.error(`[ERROR] ${component}:`, error);
};
