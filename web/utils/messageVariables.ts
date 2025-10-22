/**
 * Utility functions for handling message variables and substitution (Web)
 */

export interface OrderData {
  customerName: string;
  customerPhone: string;
  orderName: string;
  trackingId: string;
}

/**
 * Available variables that can be used in custom messages
 */
export const AVAILABLE_VARIABLES = {
  "[customerName]": "Customer Name",
  "[customerPhone]": "Customer Phone", 
  "[orderName]": "Order Name",
  "[trackingId]": "Tracking ID"
} as const;

/**
 * Substitute variables in a message template with actual order data
 */
export function substituteMessageVariables(message: string, orderData: OrderData): string {
  if (!message || !orderData) {
    return message;
  }

  let substitutedMessage = message;

  // Replace each variable with its corresponding value
  substitutedMessage = substitutedMessage.replace(/\[customerName\]/gi, orderData.customerName || "N/A");
  substitutedMessage = substitutedMessage.replace(/\[customerPhone\]/gi, orderData.customerPhone || "N/A");
  substitutedMessage = substitutedMessage.replace(/\[orderName\]/gi, orderData.orderName || "N/A");
  substitutedMessage = substitutedMessage.replace(/\[trackingId\]/gi, orderData.trackingId || "N/A");

  return substitutedMessage;
}

/**
 * Get a list of available variables for display in UI
 */
export function getAvailableVariables(): string[] {
  return Object.keys(AVAILABLE_VARIABLES);
}

/**
 * Get variable descriptions for UI display
 */
export function getVariableDescriptions(): Array<{variable: string, description: string}> {
  return Object.entries(AVAILABLE_VARIABLES).map(([variable, description]) => ({
    variable,
    description
  }));
}

/**
 * Get a formatted string showing all available variables
 */
export function getVariableHelpText(): string {
  const variables = Object.entries(AVAILABLE_VARIABLES)
    .map(([variable, description]) => `${variable} - ${description}`)
    .join('\n');
  
  return `Available variables:\n${variables}`;
}