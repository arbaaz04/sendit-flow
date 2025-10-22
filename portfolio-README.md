# SenditFlow - Shopify Delivery Notifications

Shopify app for automated WhatsApp notifications via Sendit webhooks. React + TypeScript + Gadget.

## Features
- Real-time Sendit webhooks
- Smart DH tracking code matching
- Custom WhatsApp messages via Shopify Flows
- Auto-retry for failed deliveries
- Clean admin dashboard
- Background job processing

## Tech Stack
- React 18, TypeScript, Polaris
- Gadget framework, Shopify API
- Webhook processing, background jobs

## How It Works
1. Sendit webhook → extract DH code
2. Match to Shopify order
3. Get custom message
4. Trigger WhatsApp via Flow
5. Manage retry queue

## API
```
POST /api/sendit-webhook
```

Test: `curl -X POST https://your-app.gadget.app/api/sendit-webhook -H "Content-Type: application/json" -d '{"tracking_id": "DH123456", "status": "DELIVERED"}'`

## Architecture Highlights
- **Webhook Processing**: Real-time event handling with background queuing
- **Order Matching**: Intelligent search across order names, notes, and tracking numbers
- **Status Mapping**: Automated translation of Sendit statuses to internal states
- **Retry System**: Smart queue management for failed deliveries
- **Error Handling**: Comprehensive logging and fallback mechanisms

## Built By
Arbaaz Murtaza - Full-stack Shopify developer specializing in e-commerce automation.

**Available for freelance projects** - Expert in Shopify apps, API integrations, and automated workflows.

*Contact: [arbaaz.murtaza@gmail.com]*