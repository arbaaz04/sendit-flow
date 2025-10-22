import { ActionOptions } from "gadget-server";

/**
 * Action to remove an order from the retry queue when status changes
 */
export const run = async ({ params, logger, api }: any) => {
  const { orderId, reason } = params;

  logger.info({ orderId, reason }, "=== REMOVE FROM RETRY QUEUE ACTION STARTED ===");

  if (!orderId) {
    throw new Error("Order ID is required");
  }

  try {
    // Find the retry record for this order
    const retryRecord = await api.orderRetry.maybeFindFirst({
      filter: { 
        orderId: { equals: orderId },
        status: { equals: "active" }
      },
      select: { id: true, currentAttempt: true, status: true }
    });

    if (!retryRecord) {
      logger.info({ orderId }, "No active retry record found for order");
      return {
        success: true,
        message: "No active retry found for this order",
        wasActive: false
      };
    }

    // Mark the retry as cancelled
    await api.orderRetry.update(retryRecord.id, {
      status: "cancelled"
    });

    logger.info({ 
      retryId: retryRecord.id, 
      orderId, 
      reason 
    }, "=== ORDER REMOVED FROM RETRY QUEUE SUCCESS ===");

    return {
      success: true,
      message: "Order removed from retry queue successfully",
      retryId: retryRecord.id,
      reason: reason || "Status updated",
      wasActive: true
    };

  } catch (error: any) {
    logger.error({ 
      error: error.message,
      orderId,
      reason
    }, "=== REMOVE FROM RETRY QUEUE FAILED ===");
    throw error;
  }
};

export const params = {
  orderId: { type: "string", required: true },
  reason: { type: "string", required: false }
};

export const options: ActionOptions = {
  triggers: { api: true },
};