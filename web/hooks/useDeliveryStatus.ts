import { useFindMany } from "@gadgetinc/react";
import { api } from "../api";

/**
 * Custom hook for managing delivery status data and API operations
 */
export function useDeliveryStatus(): {
  statuses: any[] | undefined;
  fetching: boolean;
  error: any;
  isDeliveryStatusAvailable: boolean;
  createStatus: (data: {
    name: string;
    displayName: string;
    message: string;
    isActive: boolean;
  }) => Promise<any>;
  updateStatus: (id: string, data: { message: string }) => Promise<any>;
  toggleStatus: (id: string, isActive: boolean) => Promise<any>;
  deleteStatus: (id: string) => Promise<any>;
} {
  // Fetch delivery statuses from the API
  const [{ data: statuses, fetching, error }] = useFindMany(
    (api as any).deliveryStatus,
    {
      select: {
        id: true,
        name: true,
        displayName: true,
        message: true,
        isActive: true,
      },
    }
  );

  // Check if DeliveryStatus API is available
  const isDeliveryStatusAvailable = !!(api as any).deliveryStatus?.create;

  /**
   * Create a new delivery status
   */
  const createStatus = async (data: {
    name: string;
    displayName: string;
    message: string;
    isActive: boolean;
  }) => {
    try {
      if (!(api as any).deliveryStatus?.create) {
        throw new Error(
          "DeliveryStatus API not available. Please create the DeliveryStatus model in your Gadget dashboard with fields: name, displayName, message, isActive."
        );
      }

      const result = await (api as any).deliveryStatus.create(data);
      return result;
    } catch (error) {
      console.error("Error in createStatus:", error);
      throw error;
    }
  };

  /**
   * Update an existing delivery status
   */
  const updateStatus = async (id: string, data: { message: string }) => {
    try {
      if (!(api as any).deliveryStatus?.update) {
        throw new Error(
          "DeliveryStatus API not available. Please ensure the model is created in Gadget."
        );
      }

      const result = await (api as any).deliveryStatus.update(id, data);
      return result;
    } catch (error) {
      console.error("Error in updateStatus:", error);
      throw error;
    }
  };

  /**
   * Toggle active status of a delivery status
   */
  const toggleStatus = async (id: string, isActive: boolean) => {
    try {
      if (!(api as any).deliveryStatus?.update) {
        throw new Error(
          "DeliveryStatus API not available. Please ensure the model is created in Gadget."
        );
      }

      const result = await (api as any).deliveryStatus.update(id, { isActive });
      return result;
    } catch (error) {
      console.error("Error in toggleStatus:", error);
      throw error;
    }
  };

  /**
   * Delete a delivery status
   */
  const deleteStatus = async (id: string) => {
    try {
      if (!(api as any).deliveryStatus?.delete) {
        throw new Error(
          "DeliveryStatus API not available. Please ensure the model is created in Gadget."
        );
      }

      const result = await (api as any).deliveryStatus.delete(id);
      return result;
    } catch (error) {
      console.error("Error in deleteStatus:", error);
      throw error;
    }
  };

  return {
    statuses,
    fetching,
    error,
    isDeliveryStatusAvailable,
    createStatus,
    updateStatus,
    toggleStatus,
    deleteStatus,
  };
}