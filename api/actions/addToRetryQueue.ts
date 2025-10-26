import { ActionOptions } from "gadget-server";

/**
 * Action to add an order to the retry queue when marked as unreachable
 */
export const run = async ({ params, logger, api }: any) => {
  const { orderId, orderGid, orderName, customerName, customerPhone, trackingId } = params;

  logger.info({ 
    orderId, orderGid, orderName, customerName, trackingId 
  }, "=== ADD TO RETRY QUEUE ACTION STARTED ===");

  if (!orderId || !orderGid || !trackingId) {
    throw new Error("Order ID, Order GID, and Tracking ID are required");
  }

  try {
    // Check if retry record already exists
    const existingRetry = await api.orderRetry.maybeFindFirst({
      filter: {
        orderId: { equals: orderId },
        status: { equals: "active" }
      }
    });

    if (existingRetry) {
      // Don't reset existing retry - let the progression continue
      logger.info({ 
        orderId, 
        currentAttempt: existingRetry.currentAttempt,
        nextRetryAt: existingRetry.nextRetryAt
      }, "Active retry record already exists - keeping current progression");
      
      return {
        success: true,
        message: "Active retry record already exists - not resetting progression",
        retryId: existingRetry.id,
        nextRetryAt: existingRetry.nextRetryAt,
        currentAttempt: existingRetry.currentAttempt
      };
    }

    // Create new retry record
    const nextRetryAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now
    //const nextRetryAt = new Date(Date.now() + 1 * 60 * 1000); // 1 minute for testing
    
    const newRetry = await api.orderRetry.create({
      orderId: orderId,
      orderGid: orderGid,
      orderName: orderName || `Order ${orderId}`,
      customerName: customerName || "N/A",
      customerPhone: customerPhone || "N/A", 
      trackingId: trackingId,
      currentAttempt: 1,
      nextRetryAt: nextRetryAt,
      status: "active",
      lastTriggeredAt: new Date()
    });

    logger.info({ 
      retryId: newRetry.id, 
      nextRetryAt 
    }, "=== ORDER ADDED TO RETRY QUEUE SUCCESS ===");

    return {
      success: true,
      message: "Order added to retry queue successfully",
      retryId: newRetry.id,
      nextRetryAt: nextRetryAt,
      currentAttempt: 1
    };

  } catch (error: any) {
    logger.error({ 
      error: error.message,
      orderId,
      trackingId
    }, "=== ADD TO RETRY QUEUE FAILED ===");
    throw error;
  }
};

export const params = {
  orderId: { type: "string", required: true },
  orderGid: { type: "string", required: true },
  orderName: { type: "string", required: false },
  customerName: { type: "string", required: false },
  customerPhone: { type: "string", required: false },
  trackingId: { type: "string", required: true }
};

export const options: ActionOptions = {
  triggers: { api: true },
}; 