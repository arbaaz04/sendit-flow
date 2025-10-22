import { useState } from "react";
import { lookupOrderByTrackingId, type OrderDetails, type OrderLookupResult } from "../utils/orderLookup";

/**
 * Custom hook for order lookup functionality
 * Provides state management and lookup function for order tracking
 */
export function useOrderLookup() {
  const [loading, setLoading] = useState(false);
  const [orderDetails, setOrderDetails] = useState<OrderDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastSearchedId, setLastSearchedId] = useState<string | null>(null);

  /**
   * Look up an order by tracking ID
   */
  const lookup = async (trackingId: string): Promise<OrderLookupResult> => {
    if (!trackingId.trim()) {
      const error = "Tracking ID is required";
      setError(error);
      return { success: false, error };
    }

    setLoading(true);
    setError(null);
    setLastSearchedId(trackingId.trim());

    try {
      const result = await lookupOrderByTrackingId(trackingId.trim());

      if (result.success && result.data) {
        setOrderDetails(result.data);
        setError(null);
      } else {
        setOrderDetails(null);
        setError(result.error || "Order not found");
      }

      return result;
    } catch (err: any) {
      const errorMessage = err.message || "An unexpected error occurred";
      setError(errorMessage);
      setOrderDetails(null);
      return { success: false, error: errorMessage };
    } finally {
      setLoading(false);
    }
  };

  /**
   * Clear the current order details and error state
   */
  const clear = () => {
    setOrderDetails(null);
    setError(null);
    setLastSearchedId(null);
  };

  /**
   * Reset only the error state
   */
  const clearError = () => {
    setError(null);
  };

  return {
    // State
    loading,
    orderDetails,
    error,
    lastSearchedId,
    
    // Actions
    lookup,
    clear,
    clearError,
    
    // Computed properties
    hasOrder: !!orderDetails,
    hasError: !!error,
  };
}