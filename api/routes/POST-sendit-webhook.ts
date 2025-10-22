import { RouteHandler } from "gadget-server";

/**
 * Sendit Webhook Handler
 * Receives webhooks from external systems, integrates with Sendit API,
 * and triggers flows based on delivery status
 */
const route: RouteHandler = async ({ request, reply, api, logger, connections }) => {
  let trackingId = null; // Define at function scope for error handling
  
  try {
    const body = request.body as any;
    logger.info({ body }, "=== SENDIT WEBHOOK RECEIVED ===");

    // Extract tracking ID from webhook payload (assuming it starts with "DH")
    
    // Try different possible payload structures
    if (body.trackingId && body.trackingId.startsWith('DH')) {
      trackingId = body.trackingId;
    } else if (body.tracking_id && body.tracking_id.startsWith('DH')) {
      trackingId = body.tracking_id;
    } else if (body.code && body.code.startsWith('DH')) {
      trackingId = body.code;
    } else if (body.delivery_code && body.delivery_code.startsWith('DH')) {
      trackingId = body.delivery_code;
    } else {
      // Search through all payload values for DH codes
      const payloadStr = JSON.stringify(body);
      const dhMatch = payloadStr.match(/DH[A-Z0-9]+/);
      if (dhMatch) {
        trackingId = dhMatch[0];
      }
    }

    if (!trackingId) {
      logger.warn({ body }, "No tracking ID starting with 'DH' found in webhook payload");
      return reply.code(400).send({
        error: "No valid tracking ID found in webhook payload"
      });
    }

    logger.info({ trackingId }, "Extracted tracking ID from webhook");

    // Step 1: Authenticate with Sendit API
    const publicKey = process.env.SENDIT_PUBLIC_KEY;
    const secretKey = process.env.SENDIT_SECRET_KEY;

    if (!publicKey || !secretKey) {
      throw new Error("Sendit API credentials not configured. Please set SENDIT_PUBLIC_KEY and SENDIT_SECRET_KEY environment variables.");
    }

    logger.info("Authenticating with Sendit API");

    const loginResponse = await fetch('https://app.sendit.ma/api/v1/login', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        public_key: publicKey,
        secret_key: secretKey
      })
    });

    if (!loginResponse.ok) {
      throw new Error(`Sendit authentication failed: ${loginResponse.status} ${loginResponse.statusText}`);
    }

    const loginData = await loginResponse.json();
    
    if (!loginData.success || !loginData.data?.token) {
      throw new Error(`Sendit authentication failed: ${loginData.message || 'No token received'}`);
    }

    const authToken = loginData.data.token;
    logger.info("Successfully authenticated with Sendit API");

    // Step 2: Get delivery status from Sendit API
    logger.info({ trackingId }, "Fetching delivery status from Sendit API");

    const deliveryResponse = await fetch(`https://app.sendit.ma/api/v1/deliveries/${trackingId}`, {
      method: 'GET',
      headers: {
        'accept': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      }
    });

    if (!deliveryResponse.ok) {
      throw new Error(`Sendit delivery lookup failed: ${deliveryResponse.status} ${deliveryResponse.statusText}`);
    }

    const deliveryData = await deliveryResponse.json();
    
    if (!deliveryData.success || !deliveryData.data) {
      throw new Error(`Sendit delivery lookup failed: ${deliveryData.message || 'No delivery data received'}`);
    }

    const senditStatus = deliveryData.data.status;
    const customerName = deliveryData.data.name;
    const customerPhone = deliveryData.data.phone;
    const orderReference = deliveryData.data.reference;

    logger.info({ 
      trackingId, 
      senditStatus, 
      customerName, 
      customerPhone, 
      orderReference 
    }, "Retrieved delivery data from Sendit API");

    // Step 3: Map Sendit status to your delivery status
    const statusMapping: { [key: string]: string } = {
      'UNREACHABLE': 'unreachable_1',
      'DELIVERED': 'DELIVERED',
      'DELIVERING': 'DELIVERING',
      'DISTRIBUTED': 'DISTRIBUTED',
      'TRANSIT': 'TRANSIT',
      'WAREHOUSE': 'WAREHOUSE',
      'PICKEDUP': 'PICKEDUP',
      'TOPICKUP': 'TO_PICKUP',
      'PENDING': 'PENDING'
    };

    const statusName = statusMapping[senditStatus] || 'unknown';
    
    logger.info({ senditStatus, statusName }, "Mapped Sendit status to delivery status");

    // Step 4: Use order lookup to get full order details
    try {
      const orderDetails = await api.orderLookup({ trackingId });
      
      logger.info({ 
        orderId: orderDetails.orderId,
        orderName: orderDetails.orderName,
        orderGid: orderDetails.orderGid
      }, "Found order details via lookup");

      // Step 5: Get the delivery status message
      const deliveryStatus = await api.deliveryStatus.findFirst({
        filter: { name: { equals: statusName } },
        select: { message: true }
      });

      if (!deliveryStatus) {
        logger.warn({ statusName }, "Delivery status not found in database");
        return reply.code(400).send({
          error: `Delivery status '${statusName}' not configured`
        });
      }

      // Step 6: Trigger the flow with the webhook-friendly action (enqueued for better performance)
      logger.info({ statusName, trackingId }, "Enqueuing flow trigger for webhook status update");

      await api.enqueue(api.triggerFlowForRetry, {
        customerName: orderDetails.customerName,
        customerPhone: orderDetails.customerPhone, 
        orderName: orderDetails.orderName,
        orderGid: orderDetails.orderGid,
        trackingId: trackingId,
        customMessage: deliveryStatus.message,
        statusName: statusName
      });

      // Add to retry queue if unreachable
      if (statusName === 'unreachable_1') {
        await api.enqueue(api.addToRetryQueue, {
          orderId: orderDetails.orderId,
          orderGid: orderDetails.orderGid,
          orderName: orderDetails.orderName,
          customerName: orderDetails.customerName,
          customerPhone: orderDetails.customerPhone,
          trackingId: trackingId
        });
        logger.info({ orderId: orderDetails.orderId }, "Enqueued add to retry queue");
      }

      // Remove from retry queue if status changed from unreachable to something else
      if (statusName !== 'unreachable_1' && !statusName.startsWith('unreachable_')) {
        await api.enqueue(api.removeFromRetryQueue, {
          orderId: orderDetails.orderId,
          reason: `Status changed to ${statusName}`
        });
        logger.info({ orderId: orderDetails.orderId, newStatus: statusName }, "Enqueued removal from retry queue");
      }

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
        retry_queue_managed: statusName === 'unreachable_1'
      });

    } catch (lookupError: any) {
      logger.warn({ 
        trackingId, 
        error: lookupError.message 
      }, "Order lookup failed, but continuing with Sendit data");

      // Fall back to using Sendit data directly if order lookup fails
      // Note: We cannot create a valid GID without the actual order ID, so triggerFlowForRetry might fail
      // This fallback is for logging/debugging purposes mainly
      await api.enqueue(api.triggerFlowForRetry, {
        customerName: customerName || 'N/A',
        customerPhone: customerPhone || 'N/A',
        orderName: orderReference || trackingId,
        orderGid: `gid://shopify/Order/UNKNOWN_${trackingId}`, // Invalid GID - will likely fail but logged for debugging
        trackingId: trackingId,
        customMessage: `Status update: ${senditStatus}`,
        statusName: statusName
      });

      return reply.code(200).send({
        success: true,
        processed_at: new Date().toISOString(),
        tracking_id: trackingId,
        sendit_status: senditStatus,
        mapped_status: statusName,
        order_lookup_failed: true,
        used_sendit_data: true,
        flow_triggered: true,
        warning: "Order lookup failed - flow trigger may fail due to invalid order GID"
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