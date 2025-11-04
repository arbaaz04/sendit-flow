import { ActionOptions } from "gadget-server";

/**
 * Simple action to lookup orders by tracking ID
 */
export const run = async ({ params, logger, api }: any) => {
  const { trackingId } = params;

  logger.info({ trackingId }, "=== ORDER LOOKUP ACTION STARTED ===");

  if (!trackingId) {
    throw new Error("Tracking ID is required");
  }

  try {
    logger.info({ trackingId }, "Searching for order in Gadget database");

    // Fetch orders from Gadget database with pagination support (up to 1000 orders)
    let allOrders: any[] = [];
    let hasNextPage = true;
    let endCursor = null;
    const maxOrders = 1000;
    const pageSize = 250;

    while (hasNextPage && allOrders.length < maxOrders) {
      const remainingOrders = maxOrders - allOrders.length;
      const fetchSize = Math.min(pageSize, remainingOrders);

      logger.info({ 
        currentTotal: allOrders.length, 
        fetchSize,
        hasNextPage,
        cursor: endCursor 
      }, "Fetching orders page");

      const result: any = await api.shopifyOrder.findMany({
        first: fetchSize,
        after: endCursor,
        select: {
          id: true,
          name: true,
          note: true,
          email: true,
          phone: true,
          createdAt: true,
          billingAddress: true,
          shippingAddress: true,
          customerLocale: true,
          financialStatus: true,
          fulfillmentStatus: true,
          totalPrice: true,
          currency: true,
          shopifyCreatedAt: true,
          fulfillments: {
            edges: {
              node: {
                id: true,
                trackingNumber: true,
                trackingNumbers: true,
                trackingCompany: true,
                trackingUrl: true,
                trackingUrls: true,
                status: true,
                displayStatus: true,
              }
            }
          }
        }
      });

      // Add current page of orders
      allOrders = allOrders.concat(result);
      
      // Check if there are more pages
      hasNextPage = result.hasNextPage;
      endCursor = result.endCursor;

      logger.info({ 
        fetchedCount: result.length,
        totalOrders: allOrders.length,
        hasNextPage 
      }, "Fetched orders page");

      // Break if no more results
      if (result.length === 0) {
        break;
      }
    }

    logger.info({ totalOrders: allOrders.length }, "Completed fetching orders from database");

    if (allOrders.length === 0) {
      throw new Error("No orders found in database. Please sync orders from Shopify first.");
    }

    let foundOrder = null;

    // Search through orders
    for (let i = 0; i < allOrders.length; i++) {
      const order = allOrders[i];
      
      // Log first 3 orders for debugging
      if (i < 3) {
        const fulfillments = order.fulfillments?.edges || [];
        const trackingNumbers = fulfillments.flatMap((edge: any) => {
          const node = edge.node;
          const numbers: string[] = [];
          if (node.trackingNumber) numbers.push(node.trackingNumber);
          if (node.trackingNumbers && Array.isArray(node.trackingNumbers)) {
            numbers.push(...(node.trackingNumbers as string[]));
          }
          return numbers;
        });
        
        logger.info({ 
          index: i,
          orderName: order.name,
          orderId: order.id,
          trackingNumbers: trackingNumbers,
          fulfillmentCount: fulfillments.length
        }, `Sample order ${i + 1}`);
      }
      
      // Check order name (case-insensitive)
      if (order.name?.toLowerCase() === trackingId.toLowerCase() || 
          order.name?.toLowerCase() === `#${trackingId.toLowerCase()}`) {
        foundOrder = order;
        logger.info({ orderName: order.name }, "Match found by order name");
        break;
      }
      
      // Check order note (case-insensitive)
      if (order.note && order.note.toLowerCase().includes(trackingId.toLowerCase())) {
        foundOrder = order;
        logger.info({ orderName: order.name }, "Match found in order note");
        break;
      }
      
      // Check tracking numbers in fulfillments (case-insensitive)
      if (order.fulfillments?.edges) {
        for (const fulfillmentEdge of order.fulfillments.edges) {
          const fulfillment = fulfillmentEdge.node;
          
          // Check single tracking number
          if (fulfillment.trackingNumber && 
              typeof fulfillment.trackingNumber === 'string' &&
              fulfillment.trackingNumber.toLowerCase() === trackingId.toLowerCase()) {
            foundOrder = order;
            logger.info({ 
              orderName: order.name, 
              trackingNumber: fulfillment.trackingNumber 
            }, "Match found by tracking number");
            break;
          }
          
          // Check tracking numbers array
          if (fulfillment.trackingNumbers && Array.isArray(fulfillment.trackingNumbers)) {
            const match = (fulfillment.trackingNumbers as string[]).find(
              num => typeof num === 'string' && num.toLowerCase() === trackingId.toLowerCase()
            );
            if (match) {
              foundOrder = order;
              logger.info({ 
                orderName: order.name, 
                trackingNumber: match 
              }, "Match found by tracking number in array");
              break;
            }
          }
        }
      }
      
      if (foundOrder) break;
    }

    if (!foundOrder) {
      logger.warn({ trackingId, totalSearched: allOrders.length }, "Order not found");
      throw new Error(`Order not found with tracking ID "${trackingId}". Searched ${allOrders.length} orders.`);
    }

    // Extract customer info from billing or shipping address (cast to any for JSON fields)
    const billingAddress = foundOrder.billingAddress as any;
    const shippingAddress = foundOrder.shippingAddress as any;
    
    const customerName = billingAddress?.name || shippingAddress?.name || 'N/A';
    const customerPhone = foundOrder.phone || billingAddress?.phone || shippingAddress?.phone || 'N/A';
    const customerEmail = foundOrder.email || 'N/A';

    // Extract order number from name (e.g., "#1001" -> "1001")
    const orderNumber = foundOrder.name?.replace('#', '') || 'N/A';
    
    // Create Shopify GID format
    const orderGid = `gid://shopify/Order/${foundOrder.id}`;

    const orderDetails = {
      orderId: foundOrder.id,
      orderGid: orderGid,
      orderName: foundOrder.name || 'N/A',
      orderNumber: orderNumber,
      customerName: customerName,
      customerPhone: customerPhone,
      customerEmail: customerEmail,
      shippingAddress: shippingAddress ? {
        address1: shippingAddress.address1 || '',
        address2: shippingAddress.address2 || '',
        city: shippingAddress.city || '',
        province: shippingAddress.province || '',
        country: shippingAddress.country || '',
        zip: shippingAddress.zip || ''
      } : null,
      orderStatus: foundOrder.fulfillmentStatus || foundOrder.financialStatus || 'N/A',
      totalPrice: foundOrder.totalPrice || '0',
      currency: foundOrder.currency || 'USD',
      createdAt: foundOrder.shopifyCreatedAt || foundOrder.createdAt,
    };

    logger.info({ orderId: orderDetails.orderId }, "=== ORDER FOUND SUCCESS ===");

    // Flow trigger data is now available for manual triggering via the app interface
    logger.info({ 
      message: "Order details ready for flow trigger",
      customerName: orderDetails.customerName,
      orderName: orderDetails.orderName,
      orderGid: orderDetails.orderGid
    }, "=== ORDER READY FOR MANUAL FLOW TRIGGER ===");

    return orderDetails;

  } catch (error: any) {
    logger.error({ 
      error: error.message,
      trackingId 
    }, "=== ORDER LOOKUP FAILED ===");
    throw error;
  }
};

export const params = {
  trackingId: { type: "string", required: true }
};

export const options: ActionOptions = {
  triggers: { api: true },
};
