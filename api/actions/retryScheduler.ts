import { ActionOptions } from "gadget-server";

/**
 * Scheduled action to process retry attempts every hour
 * Runs automatically via Gadget's built-in scheduler
 */
export const run = async ({ params, logger, api }: any) => {
  logger.info("=== AUTOMATED RETRY SCHEDULER STARTED ===");

  try {
    // Call the processRetries action
    const result = await api.processRetries();
    
    logger.info({ result }, "Scheduled retry processing completed");

    return {
      success: true,
      message: result.message || "Scheduled retry processing completed",
      processedCount: result.processedCount || 0,
      timestamp: new Date().toISOString()
    };

  } catch (error: any) {
    logger.error({ error: error.message }, "=== SCHEDULED RETRY PROCESSING FAILED ===");
    throw error;
  }
};

export const params = {};

export const options: ActionOptions = {
  triggers: { 
    api: true,
    scheduler: [
      {
        // Run every hour to check for due retries
        cron: "0 * * * *"
        //cron: "* * * * *" // Run every minute for testing
      }
    ]
  },
};