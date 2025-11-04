import { RouteHandler } from "gadget-server";
import { handleWhatsAppMessageMetaobject } from "../utils/whatsappMetaobject";
import { substituteMessageVariables, type OrderData } from "../utils/messageVariables";

/**
 * Sendit Webhook Handler
 * Receives webhooks from Sendit and processes delivery status updates
 * directly from the webhook payload (no API calls needed)
 * 
 * Expected webhook payload structure:
 * {
 *   "code": "DH14001E2CF",              // Tracking ID
 *   "event": "delivery.status.update",   // Event type
 *   "lastActionAt": "2025-10-23 13:31:14",
 *   "message": "Annuler",                // Status message
 *   "newStatus": "CANCELED",             // Current status
 *   "oldStatus": "DELIVERING",           // Previous status
 *   "oldStatusReturn": "NA",
 *   "statusReturn": "RETOUR_PENDING"
 * }
 */
const route: RouteHandler = async ({ request, reply, api, logger, connections }) => {
  let trackingId = null; // Define at function scope for error handling
  
  try {
    const body = request.body as any;
    logger.info({ body }, "=== SENDIT WEBHOOK RECEIVED ===");

    // Extract tracking ID from webhook payload
    if (body.code && body.code.startsWith('DH')) {
      trackingId = body.code;
    } else {
      logger.warn({ body }, "No valid tracking ID found in webhook payload (expected 'code' field with DH prefix)");
      return reply.code(400).send({
        error: "No valid tracking ID found in webhook payload"
      });
    }

    // Extract status directly from webhook
    const senditStatus = body.newStatus;
    const event = body.event;
    const message = body.message;
    const oldStatus = body.oldStatus;

    if (!senditStatus) {
      logger.warn({ body }, "No newStatus found in webhook payload");
      return reply.code(400).send({
        error: "No newStatus found in webhook payload"
      });
    }

    logger.info({ 
      trackingId, 
      senditStatus, 
      event,
      message,
      oldStatus 
    }, "Extracted data from webhook payload - no API calls needed!");

    // Map Sendit status to your delivery status (base mapping)
    const baseStatusMapping: { [key: string]: string } = {
      'PENDING': 'PENDING',
      'TO_PREPARE': 'TO_PREPARE',
      'NEW_DESTINATION': 'NEW_DESTINATION',
      'TO_PICKUP': 'TO_PICKUP',
      'PICKEDUP': 'PICKEDUP',
      'WAREHOUSE': 'WAREHOUSE',
      'TRANSIT': 'TRANSIT',
      'DISTRIBUTED': 'DISTRIBUTED',
      'UNREACHABLE': 'unreachable_1', // Default, will be determined by retry count
      'POSTPONED': 'POSTPONED',
      'DELIVERING': 'DELIVERING',
      'DELIVERED': 'DELIVERED',
      'CANCELED': 'CANCELED',
      'REJECTED': 'REJECTED'
    };

    let statusName = baseStatusMapping[senditStatus] || 'unknown';
    
    logger.info({ senditStatus, statusName }, "Base status mapping complete");

    // Use order lookup to get full order details (with retry for race conditions)
    try {
      let orderDetails = null;
      let attempts = 0;
      const maxAttempts = 3;
      const delayMs = 2000; // 2 seconds between attempts
      
      // Retry loop to handle race condition with Shopify webhook processing
      while (attempts < maxAttempts && !orderDetails) {
        attempts++;
        
        try {
          logger.info({ attempt: attempts, maxAttempts, trackingId }, "Attempting order lookup");
          orderDetails = await api.orderLookup({ trackingId });
          
          if (orderDetails) {
            logger.info({ 
              orderId: orderDetails.orderId,
              orderName: orderDetails.orderName,
              orderGid: orderDetails.orderGid,
              attempt: attempts
            }, "Found order details via lookup");
            break; // Success, exit retry loop
          }
        } catch (lookupError: any) {
          logger.warn({ 
            attempt: attempts,
            maxAttempts,
            trackingId, 
            error: lookupError.message 
          }, `Order lookup attempt ${attempts} failed`);
          
          // If this is not the last attempt, wait before retrying
          if (attempts < maxAttempts) {
            logger.info({ delayMs, nextAttempt: attempts + 1 }, "Waiting before retry due to potential race condition");
            await new Promise(resolve => setTimeout(resolve, delayMs));
          }
        }
      }
      
      // Check if we successfully found the order after all attempts
      if (!orderDetails) {
        throw new Error(`Order lookup failed after ${maxAttempts} attempts - order may not be synced yet`);
      }

      // Handle unreachable status: check retry count and determine correct unreachable level
      if (senditStatus === 'UNREACHABLE') {
        const existingRetry = await api.orderRetry.maybeFindFirst({
          filter: {
            orderId: { equals: orderDetails.orderId }
          }
        });

        if (existingRetry) {
          // Order has existing retry entry - determine next attempt
          const nextAttempt = existingRetry.currentAttempt + 1;
          
          if (nextAttempt <= 3) {
            // Update to next attempt (2 or 3)
            await api.orderRetry.update(existingRetry.id, {
              currentAttempt: nextAttempt
            });
            
            statusName = `unreachable_${nextAttempt}`;
            
            logger.info({ 
              orderId: orderDetails.orderId,
              retryId: existingRetry.id,
              previousAttempt: existingRetry.currentAttempt,
              currentAttempt: nextAttempt,
              statusName
            }, `Incremented retry attempt to ${nextAttempt}`);
          } else {
            // Already at attempt 3, keep as unreachable_3
            statusName = 'unreachable_3';
            
            logger.info({ 
              orderId: orderDetails.orderId,
              retryId: existingRetry.id,
              currentAttempt: existingRetry.currentAttempt
            }, "Already at max retry attempts (3), keeping unreachable_3");
          }
        } else {
          // No existing retry entry - this is the first unreachable attempt
          await api.orderRetry.create({
            orderId: orderDetails.orderId,
            orderGid: orderDetails.orderGid,
            orderName: orderDetails.orderName || `Order ${orderDetails.orderId}`,
            customerName: orderDetails.customerName,
            customerPhone: orderDetails.customerPhone,
            trackingId: trackingId,
            currentAttempt: 1,
            status: "active"
          });
          
          statusName = 'unreachable_1';
          
          logger.info({ 
            orderId: orderDetails.orderId,
            statusName
          }, "Created new retry entry for first unreachable attempt");
        }
      }

      // Handle DELIVERED status: remove from retry queue
      if (senditStatus === 'DELIVERED') {
        const existingRetry = await api.orderRetry.maybeFindFirst({
          filter: {
            orderId: { equals: orderDetails.orderId }
          }
        });

        if (existingRetry) {
          await api.orderRetry.delete(existingRetry.id);
          
          logger.info({ 
            orderId: orderDetails.orderId,
            retryId: existingRetry.id
          }, "Removed order from retry queue due to DELIVERED status");
        }
      }

      // Get the delivery status message and active state
      const deliveryStatus = await api.deliveryStatus.findFirst({
        filter: { name: { equals: statusName } },
        select: { message: true, isActive: true }
      });

      if (!deliveryStatus) {
        logger.warn({ statusName }, "Delivery status not found in database");
        return reply.code(400).send({
          error: `Delivery status '${statusName}' not configured`
        });
      }

      // Check if the delivery status is active
      if (!deliveryStatus.isActive) {
        logger.info({ statusName }, "Delivery status is disabled - skipping webhook processing");
        return reply.code(200).send({
          message: `Delivery status '${statusName}' is disabled - webhook ignored`,
          trackingId,
          statusName,
          isActive: false
        });
      }

      // Process variables in the delivery status message
      let processedMessage = deliveryStatus.message || "No message";
      if (deliveryStatus.message && deliveryStatus.message.includes('[')) {
        // Only process if message contains variables
        const orderData: OrderData = {
          customerName: orderDetails.customerName,
          customerPhone: orderDetails.customerPhone || "N/A",
          orderName: orderDetails.orderName || "N/A", 
          trackingId: trackingId
        };
        processedMessage = substituteMessageVariables(deliveryStatus.message, orderData);
        logger.info({ 
          originalMessage: deliveryStatus.message, 
          processedMessage,
          orderData 
        }, "Processed message variables in webhook handler");
      }

      // Create WhatsApp message metaobject entry before triggering flow
      let metaobjectResult = null;
      try {
        logger.info("Creating WhatsApp message metaobject entry");
        
        // Get the shop ID from the order to create Shopify connection
        const orderIdFromGid = orderDetails.orderGid.split('/').pop();
        const order = await api.shopifyOrder.findOne(orderIdFromGid, {
          select: { 
            shop: { 
              id: true 
            } 
          }
        });

        if (!order || !order.shop) {
          throw new Error(`Could not find shop for order ${orderDetails.orderGid}`);
        }

        const shopId = order.shop.id;
        logger.info({ shopId, orderGid: orderDetails.orderGid }, "Found shop for order");

        // Get Shopify client for this specific shop
        const shopifyClient = await connections.shopify.forShopId(shopId);
        if (!shopifyClient) {
          throw new Error(`Could not create Shopify connection for shop ${shopId}`);
        }
        
        metaobjectResult = await handleWhatsAppMessageMetaobject(
          shopifyClient,
          orderDetails.orderName,
          orderDetails.customerPhone,
          processedMessage, // Use processed message instead of raw message
          logger
        );
        
        logger.info({ 
          metaobjectId: metaobjectResult.metaobjectId,
          deletedExistingCount: metaobjectResult.deletedExistingCount
        }, "Successfully created WhatsApp message metaobject");
      } catch (metaobjectError: any) {
        logger.error({ 
          error: metaobjectError.message,
          orderName: orderDetails.orderName,
          phoneNumber: orderDetails.customerPhone
        }, "Failed to create WhatsApp message metaobject");
        // Continue with flow trigger even if metaobject creation fails
      }

      // Trigger the flow with the webhook data (enqueued for better performance)
      logger.info({ statusName, trackingId }, "Enqueuing flow trigger for webhook status update");

      await api.enqueue(api.triggerFlowForRetry, {
        customerName: orderDetails.customerName,
        customerPhone: orderDetails.customerPhone, 
        orderName: orderDetails.orderName,
        orderGid: orderDetails.orderGid,
        trackingId: trackingId,
        customMessage: processedMessage, // Use processed message
        statusName: statusName
      });

      logger.info({ 
        trackingId, 
        statusName, 
        senditStatus,
        orderName: orderDetails.orderName
      }, "=== WEBHOOK PROCESSING COMPLETED SUCCESSFULLY ===");

      return reply.code(200).send({
        success: true,
        processed_at: new Date().toISOString(),
        tracking_id: trackingId,
        sendit_status: senditStatus,
        mapped_status: statusName,
        order_name: orderDetails.orderName,
        customer_name: orderDetails.customerName,
        flow_triggered: true,
        enqueued: true,
        whatsapp_metaobject: metaobjectResult ? {
          created: true,
          metaobject_id: metaobjectResult.metaobjectId,
          deleted_existing_count: metaobjectResult.deletedExistingCount
        } : {
          created: false,
          reason: "Shopify connection not available or creation failed"
        }
      });

    } catch (lookupError: any) {
      logger.warn({ 
        trackingId, 
        error: lookupError.message 
      }, "Order lookup failed, but webhook contains all needed data");

      // Since we have the status from the webhook, we can still process it
      // but we won't be able to trigger flows without the order details
      logger.info({ 
        trackingId, 
        statusName, 
        senditStatus,
        webhookMessage: message
      }, "Processing webhook data without order lookup");

      return reply.code(200).send({
        success: true,
        processed_at: new Date().toISOString(),
        tracking_id: trackingId,
        sendit_status: senditStatus,
        mapped_status: statusName,
        webhook_message: message,
        order_lookup_failed: true,
        note: "Status updated from webhook but flow not triggered due to missing order details"
      });
    }

  } catch (error: any) {
    logger.error({ 
      error: error.message,
      trackingId: trackingId || 'unknown'
    }, "=== SENDIT WEBHOOK PROCESSING FAILED ===");
    
    return reply.code(500).send({
      error: "Internal server error",
      message: error.message,
      tracking_id: trackingId || null
    });
  }
};

export default route;