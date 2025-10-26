import { ActionOptions } from "gadget-server";

/**
 * Action to process retry attempts for unreachable orders
 */
export const run = async ({ params, logger, api, connections }: any) => {
  logger.info("=== PROCESS RETRIES ACTION STARTED ===");

  try {
    // Find all active retries that are due for processing
    const now = new Date();
    const dueRetries = await api.orderRetry.findMany({
      filter: {
        status: { equals: "active" },
        nextRetryAt: { lessThanOrEqual: now }
      },
      select: {
        id: true,
        orderId: true,
        orderGid: true,
        orderName: true,
        customerName: true,
        customerPhone: true,
        trackingId: true,
        currentAttempt: true,
        nextRetryAt: true,
        status: true
      }
    });

    logger.info({ retryCount: dueRetries.length }, "Found retries due for processing");

    for (const retry of dueRetries) {
      try {
        logger.info({ 
          retryId: retry.id, 
          orderId: retry.orderId, 
          attempt: retry.currentAttempt 
        }, "Processing retry");

        // Determine the status name for the NEXT attempt
        // When currentAttempt is 1, send unreachable_2 message
        // When currentAttempt is 2, send unreachable_3 message
        const statusName = `unreachable_${retry.currentAttempt + 1}`;
        
        // Get the delivery status message for this attempt
        const deliveryStatus = await api.deliveryStatus.findFirst({
          filter: { name: { equals: statusName } },
          select: { message: true, isActive: true }
        });

        if (!deliveryStatus) {
          logger.warn({ statusName }, "Delivery status not found, skipping retry");
          continue;
        }

        if (!deliveryStatus.isActive) {
          logger.info({ statusName }, "Delivery status is disabled, skipping retry");
          continue;
        }

        // Enqueue the flow trigger to run in background for better performance
        await api.enqueue(api.triggerFlowForRetry, {
          customerName: retry.customerName,
          customerPhone: retry.customerPhone,
          orderName: retry.orderName,
          orderGid: retry.orderGid,
          trackingId: retry.trackingId,
          customMessage: deliveryStatus.message,
          statusName: statusName
        });

        logger.info({ retryId: retry.id }, "Flow trigger enqueued");

        // Update the retry record
        if (retry.currentAttempt >= 3) {
          // This was the final attempt, mark as completed
          await api.orderRetry.update(retry.id, {
            status: "completed",
            lastTriggeredAt: now
          });
          logger.info({ retryId: retry.id }, "Retry completed after 3 attempts");
        } else {
          // Schedule next retry in 24 hours
          const nextRetryAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours from now
          //const nextRetryAt = new Date(now.getTime() + 1 * 60 * 1000); // 1 minute for testing
          
          await api.orderRetry.update(retry.id, {
            currentAttempt: retry.currentAttempt + 1,
            nextRetryAt: nextRetryAt,
            lastTriggeredAt: now
          });
          logger.info({ 
            retryId: retry.id, 
            nextAttempt: retry.currentAttempt + 1, 
            nextRetryAt 
          }, "Scheduled next retry");
        }

      } catch (error: any) {
        logger.error({ 
          retryId: retry.id, 
          error: error.message 
        }, "Failed to process individual retry");
        // Continue with other retries even if one fails
      }
    }

    logger.info("=== PROCESS RETRIES ACTION COMPLETED ===");
    return { 
      success: true, 
      processedCount: dueRetries.length,
      message: `Processed ${dueRetries.length} retry attempts`
    };

  } catch (error: any) {
    logger.error({ error: error.message }, "=== PROCESS RETRIES ACTION FAILED ===");
    throw error;
  }
};

export const params = {};

export const options: ActionOptions = {
  triggers: { api: true },
};